import { EQUIPMENT_TYPE_COUNT } from '../types';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick } from '../combat';
import {
  dailyDivisionLifecycleTick,
  ENCIRCLED_SUPPLY,
  ENCIRCLEMENT_DESTROY_DAYS,
} from '../divisions';
import { getEquipmentCount } from '../equipment';
import {
  createWorld,
  exportWorldState,
  getCountryStrategicZones,
  hashWorld,
  importWorldState,
  startWar,
} from '../index';

/** SAU at war with IRQ; one SAU division in an inland zone whose neighbours IRQ all holds. */
function pocket() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);
  const zones = getCountryStrategicZones(sau);
  const zone = zones.find((z, i) => i > 0 && !z.hasPort && z.landNeighbors.length > 0)!;
  for (const n of zone.landNeighbors) w.zoneControl[n] = irq;
  const div = w.divisions[sau][0];
  w.divisions[sau] = [div];
  Object.assign(div, { zoneId: zone.id, targetZoneId: null });
  return { w, sau, irq, zone, div };
}

describe('P3.7a — encircled and zero-strength divisions', () => {
  it('destroys an encircled division after N days and returns nothing', () => {
    const { w, sau, div } = pocket();
    const pool = w.manpowerPool[sau];
    const used = w.manpowerUsed[sau];
    const sauStock = () => w.equipmentStockpile.slice(sau * EQUIPMENT_TYPE_COUNT, (sau + 1) * EQUIPMENT_TYPE_COUNT);
    const stock = sauStock();
    for (let d = 1; d < ENCIRCLEMENT_DESTROY_DAYS; d++) dailyDivisionLifecycleTick(w);
    expect(w.divisions[sau]).toHaveLength(1);
    dailyDivisionLifecycleTick(w);
    expect(w.divisions[sau]).toHaveLength(0);
    expect(w.manpowerPool[sau]).toBe(pool);
    expect(w.manpowerUsed[sau]).toBe(Math.max(0, used - div.stats.manpowerCost));
    expect(sauStock()).toEqual(stock);
  });

  it('resets the counter when a supply path opens again', () => {
    const { w, sau, zone, div } = pocket();
    dailyDivisionLifecycleTick(w);
    expect(div.encircledDays).toBe(1);
    for (const n of zone.landNeighbors) delete w.zoneControl[n];
    dailyDivisionLifecycleTick(w);
    expect(div.encircledDays).toBe(0);
    expect(w.divisions[sau]).toHaveLength(1);
  });

  it('destroys a zero-strength division at once', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const count = w.divisions[sau].length;
    w.divisions[sau][0].strength = 0;
    dailyDivisionLifecycleTick(w);
    expect(w.divisions[sau]).toHaveLength(count - 1);
  });

  it('keeps the counter through save and load', () => {
    const { w, sau } = pocket();
    dailyDivisionLifecycleTick(w);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.divisions[sau][0].encircledDays).toBe(1);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});

describe('P3.7b — reinforcement', () => {
  const GEAR = ['infantryGear', 'armor', 'artillery', 'supportGear'] as const;

  it('deducts exactly from the manpower pool and the stockpile', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const div = w.divisions[sau][0];
    w.divisions[sau] = [div];
    div.strength = 70;
    const pool = w.manpowerPool[sau];
    const used = w.manpowerUsed[sau];
    const stock = GEAR.map((t) => getEquipmentCount(w, sau, t));
    for (let d = 0; d < 40; d++) dailyDivisionLifecycleTick(w);

    expect(div.strength).toBe(100);
    expect(pool - w.manpowerPool[sau]).toBe(div.stats.manpowerCost - Math.round((div.stats.manpowerCost * 70) / 100));
    expect(w.manpowerUsed[sau]).toBe(used);
    GEAR.forEach((t, i) => {
      const paid = div.stats.equipmentCost[t] - Math.round((div.stats.equipmentCost[t] * 70) / 100);
      expect(stock[i] - getEquipmentCount(w, sau, t)).toBeCloseTo(paid, 5);
    });
  });

  it('gives nothing for free when the reserves are empty', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const div = w.divisions[sau][0];
    div.strength = 70;
    w.manpowerPool[sau] = 0;
    dailyDivisionLifecycleTick(w);
    expect(div.strength).toBe(70);
  });
});

describe('P3.7c — supply for standing divisions', () => {
  it('drains a standing division that is cut off', () => {
    const { w, div } = pocket();
    const start = div.organization;
    const seen: number[] = [];
    for (let d = 0; d < 3; d++) {
      dailyDivisionLifecycleTick(w);
      dailyTheaterAndCombatTick(w); // includes the standing recovery
      seen.push(div.organization);
    }
    expect(div.supplyStatus).toBe(ENCIRCLED_SUPPLY);
    expect(seen[0]).toBeLessThan(start);
    expect(seen[1]).toBeLessThan(seen[0]);
    expect(seen[2]).toBeLessThan(seen[1]);
  });

  it('refreshes the supply of a standing division every day', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const div = w.divisions[sau][0];
    div.supplyStatus = 3;
    dailyDivisionLifecycleTick(w);
    expect(div.supplyStatus).toBeGreaterThan(30);
  });
});
