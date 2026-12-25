import { describe, expect, it } from 'vitest';
import {
  BIG_INTERVAL_DAYS,
  crisisCandidates,
  crisisViews,
  MAX_CRISES,
  monthlyCrisesTick,
  REPEAT_DAYS,
  startCrisis,
} from '../crises';
import { favorsOwed } from '../favors';
import { createWorld, runDays } from '../index';
import { hashWorld } from '../hash';
import { resolveNewspaperChoice } from '../pulse';
import { exportWorldState, importWorldState } from '../serialize';
import type { WorldState } from '../types';

const setup = (player = 'SAU') => {
  const w = createWorld(20261227);
  w.player = w.index[player];
  return { w, sau: w.index['SAU'], yem: w.index['YEM'], irq: w.index['IRQ'], jor: w.index['JOR'], egy: w.index['EGY'] };
};

/** A world where nobody has a reason for a crisis. */
const calm = (w: WorldState) => {
  w.stability.fill(95);
  w.debtToGdp.fill(20);
  w.inflation.fill(3);
  w.tension = w.worldTension = 10;
};

const months = (w: WorldState, n: number) => {
  for (let m = 0; m < n; m++) {
    w.day += 30;
    monthlyCrisesTick(w);
    // The player answers what is asked.
    while (w.activeNewspaper) resolveNewspaperChoice(w, w.player, w.activeNewspaper.id, w.activeNewspaper.choices[0].id);
  }
};

describe('P5.20 — crises start from conditions', () => {
  it('none in a calm world, however long it waits', () => {
    const { w } = setup();
    calm(w);
    months(w, 120);
    expect(w.crises.nextId).toBe(1);
  });

  it('a poor state losing control gets an armed revolt; the same state in order does not', () => {
    const { w, yem } = setup();
    calm(w);
    w.stability[yem] = 40;
    expect(crisisCandidates(w, 'big')).toContainEqual(expect.objectContaining({ kind: 'insurgency', country: yem }));
    w.stability[yem] = 90;
    expect(crisisCandidates(w, 'big')).toEqual([]);
    w.stability[yem] = 40;
    months(w, 24);
    expect(w.events.some((e) => e.kind === 'crisis_started' && e.countryIndex === yem)).toBe(true);
  });

  it('debt, a new ruler and a tense border each bring their own', () => {
    const { w, jor, egy, irq } = setup();
    calm(w);
    w.debtToGdp[jor] = 140;
    w.budgetBalance[jor] = -5;
    expect(crisisCandidates(w, 'big').map((x) => [x.kind, x.country])).toEqual([['debt', jor]]);

    calm(w);
    w.stability[egy] = 60;
    w.crises.newRulerDay[egy] = w.day;
    expect(crisisCandidates(w, 'big').map((x) => [x.kind, x.country])).toEqual([['succession', egy]]);

    calm(w);
    w.crises.newRulerDay = {};
    w.tension = w.worldTension = 60;
    expect(crisisCandidates(w, 'big').some((x) => x.kind === 'border' && x.country === irq)).toBe(true);
  });

  it('the terror risk of a decision raises or lowers the chance of an attack', () => {
    const { w, sau, yem } = setup();
    calm(w);
    startCrisis(w, 'insurgency', yem);
    const attack = () => crisisCandidates(w, 'small').find((x) => x.kind === 'terror' && x.country === sau)?.pressure ?? 0;
    const before = attack();
    expect(before).toBeGreaterThan(0);
    w.treeState.mods.push({ nation: sau, effects: { terrorRisk: -50 }, from: 0, until: -1, started: true });
    expect(attack()).toBeCloseTo(before / 2, 6);
    w.treeState.mods.push({ nation: sau, effects: { terrorRisk: 80 }, from: 0, until: -1, started: true });
    expect(attack()).toBeCloseTo(before * 1.3, 6);
  });

  it('troubles far from the player are not brought to it', () => {
    const { w } = setup();
    calm(w);
    w.stability[w.index['COL']] = 5;
    expect(crisisCandidates(w, 'big')).toEqual([]);
  });

  it('never starts a war, never passes three at once, keeps its distance and does not repeat', () => {
    const { w } = setup();
    const starts: { key: string; day: number }[] = [];
    for (let m = 0; m < 240; m++) {
      w.stability.fill(20);
      w.debtToGdp.fill(150);
      w.tension = w.worldTension = 90;
      const [before, wars] = [w.crises.nextId, w.wars.length];
      months(w, 1);
      expect(w.wars.length).toBe(wars);
      expect(w.crises.running.length).toBeLessThanOrEqual(MAX_CRISES);
      for (const x of w.crises.running) if (x.id >= before) starts.push({ key: `${x.kind}:${x.country}`, day: w.day });
    }
    expect(starts.length).toBeGreaterThan(20);
    const big = starts.filter((x) => !/^(terror|refugees)/.test(x.key));
    big.slice(1).forEach((x, i) => expect(x.day - big[i].day).toBeGreaterThanOrEqual(BIG_INTERVAL_DAYS));
    for (const [i, x] of starts.entries()) {
      const again = starts.slice(i + 1).find((y) => y.key === x.key);
      if (again) expect(again.day - x.day).toBeGreaterThanOrEqual(REPEAT_DAYS);
    }
  });
});

