import { describe, expect, it } from 'vitest';
import { proposePeace, startWar } from '../actions';
import { sharesDefenseBloc } from '../blocs';
import { createDiffTracker, createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { resolveNewspaperChoice } from '../pulse';
import { asHistory } from '../rivalry';
import type { WorldState } from '../types';
import { findWar, setWorldTension } from '../util';
import { dailyWorldWarTick, GREAT_POWERS, WORLD_WAR, worldWarSide } from '../worldWar';

function world(player = 'SAU', seed = 3401): WorldState {
  const w = createWorld(seed);
  w.player = w.index[player];
  return w;
}
/** Tension the nations made themselves, with nothing of history in it. */
function tense(w: WorldState, level: number): void {
  w.scriptedTension = 0;
  setWorldTension(w, level);
}
function edge(w: WorldState, days: number, level = 95): void {
  for (let i = 0; i < days; i++) {
    tense(w, level);
    dailyWorldWarTick(w);
  }
}
/** A world war between the USA and Russia. */
function atWar(player = 'SAU'): WorldState {
  const w = world(player);
  startWar(w, w.index.RUS, w.index.USA, [], 0.9, true);
  edge(w, WORLD_WAR.days);
  expect(w.worldWar.active).toBe(true);
  return w;
}

describe('F4 — what starts a world war', () => {
  it('needs both: 90 days above 85, and a direct war of two great powers', () => {
    const calm = world();
    startWar(calm, calm.index.RUS, calm.index.USA, [], 0.9, true);
    edge(calm, 400, 84);
    expect(calm.worldWar.active).toBe(false);

    const w = world();
    edge(w, 200);
    expect(w.worldWar.active).toBe(false);
    startWar(w, w.index.TUR, w.index.GRC, [], 0.9, true);
    edge(w, 1);
    expect(w.worldWar.active).toBe(false);
    startWar(w, w.index.CHN, w.index.IND, [], 0.9, true);
    edge(w, 1);
    expect(w.worldWar.active).toBe(true);
  });

  it('counts the days in a row', () => {
    const w = world();
    startWar(w, w.index.RUS, w.index.USA, [], 0.9, true);
    edge(w, WORLD_WAR.days - 1);
    edge(w, 1, 60);
    edge(w, WORLD_WAR.days - 1);
    expect(w.worldWar.active).toBe(false);
    edge(w, 1);
    expect(w.worldWar.active).toBe(true);
  });

  it('does not count historical events', () => {
    const w = world();
    const war = startWar(w, w.index.USA, w.index.RUS, [], 0.9, true)!;
    for (let i = 0; i < 200; i++) {
      w.scriptedTension = 0;
      setWorldTension(w, 10);
      asHistory(w, () => setWorldTension(w, 100));
      dailyWorldWarTick(w);
    }
    expect(w.worldWar.active).toBe(false);
    war.isHistorical = true;
    edge(w, 200);
    expect(w.worldWar.active).toBe(false);
  });
});

describe('F4 — the blocs', () => {
  it('draws most great and regional powers into two or three blocs, each on one side only', () => {
    const w = atWar();
    expect(w.worldWar.blocs.length).toBeGreaterThanOrEqual(2);
    expect(w.worldWar.blocs.length).toBeLessThanOrEqual(3);
    const members = w.worldWar.blocs.flatMap((b) => b.members);
    expect(new Set(members).size).toBe(members.length);
    const large = w.ids.filter((_, c) => w.aiTier[c] <= 2).length;
    expect(members.filter((c) => w.aiTier[c] <= 2).length).toBeGreaterThan(large * 0.6);
    const side = (id: string) => worldWarSide(w, w.index[id]);
    for (const id of ['GBR', 'FRA', 'DEU', 'JPN']) expect(side(id), id).toBe(side('USA'));
    expect(side('SYR')).not.toBe(side('ISR'));
    for (const id of GREAT_POWERS) expect(side(id), id).toBeGreaterThanOrEqual(0);
    // Nobody is allied across the line, or fights inside its own bloc because of it.
    for (const a of members) for (const b of members) if (worldWarSide(w, a) !== worldWarSide(w, b)) expect(w.alliances[a * w.n + b]).toBe(0);
  });

  it('makes members defend each other', () => {
    const w = atWar();
    const [ita, aut] = [w.index.ITA, w.index.AUT];
    expect(worldWarSide(w, aut)).toBe(-1);
    startWar(w, aut, ita, [], 0.7);
    const helpers = w.wars.filter((x) => x.attacker !== ita && x.defender === aut).map((x) => worldWarSide(w, x.attacker));
    expect(helpers.length).toBeGreaterThan(0);
    // The smaller members of NATO stand outside the blocs of the war and help Italy by treaty.
    expect(helpers).toContain(worldWarSide(w, ita));
    for (const s of helpers) expect([worldWarSide(w, ita), -1]).toContain(s);
    for (const x of w.wars.filter((y) => y.defender === aut && worldWarSide(w, y.attacker) < 0 && y.attacker !== ita)) {
      expect(sharesDefenseBloc(w, x.attacker, ita)).toBe(true);
    }
  });

  it('never enlists the player: the news asks', () => {
    const w = atWar('SAU');
    const sau = w.player;
    expect(worldWarSide(w, sau)).toBe(-1);
    const question = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.choices.some((x) => x.id === 'worldwar:neutral'))!;
    expect(question.needsDecision).toBe(true);
    expect(question.choices).toHaveLength(w.worldWar.blocs.length + 1);
    w.newspaperQueue = [];
    w.activeNewspaper = question;
    resolveNewspaperChoice(w, sau, question.id, question.choices[0].id);
    expect(worldWarSide(w, sau)).toBe(0);
    expect(createDiffTracker().snapshot(w, sau).worldWar).toMatchObject({ active: true, playerBloc: 0 });
  });

  it('is told as breaking news', () => {
    const w = atWar();
    const news = [w.activeNewspaper, ...w.newspaperQueue].map((n) => n?.headlineAr).join('|');
    expect(news).toContain('اندلعت حرب عالمية');
  });
});

