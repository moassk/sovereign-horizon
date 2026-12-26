/** Session G1: what the full review of 2026-12-25 found. */
import { describe, expect, it } from 'vitest';
import { CIVILIAN_FACTORY_GDP_B, FACTORIES_PER_PROJECT, BUILDING_DEFS, getBuildingCount, queueBuilding } from '../construction';
import { computeCashflow, creditLimitPct, debtBurden, settleMonthlyTreasuryTick } from '../economy';
import { createWorld, exportWorldState, hashWorld, importWorldState, runDays, startWar, stepDay } from '../index';
import { aiReviewTies, aiWantsAlliance, commonDanger, MAX_AI_ALLIANCES } from '../ai/alliances';
import { addEquipment } from '../equipment';
import { deployFleet } from '../naval';
import { rivalryDepth } from '../rivalry';
import { closedSea } from '../seaTransport';
import { moneyLevel } from '../moneyTrouble';
import { subjectRelation } from '../subjects';
import { countAlliances, sanctionsWeightOn } from '../util';
import type { WorldState } from '../types';

const world = (player: string, seed = 7): WorldState => {
  const w = createWorld(seed);
  w.player = w.index[player];
  return w;
};

describe('G1 — money is counted once', () => {
  it('puts a surplus into the treasury and leaves the debt to repayment and growth', () => {
    const settle = (balance: number) => {
      const w = world('SAU');
      const c = w.player;
      w.debtRepayment[c] = 0;
      w.baseSpending[c] -= balance;
      const [cash, debt] = [w.treasury[c], w.debtToGdp[c]];
      runDays(w, 29);
      settleMonthlyTreasuryTick(w);
      return { cash: w.treasury[c] - cash, debt: w.debtToGdp[c] - debt };
    };
    const [plain, rich] = [settle(0), settle(10)];
    expect(rich.cash).toBeGreaterThan(plain.cash + 1);
    // Ten points of GDP a year more would have been most of a point of debt in a month.
    expect(Math.abs(rich.debt - plain.debt)).toBeLessThan(0.15);
  });

  it('turns the missing money of an empty treasury into debt, once', () => {
    const w = world('DEU');
    const c = w.player;
    w.treasury[c] = 0;
    w.baseSpending[c] += 6;
    const net = computeCashflow(w, c).net;
    const debt = w.debtToGdp[c];
    settleMonthlyTreasuryTick(w);
    expect(net).toBeLessThan(0);
    expect(w.treasury[c]).toBe(0);
    expect(w.debtToGdp[c] - debt).toBeCloseTo((-net / w.gdpBillions[c]) * 100, 3);
    expect(moneyLevel(w, c)).toBe(1);
  });

  it('keeps piling arrears on a nation nobody lends to', () => {
    const w = world('EGY');
    const c = w.player;
    w.debtToGdp[c] = creditLimitPct(w, c) + 5;
    w.treasury[c] = 0;
    w.baseSpending[c] += 10;
    const debt = w.debtToGdp[c];
    settleMonthlyTreasuryTick(w);
    expect(w.debtToGdp[c]).toBeGreaterThan(debt);
  });

  it('counts the small change of the smallest nations', () => {
    const w = world('SAU');
    const c = w.index['BTN'];
    const cf = computeCashflow(w, c);
    expect(cf.expenses).toBeGreaterThan(0);
    expect(Math.abs(cf.net)).toBeLessThan(cf.income * 0.3);
    expect(w.treasury[c]).toBeLessThan(w.gdpBillions[c] * 0.4);
  });

  it('lets a rich nation carry more debt than a poor one', () => {
    const w = world('JPN');
    expect(debtBurden(w, w.index['JPN'])).toBeLessThan(w.debtToGdp[w.index['JPN']] * 0.7);
    expect(debtBurden(w, w.index['IRQ'])).toBe(w.debtToGdp[w.index['IRQ']]);
    expect(creditLimitPct(w, w.index['JPN'])).toBeGreaterThan(240);
    expect(creditLimitPct(w, w.index['EGY'])).toBe(160);
  });

  it.each(['USA', 'JPN', 'DEU', 'GBR'])('does not ruin %s when its player changes nothing for eight years', (id) => {
    const w = world(id);
    const c = w.player;
    const [gdp, debt] = [w.gdpBillions[c], w.debtToGdp[c]];
    runDays(w, 365 * 8);
    expect(w.victory.outcome).toBe('ongoing');
    expect(w.stability[c]).toBeGreaterThan(35);
    expect(w.gdpBillions[c]).toBeGreaterThan(gdp * 0.92);
    expect(w.debtToGdp[c]).toBeLessThan(debt + 45);
  }, 60_000);
});

describe('G1 — sanctions weigh as much as the economy behind them', () => {
  it('hurts Iran in full and America hardly at all', () => {
    const w = createWorld(3);
    const [usa, irn] = [w.index['USA'], w.index['IRN']];
    w.sanctions.fill(0);
    w.sanctions[usa * w.n + irn] = 1;
    w.sanctions[irn * w.n + usa] = 1;
    expect(sanctionsWeightOn(w, irn)).toBe(1);
    expect(sanctionsWeightOn(w, usa)).toBeLessThan(0.05);
  });

  it('is lifted by an AI once the quarrel is over, but not against an old enemy', () => {
    const w = world('SAU');
    const [deu, fra, usa, cub] = ['DEU', 'FRA', 'USA', 'CUB'].map((id) => w.index[id]);
    w.sanctions[deu * w.n + fra] = 1;
    aiReviewTies(w, deu);
    expect(w.sanctions[deu * w.n + fra]).toBe(0);
    aiReviewTies(w, usa);
    expect(w.sanctions[usa * w.n + cub]).toBe(1);
  });
});

