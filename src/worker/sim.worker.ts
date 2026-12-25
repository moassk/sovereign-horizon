/// <reference lib="webworker" />
import {
  createDiffTracker,
  createWorld,
  devBusy,
  enqueueCommand,
  evaluateNemesis,
  exportWorldState,
  flushCommands,
  importWorldState,
  commandRefused,
  isCampaignOver,
  runDevWork,
  stepDay,
  stopDevWork,
  type DiffTracker,
  type WorldState,
} from '../sim-core';
import type { SimSpeed, WorkerCommand, WorkerMessage } from './protocol';
import { applySetSpeed } from './speed';

/**
 * Dedicated Vite Web Worker running pure headless sim-core.
 * Throttles state diffs to max 6 Hz (minimum 167ms between DELTA emissions).
 */
const MIN_FLUSH_INTERVAL_MS = 167;
const LOOP_TICK_MS = 40;

/** Real-time seconds per simulated game day for each speed tier (0 = paused). */
export const SECONDS_PER_DAY: Record<SimSpeed, number> = {
  0: Infinity,
  1: 3,
  2: 2,
  3: 1,
  4: 0.5,
  5: 0.15,
};

export const DAYS_PER_SECOND: Record<SimSpeed, number> = {
  0: 0,
  1: 1 / SECONDS_PER_DAY[1],
  2: 1 / SECONDS_PER_DAY[2],
  3: 1 / SECONDS_PER_DAY[3],
  4: 1 / SECONDS_PER_DAY[4],
  5: 1 / SECONDS_PER_DAY[5],
};

export function advanceDayAccumulator(
  accumulator: number,
  dtSec: number,
  currentSpeed: SimSpeed,
  maxSteps = 14,
): { steps: number; nextAccumulator: number } {
  if (currentSpeed === 0 || dtSec <= 0) {
    return { steps: 0, nextAccumulator: accumulator };
  }
  const clampedDt = Math.min(0.25, dtSec);
  const next = accumulator + clampedDt * DAYS_PER_SECOND[currentSpeed];
  const steps = Math.min(Math.floor(next), maxSteps);
  return { steps, nextAccumulator: next - steps };
}

let world: WorldState | null = null;
let tracker: DiffTracker | null = null;
let selectedCountry: number | null = null;
let paused = true;
let speed: SimSpeed = 2;
let lastActiveSpeed: Exclude<SimSpeed, 0> = 2;
let autoPauseNewspaper = true;
const pauseLocks = new Set<string>();
let resumeSpeedBeforeLock: SimSpeed | null = null;
let resumePausedBeforeLock: boolean | null = null;
let dayAccumulator = 0;
let lastLoopTs = 0;
let lastFlushTs = 0;
let dirty = false;

function post(msg: WorkerMessage): void {
  self.postMessage(msg);
}

function postStatus(): void {
  post({ type: 'STATUS', paused, speed, pauseLocked: pauseLocks.size > 0 });
}

function clearPauseLocks(): void {
  pauseLocks.clear();
  resumeSpeedBeforeLock = null;
  resumePausedBeforeLock = null;
}

function acquirePauseLock(lockId: string): boolean {
  if (pauseLocks.has(lockId)) return false;
  if (pauseLocks.size === 0) {
    resumeSpeedBeforeLock = speed;
    resumePausedBeforeLock = paused;
  }
  pauseLocks.add(lockId);
  if (!paused) {
    paused = true;
    dayAccumulator = 0;
  }
  return true;
}

function releasePauseLock(lockId: string): boolean {
  if (!pauseLocks.delete(lockId)) return false;
  if (pauseLocks.size === 0) {
    const prevSpeed = resumeSpeedBeforeLock;
    const prevPaused = resumePausedBeforeLock;
    resumeSpeedBeforeLock = null;
    resumePausedBeforeLock = null;
    if (prevSpeed !== null && prevSpeed !== 0) {
      speed = prevSpeed;
      lastActiveSpeed = prevSpeed;
    }
    if (prevPaused === false && world && !isCampaignOver(world)) {
      paused = false;
      dayAccumulator = 0;
      lastLoopTs = performance.now();
    }
  }
  return true;
}

