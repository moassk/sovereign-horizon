import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick, ATTACK_HARD_WEIGHT, ATTACK_SOFT_WEIGHT, DEFENSE_STAT_WEIGHT } from '../combat';
import { computeDivisionStats, createDefaultDivisionTemplates, getArmorShare, isDivisionEncircled } from '../divisions';
import { createWorld, startWar } from '../index';
import { getStrategicZoneById, getStrategicZoneGraph, getTileOwner } from '../theater';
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
      return { attackerWon: getTileOwner(w, target.id) === sau, days: day };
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

describe('BAL.2 — breakthrough for attacking armor', () => {
  it('reads the armor share from the battalions', () => {
    expect(getArmorShare(computeDivisionStats(nine('armor')))).toBe(1);
    expect(getArmorShare(computeDivisionStats(nine('infantry')))).toBe(0);
    expect(getArmorShare(computeDivisionStats(armoredBrigade))).toBe(0.5);
  });

  it('lets nine armor battalions beat nine infantry on plains and on desert', () => {
    const plains = duel(nine('armor'), nine('infantry'), 'plains');
    expect(plains.attackerWon).toBe(true);
    expect(plains.days).toBeGreaterThan(6);
    // Decided by the user: deserts take 30% off a heavy attack, so tanks still win there.
    expect(duel(nine('armor'), nine('infantry'), 'desert').attackerWon).toBe(true);
  });

  it('does not let them win in cities or mountains', () => {
    for (const terrain of ['urban', 'mountain'] as const) {
      expect([terrain, duel(nine('armor'), nine('infantry'), terrain).attackerWon]).toEqual([terrain, false]);
    }
  });

  // F2, decided by the user: equal armies win 40 to 55% of their attacks on open ground. Six battalions
  // with armor now break six of infantry there, but not where the ground helps the defender.
  it('breaks an infantry division on open ground, desert included: cities and mountains stop one armored brigade', () => {
    for (const terrain of ['plains', 'desert'] as const) {
      expect([terrain, duel(armoredBrigade, infantryDivision, terrain).attackerWon]).toEqual([terrain, true]);
    }
    for (const terrain of ['urban', 'mountain'] as const) {
      expect([terrain, duel(armoredBrigade, infantryDivision, terrain).attackerWon]).toEqual([terrain, false]);
    }
  });
});

describe('COMB.3 — defense ratio', () => {
  it('still does not let one infantry division beat an equal one', () => {
    for (const terrain of ['plains', 'desert'] as const) {
      expect([terrain, duel(infantryDivision, infantryDivision, terrain).attackerWon]).toEqual([terrain, false]);
    }
  });

  it('lets a standard infantry division attack about as well as it defends before it digs in (F2)', () => {
    const s = computeDivisionStats(infantryDivision);
    const ratio = (s.defense * DEFENSE_STAT_WEIGHT + s.softAttack * 0.25) / (s.softAttack * ATTACK_SOFT_WEIGHT + s.hardAttack * ATTACK_HARD_WEIGHT);
    expect(ratio).toBeGreaterThan(0.85);
    expect(ratio).toBeLessThan(1);
  });
});
