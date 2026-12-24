import { describe, expect, it } from 'vitest';
import { EQUIPMENT_DEFS, getPurchaseCostB } from '../equipment';

describe('BAL.3 — purchase prices', () => {
  it('uses the new prices', () => {
    const price = (type: keyof typeof EQUIPMENT_DEFS) => EQUIPMENT_DEFS[type].unitTreasuryCostB;
    expect([price('armor'), price('artillery'), price('warships')]).toEqual([0.008, 0.006, 0.6]);
    expect([price('fighters'), price('casBombers'), price('transportPlanes')]).toEqual([0.085, 0.075, 0.09]);
    expect(Math.round(price('fighters') / price('armor'))).toBe(11);
    expect(price('warships') / price('armor')).toBeCloseTo(75);
  });

  it('gives the purchase screen the price of a batch', () => {
    expect(getPurchaseCostB('armor', 50)).toBe(0.4);
    expect(getPurchaseCostB('warships', 2)).toBe(1.2);
  });
});