function syncWorldPauseLocks(): boolean {
  if (!world) return false;
  let changed = false;

  // Only news that asks for a decision holds the lock; ordinary news never pauses.
  const news = world.activeNewspaper;
  const activeNewsId = autoPauseNewspaper && news?.needsDecision ? `news:${news.id}` : null;
  for (const id of [...pauseLocks]) {
    if (id.startsWith('news:') && id !== activeNewsId) {
      if (releasePauseLock(id)) changed = true;
    }
  }
  if (activeNewsId && acquirePauseLock(activeNewsId)) {
    changed = true;
  }

  const openPlayerPeaceIds = new Set<string>();
  for (const pc of world.peaceConferences) {
    if (
      pc.status === 'open' &&
      (pc.loserIndex === world.player || pc.victors.some((v) => v.countryIndex === world!.player))
    ) {
      openPlayerPeaceIds.add(`peace:${pc.id}`);
    }
  }
  for (const id of [...pauseLocks]) {
    if (id.startsWith('peace:') && !openPlayerPeaceIds.has(id)) {
      if (releasePauseLock(id)) changed = true;
    }
  }
  for (const id of openPlayerPeaceIds) {
    if (acquirePauseLock(id)) changed = true;
  }

  return changed;
}

function reportSimError(err: unknown): void {
  paused = true;
  dayAccumulator = 0;
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;
  postStatus();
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

/** Real time one slice of a developer time jump may take before the worker listens again. */
const DEV_SLICE_MS = 30;

/** Carries on with a developer time jump. Pausing does not hold it: it has its own cancel. */
function devLoop(w: WorldState): void {
  const until = performance.now() + DEV_SLICE_MS;
  try {
    do runDevWork(w, 1);
    while (devBusy(w) && performance.now() < until);
    dirty = true;
    lastLoopTs = performance.now();
    if (devBusy(w)) {
      flush(false);
      return;
    }
    paused = true;
    dayAccumulator = 0;
    syncWorldPauseLocks();
    postStatus();
    flush(true);
  } catch (err) {
    stopDevWork(w);
    reportSimError(err);
  }
}

function loop(): void {
  if (world && devBusy(world)) {
    devLoop(world);
    return;
  }
  const now = performance.now();
  if (!world || paused || speed === 0 || isCampaignOver(world)) {
    lastLoopTs = now;
    return;
  }
  const dtSec = (now - lastLoopTs) / 1000;
  lastLoopTs = now;
  const { steps, nextAccumulator } = advanceDayAccumulator(dayAccumulator, dtSec, speed);

  try {
    if (steps > 0) {
      dayAccumulator = nextAccumulator;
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
        postStatus();
        flush(true);
        return;
      }
      if (syncWorldPauseLocks()) {
        postStatus();
      }
      if (
        (world.activeNewspaper?.id ?? 0) !== prevNewsId ||
        world.peaceConferences.filter((pc) => pc.status === 'open').length > prevOpenPeaceCount
      ) {
        flush(true);
        return;
      }
    } else {
      dayAccumulator = nextAccumulator;
    }
    flush(false);
  } catch (err) {
    reportSimError(err);
  }
}

