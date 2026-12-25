import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { buildVictoryProgress } from '../engineViews';
import { createWorld, stepDay, exportWorldState, hashWorld, importWorldState, runDays } from '../index';
import { makeSubject } from '../subjects';
import { heldPath, holdDaysRequired, measureVictory, monthlyVictoryHoldTick, sampleVictoryNumbers, victoryConditions } from '../victory';
import { VICTORY } from '../victoryRules';
import type { WorldState } from '../types';

const c = (id: string) => COUNTRY_INDEX_BY_ID[id];

function world(player: string): WorldState {
  const w = createWorld(20261225);
  w.player = c(player);
  return w;
}

/** Saudi Arabia with double its share of the world, no debt trouble and a calm street. */
function leap(w: WorldState): void {
  w.gdpBillions[w.player] = w.initialGdp[w.player] * 2.5;
  w.debtToGdp[w.player] = 30;
  w.stability[w.player] = 80;
}

/** One month of the victory clock, with the leap in place unless `broken`. */
function month(w: WorldState, broken = false): void {
  for (let week = 0; week < 4; week++) {
    leap(w);
    if (broken) w.stability[w.player] = 40;
    sampleVictoryNumbers(w);
  }
  w.day += 30;
  monthlyVictoryHoldTick(w);
}

const news = (w: WorldState) => [w.activeNewspaper, ...w.newspaperQueue].map((n) => n?.headlineAr ?? '').join('|');

describe('E10 — victory needs a real leap', () => {
  it('knows who already met a path in 2000: only the USA, China and Russia', () => {
    const w = createWorld(1);
    expect(w.ids.filter((_, i) => w.victoryStart[i].metAny)).toHaveLength(3);
    for (const id of ['USA', 'CHN', 'RUS']) expect(holdDaysRequired(w, c(id))).toBe(VICTORY.holdDaysStrong);
    expect(holdDaysRequired(w, c('SAU'))).toBe(VICTORY.holdDays);
  });

  it('asks for a jump over 2000 on every path', () => {
    const w = world('USA');
    const usa = victoryConditions(w, c('USA'), measureVictory(w, c('USA')));
    // 6 points over a 30.7% share, not 1.5 times it.
    expect(usa.economic[0].target).toBeCloseTo(36.7, 1);
    expect(usa.bloc[0].target).toBe(w.victoryStart[c('USA')].members + 3);
    // It wins its second passage by itself, so its security path needs a larger army and one more sea zone too.
    expect(usa.military).toHaveLength(5);
    const chn = victoryConditions(w, c('CHN'), measureVictory(w, c('CHN')));
    // Its share doubles by itself in 20 years: the leap has to be more than that.
    expect(chn.economic[0].target / chn.economic[0].value2000!).toBeGreaterThan(2.4);
    expect(chn.military).toHaveLength(5);
    expect(chn.military.every((x) => x.met)).toBe(false);
    expect(buildVictoryProgress(w).every((p) => p.daysRequired === VICTORY.holdDaysStrong)).toBe(true);
  });

  it('gives an idle USA nothing after the first five years', () => {
    const w = world('USA');
    for (let d = 0; d < VICTORY.minDay + 90; d++) stepDay(w);
    expect(w.victory.outcome).toBe('ongoing');
    expect(w.victoryHold.days.military).toBe(0);
  });

  it('gives the victory to a leap held for a year, and not before the first five years', () => {
    const w = world('SAU');
    month(w);
    expect(news(w)).toContain('بدأ العد نحو النصر');
    for (let i = 0; i < 13; i++) month(w);
    expect(news(w)).toContain('نصف الطريق');
    expect(w.victoryHold.days.economic).toBeGreaterThanOrEqual(365);
    expect(heldPath(w)).toBe('none');
    w.day = VICTORY.minDay;
    expect(heldPath(w)).toBe('economic');
  });

  it('starts the count again after a failed month, and forgives one bad week', () => {
    const w = world('SAU');
    for (let i = 0; i < 5; i++) month(w);
    for (let week = 0; week < 4; week++) {
      leap(w);
      if (week === 2) w.stability[w.player] = 62;
      sampleVictoryNumbers(w);
    }
    w.day += 30;
    monthlyVictoryHoldTick(w);
    expect(w.victoryHold.days.economic).toBe(180);
    month(w, true);
    expect(w.victoryHold.days.economic).toBe(0);
    expect(news(w)).toContain('انقطع طريق النصر');
  });

  it('keeps the hold through a save in the middle of a month', () => {
    const w = world('SAU');
    for (let i = 0; i < 4; i++) month(w);
    runDays(w, 17);
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(copy.victoryHold).toEqual(w.victoryHold);
    expect(copy.victoryStart).toEqual(w.victoryStart);
    runDays(w, 40);
    runDays(copy, 40);
    expect(hashWorld(copy)).toBe(hashWorld(w));
  });

  it('loads a save from before the holds existed', () => {
    const w = world('SAU');
    const old = JSON.parse(JSON.stringify(exportWorldState(w)));
    delete old.victoryStart;
    delete old.victoryHold;
    const copy = importWorldState(old);
    expect(copy.victoryStart).toHaveLength(w.n);
    runDays(copy, 35);
  });

  it('gives a subject no victory', () => {
    const w = world('SAU');
    w.day = VICTORY.minDay + 30;
    w.victoryHold.days.economic = 400;
    makeSubject(w, c('SAU'), c('USA'));
    runDays(w, 31);
    expect(w.victory.outcome).toBe('ongoing');
  });
});
