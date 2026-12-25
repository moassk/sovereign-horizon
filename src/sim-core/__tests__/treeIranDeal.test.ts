import { describe, expect, it } from 'vitest';
import { createWorld, exportWorldState, hashWorld, importWorldState } from '../index';
import { resolveNewspaperChoice } from '../pulse';
import { treeEventsDailyTick } from '../systems/treeEvents';
import { isoDate } from '../systems/treeRules';
import { rel } from '../util';

const dayOf = (iso: string) => {
  let day = 0;
  while (isoDate(day) < iso) day++;
  return day;
};

/** The eve of 2018-05-08 with every earlier event behind it and Iran in the deal. */
function eve(player: string | null, usaDecision = 'usa_iran_deal') {
  const w = createWorld(20261225);
  w.player = player ? w.index[player] : -1;
  w.day = dayOf('2018-05-07');
  treeEventsDailyTick(w);
  w.activeNewspaper = null;
  w.newspaperQueue = [];
  const [usa, irn] = [w.index['USA'], w.index['IRN']];
  w.completedFocuses[irn].push('irn_deal');
  w.completedFocuses[usa].push(usaDecision);
  w.relations[usa * w.n + irn] = w.relations[irn * w.n + usa] = 0;
  w.worldTension = w.tension = 20;
  w.day++;
  return { w, usa, irn };
}

function answer(w: ReturnType<typeof eve>['w'], option: number) {
  const news = w.activeNewspaper!;
  expect(news.key).toBe('tree:usa_ev_jcpoa');
  expect(resolveNewspaperChoice(w, w.player, news.id, `tree:usa_ev_jcpoa:${option}`)).toBe(true);
}

const growthHits = (w: ReturnType<typeof eve>['w'], irn: number) =>
  w.treeState.mods.filter((m) => m.nation === irn && m.effects.growth === -1).length;

describe('5F1.2 — one outcome for the Iran deal', () => {
  it('breaks it once when America leaves: relations and tension move once', () => {
    const { w, usa, irn } = eve('SAU');
    treeEventsDailyTick(w);
    expect(w.treeState.fired['usa_ev_jcpoa']).toBe(0);
    expect(w.treeState.fired['irn_ev_2018']).toBe(0);
    expect(growthHits(w, irn)).toBe(1);
    expect(rel(w, usa, irn)).toBe(-30);
    expect(w.worldTension).toBe(25);
  });

  it('keeps it when the American player stays', () => {
    const { w, usa, irn } = eve('USA');
    treeEventsDailyTick(w);
    expect(w.treeState.fired['irn_ev_2018']).toBeUndefined();
    answer(w, 1);
    treeEventsDailyTick(w);
    expect(w.treeState.fired['irn_ev_2018']).toBe(-1);
    expect(growthHits(w, irn)).toBe(0);
    expect(rel(w, usa, irn)).toBe(0);
  });

  it('breaks it the same day the American player leaves', () => {
    const { w, usa, irn } = eve('USA');
    treeEventsDailyTick(w);
    answer(w, 0);
    expect(w.treeState.fired['irn_ev_2018']).toBe(0);
    expect(growthHits(w, irn)).toBe(1);
    expect(rel(w, usa, irn)).toBe(-30);
    expect(w.worldTension).toBe(25);
  });

  it('still follows the answer after saving while the question is open', () => {
    const { w, usa, irn } = eve('USA');
    treeEventsDailyTick(w);
    const loaded = importWorldState(exportWorldState(w));
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    for (const world of [w, loaded]) {
      answer(world, 1);
      treeEventsDailyTick(world);
      expect(world.treeState.fired['irn_ev_2018']).toBe(-1);
      expect(growthHits(world, irn)).toBe(0);
      expect(rel(world, usa, irn)).toBe(0);
    }
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });

  it('cannot be left by a player who never made it', () => {
    const { w, irn } = eve('USA', 'usa_iran_press');
    treeEventsDailyTick(w);
    expect(w.treeState.fired['irn_ev_2018']).toBe(-1);
    expect(growthHits(w, irn)).toBe(0);
  });

  it('breaks as history did in a game with no player', () => {
    for (const decision of ['usa_iran_deal', 'usa_iran_press']) {
      const { w, irn } = eve(null, decision);
      treeEventsDailyTick(w);
      expect(w.treeState.fired['irn_ev_2018']).toBe(0);
      expect(growthHits(w, irn)).toBe(1);
    }
  });
});
