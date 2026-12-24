import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick } from '../combat';
import { computeDivisionStats, createDefaultDivisionTemplates, isDivisionEncircled } from '../divisions';
import { createWorld, startWar } from '../index';
import { getStrategicZoneById, getStrategicZoneGraph } from '../theater';
import type { BattalionType, DivisionTemplate, ZoneTerrain } from '../types';

const nine = (type: BattalionType): DivisionTemplate => ({
  id: `nine_${type}`,
  nameAr: type,
  battalions: Array(9).fill(type) as BattalionType[],
  supportCompanies: [],
});

/**
 * One SAU division attacks one IRQ division over land into a zone of the given terrain: equal
 * supply, no generals, air support, entrenchment or plan.
 */
export function duel(attackerTpl: DivisionTemplate, defenderTpl: DivisionTemplate, terrain: ZoneTerrain) {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  w.airAssignments = [];
  startWar(w, sau, irq, [], 0.8);
  // Everyone else is IRQ's friend, so the defender is never encircled.
  for (let o = 0; o < w.n; o++) if (o !== sau && o !== irq) w.alliances[irq * w.n + o] = 1;

  const zones = [...getStrategicZoneGraph().byId.values()];
  const target = zones.find((z) => z.terrain === terrain && z.landNeighbors.length >= 3)!;
  const from = getStrategicZoneById(target.landNeighbors[0])!;
  for (const n of target.landNeighbors) w.zoneControl[n] = irq;
  w.zoneControl[from.id] = sau;
  w.zoneControl[target.id] = irq;

  const make = (base: (typeof w.divisions)[number][number], tpl: DivisionTemplate) => {
    const stats = computeDivisionStats(tpl);
    return { ...base, stats, generalId: null, organization: stats.organization, strength: 100, experience: 0 };
  };
  const attacker = make(w.divisions[sau][0], attackerTpl);
  const defender = make(w.divisions[irq][0], defenderTpl);
  Object.assign(attacker, { zoneId: from.id, targetZoneId: target.id, moveProgress: 99, moveSeaZoneId: null });
  Object.assign(defender, { zoneId: target.id, targetZoneId: null, moveProgress: 0 });
  w.divisions[sau] = [attacker];
  w.divisions[irq] = [defender];
  expect(isDivisionEncircled(w, irq, defender)).toBe(false);

  for (let day = 1; day <= 60; day++) {
    attacker.supplyStatus = 100;
    defender.supplyStatus = 100;
    defender.entrenchDays = 0;
    dailyTheaterAndCombatTick(w);
    w.day++;
    if (day > 1 && w.activeBattles.length === 0) {
      return { attackerWon: w.zoneControl[target.id] === sau, days: day };
    }
  }
  return { attackerWon: false, days: 60 };
}

export const [infantryDivision, armoredBrigade] = createDefaultDivisionTemplates();

describe('BAL.1 — armor defense', () => {
  it('nine infantry battalions no longer beat nine armor battalions on plains', () => {
    expect(duel(nine('infantry'), nine('armor'), 'plains').attackerWon).toBe(false);
  });
});
