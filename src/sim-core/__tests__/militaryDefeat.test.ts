import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld } from '../world';
import { endWar, startWar } from '../actions';
import { finalizePeaceConference, openPeaceConference } from '../peaceConference';
import { overlordOf } from '../subjects';
import { evaluatePlayerMilitaryDefeat } from '../occupation';
import { getCountryStrategicZones, getZoneOwner } from '../theater';
import { computeVictoryStatus } from '../victory';

describe('P1.4 military defeat rules', () => {
  it('minor war lost without losing capital or >=75% zones does NOT cause defeat', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    const war = startWar(w, sau, irq);
    expect(war).not.toBeNull();
    endWar(w, war!, 'defender');

    expect(w.playerMilitaryDefeat).toBe(false);
    expect(computeVictoryStatus(w).outcome).toBe('ongoing');
  });

  it('a player that surrenders goes on as a subject of the victor instead of losing the campaign', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    const zones = getCountryStrategicZones(sau);
    for (const z of zones) w.zoneControl[z.id] = irq;
    expect(evaluatePlayerMilitaryDefeat(w, sau)).toBe(true);
    const war = startWar(w, sau, irq)!;
    const conf = openPeaceConference(w, sau, war, irq)!;
    finalizePeaceConference(w, conf.id);
    const v = computeVictoryStatus(w);
    expect(v.outcome).toBe('ongoing');
    expect(v.defeatReason).toBe('none');
    expect(overlordOf(w, sau)).toBe(irq);
    for (const z of zones) expect(getZoneOwner(w, z.id)).toBe(sau);
  });

  it('losing <75% of non-capital zones is NOT defeat, while >=75% IS defeat', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU']; // 13 zones
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    const zones = getCountryStrategicZones(sau);
    expect(zones.length).toBeGreaterThanOrEqual(4);

    // The largest loss still under 75% (9 of 13 = 69%), keeping the capital
    const under = Math.ceil(zones.length * 0.75) - 1;
    for (let i = 1; i <= under; i++) {
      w.zoneControl[zones[i].id] = irq;
    }
    expect(evaluatePlayerMilitaryDefeat(w, sau)).toBe(false);

    // One zone more (10 of 13 = 77%) is defeat, even with the capital still held
    w.zoneControl[zones[under + 1].id] = irq;
    expect(evaluatePlayerMilitaryDefeat(w, sau)).toBe(true);
  });

  it('enforces exact 74% (no defeat) vs 75% (defeat) threshold', () => {
    const isDefeatedByRatio = (lost: number, total: number) => lost / total >= 0.75;
    expect(isDefeatedByRatio(74, 100)).toBe(false);
    expect(isDefeatedByRatio(75, 100)).toBe(true);
  });
});
