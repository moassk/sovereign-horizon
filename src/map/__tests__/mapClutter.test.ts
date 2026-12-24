import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { countryLabelSize, labelClearOf } from '../MapLabelsCanvas';
import { FLEET_BADGE_SELECTOR } from '../WorldMap';

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('map clutter', () => {
  it('sizes country names by area, never under 11px', () => {
    expect(countryLabelSize(40, 2.35)).toBeGreaterThan(countryLabelSize(9, 2.35));
    expect(countryLabelSize(9, 2.35)).toBeGreaterThan(countryLabelSize(1, 2.35));
    expect(countryLabelSize(0, 1.2)).toBeGreaterThanOrEqual(11);
    expect(countryLabelSize(200, 7)).toBeLessThanOrEqual(19);
  });

  it('moves a country name off a division counter', () => {
    const name: [number, number, number, number] = [0, 90, 60, 110];
    expect(labelClearOf(name, [])).toBe(100);
    expect(labelClearOf(name, [[200, 90, 260, 130]])).toBe(100);
    const y = labelClearOf(name, [[10, 80, 50, 104]]);
    expect(y - 10 >= 104 || y + 10 <= 80).toBe(true);
  });

  // WorldMap reaches into two components by these strings; fail loudly if they change.
  it('still matches the fleet badge title and the guide fold button', () => {
    const marker = /title\*="(.+)"/.exec(FLEET_BADGE_SELECTOR)![1]!;
    expect(source('../TacticalMapOverlay.tsx')).toContain(marker);
    expect(source('../../ui/QuickGuideCard.tsx')).toContain("'طي الدليل'");
  });
});