describe('G1 — alliances need a reason', () => {
  it('refuses old rivals, friends of rivals, and friends without a common danger', () => {
    const w = world('SAU');
    const like = (a: string, b: string) => {
      w.relations[w.index[a] * w.n + w.index[b]] = w.relations[w.index[b] * w.n + w.index[a]] = 90;
      return aiWantsAlliance(w, w.index[a], w.index[b]);
    };
    expect(like('USA', 'RUS')).toBe(false);
    expect(like('GRC', 'TUR')).toBe(false);
    expect(commonDanger(w, w.index['BRA'], w.index['ZAF'])).toBeNull();
    expect(like('BRA', 'ZAF')).toBe(false);
    // Iraq frightens Kuwait; Qatar has to feel it too.
    expect(commonDanger(w, w.index['KWT'], w.index['QAT'])).toBeNull();
    w.relations[w.index['IRQ'] * w.n + w.index['QAT']] = w.relations[w.index['QAT'] * w.n + w.index['IRQ']] = -80;
    expect(commonDanger(w, w.index['KWT'], w.index['QAT'])).toBe(w.index['IRQ']);
  });

  it('leaves the world with few alliances, none of them between rivals', () => {
    const w = createWorld(11);
    w.player = -1;
    runDays(w, 365 * 8);
    let pairs = 0;
    for (let a = 0; a < w.n; a++) {
      for (let b = a + 1; b < w.n; b++) {
        if (w.alliances[a * w.n + b] !== 1) continue;
        pairs++;
        if (w.puppets.some((p) => p.active && [p.puppetIndex, p.overlordIndex].includes(a) && [p.puppetIndex, p.overlordIndex].includes(b))) continue;
        expect(rivalryDepth(w, a, b), `${w.ids[a]}-${w.ids[b]}`).toBeLessThan(0.45);
      }
    }
    expect(pairs).toBeLessThan(60);
    expect(countAlliances(w, w.index['BRA'])).toBeLessThanOrEqual(MAX_AI_ALLIANCES[1]);
  }, 60_000);
});

describe('G1 — building takes months and pays', () => {
  it('raises GDP with a civilian factory, after months of work by one crew', () => {
    const w = world('SAU');
    const c = w.player;
    w.treasury[c] = 100;
    expect(queueBuilding(w, c, 'civilianFactory')).not.toBeNull();
    const [count, start] = [getBuildingCount(w, c, 'civilianFactory'), w.day];
    let before = w.gdpBillions[c];
    while (getBuildingCount(w, c, 'civilianFactory') === count && w.day < 400) {
      before = w.gdpBillions[c];
      stepDay(w);
    }
    expect(w.day - start).toBeGreaterThan(60);
    expect(w.day - start).toBeLessThan(180);
    expect(w.gdpBillions[c] - before).toBeGreaterThan(CIVILIAN_FACTORY_GDP_B * 0.9);
  });

  it('works on several projects at once, five factories on each', () => {
    const w = world('SAU');
    const c = w.player;
    w.treasury[c] = 100;
    for (let i = 0; i < 4; i++) queueBuilding(w, c, 'civilianFactory');
    stepDay(w);
    const working = w.buildQueue[c].filter((q) => q.progress > 0);
    expect(working.length).toBe(Math.ceil(getBuildingCount(w, c, 'civilianFactory') / FACTORIES_PER_PROJECT));
    expect(working[0].progress).toBeLessThan(BUILDING_DEFS.civilianFactory.buildCost / 30);
  });
});

describe('G1 — Iraq after 2003', () => {
  it('changes its regime instead of ending the campaign of a passive player', () => {
    const w = world('IRQ', 1);
    runDays(w, 365 * 6);
    expect(w.victory.outcome).toBe('ongoing');
    expect(w.treeState.flags).toContain('iraqRegimeFallen');
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    runDays(w, 40);
    runDays(copy, 40);
    expect(hashWorld(copy)).toBe(hashWorld(w));
  }, 60_000);

  it('still collapses in any other war', () => {
    const w = world('IRQ', 1);
    startWar(w, w.index['IRN'], w.player, [], 0.8, true);
    for (let i = 0; i < 200 && w.victory.outcome === 'ongoing'; i++) {
      w.stability[w.player] = 0;
      stepDay(w);
    }
    expect(w.victory.outcome).toBe('defeat');
    expect(subjectRelation(w, w.player)).toBeUndefined();
  });
});

it('G1 — speaks to a nation at war as a nation at war', () => {
  const w = world('SAU');
  startWar(w, w.player, w.index['YEM'], [], 0.8, true);
  const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('war_'))!;
  expect(news.choices).toHaveLength(2);
  expect(news.choices.map((c) => c.descAr).join()).not.toContain('الانجرار');
});

it('G1 — a lone raider closes no ocean to a great navy, a real fleet does', () => {
  const w = world('GBR');
  const irq = w.index['IRQ'];
  startWar(w, w.player, irq, [], 0.8, true);
  w.fleets = w.fleets.filter((f) => f.countryIndex === irq);
  const fleet = deployFleetAt(w, irq);
  expect(closedSea(w, w.player, 'GBR_coast', 'USA_east_coast')).toBeNull();
  fleet.warships = 60;
  expect(closedSea(w, w.player, 'GBR_coast', 'USA_east_coast')).toBe('atlantic');
});

function deployFleetAt(w: WorldState, c: number) {
  addEquipment(w, c, 'warships', 1);
  const fleet = deployFleet(w, c, 'atlantic', 1, 0, 'raidConvoys')!;
  return w.fleets.find((f) => f.id === fleet.id)!;
}
