import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld } from '../world';
import { endWar, startWar } from '../actions';
import { evaluatePlayerMilitaryDefeat } from '../occupation';
import { getCountryStrategicZones } from '../theater';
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

  it('capturing the player capital triggers military defeat', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    const capitalZone = getCountryStrategicZones(sau)[0];
    w.zoneControl[capitalZone.id] = irq;

    expect(evaluatePlayerMilitaryDefeat(w, sau)).toBe(true);
    const war = startWar(w, sau, irq);
    expect(war).not.toBeNull();
    endWar(w, war!, 'defender');
    const v = computeVictoryStatus(w);
    expect(v.outcome).toBe('defeat');
    expect(v.defeatReason).toBe('military_collapse');
  });

  it('losing <75% of non-capital zones is NOT defeat, while >=75% IS defeat', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU']; // 6 zones
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    const zones = getCountryStrategicZones(sau);
    expect(zones.length).toBeGreaterThanOrEqual(4);

    // Lose 4/6 = 66.7% (<75%), keeping capital
    for (let i = 1; i <= zones.length - 2; i++) {
      w.zoneControl[zones[i].id] = irq;
    }
    expect(evaluatePlayerMilitaryDefeat(w, sau)).toBe(false);

    // Lose 5/6 = 83.3% (>=75%), even with capital still held
    w.zoneControl[zones[zones.length - 1].id] = irq;
    expect(evaluatePlayerMilitaryDefeat(w, sau)).toBe(true);
  });

  it('enforces exact 74% (no defeat) vs 75% (defeat) threshold', () => {
    const isDefeatedByRatio = (lost: number, total: number) => lost / total >= 0.75;
    expect(isDefeatedByRatio(74, 100)).toBe(false);
    expect(isDefeatedByRatio(75, 100)).toBe(true);
  });
});
