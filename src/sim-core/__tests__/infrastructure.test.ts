/** Infrastructure and the army (N3.5b): faster marches at home, and more divisions a zone can feed. */
import { describe, expect, it } from 'vitest';
import { marchEtaDays, railwayMarch } from '../combat';
import { createDiffTracker } from '../diff';
import { deployTrainedDivision } from '../divisions';
import { createWorld, moveDivision, stepDay } from '../index';
import { computeDivisionSupplyStatus, zoneCapacity } from '../theater';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, type WorldState } from '../types';

function saudi(): { w: WorldState; c: number } {
  const w = createWorld(121);
  w.player = w.index.SAU;
  return { w, c: w.player };
}
const setRail = (w: WorldState, c: number, level: number) => (w.buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX.railwayLevel] = level);

describe('railways', () => {
  it('carry the army faster across its own land', () => {
    const days = (level: number) => {
      const { w, c } = saudi();
      setRail(w, c, level);
      const d = Object.assign(deployTrainedDivision(w, c, 'infantry_div', 'م', 'SAU_eastern'), { supplyStatus: 100 });
      expect(moveDivision(w, c, d.id, 'SAU_tabuk').ok).toBe(true);
      return marchEtaDays(w, d)!;
    };
    expect(railwayMarch(1)).toBe(1);
    expect(railwayMarch(10)).toBeCloseTo(1.36, 5);
    expect(days(10)).toBeLessThan(days(1));
  });

  it('and supply hubs let a zone feed more divisions, less on foreign land', () => {
    const { w, c } = saudi();
    const before = zoneCapacity(w, c, 'SAU_eastern');
    setRail(w, c, 10);
    expect(zoneCapacity(w, c, 'SAU_eastern')).toBeGreaterThan(before);
    expect(zoneCapacity(w, c, 'KWT_capital')).toBeLessThan(zoneCapacity(w, c, 'SAU_eastern'));
  });
});

it('a crowded zone feeds its divisions badly, never below half for that alone', () => {
  const { w, c } = saudi();
  const zone = 'SAU_jazan';
  const cap = zoneCapacity(w, c, zone);
  const supply = (crowd: number) => computeDivisionSupplyStatus(w, c, zone, crowd);
  expect(supply(cap)).toBe(supply(1));
  expect(supply(cap * 2)).toBeLessThan(supply(1) * 0.6);
  expect(supply(cap * 20)).toBeGreaterThanOrEqual(Math.floor(supply(1) * 0.5));
  for (let i = 0; i < cap + 6; i++) deployTrainedDivision(w, c, 'infantry_div', 'م', zone);
  stepDay(w);
  const there = w.divisions[c].filter((d) => d.zoneId === zone);
  expect(there[0].supplyStatus).toBeLessThan(supply(1));
  expect(createDiffTracker().snapshot(w).playerDetail!.zoneCrowding![zone]).toEqual({ divisions: there.length, capacity: cap });
});
