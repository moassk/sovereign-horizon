import { describe, expect, it } from 'vitest';
import { GOV_DECISIONS } from '../../data/govDecisions';
import { createDiffTracker, createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays } from '../index';
import { aiGovernment } from '../ai/govAi';
import { computeBudget, interestCost } from '../economy';
import { govEffectsAr, GOV_EFFECT_KEYS, govDecisionsOf, MAX_GOV_DECISIONS } from '../govDecisions';
import { loanDebtB } from '../loans';
import { INSTANT_KEYS, MODIFIER_KEYS } from '../systems/treeEffects';
import { treeValue } from '../systems/treeValues';
import { GOV_DECISION_CATEGORIES, type PlayerCommand, type WorldState } from '../types';

type Order = PlayerCommand extends infer P ? (P extends PlayerCommand ? Omit<P, 'country'> : never) : never;

function saudi(seed = 701): WorldState {
  const w = createWorld(seed);
  w.player = w.index.SAU;
  w.politicalPower[w.player] = 500;
  w.treasury[w.player] = 50;
  return w;
}
/** Gives the order at once and returns the Arabic reason of a refusal. */
function send(w: WorldState, order: Order): string | null {
  w.lastCommandError = null;
  enqueueCommand(w, { ...order, country: w.player } as PlayerCommand);
  flushCommands(w);
  return (w.lastCommandError as { messageAr: string } | null)?.messageAr ?? null;
}
const enact = (w: WorldState, decisionId: string) => send(w, { type: 'enactGovDecision', decisionId });
const view = (w: WorldState) => createDiffTracker().snapshot(w, w.player).playerDetail!;

describe('E7 — government decisions', () => {
  it('has 20 for every nation and 8 for Saudi Arabia, with effects the game knows', () => {
    const w = saudi();
    expect(govDecisionsOf(w, w.index.JPN)).toHaveLength(20);
    expect(govDecisionsOf(w, w.player)).toHaveLength(28);
    expect(new Set(GOV_DECISIONS.map((d) => d.id)).size).toBe(28);
    for (const d of GOV_DECISIONS) {
      expect(GOV_DECISION_CATEGORIES, d.id).toContain(d.category);
      expect(d.cost > 0 && d.days > 0 && d.cooldownDays >= d.days, d.id).toBe(true);
      for (const key of Object.keys(d.once ?? {})) expect([...INSTANT_KEYS, ...GOV_EFFECT_KEYS], d.id).toContain(key);
      for (const key of Object.keys(d.lasting?.effects ?? {})) expect([...MODIFIER_KEYS, 'growth'], d.id).toContain(key);
      expect(govEffectsAr(w, w.player, d), d.id).not.toMatch(/[a-z_]/i);
    }
  });

  it('costs political power, takes its days, then changes the numbers', () => {
    const w = saudi();
    const c = w.player;
    w.corruption[c] = 50;
    expect(enact(w, 'anti_corruption')).toBeNull();
    expect(w.politicalPower[c]).toBe(450);
    expect(view(w).govDecisions!.find((d) => d.id === 'anti_corruption')).toMatchObject({ available: false, daysLeft: 60 });
    runDays(w, 58);
    const before = w.corruption[c];
    expect(before).toBeGreaterThan(48);
    runDays(w, 3);
    expect(w.corruption[c]).toBeLessThan(before - 4);
  });

  it('holds a lasting effect for its time and then takes it back', () => {
    const w = saudi();
    const c = w.player;
    expect(enact(w, 'air_defense_alert')).toBeNull();
    runDays(w, 11);
    expect(treeValue(w, c, 'airDefense')).toBe(10);
    runDays(w, 181);
    expect(treeValue(w, c, 'airDefense')).toBe(0);
  });

  it('is refused with the reason', () => {
    const w = saudi();
    const c = w.player;
    expect(enact(w, 'nothing')).toContain('غير متاح');
    expect(enact(w, 'national_dialogue')).toBeNull();
    expect(enact(w, 'national_dialogue')).toContain('قيد التنفيذ');
    expect(enact(w, 'goodwill_tour')).toBeNull();
    expect(MAX_GOV_DECISIONS).toBe(2);
    expect(enact(w, 'gulf_summit')).toContain('انتظر');
    runDays(w, 46);
    expect(enact(w, 'national_dialogue')).toMatch(/يفتح بعد \d+ يومًا/);
    w.politicalPower[c] = 5;
    expect(enact(w, 'gulf_summit')).toContain('القوة السياسية');
    w.politicalPower[c] = 500;
    w.treasury[c] = 0;
    expect(enact(w, 'small_business')).toContain('الخزينة');
    w.inflation[c] = 1;
    expect(enact(w, 'raise_rates')).toContain('التضخم');
    w.player = w.index.JPN;
    expect(enact(w, 'gulf_summit')).toContain('غير متاح');
  });

  it('opens again after the pause', () => {
    const w = saudi();
    expect(enact(w, 'big_exercises')).toBeNull();
    runDays(w, 181);
    w.politicalPower[w.player] = 500;
    w.treasury[w.player] = 50;
    expect(enact(w, 'big_exercises')).toBeNull();
  });
});