describe('F4 — the end', () => {
  it('has no peace between AI blocs in the first year', () => {
    const w = atWar();
    w.warWeariness.fill(100);
    expect(proposePeace(w, w.index.RUS, w.index.USA)).toBe(false);
    w.day += WORLD_WAR.minDays;
    w.warWeariness.fill(100);
    proposePeace(w, w.index.RUS, w.index.USA);
    expect(findWar(w, w.index.RUS, w.index.USA)).toBeUndefined();
  });

  it('ends for everyone when the leaders stop, and does not come back soon', () => {
    const w = atWar();
    const leaders = w.worldWar.blocs.map((b) => b.leader);
    w.wars = w.wars.filter((x) => !(leaders.includes(x.attacker) && leaders.includes(x.defender)));
    dailyWorldWarTick(w);
    expect(w.worldWar.active).toBe(false);
    expect(w.wars).toHaveLength(0);
    expect(createDiffTracker().snapshot(w, w.player).worldWar.blocs).toEqual([]);
    startWar(w, w.index.CHN, w.index.IND, [], 0.9, true);
    edge(w, 200);
    expect(w.worldWar.active).toBe(false);
  });

  it('goes on the same after save and load', () => {
    const w = atWar();
    runDays(w, 20);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.worldWar).toEqual(w.worldWar);
    runDays(w, 40);
    runDays(loaded, 40);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });

  it('stays away from a quiet player', () => {
    const w = world('SAU', 3402);
    for (let d = 0; d < 5 * 365; d++) stepDay(w);
    expect(w.worldWar).toMatchObject({ active: false, startedDay: -1, tenseDays: 0 });
  }, 60_000);
});
