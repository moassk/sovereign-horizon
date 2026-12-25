import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { NATION_TREES } from '../../data/trees';
import { createDiffTracker, createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays } from '../index';
import { INTERNAL_COLLAPSE_DAYS, computeVictoryStatus } from '../victory';
import { VICTORY } from '../victoryRules';
import type { CampaignMode, PlayerCommand, WorldState } from '../types';

function send(w: WorldState, cmd: Record<string, unknown>): string | null {
  w.lastCommandError = null;
  enqueueCommand(w, { country: w.player, ...cmd } as unknown as PlayerCommand);
  flushCommands(w);
  return (w.lastCommandError as { messageAr: string } | null)?.messageAr ?? null;
}

/** A campaign whose economic path has been held long enough. */
function winner(mode: CampaignMode): WorldState {
  const w = createWorld(3101, undefined, mode);
  w.player = w.index.SAU;
  w.day = VICTORY.minDay + 10;
  w.victoryHold.days.economic = 2000;
  return w;
}

describe('F1 — free play', () => {
  for (const mode of ['historical', 'sandbox'] as const) {
    it(`never ends a ${mode} campaign by victory while it is on, and keeps the progress`, () => {
      const w = winner(mode);
      expect(send(w, { type: 'setVictoryConditions', enabled: false })).toBeNull();
      expect(w.victory.outcome).toBe('ongoing');
      runDays(w, 40);
      expect(w.victory.outcome).toBe('ongoing');
      const snap = createDiffTracker().snapshot(w, w.player);
      expect(snap.victoryEnabled).toBe(false);
      expect(snap.playerDetail!.victoryProgress).toHaveLength(3);
    });
  }

  it('is off in a new campaign, where a held path wins', () => {
    const w = winner('historical');
    expect(w.victoryEnabled).toBe(true);
    expect(computeVictoryStatus(w).outcome).toBe('victory');
  });

  it('lets a campaign that was won go on, and does not end it when the conditions come back', () => {
    const w = winner('historical');
    w.victory = computeVictoryStatus(w);
    send(w, { type: 'setVictoryConditions', enabled: false });
    expect(w.victory).toMatchObject({ outcome: 'ongoing', achieved: false, path: 'none' });
    send(w, { type: 'setVictoryConditions', enabled: true });
    expect(w.victory.outcome).toBe('ongoing');
    expect(w.victoryHold.days.economic).toBe(0);
    w.victoryHold.days.economic = 2000;
    expect(computeVictoryStatus(w).outcome).toBe('victory');
  });

  it('still loses to an internal collapse', () => {
    const w = winner('historical');
    send(w, { type: 'setVictoryConditions', enabled: false });
    w.lowStabilityDays[w.player] = INTERNAL_COLLAPSE_DAYS;
    expect(computeVictoryStatus(w)).toMatchObject({ outcome: 'defeat', defeatReason: 'internal_collapse' });
  });

  it('is saved, and refuses a bad value', () => {
    const w = winner('historical');
    expect(send(w, { type: 'setVictoryConditions', enabled: 'no' })).toContain('شروط الفوز');
    expect(w.victoryEnabled).toBe(true);
    const on = hashWorld(w);
    w.victoryEnabled = false;
    expect(hashWorld(w)).not.toBe(on);
    const data = JSON.parse(JSON.stringify(exportWorldState(w)));
    expect(importWorldState(data).victoryEnabled).toBe(false);
    delete data.victoryEnabled;
    expect(importWorldState(data).victoryEnabled).toBe(true);
  });
});

describe('F1 — Palestine', () => {
  const palestine = () => {
    const w = createWorld(3102);
    w.player = w.index.PSE;
    return w;
  };

  it('can be played: budget, loan, army, construction and research all answer', () => {
    const w = palestine();
    const c = w.player;
    const divisions = w.divisions[c].length;
    expect(send(w, { type: 'setPolicy', taxLevel: 30 })).toBeNull();
    expect(send(w, { type: 'startResearch', itemId: 'aa_manpads' })).toBeNull();
    expect(send(w, { type: 'queueDivisionTraining', templateId: 'infantry_div' })).toBeNull();
    expect(send(w, { type: 'takeLoan', amountB: 0.4 })).toBeNull();
    expect(send(w, { type: 'queueBuilding', buildingType: 'civilianFactory' })).toBeNull();
    const factories = w.buildings[(c * w.buildings.length) / w.n];
    const gdp = w.gdpBillions[c];
    runDays(w, 3 * 365);
    expect(w.divisions[c].length).toBe(divisions + 1);
    expect(w.buildings[(c * w.buildings.length) / w.n]).toBe(factories + 1);
    expect(w.research[c].done).toContain('aa_manpads');
    expect(w.gdpBillions[c]).toBeGreaterThan(gdp);
    expect(w.monthlyNet[c]).toBeGreaterThan(0);
    expect(w.victory.outcome).toBe('ongoing');
    expect(createDiffTracker().snapshot(w, c).playerDetail!.victoryProgress).toHaveLength(3);
  });
});

describe('F1 — pictures', () => {
  it('gives the six decisions their own picture', () => {
    const own = ['sau_women', 'sau_social', 'irn_shahed', 'tur_tb2', 'egy_gerd_press', 'usa_tariffs'];
    const decisions = Object.values(NATION_TREES).flatMap((t) => t.decisions);
    for (const id of own) {
      expect(decisions.find((d) => d.id === id)!.icon).toBe(id);
      expect(existsSync(`public/assets/focus/${id}.webp`), id).toBe(true);
    }
  });
});
