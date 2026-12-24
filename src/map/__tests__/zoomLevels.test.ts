import { describe, expect, it } from 'vitest';
import { clusterByDistance, MAP_CITIES, zoomBand } from '../MapLabelsCanvas';

describe('map zoom rule', () => {
  it('has three bands', () => {
    expect(zoomBand(1.2)).toBe('far');
    expect(zoomBand(2.35)).toBe('middle'); // default zoom shows counters
    expect(zoomBand(4.5)).toBe('near');
  });

  it('merges nearby stacks of one owner and keeps the division count', () => {
    const items = [
      { x: 0, y: 0, weight: 2, group: 1 },
      { x: 30, y: 0, weight: 1, group: 1 },
      { x: 10, y: 0, weight: 1, group: 2 },
      { x: 500, y: 0, weight: 1, group: 1 },
    ];
    const out = clusterByDistance(items, 64);
    expect(out.length).toBe(3);
    const merged = out.find((c) => c.members.length === 2)!;
    expect(merged.weight).toBe(3);
    expect(merged.x).toBeCloseTo(10);
  });

  it('marks Riyadh as a big city and Tabuk as a small one', () => {
    expect(MAP_CITIES.find((c) => c.nameAr === 'الرياض')?.big).toBe(true);
    expect(MAP_CITIES.find((c) => c.nameAr === 'تبوك')?.big).toBe(false);
  });
});
