import { describe, expect, it } from 'vitest';
import { createWorld } from '../index';
import { evaluatePlayerMilitaryDefeat } from '../occupation';
import { resolveNewspaperChoice } from '../pulse';
import { coalitionWarIsOn } from '../systems/iraq';
import { treeEventsDailyTick } from '../systems/treeEvents';
import { isoDate } from '../systems/treeRules';
import { getCountryStrategicZones } from '../theater';
import type { WorldState } from '../types';
import { findWar } from '../util';

const dayOf = (iso: string) => {
  let day = 0;
  while (isoDate(day) < iso) day++;
  return day;
};

/** A world on the given date with every earlier event already behind it. */
function on(date: string, player = 'SAU') {
  const w = createWorld(20261224);
  w.player = w.index[player];
  w.day = dayOf(date) - 1;
  treeEventsDailyTick(w);
  w.activeNewspaper = null;
  w.newspaperQueue = [];
  w.day = dayOf(date);
  return w;
}

/** What one event alone does to Saudi stability. */
function hit(w: WorldState): number {
  const sau = w.index['SAU'];
  w.stability[sau] = 60;
  treeEventsDailyTick(w);
  return 60 - w.stability[sau];
}

describe('5F0.3 — tree events', () => {
  it('halves the 2008 crisis for a nation that paid its debt', () => {
    const plain = on('2008-10-15');
    const prudent = on('2008-10-15');
    prudent.completedFocuses[prudent.index['SAU']].push('sau_debt');
    expect(hit(prudent)).toBeCloseTo(hit(plain) / 2);
  });

  it('cancels the 2016 break with Iran after a rapprochement', () => {
    const w = on('2016-01-03');
    const [sau, irn] = [w.index['SAU'], w.index['IRN']];
    w.completedFocuses[sau].push('sau_approach');
    w.relations[sau * w.n + irn] = 10;
    treeEventsDailyTick(w);
    expect(w.relations[sau * w.n + irn]).toBe(10);
  });

  it('asks about the Yemen truce only while that war is on', () => {
    const peace = on('2022-04-02');
    treeEventsDailyTick(peace);
    expect(peace.activeNewspaper?.key).not.toBe('tree:sau_ev_truce');
    const war = on('2022-04-02');
    war.wars.push({ ...stubWar(war), attacker: war.index['SAU'], defender: war.index['YEM'] });
    treeEventsDailyTick(war);
    const news = war.activeNewspaper!;
    expect(news.key).toBe('tree:sau_ev_truce');
    resolveNewspaperChoice(war, war.player, news.id, news.choices[0].id);
    expect(findWar(war, war.index['SAU'], war.index['YEM'])).toBeUndefined();
  });

  it('cancels the invasion after full cooperation with the inspectors', () => {
    const w = on('2003-03-20', 'IRQ');
    w.completedFocuses[w.player].push('irq_coop_full');
    treeEventsDailyTick(w);
    expect(coalitionWarIsOn(w)).toBe(false);
  });

  it('lets a player Iraq that loses Baghdad in 2003 play on under a new regime', () => {
    const w = on('2003-03-20', 'IRQ');
    treeEventsDailyTick(w);
    expect(coalitionWarIsOn(w)).toBe(true);
    const capital = getCountryStrategicZones(w.player)[0].id;
    w.zoneControl[capital] = w.index['USA'];
    expect(evaluatePlayerMilitaryDefeat(w, w.player)).toBe(false);
    w.day += 1;
    treeEventsDailyTick(w);
    expect(w.treeState.flags).toContain('iraqRegimeFallen');
    expect(w.zoneControl[capital] ?? w.player).toBe(w.player);
    expect(coalitionWarIsOn(w)).toBe(false);
    // The same capital lost in any other war is still a defeat.
    w.zoneControl[capital] = w.index['IRN'];
    expect(evaluatePlayerMilitaryDefeat(w, w.player)).toBe(true);
  });

  it('asks a player United States before the war', () => {
    const w = on('2003-03-20', 'USA');
    treeEventsDailyTick(w);
    expect(coalitionWarIsOn(w)).toBe(false);
    const news = [w.activeNewspaper!, ...w.newspaperQueue].find((n) => n.key === 'tree:irq_ev_invasion')!;
    expect(news.choices).toHaveLength(2);
  });
});

function stubWar(w: WorldState) {
  return {
    id: w.nextWarId++, attacker: 0, defender: 0, startDay: w.day, front: 0, intensity: 0.5,
    expeditionary: false, lastMilestone: 0, attackerLosses: 0, defenderLosses: 0, eventId: 0,
  };
}
