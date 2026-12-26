import { EQUIPMENT_TYPE_COUNT } from '../types';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { assignAirMission, getAirbaseCapacity, getAssignedAirTotals } from '../air';
import { STANDING_DIVISIONS_2000 } from '../divisions';
import { getEquipmentCount } from '../equipment';
import { getCountryMaxManpower } from '../manpower';
import { createWorld, getCountryStrategicZones } from '../index';

const KEYS = ['armor', 'artillery', 'warships', 'fighters', 'casBombers', 'transportPlanes'] as const;

// Table A of docs/data/FORCES_2000.md, with the kept values written out.
const TABLE_A: Record<string, readonly number[]> = {
  USA: [6800, 5200, 165, 1600, 440, 580],
  RUS: [8700, 8000, 60, 660, 440, 190],
  CHN: [5300, 11800, 110, 800, 350, 100],
  SAU: [680, 370, 10, 220, 76, 32],
  ARE: [200, 220, 7, 31, 26, 28],
  EGY: [2900, 920, 15, 315, 90, 50],
  TUR: [2900, 2950, 36, 255, 95, 60],
  IRN: [965, 2380, 13, 94, 67, 48],
  IRQ: [1100, 1050, 0, 90, 68, 6],
};

describe('P2.11 — year-2000 equipment', () => {
  it('gives every nation of Table A its values in a new world', () => {
    const w = createWorld(20261224);
    for (const [id, values] of Object.entries(TABLE_A)) {
      const c = COUNTRY_INDEX_BY_ID[id];
      expect([id, KEYS.map((k) => getEquipmentCount(w, c, k))]).toEqual([id, values]);
    }
  });

  it('starts Iraq with no fleet', () => {
    const w = createWorld(20261224);
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    expect(getEquipmentCount(w, irq, 'transportShips')).toBe(0);
    expect(w.fleets.filter((f) => f.countryIndex === irq)).toHaveLength(0);
  });
});

// Table B of docs/data/FORCES_2000.md: armoured, infantry, starting strength %.
const TABLE_B: Record<string, readonly [number, number, number]> = {
  USA: [6, 7, 95],
  RUS: [5, 23, 60],
  CHN: [5, 23, 75],
  SAU: [2, 4, 85],
  ARE: [1, 2, 85],
  EGY: [4, 8, 80],
  TUR: [6, 12, 85],
  IRN: [4, 13, 75],
  IRQ: [6, 17, 60],
  // Twelve since N1.2: the three active divisions and nine of reserves (docs/data/CLASSES_2000.md).
  ISR: [7, 5, 90],
  SYR: [5, 6, 55],
  JOR: [1, 3, 85],
  LBN: [0, 3, 50],
  YEM: [1, 4, 50],
};

describe('P2.11 — year-2000 divisions', () => {
  it('reads Table B back from a new world', () => {
    const w = createWorld(20261224);
    expect(Object.keys(STANDING_DIVISIONS_2000)).toEqual(expect.arrayContaining(Object.keys(TABLE_B)));
    for (const [id, [armoured, infantry, pct]] of Object.entries(TABLE_B)) {
      const list = w.divisions[COUNTRY_INDEX_BY_ID[id]];
      expect([id, list.filter((d) => d.templateId === 'armored_bde').length]).toEqual([id, armoured]);
      expect([id, list.filter((d) => d.templateId === 'infantry_div').length]).toEqual([id, infantry]);
      expect(list.every((d) => d.strength === pct)).toBe(true);
    }
  });

  it('spreads every nation that can over more than one zone, within its manpower pool', () => {
    const w = createWorld(20261224);
    for (let c = 0; c < w.n; c++) {
      expect(w.manpowerPool[c]).toBeGreaterThanOrEqual(0);
      if (w.divisions[c].length < 2 || getCountryStrategicZones(c).length < 2) continue;
      expect(new Set(w.divisions[c].map((d) => d.zoneId)).size).toBeGreaterThan(1);
    }
    for (const id of Object.keys(TABLE_B)) {
      const c = COUNTRY_INDEX_BY_ID[id];
      const men = w.divisions[c].reduce((s, d) => s + d.stats.manpowerCost, 0);
      expect(men).toBeLessThanOrEqual(getCountryMaxManpower(w, c));
    }
  });
});

describe('P2.11 — airbase capacity', () => {
  it('lets the nine nations assign their aircraft (Iraq up to its two airbases), never more than capacity', () => {
    const w = createWorld(20261224);
    for (const id of Object.keys(TABLE_A)) {
      const c = COUNTRY_INDEX_BY_ID[id];
      const fighters = getEquipmentCount(w, c, 'fighters');
      const bombers = getEquipmentCount(w, c, 'casBombers');
      const zone = getCountryStrategicZones(c)[0].id;
      assignAirMission(w, c, zone, 'airSuperiority', fighters, 0);
      assignAirMission(w, c, zone, 'cas', 0, bombers);
      // Iraq has two airbases (120) for 158 aircraft, and session 2D fixes its allowance at +0.
      const expected = id === 'IRQ' ? getAirbaseCapacity(w, c) : fighters + bombers;
      expect([id, getAssignedAirTotals(w, c).total]).toEqual([id, expected]);

      // Extra aircraft beyond capacity stay on the ground.
      w.equipmentStockpile[c * EQUIPMENT_TYPE_COUNT + 6] = getAirbaseCapacity(w, c) + 500;
      assignAirMission(w, c, zone, 'airSuperiority', 1e6, 0);
      expect(getAssignedAirTotals(w, c).total).toBeLessThanOrEqual(getAirbaseCapacity(w, c));
    }
  });
});
