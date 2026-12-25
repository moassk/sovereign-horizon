import { describe, expect, it } from 'vitest';
import { createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { runMonthlyAiTick } from '../ai';
import { gaps, mayInvest, militaryShareCap, planKind, planPolicies, planTextAr, reviewPlan, rivalsOf } from '../ai/plan';
import { aiTrainDivision } from '../ai/warAi';
import { deployTrainedDivision } from '../divisions';
import { computeBudget, computeForceUpkeep, syncCashflow } from '../economy';
import type { WorldState } from '../types';

/** One nation of each tier. */
const NATIONS = ['FRA', 'EGY', 'KEN'] as const;

function world(seed = 1201): WorldState {
  const w = createWorld(seed);
  w.player = -1;
  return w;
}

/** A calm, healthy nation without enemies. */
function settle(w: WorldState, c: number): void {
  for (let o = 0; o < w.n; o++) w.relations[c * w.n + o] = w.relations[o * w.n + c] = 40;
  Object.assign(w, { wars: w.wars.filter((x) => x.attacker !== c && x.defender !== c) });
  w.stability[c] = 70;
  w.debtToGdp[c] = 40;
  w.inflation[c] = 3;
  w.treasury[c] = w.gdpBillions[c] * 0.15;
}

describe('E12 — the plans', () => {
  for (const id of NATIONS) {
    it(`${id} moves through every plan with a reason`, () => {
      const w = world();
      const c = w.index[id];
      settle(w, c);
      reviewPlan(w, c);
      expect(['grow', 'catchUp']).toContain(planKind(w, c));

      // Trouble is met at once, before the half-yearly review and before it is a crisis.
      w.stability[c] = 34;
      reviewPlan(w, c);
      expect(planKind(w, c)).toBe('recover');
      expect(mayInvest(w, c)).toBe(false);
      expect(w.aiPlans[c]!.reasonAr).toContain('الاستقرار');
      // Small nations far from the player keep their plan without a line in the log.
      if (w.aiTier[c] <= 2) {
        expect(w.events.at(-1)).toMatchObject({ kind: 'ai_policy_stabilize', countryIndex: c });
        expect(w.events.at(-1)!.label).toContain('خطة التعافي');
      }

      settle(w, c);
      const foe = w.adjacency[c][0];
      for (const o of w.adjacency[c]) w.relations[c * w.n + o] = w.relations[o * w.n + c] = -100;
      for (const o of w.adjacency[c]) w.milSpendPct[o] = 12;
      for (let k = 0; k < 60; k++) deployTrainedDivision(w, foe, 'infantry_div', `فرقة ${k}`);
      w.aiPlans[c] = null;
      reviewPlan(w, c);
      expect(planKind(w, c)).toBe('arm');

      settle(w, c);
      w.aiPlans[c] = null;
      // Every rival is far ahead.
      for (const o of rivalsOf(w, c)) {
        w.populationM[o] /= 10;
        w.research[o].done = Array.from({ length: 30 }, (_, i) => `x${i}`);
      }
      reviewPlan(w, c);
      expect(planKind(w, c)).toBe('catchUp');
      expect(planTextAr(w, c)).toContain('اللحاق بالمنافسين');
    });
  }

  it('compares itself with two or three nations of its own size', () => {
    const w = world();
    for (let c = 0; c < w.n; c++) {
      const rivals = rivalsOf(w, c);
      expect(rivals.length, w.ids[c]).toBeLessThanOrEqual(3);
      expect(rivals).not.toContain(c);
      for (const o of rivals) expect(Math.abs(Math.log(w.gdpBillions[o] / w.gdpBillions[c]))).toBeLessThan(Math.log(4));
    }
    expect(gaps(w, 0, [])).toEqual([]);
  });

  it('gives every AI nation a plan and the player none', () => {
    const w = world();
    w.player = w.index.SAU;
    runMonthlyAiTick(w);
    expect(w.aiPlans.filter((p) => p === null)).toHaveLength(1);
    expect(w.aiPlans[w.player]).toBeNull();
  });
});

describe('E12 — the budget follows the plan', () => {
  /** Reviews and budgets of `months` months for one nation, with nothing else changing. */
  const govern = (w: WorldState, c: number, months: number) => {
    for (let m = 0; m < months; m++) {
      w.day += 30;
      w.politicalPower[c] = 100;
      syncCashflow(w, c);
      w.budgetBalance[c] = computeBudget(w, c);
      planPolicies(w, c);
    }
  };

  it('arms a threatened nation and lets a safe one grow', () => {
    for (const id of NATIONS) {
      const armed = world();
      const safe = world();
      const c = armed.index[id];
      for (const [w, kind] of [[armed, 'arm'], [safe, 'grow']] as const) {
        settle(w, c);
        w.milSpendPct[c] = 1;
        w.infraInvestment[c] = 1.5;
        w.taxLevel[c] = 26;
        w.baseSpending[c] *= 0.4;
        w.aiPlans[c] = { kind, sinceDay: 0, reasonAr: '', rivals: [], behind: [] };
      }
      for (const o of armed.adjacency[c]) armed.relations[c * armed.n + o] = armed.relations[o * armed.n + c] = -100;
      govern(armed, c, 12);
      govern(safe, c, 12);
      expect(armed.milSpendPct[c], id).toBeGreaterThan(safe.milSpendPct[c]);
      expect(safe.infraInvestment[c], id).toBeGreaterThan(armed.infraInvestment[c]);
      expect(armed.milSpendPct[c]).toBeLessThanOrEqual(militaryShareCap(armed, c) + 0.36);
    }
  });

  it('brings inflation and debt down in a recovery, in every tier', () => {
    const w = world(1202);
    const cs = NATIONS.map((id) => w.index[id]);
    for (const c of cs) {
      settle(w, c);
      w.debtToGdp[c] = 125;
      w.inflation[c] = 18;
    }
    runDays(w, 35);
    for (const c of cs) expect(planKind(w, c), w.ids[c]).toBe('recover');
    runDays(w, 3 * 365);
    for (const c of cs) {
      expect(w.debtToGdp[c], w.ids[c]).toBeLessThan(115);
      expect(w.inflation[c], w.ids[c]).toBeLessThan(10);
      expect(w.stability[c], w.ids[c]).toBeGreaterThan(35);
    }
  });

  it('pays political power for its policies, like the player', () => {
    const w = world();
    const c = w.index.EGY;
    w.aiPlans[c] = { kind: 'recover', sinceDay: 0, reasonAr: '', rivals: [], behind: [] };
    w.budgetBalance[c] = -6;
    w.politicalPower[c] = 1;
    const tax = w.taxLevel[c];
    planPolicies(w, c);
    expect(w.taxLevel[c]).toBe(tax);
    w.politicalPower[c] = 50;
    planPolicies(w, c);
    expect(w.taxLevel[c]).toBeGreaterThan(tax);
    expect(w.politicalPower[c]).toBeLessThan(50);
  });
});

describe('E12 — the army', () => {
  it('fills its divisions before it raises new ones', () => {
    const w = world();
    const c = w.index.FRA;
    settle(w, c);
    w.milSpendPct[c] = 6;
    w.divisions[c][0].strength = 60;
    aiTrainDivision(w, c);
    expect(w.divisionTrainingQueue[c]).toHaveLength(0);
    for (const d of w.divisions[c]) d.strength = 100;
    aiTrainDivision(w, c);
    expect(w.divisionTrainingQueue[c]).toHaveLength(1);
  });

  it('shrinks an army the money does not cover', () => {
    const w = world();
    const c = w.index.KEN;
    settle(w, c);
    for (let i = 0; i < 6; i++) deployTrainedDivision(w, c, 'infantry_div', `فرقة ${i}`);
    w.milSpendPct[c] = 0.5;
    w.monthlyNet[c] = -1;
    expect(computeForceUpkeep(w, c).extraB).toBeGreaterThan(0);
    const before = w.divisions[c].length;
    aiTrainDivision(w, c);
    expect(w.divisions[c].length).toBeLessThan(before);
    expect(w.divisions[c].length).toBeGreaterThan(0);
  });
});

describe('E12 — the world', () => {
  it('collapses no nation with a balanced start in four years of peace', () => {
    const w = world(1203);
    const balanced = w.ids.map((_, c) => c).filter((c) => w.stability[c] > 40 && w.debtToGdp[c] < 100 && w.inflation[c] < 12);
    for (let d = 0; d < 4 * 365; d++) stepDay(w);
    const atWar = new Set(w.wars.flatMap((x) => [x.attacker, x.defender]));
    for (const c of balanced) if (!atWar.has(c) && w.warWeariness[c] < 5) expect(w.stability[c], w.ids[c]).toBeGreaterThan(20);
  });

  it('goes on the same after save and load', () => {
    const w = world(1204);
    runDays(w, 200);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.aiPlans).toEqual(w.aiPlans);
    runDays(w, 120);
    runDays(loaded, 120);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
