/** A war empties the stores (N3.1), and new weapons go to the front first. */
import { describe, expect, it } from 'vitest';
import { startWar } from '../actions';
import { deployTrainedDivision } from '../divisions';
import { createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { getEquipmentCount } from '../equipment';
import { buildWarReport } from '../warReport';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT, type EquipmentType, type WorldState } from '../types';
import { weeklyWarAttritionTick } from '../warAttrition';

const c = (w: WorldState, id: string) => w.index[id];
function war(a: string, b: string, seed: number): WorldState {
  const w = createWorld(seed);
  w.player = -1;
  runDays(w, 30);
  startWar(w, c(w, a), c(w, b), [], 0.9, true);
  return w;
}

describe('a year of war between two large nations', () => {
  it.each([1, 2])('leaves both with fewer tanks and aircraft although the factories go on, seed %i', (seed) => {
    const w = war('RUS', 'CHN', seed);
    const air = (x: number) => (['fighters', 'multirole', 'casBombers'] as const).reduce((s, t) => s + getEquipmentCount(w, x, t), 0);
    const sides = ['RUS', 'CHN'].map((id) => c(w, id));
    const before = sides.map((x) => [getEquipmentCount(w, x, 'armor'), air(x), w.missiles[x]]);
    let made = 0;
    let days = 0;
    for (; days < 365 && w.wars.length > 0; days++) {
      // Neither side tires of it or breaks through: the question is what a whole year of war uses up.
      w.tileControl = {};
      w.zoneControl = {};
      for (const x of sides) {
        w.warWeariness[x] = 0;
        w.stability[x] = 80;
      }
      stepDay(w);
      if (w.day % 7 === 0) made += w.equipmentWeeklyProd[sides[1] * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.armor];
    }
    expect(days).toBe(365);
    expect(made).toBeGreaterThan(1000);
    sides.forEach((x, i) => {
      const after = [getEquipmentCount(w, x, 'armor'), air(x), w.missiles[x]];
      for (let k = 0; k < 3; k++) expect(after[k], `${w.ids[x]} ${k}`).toBeLessThan(before[i][k]);
    });
  }, 60_000);
});

describe('what the war takes', () => {
  it('costs the strong little against the weak, and the weak much', () => {
    const w = war('EGY', 'KWT', 3);
    const share = (id: string, t: EquipmentType, run: () => void) => {
      const before = getEquipmentCount(w, c(w, id), t);
      run();
      return 1 - getEquipmentCount(w, c(w, id), t) / before;
    };
    let kwt = 0;
    // Without a common border only aircraft are worn.
    const tanks = getEquipmentCount(w, c(w, 'EGY'), 'armor');
    const egy = share('EGY', 'fighters', () => (kwt = share('KWT', 'fighters', () => weeklyWarAttritionTick(w))));
    expect(kwt).toBeGreaterThan(egy);
    expect(getEquipmentCount(w, c(w, 'EGY'), 'armor')).toBe(tanks);
  });

  it('counts tanks, aircraft and ships in the report of the war', () => {
    const w = war('RUS', 'CHN', 4);
    w.player = c(w, 'RUS');
    runDays(w, 60);
    const [own] = buildWarReport(w, w.wars[0]).sides;
    expect(own.losses.tanks[1]).toBeGreaterThan(100);
    expect(own.losses.aircraft[1]).toBeGreaterThan(20);
  });

  it('sinks ships of fleets that meet, and never leaves more ships at sea than there are', () => {
    const w = war('GBR', 'FRA', 5);
    const [gbr, fra] = [c(w, 'GBR'), c(w, 'FRA')];
    for (const f of w.fleets) if (f.countryIndex === gbr || f.countryIndex === fra) f.seaZoneId = 'mediterranean';
    const before = [gbr, fra].map((x) => getEquipmentCount(w, x, 'warships'));
    for (let i = 0; i < 20; i++) weeklyWarAttritionTick(w);
    [gbr, fra].forEach((x, i) => {
      expect(getEquipmentCount(w, x, 'warships')).toBeLessThan(before[i]);
      const atSea = w.fleets.reduce((s, f) => s + (f.countryIndex === x ? f.warships : 0), 0);
      expect(atSea).toBeLessThanOrEqual(getEquipmentCount(w, x, 'warships'));
    });
  });
});

it('gives the new weapons to the divisions at the front, the rest to the stores', () => {
  const w = war('IRQ', 'KWT', 6);
  const irq = c(w, 'IRQ');
  w.divisions[irq] = [];
  const front = deployTrainedDivision(w, irq, 'infantry_div', 'جبهة', 'IRQ_basra');
  const rear = deployTrainedDivision(w, irq, 'infantry_div', 'خلف', 'IRQ_mosul');
  rear.tileId = 'IRQ_mosul';
  front.tileId = 'IRQ_basra';
  front.strength = rear.strength = 60;
  const set = (t: EquipmentType, made: number) => (w.equipmentWeeklyProd[irq * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[t]] = made);
  for (const t of ['infantryGear', 'armor', 'artillery', 'supportGear'] as const) set(t, 100);
  weeklyWarAttritionTick(w);
  expect(front.strength).toBe(65);
  expect(rear.strength).toBe(60);
  // Nothing made, nothing to hand out: the slow daily refill from the stores is another matter.
  for (const t of ['infantryGear', 'armor', 'artillery', 'supportGear'] as const) set(t, 0);
  weeklyWarAttritionTick(w);
  expect(front.strength).toBe(65);
});

it('goes on the same after save and load in the middle of a war', () => {
  const w = war('RUS', 'CHN', 7);
  runDays(w, 40);
  const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
  runDays(w, 60);
  runDays(loaded, 60);
  expect(hashWorld(loaded)).toBe(hashWorld(w));
});
