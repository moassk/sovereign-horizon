import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { countryLabelSize } from '../MapLabelsCanvas';
import { FLEET_BADGE_SELECTOR } from '../WorldMap';

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('map clutter', () => {
  it('sizes country names by area, never under 11px', () => {
    expect(countryLabelSize(40, 2.35)).toBeGreaterThan(countryLabelSize(9, 2.35));
    expect(countryLabelSize(9, 2.35)).toBeGreaterThan(countryLabelSize(1, 2.35));
    expect(countryLabelSize(0, 1.2)).toBeGreaterThanOrEqual(11);
    expect(countryLabelSize(200, 7)).toBeLessThanOrEqual(19);
  });

  // WorldMap reaches into two components by these strings; fail loudly if they change.
  it('still matches the fleet badge title and the guide fold button', () => {
    const marker = /title\*="(.+)"/.exec(FLEET_BADGE_SELECTOR)![1]!;
    expect(source('../TacticalMapOverlay.tsx')).toContain(marker);
    expect(source('../../ui/QuickGuideCard.tsx')).toContain("'طي الدليل'");
  });
});