describe('P5.20 — decisions and consequences', () => {
  it('a big crisis next door asks; helping costs money, earns a favor and halves it', () => {
    const { w, sau, yem } = setup();
    w.treasury[sau] = 50;
    const crisis = startCrisis(w, 'insurgency', yem)!;
    const news = w.activeNewspaper!;
    expect(news.choices).toHaveLength(3);
    const share = crisis.share;
    const relation = w.relations[sau * w.n + yem];
    resolveNewspaperChoice(w, sau, news.id, news.choices[0].id);
    expect(w.treasury[sau]).toBeLessThan(50);
    expect(w.relations[sau * w.n + yem]).toBeGreaterThan(relation);
    expect(favorsOwed(w, sau, yem)).toBe(1);
    expect(crisis.share).toBeCloseTo(share / 2, 6);
  });

  it('a crisis at home offers the ruler its own choices, and each has a price', () => {
    for (const pick of [0, 1]) {
      const { w, sau } = setup();
      startCrisis(w, 'unrest', sau);
      const before = [w.stability[sau], w.debtToGdp[sau], w.corruption[sau]];
      const news = w.activeNewspaper!;
      expect(news.choices).toHaveLength(2);
      resolveNewspaperChoice(w, sau, news.id, news.choices[pick].id);
      expect(w.stability[sau]).toBeGreaterThan(before[0]);
      expect(pick === 0 ? w.debtToGdp[sau] > before[1] : w.corruption[sau] > before[2]).toBe(true);
    }
  });

  it('hurts its country every month, then ends', () => {
    const { w, sau, yem } = setup();
    calm(w);
    startCrisis(w, 'insurgency', yem);
    const before = w.stability[yem];
    months(w, 3);
    expect(w.stability[yem]).toBeLessThan(before);
    months(w, 4);
    expect(crisisViews(w)).toEqual([expect.objectContaining({ countryIndex: yem, running: false })]);
    expect(w.player).toBe(sau);
  });

  it('weakens a state but never brings it down by itself', () => {
    const { w, yem } = setup();
    calm(w);
    w.stability[yem] = 26;
    startCrisis(w, 'insurgency', yem)!.share = 1;
    w.day += 30;
    monthlyCrisesTick(w);
    expect(w.stability[yem]).toBe(25);
    w.stability[yem] = 12;
    w.day += 30;
    monthlyCrisesTick(w);
    expect(w.stability[yem]).toBe(12);
  });

  it('a small one is news only', () => {
    const { w, jor } = setup();
    startCrisis(w, 'refugees', jor);
    expect(w.activeNewspaper!.choices).toHaveLength(1);
  });

  it('survives a save in the middle, question and all, and goes on the same', () => {
    const { w, yem, sau } = setup();
    startCrisis(w, 'insurgency', yem);
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(back.crises).toEqual(w.crises);
    for (const x of [w, back]) {
      resolveNewspaperChoice(x, sau, x.activeNewspaper!.id, x.activeNewspaper!.choices[1].id);
      runDays(x, 120);
    }
    expect(hashWorld(back)).toBe(hashWorld(w));
  });
});
