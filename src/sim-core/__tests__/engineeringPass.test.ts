import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  causalEffects,
  causalTrace,
  createWorld,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  hashWorld,
  importWorldState,
  rebuildCausalLinks,
  runDays,
  shiftEconomicCycle,
  validateWorld,
  type PlayerCommand,
  type WorldState,
} from '../index';

const FIVE_YEARS_DAYS = 1825;

function applyIfNewspaperOpen(w: WorldState): void {
  if (w.activeNewspaper && w.activeNewspaper.choices.length > 0 && w.player >= 0) {
    enqueueCommand(w, {
      type: 'resolveNewspaperChoice',
      country: w.player,
      eventId: w.activeNewspaper.id,
      choiceId: w.activeNewspaper.choices[0].id,
    });
    flushCommands(w);
  }
}

function runScriptedSchedule(w: WorldState, checkpoints: Array<{ days: number; cmds: PlayerCommand[] }>): void {
  for (const step of checkpoints) {
    for (const cmd of step.cmds) {
      enqueueCommand(w, cmd);
    }
    flushCommands(w);
    runDays(w, step.days);
    applyIfNewspaperOpen(w);
  }
}

describe('Engineering Pass — Determinism, 5-Year Save/Load Mid-Run & Causality Graph', () => {
  it('guarantees determinism: same seed + same player commands produce identical final state hash', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const seed = 20260401;

    const schedule: Array<{ days: number; cmds: PlayerCommand[] }> = [
      {
        days: 60,
        cmds: [
          {
            type: 'setPolicy',
            country: sau,
            taxLevel: 23,
            milSpendPct: 9.5,
            infraInvestment: 3.2,
            debtRepayment: 1.8,
            eduBudget: 2,
            secBudget: 2,
            welfareBudget: 1,
          },
          { type: 'startFocus', country: sau, focusId: 'sau_hist_opec_discipline' },
          { type: 'purchaseEquipment', country: sau, equipmentType: 'armor', amount: 20 },
          { type: 'stockpileAmmo', country: sau, kind: 'interceptors' },
        ],
      },
      {
        days: 90,
        cmds: [
          { type: 'improveRelations', country: sau, target: egy },
          { type: 'investForeign', country: sau, target: egy, projectType: 'power_infra' },
          { type: 'upgradeIndustry', country: sau },
        ],
      },
      {
        days: 120,
        cmds: [
          { type: 'imposeSanctions', country: sau, target: irq },
          { type: 'launchCyberOp', country: sau, target: irq, opType: 'INTEL_LEAK' },
          { type: 'proposeBlocMotion', country: sau, blocId: 'opec_plus', motion: 'OIL_CUT' },
        ],
      },
      {
        days: 460,
        cmds: [
          { type: 'formAlliance', country: sau, target: egy },
          { type: 'stockpileStrategicMunitions', country: sau },
        ],
      },
    ];

    const worldA = createWorld(seed);
    const worldB = createWorld(seed);
    worldA.player = sau;
    worldB.player = sau;

    runScriptedSchedule(worldA, schedule);
    runScriptedSchedule(worldB, schedule);

    expect(worldA.day).toBe(730);
    expect(hashWorld(worldA)).toBe(hashWorld(worldB));
    expect(worldA.victory).toEqual(worldB.victory);
    expect(worldA.causalLinks).toEqual(worldB.causalLinks);
    expect(Buffer.from(worldA.gdpBillions.buffer)).toEqual(Buffer.from(worldB.gdpBillions.buffer));
    expect(Buffer.from(worldA.inflation.buffer)).toEqual(Buffer.from(worldB.inflation.buffer));
    expect(Buffer.from(worldA.stability.buffer)).toEqual(Buffer.from(worldB.stability.buffer));
    expect(validateWorld(worldA)).toEqual([]);

    // Sanity check: altering one command with the same seed changes the final hash
    const worldDiverged = createWorld(seed);
    worldDiverged.player = sau;
    const altered = schedule.map((s, idx) =>
      idx === 0
        ? {
            ...s,
            cmds: s.cmds.map((c) => (c.type === 'setPolicy' ? { ...c, taxLevel: 28 } : c)),
          }
        : s,
    );
    runScriptedSchedule(worldDiverged, altered);
    expect(hashWorld(worldDiverged)).not.toBe(hashWorld(worldA));
  });

  it('preserves identical outcome after 5 years when saving and reloading mid-run', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    const live = createWorld(20260505);
    live.player = sau;

    // Run 1 year mid-game with active player commands
    runScriptedSchedule(live, [
      {
        days: 180,
        cmds: [
          {
            type: 'setPolicy',
            country: sau,
            taxLevel: 22,
            infraInvestment: 3.0,
            eduBudget: 2,
            secBudget: 2,
          },
          { type: 'startFocus', country: sau, focusId: 'sau_hist_opec_discipline' },
          { type: 'upgradeIndustry', country: sau },
        ],
      },
      {
        days: 185,
        cmds: [
          { type: 'improveRelations', country: sau, target: egy },
          { type: 'investForeign', country: sau, target: egy, projectType: 'logistics_port' },
        ],
      },
    ]);
    expect(live.day).toBe(365);

    // Mid-run Save -> JSON round-trip -> Reload
    const jsonSave = JSON.stringify(exportWorldState(live));
    const restored = importWorldState(JSON.parse(jsonSave));

    expect(hashWorld(restored)).toBe(hashWorld(live));
    expect(restored.day).toBe(live.day);
    expect(restored.causalLinks.length).toBeGreaterThan(0);

    // Continue both worlds for 5 full years (1,825 days) with identical post-reload commands
    const saveBoundaryEventId = live.nextEventId;
    const postReloadSchedule: Array<{ days: number; cmds: PlayerCommand[] }> = [
      {
        days: 365,
        cmds: [{ type: 'formAlliance', country: sau, target: egy }],
      },
      {
        days: 730,
        cmds: [
          { type: 'setPolicy', country: sau, debtRepayment: 2.2, infraInvestment: 2.6 },
          { type: 'stockpileAmmo', country: sau, kind: 'missiles' },
        ],
      },
      {
        days: 730,
        cmds: [{ type: 'proposeBlocMotion', country: sau, blocId: 'opec_plus', motion: 'OIL_HOLD' }],
      },
    ];

    runScriptedSchedule(live, postReloadSchedule);
    runScriptedSchedule(restored, postReloadSchedule);

    expect(live.day).toBe(365 + FIVE_YEARS_DAYS);
    expect(restored.day).toBe(365 + FIVE_YEARS_DAYS);
    expect(hashWorld(restored)).toBe(hashWorld(live));
    expect(restored.victory).toEqual(live.victory);
    expect(Buffer.from(restored.gdpBillions.buffer)).toEqual(Buffer.from(live.gdpBillions.buffer));
    expect(Buffer.from(restored.stability.buffer)).toEqual(Buffer.from(live.stability.buffer));
    expect(Buffer.from(restored.lastCause.buffer)).toEqual(Buffer.from(live.lastCause.buffer));

    const livePostLinks = live.causalLinks.filter((l) => l.effectId >= saveBoundaryEventId);
    const restoredPostLinks = restored.causalLinks.filter((l) => l.effectId >= saveBoundaryEventId);
    expect(restoredPostLinks).toEqual(livePostLinks);
    expect(validateWorld(restored)).toEqual([]);
  });

  it('wires deterministic causeId -> effectId links across pulse, newspaper decisions, and save/load', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const w = createWorld(20260606);
    w.player = sau;

    // Trigger a recession cycle shift -> enqueues recession newspaper carrying triggerEventId
    w.day = 200;
    shiftEconomicCycle(w, 'RECESSION', 'اختبار موجة الركود');
    expect(w.lastEconomicCycleEventId).toBeGreaterThan(0);
    expect(w.activeNewspaper).not.toBeNull();
    expect(w.activeNewspaper?.triggerEventId).toBe(w.lastEconomicCycleEventId);

    const cycleEventId = w.lastEconomicCycleEventId;
    const choiceId = w.activeNewspaper!.choices[0].id;
    enqueueCommand(w, {
      type: 'resolveNewspaperChoice',
      country: sau,
      eventId: w.activeNewspaper!.id,
      choiceId,
    });
    flushCommands(w);

    const decisionEv = w.events.find((e) => e.kind === 'newspaper_decision');
    expect(decisionEv).toBeDefined();
    expect(decisionEv!.causeId).toBe(cycleEventId);
    expect(
      w.causalLinks.some((l) => l.causeId === cycleEventId && l.effectId === decisionEv!.id),
    ).toBe(true);

    // Forward walk (`causeId -> effectId`) and bidirectional trace graph
    const downstream = causalEffects(w.events, cycleEventId, 4, w.causalLinks);
    expect(downstream.some((e) => e.id === decisionEv!.id)).toBe(true);

    const trace = causalTrace(w.events, decisionEv!.id, 5, w.causalLinks);
    expect(trace.focus?.id).toBe(decisionEv!.id);
    expect(trace.ancestors.some((a) => a.id === cycleEventId)).toBe(true);
    expect(trace.links.some((l) => l.causeId === cycleEventId && l.effectId === decisionEv!.id)).toBe(true);

    // Legacy save compatibility: deleting causalLinks from serialized payload rebuilds links deterministically
    const legacyPayload = JSON.parse(JSON.stringify(exportWorldState(w)));
    delete legacyPayload.causalLinks;
    const reloadedLegacy = importWorldState(legacyPayload);
    expect(reloadedLegacy.causalLinks).toEqual(rebuildCausalLinks(reloadedLegacy.events));
    expect(
      reloadedLegacy.causalLinks.some((l) => l.causeId === cycleEventId && l.effectId === decisionEv!.id),
    ).toBe(true);
  });
});
