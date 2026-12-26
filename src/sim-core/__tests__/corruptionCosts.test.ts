/** Corruption has a floor and repeated decisions cost more (N2.4). */
import { describe, expect, it } from 'vitest';
import { CORRUPTION_FLOOR, changeCorruption, corruptionFloor } from '../corruption';
import { createDiffTracker } from '../diff';
import { GOV_DECISIONS } from '../../data/govDecisions';
import { govCost } from '../govDecisions';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays } from '../index';
import type { WorldState } from '../types';

function saudi(): { w: WorldState; c: number } {
  const w = createWorld(81);
  w.player = w.index.SAU;
  w.politicalPower[w.player] = 1500;
  return { w, c: w.player };
}
const enact = (w: WorldState, id: string): string | null => {
  const before = w.lastCommandError;
  enqueueCommand(w, { type: 'enactGovDecision', country: w.player, decisionId: id });
  flushCommands(w);
  return w.lastCommandError === before ? null : w.lastCommandError!.messageAr;
};
const decision = (id: string) => GOV_DECISIONS.find((d) => d.id === id)!;

describe('the floor of corruption', () => {
  it('is 12 to 18, or the number of 2000 where that was lower', () => {
    const w = createWorld(1);
    for (let c = 0; c < w.n; c++) {
      const floor = corruptionFloor(c);
      if (w.corruption[c] >= CORRUPTION_FLOOR.least) expect(floor, w.ids[c]).toBeGreaterThanOrEqual(CORRUPTION_FLOOR.least);
      else expect(floor, w.ids[c]).toBe(w.corruption[c]);
      expect(floor).toBeLessThanOrEqual(CORRUPTION_FLOOR.most);
      changeCorruption(w, c, -500);
      expect(w.corruption[c]).toBe(floor);
    }
  });

  it('is never crossed in ten years with the strongest police everywhere', () => {
    const w = createWorld(2);
    w.player = -1;
    w.secBudget.fill(2);
    runDays(w, 3650);
    for (let c = 0; c < w.n; c++) expect(w.corruption[c], w.ids[c]).toBeGreaterThanOrEqual(corruptionFloor(c) - 1e-9);
  }, 60_000);

  it('a campaign takes 10% of what is above it, and is refused near it', () => {
    const { w, c } = saudi();
    w.corruption[c] = 60;
    const floor = corruptionFloor(c);
    expect(enact(w, 'anti_corruption')).toBeNull();
    runDays(w, 59);
    const before = w.corruption[c];
    runDays(w, 2);
    expect(before - w.corruption[c]).toBeCloseTo((before - floor) * 0.1, 0);
    w.corruption[c] = floor + 2;
    w.govReadyDay = {};
    expect(enact(w, 'anti_corruption')).toContain('أدنى حد');
  });
});

describe('repeated decisions', () => {
  it('cost 25% more each time, and the first price again after two years without them', () => {
    const { w, c } = saudi();
    const d = decision('national_dialogue');
    const costs: number[] = [];
    for (let i = 0; i < 4; i++) {
      costs.push(govCost(w, c, d));
      const before = w.politicalPower[c];
      expect(enact(w, d.id)).toBeNull();
      expect(before - w.politicalPower[c]).toBeCloseTo(costs[i], 1);
      runDays(w, d.cooldownDays + 1);
      w.politicalPower[c] = 1500;
    }
    expect(costs).toEqual([40, 50, 63, 78]);
    const shown = createDiffTracker().snapshot(w).playerDetail!.govDecisions!.find((g) => g.id === d.id)!;
    expect(shown).toMatchObject({ cost: 98, baseCost: 40 });
    expect(shown.baseCostInDays).toBe(730 - d.cooldownDays - 1);
    // Another decision keeps its own price.
    expect(govCost(w, c, decision('police_reform'))).toBe(35);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(govCost(loaded, c, d)).toBe(98);
    runDays(loaded, 460);
    runDays(w, 460);
    expect(govCost(w, c, d)).toBe(40);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
