import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { countryLabelSize } from '../MapLabelsCanvas';

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

describe('map clutter', () => {
  it('sizes country names by area, never under 11px', () => {
    expect(countryLabelSize(40, 2.35)).toBeGreaterThan(countryLabelSize(9, 2.35));
    expect(countryLabelSize(9, 2.35)).toBeGreaterThan(countryLabelSize(1, 2.35));
    expect(countryLabelSize(0, 1.2)).toBeGreaterThanOrEqual(11);
    expect(countryLabelSize(200, 7)).toBeLessThanOrEqual(19);
  });

  // WorldMap folds the guide by this label; fail loudly if it changes.
  it('still matches the guide fold button', () => {
    expect(source('../../ui/QuickGuideCard.tsx')).toContain("'طي الدليل'");
  });
});
