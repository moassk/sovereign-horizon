/// <reference lib="webworker" />
import {
  createDiffTracker,
  createWorld,
  enqueueCommand,
  evaluateNemesis,
  exportWorldState,
  flushCommands,
  importWorldState,
  isCampaignOver,
  stepDay,
  type DiffTracker,
  type WorldState,
} from '../sim-core';
import type { SimSpeed, WorkerCommand, WorkerMessage } from './protocol';

/**
 * Dedicated Vite Web Worker running pure headless sim-core.
 * Throttles state diffs to max 6 Hz (minimum 167ms between DELTA emissions).
 */
const MIN_FLUSH_INTERVAL_MS = 167;
const LOOP_TICK_MS = 40;

const DAYS_PER_SECOND: Record<SimSpeed, number> = {
  0: 0,
  1: 1.5,
  2: 4,
  3: 10,
  4: 24,
  5: 55,
};

let world: WorldState | null = null;
let tracker: DiffTracker | null = null;
let selectedCountry: number | null = null;
let paused = true;
let speed: SimSpeed = 2;
let lastActiveSpeed: Exclude<SimSpeed, 0> = 2;
let dayAccumulator = 0;
let lastLoopTs = 0;
let lastFlushTs = 0;
let dirty = false;

function post(msg: WorkerMessage): void {
  self.postMessage(msg);
}

function reportSimError(err: unknown): void {
  paused = true;
  dayAccumulator = 0;
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  post({ type: 'STATUS', paused: true, speed });
  post({ type: 'simError', message, stack });
}

function flush(force = false): void {
  if (!world || !tracker) return;
  const now = performance.now();
  if (!force && (!dirty || now - lastFlushTs < MIN_FLUSH_INTERVAL_MS)) return;
  dirty = false;
  lastFlushTs = now;
  const delta = tracker.collect(world, selectedCountry);
  post({ type: 'DELTA', delta });
}

function loop(): void {
  const now = performance.now();
  if (!world || paused || speed === 0 || isCampaignOver(world)) {
    lastLoopTs = now;
    return;
  }
  const dtSec = Math.min(0.25, (now - lastLoopTs) / 1000);
  lastLoopTs = now;
  dayAccumulator += dtSec * DAYS_PER_SECOND[speed];

  try {
    const steps = Math.min(Math.floor(dayAccumulator), 14);
    if (steps > 0) {
      dayAccumulator -= steps;
      const prevNewsId = world.activeNewspaper?.id ?? 0;
      const prevOpenPeaceCount = world.peaceConferences.filter((pc) => pc.status === 'open').length;
      const prevOutcome = world.victory.outcome;
      for (let i = 0; i < steps && !isCampaignOver(world); i++) {
        if (import.meta.env.DEV) {
          const g = self as unknown as { __SH_INJECT_SIM_ERROR__?: boolean };
          if (g.__SH_INJECT_SIM_ERROR__) {
            g.__SH_INJECT_SIM_ERROR__ = false;
            throw new Error('Injected stepDay error (dev test)');
          }
        }
        stepDay(world);
        // Immediately flush if a breaking newspaper event, peace conference, or campaign end occurs mid-batch
        if ((world.activeNewspaper?.id ?? 0) !== prevNewsId) break;
        if (world.peaceConferences.filter((pc) => pc.status === 'open').length > prevOpenPeaceCount) break;
        if (world.victory.outcome !== prevOutcome && !world.freeplayMode) break;
      }
      dirty = true;
      if (
        isCampaignOver(world) ||
        (world.victory.outcome !== 'ongoing' && prevOutcome === 'ongoing' && !world.freeplayMode)
      ) {
        paused = true;
        post({ type: 'STATUS', paused, speed });
        flush(true);
        return;
      }
      if (
        (world.activeNewspaper?.id ?? 0) !== prevNewsId ||
        world.peaceConferences.filter((pc) => pc.status === 'open').length > prevOpenPeaceCount
      ) {
        flush(true);
        return;
      }
    }
    flush(false);
  } catch (err) {
    reportSimError(err);
  }
}

setInterval(loop, LOOP_TICK_MS);

self.onmessage = (ev: MessageEvent<WorkerCommand>) => {
  const cmd = ev.data;
  try {
    switch (cmd.type) {
      case 'INIT': {
        world = createWorld(cmd.seed, undefined, cmd.campaignMode ?? 'historical');
        if (cmd.playerCountry !== undefined) {
          world.player = cmd.playerCountry;
          world.nemesis = evaluateNemesis(world);
          selectedCountry = cmd.playerCountry;
        } else {
          selectedCountry = world.player;
        }
        tracker = createDiffTracker();
        paused = true;
        speed = 2;
        lastActiveSpeed = 2;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        lastFlushTs = lastLoopTs;
        dirty = false;
        post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed });
        break;
      }
      case 'START_CAMPAIGN': {
        if (!world || !tracker) return;
        const targetMode = cmd.campaignMode ?? world.campaignMode;
        const targetSeed = cmd.seed ?? world.seed;
        if (world.campaignMode !== targetMode || world.seed !== targetSeed || world.day > 0) {
          world = createWorld(targetSeed, undefined, targetMode);
          tracker = createDiffTracker();
        }
        world.player = cmd.playerCountry;
        world.nemesis = evaluateNemesis(world);
        selectedCountry = cmd.playerCountry;
        flushCommands(world);
        paused = false;
        if (speed === 0) speed = lastActiveSpeed;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed });
        break;
      }
      case 'SELECT_COUNTRY': {
        selectedCountry = cmd.countryIndex;
        if (world && tracker) {
          flush(true);
        }
        break;
      }
      case 'COMMAND': {
        if (!world) return;
        enqueueCommand(world, cmd.command);
        flushCommands(world);
        dirty = true;
        flush(true);
        break;
      }
      case 'SET_SPEED': {
        speed = cmd.speed;
        if (speed === 0) {
          paused = true;
        } else {
          lastActiveSpeed = speed;
          paused = false;
        }
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        post({ type: 'STATUS', paused, speed });
        break;
      }
      case 'PAUSE': {
        paused = true;
        dayAccumulator = 0;
        post({ type: 'STATUS', paused, speed });
        break;
      }
      case 'RESUME': {
        if (speed === 0) speed = lastActiveSpeed;
        paused = false;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        post({ type: 'STATUS', paused, speed });
        break;
      }
      case 'STEP_DAY': {
        if (!world) return;
        stepDay(world);
        dirty = true;
        flush(true);
        break;
      }
      case 'EXPORT_SAVE': {
        if (!world) return;
        const save = exportWorldState(world);
        save.savedAtIso = new Date().toISOString();
        post({ type: 'SAVE_EXPORTED', requestId: cmd.requestId, save });
        break;
      }
      case 'LOAD_SAVE': {
        world = importWorldState(cmd.save);
        selectedCountry = world.player >= 0 ? world.player : 0;
        tracker = createDiffTracker();
        paused = true;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        lastFlushTs = lastLoopTs;
        dirty = false;
        post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed });
        break;
      }
    }
  } catch (err) {
    reportSimError(err);
  }
};
