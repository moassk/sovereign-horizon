import { describe, expect, it } from 'vitest';
import { endWar, startWar } from '../actions';
import { monthlyOldQuarrelsTick } from '../ai/warSense';
import { createDiffTracker, createWorld, exportWorldState, hashWorld, importWorldState, resolveNewspaperChoice, runDays, stepDay } from '../index';
import { adjustWorldTension } from '../util';
import { TENSION, withTensionSource } from '../worldTension';

/** A Saudi campaign with a war on Yemen from summer 2000 to spring 2001; every question gets its first answer. */
function saudiCampaign(seed: number, untilDay: number, onMonth: (day: number, tension: number, wars: number) => void) {
  const w = createWorld(seed);
  w.player = w.index['SAU'];
  while (w.day < untilDay) {
    if (w.day === 200) startWar(w, w.player, w.index['YEM'], [], 0.8);
    if (w.day === 440) for (const x of w.wars.filter((y) => y.attacker === w.player)) endWar(w, x, 'peace');
    stepDay(w);
    if (w.activeNewspaper) resolveNewspaperChoice(w, w.player, w.activeNewspaper.id, w.activeNewspaper.choices[0].id);
    if (w.day % 30 === 0) onMonth(w.day, w.worldTension, w.wars.length);
  }
  return w;
}

describe('world tension in peace', () => {
  it('stays low between the war on Yemen and the war on Iraq', () => {
    for (const seed of [1, 7]) {
      const peace: number[] = [];
      saudiCampaign(seed, 1170, (day, tension, wars) => {
        if (day > 700 && wars === 0) peace.push(tension);
      });
      expect(peace.length).toBeGreaterThan(12);
      // The same campaign reached 54 to 90 before.
      expect(Math.max(...peace), `seed ${seed}`).toBeLessThan(30);
    }
  }, 60_000);

  it('falls clearly month after month from any height, whatever AI nations do', () => {
    const w = createWorld(7);
    w.player = w.index['SAU'];
    runDays(w, 480);
    expect(w.wars).toHaveLength(0);
    adjustWorldTension(w, 80 - w.worldTension, 'test');
    let before = w.worldTension;
    // May to July 2001: no dated event of the trees moves tension.
    for (let m = 0; m < 3; m++) {
      runDays(w, 30);
      expect(w.wars).toHaveLength(0);
      expect(w.worldTension).toBeLessThan(before - 4);
      before = w.worldTension;
    }
  }, 60_000);

  it('lets everyday friction add only a little in a month, but counts the orders of the player in full', () => {
    const w = createWorld(3);
    w.player = w.index['SAU'];
    const start = w.worldTension;
    for (let i = 0; i < 10; i++) adjustWorldTension(w, 3, 'opec_oil_cut', { actor: w.index['IRN'] });
    for (let i = 0; i < 10; i++) adjustWorldTension(w, 2, 'border_incident', { actor: w.index['IND'], target: w.index['PAK'] });
    expect(w.worldTension - start).toBeCloseTo(TENSION.routinePerMonthPeace);
    adjustWorldTension(w, 3, 'opec_oil_cut', { actor: w.player });
    expect(w.worldTension - start).toBeCloseTo(TENSION.routinePerMonthPeace + 3);
  });

  it('reports a border quarrel once, however often relations cross the line', () => {
    const w = createWorld(5);
    w.player = -1;
    const [ind, pak] = [w.index['IND'], w.index['PAK']];
    for (let i = 0; i < 6; i++) {
      w.relations[ind * w.n + pak] = w.relations[pak * w.n + ind] = -63.5;
      monthlyOldQuarrelsTick(w);
      w.day += 30;
    }
    expect(w.events.filter((e) => e.kind === 'border_incident')).toHaveLength(1);
  });
});

describe('the causes of world tension', () => {
  it('gives the screen the latest causes with their points, newest first, through a save', () => {
    const w = createWorld(9);
    w.player = w.index['SAU'];
    startWar(w, w.player, w.index['YEM'], [], 0.8, true);
    w.day += 40;
    withTensionSource({ actor: w.index['USA'], textAr: 'حدث للاختبار' }, () => adjustWorldTension(w, 4, 'tree_event'));
    const causes = createDiffTracker().snapshot(w, w.player).tensionCauses;
    expect(causes[0]).toMatchObject({ amount: 4, textAr: 'حدث للاختبار', actor: w.index['USA'] });
    expect(causes[1]).toMatchObject({ reason: 'war_declared', textAr: 'إعلان حرب', actor: w.player, target: w.index['YEM'] });
    expect(causes[1].amount).toBeGreaterThan(5);
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(back.tensionLog).toEqual(w.tensionLog);
    expect(hashWorld(back)).toBe(hashWorld(w));
  });

  it('writes down every point: the causes add up to the tension', () => {
    const w = createWorld(11);
    w.player = w.index['SAU'];
    let sum = w.worldTension;
    let seen = 0;
    for (let d = 0; d < 700; d++) {
      const known = w.tensionLog.map((e) => ({ ...e }));
      stepDay(w);
      const total = (list: { amount: number }[]) => list.reduce((s, e) => s + e.amount, 0);
      // The log is cut at its length: compare only while nothing has fallen off.
      if (w.tensionLog.length >= known.length && w.tensionLog[0]?.day === known[0]?.day) sum += total(w.tensionLog) - total(known);
      else if (known.length === 0) sum += total(w.tensionLog);
      else break;
      seen = d;
      expect(w.worldTension).toBeCloseTo(sum, 0);
      expect(w.tension).toBe(w.worldTension);
    }
    expect(seen).toBeGreaterThan(300);
  }, 60_000);
});