describe('E7 — loans', () => {
  it('brings cash for more debt and dearer interest', () => {
    const w = saudi();
    const c = w.player;
    w.debtToGdp[c] = 90;
    const [small, , large] = view(w).loanQuotes!;
    expect(small.available).toBe(true);
    expect(large.interestPct).toBeGreaterThan(small.interestPct);
    const interest = interestCost(w, c);
    const budget = computeBudget(w, c);
    const cash = w.treasury[c];
    expect(send(w, { type: 'takeLoan', amountB: large.amountB })).toBeNull();
    expect(w.treasury[c]).toBeCloseTo(cash + large.amountB, 1);
    expect(w.debtToGdp[c]).toBeCloseTo(100, 0);
    expect(interestCost(w, c)).toBeGreaterThan(interest);
    expect(computeBudget(w, c)).toBeLessThan(budget);
    expect(view(w).loanDebtB).toBeCloseTo(large.amountB, 2);
  });

  it('gives nothing for free: a loan paid back at once leaves the books as they were', () => {
    const w = saudi();
    const c = w.player;
    const before = [w.treasury[c], w.debtToGdp[c]];
    expect(send(w, { type: 'takeLoan', amountB: 5 })).toBeNull();
    expect(send(w, { type: 'repayLoan', amountB: 999 })).toBeNull();
    expect(w.treasury[c]).toBeCloseTo(before[0], 2);
    expect(w.debtToGdp[c]).toBeCloseTo(before[1], 6);
    expect(loanDebtB(w, c)).toBe(0);
    expect(send(w, { type: 'repayLoan', amountB: 1 })).toContain('لا توجد قروض');
  });

  it('is refused at the credit limit, over the largest size and for nonsense', () => {
    const w = saudi();
    const c = w.player;
    for (const amountB of [NaN, -5, 0, Infinity]) expect(send(w, { type: 'takeLoan', amountB })).toMatch(/[\u0600-\u06ff]/);
    expect(send(w, { type: 'takeLoan', amountB: w.gdpBillions[c] })).toContain('أكبر قرض');
    for (let i = 0; i < 3; i++) expect(send(w, { type: 'takeLoan', amountB: w.gdpBillions[c] * 0.0999 })).toBeNull();
    expect(send(w, { type: 'takeLoan', amountB: w.gdpBillions[c] * 0.05 })).toContain('حد القروض');
    w.loans = {};
    w.debtToGdp[c] = 158;
    expect(send(w, { type: 'takeLoan', amountB: w.gdpBillions[c] * 0.05 })).toContain('الأسواق ترفض');
    expect(view(w).loanQuotes!.every((q) => !q.available && q.reasonAr)).toBe(true);
  });
});

describe('E7 — saves and the AI', () => {
  it('goes on after save and load', () => {
    const w = saudi();
    enact(w, 'hajj_season');
    enact(w, 'tax_collection');
    send(w, { type: 'takeLoan', amountB: 4 });
    runDays(w, 10);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    runDays(w, 60);
    runDays(loaded, 60);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    expect(treeValue(loaded, loaded.player, 'taxIncome')).toBeGreaterThanOrEqual(5);
  });

  it('opens an old save without decisions or loans', () => {
    const old = JSON.parse(JSON.stringify(exportWorldState(saudi()))) as Record<string, unknown>;
    old.version = 42;
    for (const key of ['govDecisions', 'govReadyDay', 'loans']) delete old[key];
    const w = importWorldState(old as never);
    expect([w.govDecisions, w.govReadyDay, w.loans]).toEqual([[], {}, {}]);
  });

  it('is used by the AI for its most urgent need', () => {
    const w = saudi();
    const c = w.index.TUR;
    Object.assign(w.politicalPower, { [c]: 200 });
    w.inflation[c] = 30;
    w.stability[c] = 60;
    w.debtToGdp[c] = 50;
    w.treasury[c] = 0;
    aiGovernment(w, c, false);
    expect(w.govDecisions).toEqual([{ country: c, id: 'raise_rates', endsDay: w.day + 30 }]);
    expect(loanDebtB(w, c)).toBeGreaterThan(0);
    w.treasury[c] = w.gdpBillions[c];
    aiGovernment(w, c, false);
    expect(loanDebtB(w, c)).toBe(0);
  });
});
