import { describe, expect, it } from 'vitest';
import { createDiffTracker, createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { deployTrainedDivision } from '../divisions';
import { computeCashflow, computeForceUpkeep, interestCost } from '../economy';
import { moneyLevel, moneyReadiness } from '../moneyTrouble';
import { createResourceTrade, getResourceTradeQuote, importDemand } from '../strategicResources';
import { addEquipment } from '../equipment';
import type { WorldState } from '../types';

function saudi(seed = 801): { w: WorldState; sau: number } {
  const w = createWorld(seed);
  const sau = w.index.SAU;
  w.player = sau;
  return { w, sau };
}

/** Sells 8 units of oil to anyone who will sign, `times` times. */
function sellOil(w: WorldState, seller: number, times: number): number[] {
  const prices: number[] = [];
  for (let buyer = 0; buyer < w.n && prices.length < times; buyer++) {
    if (buyer === seller) continue;
    w.treasury[buyer] = Math.max(w.treasury[buyer], 50);
    const deal = createResourceTrade(w, buyer, seller, 'oil', 8);
    if (deal) prices.push(deal.monthlyCostBillions);
  }
  return prices;
}

describe('E8 — selling resources (trick C6)', () => {
  it('pays less for each new sale, and ten quick sales are no gold mine', () => {
    const { w, sau } = saudi();
    const before = computeCashflow(w, sau);
    const prices = sellOil(w, sau, 10);
    expect(prices).toHaveLength(10);
    for (let i = 1; i < prices.length; i++) expect(prices[i]).toBeLessThan(prices[i - 1] + 1e-9);
    expect(prices[9]).toBeLessThan(prices[0] / 5);
    const total = prices.reduce((a, b) => a + b, 0);
    expect(total).toBeLessThan(before.income * 0.45);
  });

  it('gives nothing extra for splitting or signing again', () => {
    const { w, sau } = saudi();
    const usa = w.index.USA;
    w.treasury[usa] = 500;
    const [a, b] = [w.index.JPN, w.index.DEU];
    const one = getResourceTradeQuote(w, a, sau, 'oil', 16).monthlyCostBillions;
    const split = createResourceTrade(w, a, sau, 'oil', 8)!.monthlyCostBillions + createResourceTrade(w, b, sau, 'oil', 8)!.monthlyCostBillions;
    expect(split).toBeCloseTo(one, 1);
  });

  it('stops at what the buyer needs, with the reason', () => {
    const { w, sau } = saudi();
    const jpn = w.index.JPN;
    const need = importDemand(w, jpn, 0);
    expect(need).toBeGreaterThan(10);
    const quote = getResourceTradeQuote(w, jpn, sau, 'oil', need + 1);
    expect(quote.canCreate).toBe(false);
    expect(quote.reasonAr).toContain('لا يحتاج');
    expect(createResourceTrade(w, jpn, sau, 'oil', need)).not.toBeNull();
    expect(importDemand(w, jpn, 0)).toBe(0);
  });

  it('shows the contracts in the monthly balance, and pays them once', () => {
    const { w, sau } = saudi();
    const before = computeCashflow(w, sau);
    const total = sellOil(w, sau, 3).reduce((a, b) => a + b, 0);
    const after = computeCashflow(w, sau);
    expect(after.contractsNet).toBeCloseTo(total, 1);
    expect(after.net - before.net).toBeCloseTo(total, 1);
    // Over a settlement and a month boundary the treasury moves by about the balance shown.
    const cash = w.treasury[sau];
    runDays(w, 31);
    expect(w.treasury[sau] - cash).toBeLessThan(after.net * 1.6 + 0.3);
  });
});

describe('E8 — the tax day (trick H6)', () => {
  const yearWith = (rateOn: (day: number) => number) => {
    const { w, sau } = saudi(802);
    const start = w.treasury[sau];
    for (let d = 0; d < 330; d++) {
      w.taxLevel[sau] = rateOn(w.day);
      w.stability[sau] = 70;
      stepDay(w);
    }
    return w.treasury[sau] - start;
  };

  it('brings one day of a tax raised for one day', () => {
    const honest = yearWith(() => 20);
    const trick = yearWith((day) => ((day + 1) % 30 === 0 ? 45 : 20));
    const always = yearWith(() => 45);
    expect(always - honest).toBeGreaterThan(5);
    expect(trick - honest).toBeLessThan((always - honest) * 0.08);
  });
});

describe('E8 — upkeep of the forces', () => {
  it('lets every nation pay for the army it starts with', () => {
    const { w } = saudi();
    for (let c = 0; c < w.n; c++) {
      const u = computeForceUpkeep(w, c);
      expect(u.extraB, w.ids[c]).toBe(0);
      if (w.divisions[c].length > 0) expect(u.divisionsB, w.ids[c]).toBeGreaterThan(0);
    }
  });

  it('charges the treasury for an army far beyond the budget', () => {
    const { w, sau } = saudi();
    const before = computeCashflow(w, sau);
    for (let i = 0; i < 170; i++) deployTrainedDivision(w, sau, 'infantry_div', `فرقة ${i}`);
    addEquipment(w, sau, 'fighters', 500);
    const u = computeForceUpkeep(w, sau);
    const after = computeCashflow(w, sau);
    expect(u.extraB).toBeGreaterThan(before.income * 0.4);
    expect(after.net).toBeLessThan(0);
    expect(after.upkeepExtra).toBeCloseTo(u.extraB, 1);
    expect(u.totalB).toBeCloseTo(u.divisionsB + u.shipsB + u.aircraftB, 3);
  });

  it('counts ships and aircraft too', () => {
    const { w, sau } = saudi();
    const before = computeForceUpkeep(w, sau);
    addEquipment(w, sau, 'warships', 40);
    addEquipment(w, sau, 'casBombers', 400);
    const after = computeForceUpkeep(w, sau);
    expect(after.shipsB).toBeGreaterThan(before.shipsB);
    expect(after.aircraftB).toBeGreaterThan(before.aircraftB);
  });
});

describe('E8 — the steps of a bankruptcy', () => {
  it('warns, then makes credit dearer, then weakens the army and calm', () => {
    const { w, sau } = saudi();
    const gdp = w.gdpBillions[sau];
    const interest = [0.01, 0.04, 0.1].map((share, i) => {
      w.treasury[sau] = -gdp * share;
      expect(moneyLevel(w, sau)).toBe(i + 1);
      return interestCost(w, sau);
    });
    expect(interest[1]).toBeGreaterThan(interest[0]);
    expect(interest[2]).toBeGreaterThan(interest[1]);
    expect(moneyReadiness(w, sau)).toBeLessThan(1);
    const view = createDiffTracker().snapshot(w, sau).playerDetail!.moneyTrouble!;
    expect(view).toMatchObject({ level: 3 });
    expect(view.effectAr).toContain('الاستقرار');
    w.treasury[sau] = 1;
    expect(moneyLevel(w, sau)).toBe(0);
    expect(moneyReadiness(w, sau)).toBe(1);
  });

  it('tells the player once at each step', () => {
    const { w, sau } = saudi();
    const notices = () => [w.activeNewspaper, ...w.newspaperQueue].filter((n) => n?.key?.startsWith('money_')).length;
    w.treasury[sau] = -1;
    runDays(w, 3);
    expect(notices()).toBe(1);
    w.treasury[sau] = -w.gdpBillions[sau] * 0.1;
    runDays(w, 3);
    expect(notices()).toBe(2);
  });

  it('has no hard stop at -500', () => {
    const { w } = saudi();
    const usa = w.index.USA;
    w.player = usa;
    w.treasury[usa] = -800;
    w.taxLevel[usa] = 5;
    runDays(w, 31);
    expect(w.treasury[usa]).toBeLessThan(-800);
  });
});

describe('E8 — a normal Saudi campaign and saves', () => {
  it('stays positive but tight for two years', () => {
    const { w, sau } = saudi(803);
    const start = w.treasury[sau];
    for (let d = 0; d < 730; d++) {
      stepDay(w);
      expect(w.treasury[sau]).toBeGreaterThan(-0.02 * w.gdpBillions[sau]);
    }
    expect(w.treasury[sau]).toBeLessThan(start + w.gdpBillions[sau] * 0.35);
  });

  it('goes on after save and load in the middle of a month, and opens older saves', () => {
    const { w } = saudi(804);
    runDays(w, 44);
    const data = JSON.parse(JSON.stringify(exportWorldState(w)));
    const loaded = importWorldState(data);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    runDays(w, 40);
    runDays(loaded, 40);
    expect(hashWorld(loaded)).toBe(hashWorld(w));

    const old = JSON.parse(JSON.stringify(exportWorldState(w)));
    old.version = 42;
    for (const key of ['upkeepWage', 'cashAccrual', 'moneyWarned', 'loans', 'govDecisions', 'govReadyDay']) delete old[key];
    const opened = importWorldState(old);
    expect(opened.upkeepWage).toHaveLength(opened.n);
    runDays(opened, 31);
    expect(Number.isFinite(opened.treasury[opened.player])).toBe(true);
  });
});
