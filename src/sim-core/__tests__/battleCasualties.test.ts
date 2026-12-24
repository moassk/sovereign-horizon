import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick } from '../combat';
import { dailyDivisionLifecycleTick } from '../divisions';
import { getEquipmentCount } from '../equipment';
import {
  createWorld,
  exportWorldState,
  getCountryStrategicZones,
  hashWorld,
  importWorldState,
  startWar,
} from '../index';

const GEAR = ['infantryGear', 'armor', 'artillery', 'supportGear'] as const;

/** One SAU division attacking one IRQ division, with no other divisions on either side. */
function battle() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);
  const irqZones = new Set(getCountryStrategicZones(irq).map((z) => z.id));
  const from = getCountryStrategicZones(sau).find((z) => z.landNeighbors.some((id) => irqZones.has(id)))!;
  const target = from.landNeighbors.find((id) => irqZones.has(id))!;
  w.divisions[sau] = [w.divisions[sau][0]];
  w.divisions[irq] = [w.divisions[irq][0]];
  Object.assign(w.divisions[sau][0], { zoneId: from.id, targetZoneId: target, moveProgress: 99, strength: 100 });
  Object.assign(w.divisions[irq][0], { zoneId: target, targetZoneId: null, strength: 100 });
  return { w, sau, irq };
}

describe('P3.8 — real battle casualties', () => {
  it('records war totals that match what reinforcement takes from the pools', () => {
    const { w, sau, irq } = battle();
    for (let d = 0; d < 3; d++) dailyTheaterAndCombatTick(w);
    const war = w.wars[0];
    expect(war.casualties![sau].men).toBeGreaterThan(0);
    expect(war.casualties![irq].men).toBeGreaterThan(0);
    expect(war.casualties![sau].men).toBe(w.activeBattles[0].attackerCasualties);

    // End the fighting, then let both sides rebuild.
    w.activeBattles = [];
    const before = [sau, irq].map((c) => ({
      pool: w.manpowerPool[c],
      gear: GEAR.map((t) => getEquipmentCount(w, c, t)),
    }));
    for (let d = 0; d < 100; d++) dailyDivisionLifecycleTick(w);

    [sau, irq].forEach((c, i) => {
      const tally = war.casualties![c];
      expect(w.divisions[c][0].strength).toBe(100);
      expect(before[i].pool - w.manpowerPool[c]).toBe(tally.men);
      GEAR.forEach((t, k) => {
        expect(before[i].gear[k] - getEquipmentCount(w, c, t)).toBeCloseTo(tally[t], 5);
      });
    });
  });

  it('keeps the tallies through save and load', () => {
    const { w, sau } = battle();
    for (let d = 0; d < 3; d++) dailyTheaterAndCombatTick(w);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.wars[0].casualties![sau]).toEqual(w.wars[0].casualties![sau]);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
