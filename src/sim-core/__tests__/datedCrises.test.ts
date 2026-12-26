/** Dated crises (N3.4): real dates, a decision by the same judgement as any war, and wars with a limited aim. */
import { describe, expect, it } from 'vitest';
import { DATED_CRISES } from '../../data/datedCrises';
import { assessWar } from '../ai/warRisk';
import { crisisAwake, dailyDatedCrisesTick, endLimitedWar } from '../datedCrises';
import { startWar } from '../actions';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, stepDay } from '../index';
import { rivalHeat } from '../rivalry';
import { getCountryStrategicZones, getZoneOwner } from '../theater';
import { isoDate } from '../systems/treeRules';
import type { WorldState } from '../types';
import { findWar } from '../util';

const dayOf = (date: string): number => {
  let d = 0;
  while (isoDate(d) < date) d++;
  return d;
};
/** A world standing on the day of a crisis, without having lived the years before. */
function on(id: string, player = -1, seed = 111): { w: WorldState; a: number; t: number; crisis: (typeof DATED_CRISES)[number] } {
  const crisis = DATED_CRISES.find((c) => c.id === id)!;
  const w = createWorld(seed);
  w.player = player;
  w.day = dayOf(crisis.date);
  return { w, a: w.index[crisis.attacker], t: w.index[crisis.target], crisis };
}

describe('dated crises', () => {
  it('are the four the user named, on their real dates', () => {
    expect(DATED_CRISES.map((c) => `${c.attacker}-${c.target} ${c.date.slice(0, 4)}`)).toEqual(['ETH-ERI 2000', 'IND-PAK 2001', 'ISR-LBN 2006', 'RUS-GEO 2008']);
  });

  it('wake up the old hostility between the two, and nobody else', () => {
    const { w, a, t } = on('eth_eri_2000');
    expect(rivalHeat(w, a, t)).toBe(0);
    dailyDatedCrisesTick(w);
    expect(w.datedCrises.open).toHaveLength(1);
    expect(crisisAwake(w, a, t)).toBeGreaterThan(0.2);
    expect(rivalHeat(w, a, t)).toBeGreaterThan(0.2);
    expect(rivalHeat(w, w.index.IND, w.index.PAK)).toBe(0);
    // It opens once.
    dailyDatedCrisesTick(w);
    expect(w.datedCrises.open).toHaveLength(1);
  });

  it('turn into war only when the usual judgement says so', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const { w, a, t } = on('eth_eri_2000', -1, seed);
      dailyDatedCrisesTick(w);
      for (let d = 0; d < 70 && w.datedCrises.open.length > 0; d++) {
        w.day++;
        const looks = w.day >= (w.datedCrises.open[0]?.nextDay ?? Infinity);
        const verdict = assessWar(w, a, t).go;
        dailyDatedCrisesTick(w);
        if (looks && w.datedCrises.open.length === 0) expect(Boolean(findWar(w, a, t))).toBe(verdict);
      }
      expect(w.datedCrises.open).toEqual([]);
    }
  });

  it('end in calm when the war would be a bad one', () => {
    const { w, a, t, crisis } = on('eth_eri_2000');
    // An army of its own on the other side.
    w.divisions[t] = Array.from({ length: 40 }, (_, i) => ({ ...w.divisions[t][0], id: 90_000 + i, strength: 100 }));
    dailyDatedCrisesTick(w);
    const before = w.relations[a * w.n + t];
    for (let d = 0; d <= crisis.days; d++) {
      w.day++;
      dailyDatedCrisesTick(w);
    }
    expect(findWar(w, a, t)).toBeUndefined();
    expect(w.relations[a * w.n + t]).toBeGreaterThan(before);
    expect(w.events.some((e) => e.kind === 'crisis_deescalated' && e.label === crisis.nameAr)).toBe(true);
  });

  it('do not happen between allies or for a nation that is a subject of the other', () => {
    const { w, a, t } = on('rus_geo_2008');
    w.alliances[a * w.n + t] = w.alliances[t * w.n + a] = 1;
    dailyDatedCrisesTick(w);
    expect(w.datedCrises).toEqual({ open: [], done: ['rus_geo_2008'] });
  });
});

describe('a war with a limited aim', () => {
  it('stops on its day, the land goes back and nobody becomes a subject', () => {
    const { w, a, t } = on('isr_lbn_2006');
    const war = startWar(w, a, t, [], 0.8, true)!;
    war.limitedUntilDay = w.day + 34;
    for (let d = 0; d < 36; d++) stepDay(w);
    expect(findWar(w, a, t)).toBeUndefined();
    for (const z of getCountryStrategicZones(t)) expect(getZoneOwner(w, z.id)).toBe(t);
    expect(w.puppets.some((p) => p.puppetIndex === t)).toBe(false);
    expect(w.warSummaries.at(-1)!.sides.map((s) => s.country)).toEqual([a, t]);
  });

  it('ends at once when the capital falls', () => {
    const { w, a, t } = on('isr_lbn_2006');
    const war = startWar(w, a, t, [], 0.8, true)!;
    war.limitedUntilDay = w.day + 34;
    w.zoneControl[getCountryStrategicZones(t)[0].id] = a;
    endLimitedWar(w, war);
    expect(w.warSummaries.at(-1)!.surrendered).toBe(t);
    expect(getZoneOwner(w, getCountryStrategicZones(t)[0].id)).toBe(t);
  });
});

describe('the player', () => {
  it('who leads the attacker is asked, and decides', () => {
    for (const answer of ['war', 'calm'] as const) {
      const start = on('ind_pak_2001');
      const { w, a, t } = start;
      w.player = a;
      dailyDatedCrisesTick(w);
      const news = w.activeNewspaper!;
      expect(news.needsDecision).toBe(true);
      expect(news.choices.map((x) => x.id)).toEqual(['dated:war:ind_pak_2001', 'dated:calm:ind_pak_2001']);
      enqueueCommand(w, { type: 'resolveNewspaperChoice', country: a, eventId: news.id, choiceId: `dated:${answer}:ind_pak_2001` });
      flushCommands(w);
      expect(Boolean(findWar(w, a, t))).toBe(answer === 'war');
      expect(w.datedCrises.open).toEqual([]);
    }
  });
});

it('goes on the same after save and load in the middle of a crisis', () => {
  const { w } = on('ind_pak_2001');
  for (let d = 0; d < 25; d++) stepDay(w);
  const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
  for (let d = 0; d < 60; d++) {
    stepDay(w);
    stepDay(loaded);
  }
  expect(hashWorld(loaded)).toBe(hashWorld(w));
});
