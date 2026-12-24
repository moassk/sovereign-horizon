import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getEquipmentCount } from '../equipment';
import { createWorld } from '../index';

const KEYS = ['armor', 'artillery', 'warships', 'fighters', 'casBombers', 'transportPlanes'] as const;

// Table A of docs/data/FORCES_2000.md, with the kept values written out.
const TABLE_A: Record<string, readonly number[]> = {
  USA: [6800, 5200, 165, 1600, 440, 580],
  RUS: [8700, 8000, 60, 660, 440, 190],
  CHN: [5300, 11800, 110, 800, 350, 100],
  SAU: [680, 370, 10, 220, 76, 32],
  ARE: [265, 220, 7, 31, 26, 28],
  EGY: [2900, 920, 15, 315, 90, 50],
  TUR: [2900, 1230, 36, 255, 95, 60],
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