function handleWorkerMessage(ev: MessageEvent<WorkerCommand>): void {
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
        clearPauseLocks();
        paused = true;
        speed = 2;
        lastActiveSpeed = 2;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        lastFlushTs = lastLoopTs;
        dirty = false;
        post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed, pauseLocked: false });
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
        clearPauseLocks();
        paused = true;
        if (speed === 0) speed = lastActiveSpeed;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed, pauseLocked: false });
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
        if (!world) {
          post({ type: 'COMMAND_RESULT', id: cmd.id, ok: false, reason: 'cmd.error.noWorld' });
          return;
        }
        const c = cmd.command.country;
        if (!Number.isInteger(c) || c < 0 || c >= world.n) {
          post({ type: 'COMMAND_RESULT', id: cmd.id, ok: false, reason: 'cmd.error.invalidCountry' });
          return;
        }
        if (cmd.command.type !== 'setPlayer' && world.player >= 0 && c !== world.player) {
          post({ type: 'COMMAND_RESULT', id: cmd.id, ok: false, reason: 'cmd.error.wrongPlayer' });
          return;
        }
        const prevErr = world.lastCommandError;
        enqueueCommand(world, cmd.command);
        flushCommands(world);
        if (syncWorldPauseLocks()) {
          postStatus();
        }
        const rejected = commandRefused(prevErr, world, world.player >= 0 ? world.player : c);
        dirty = true;
        if (!rejected && (cmd.command.type === 'devLoadScenario' || cmd.command.type === 'devSwitchPlayer')) {
          // Another campaign, or the same one from another chair: the whole picture is new.
          selectedCountry = world.player;
          tracker = createDiffTracker();
          if (cmd.command.type === 'devLoadScenario') {
            clearPauseLocks();
            paused = true;
            dayAccumulator = 0;
          }
          post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed, pauseLocked: pauseLocks.size > 0 });
        } else flush(true);
        if (rejected) {
          post({ type: 'COMMAND_RESULT', id: cmd.id, ok: false, reason: 'cmd.error.commandRejected' });
        } else {
          post({ type: 'COMMAND_RESULT', id: cmd.id, ok: true });
        }
        break;
      }
      case 'SET_SPEED': {
        ({ speed, paused, lastActiveSpeed, resumeSpeedBeforeLock, resumePausedBeforeLock } = applySetSpeed(
          {
            speed,
            paused,
            lastActiveSpeed,
            pauseLocked: pauseLocks.size > 0,
            resumeSpeedBeforeLock,
            resumePausedBeforeLock,
          },
          cmd.speed,
          cmd.keepPaused,
        ));
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        postStatus();
        break;
      }
      case 'PAUSE': {
        paused = true;
        if (pauseLocks.size > 0) resumePausedBeforeLock = true;
        dayAccumulator = 0;
        postStatus();
        break;
      }
      case 'RESUME': {
        if (speed === 0) speed = lastActiveSpeed;
        if (pauseLocks.size > 0) {
          resumePausedBeforeLock = false;
          paused = true;
        } else {
          paused = false;
        }
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        postStatus();
        break;
      }
      case 'ACQUIRE_PAUSE_LOCK': {
        if (acquirePauseLock(cmd.lockId)) {
          postStatus();
        }
        break;
      }
      case 'RELEASE_PAUSE_LOCK': {
        if (releasePauseLock(cmd.lockId)) {
          postStatus();
        }
        break;
      }
      case 'SET_AUTO_PAUSE': {
        autoPauseNewspaper = cmd.enabled;
        if (syncWorldPauseLocks()) {
          postStatus();
        }
        break;
      }
      case 'STEP_DAY': {
        if (!world) return;
        stepDay(world);
        if (syncWorldPauseLocks()) {
          postStatus();
        }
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
        // A jump that was running when the game was saved is not picked up again.
        stopDevWork(world);
        selectedCountry = world.player >= 0 ? world.player : 0;
        tracker = createDiffTracker();
        clearPauseLocks();
        paused = true;
        dayAccumulator = 0;
        lastLoopTs = performance.now();
        lastFlushTs = lastLoopTs;
        dirty = false;
        post({ type: 'SNAPSHOT', snapshot: tracker.snapshot(world, selectedCountry), paused, speed, pauseLocked: false });
        break;
      }
    }
  } catch (err) {
    if (cmd.type === 'COMMAND') {
      post({ type: 'COMMAND_RESULT', id: cmd.id, ok: false, reason: 'cmd.error.executionFailed' });
    }
    reportSimError(err);
  }
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function') {
  setInterval(loop, LOOP_TICK_MS);
  self.onmessage = handleWorkerMessage;
}
