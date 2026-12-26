import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { COUNTRIES } from '../../data';
import { listQuickImportOffers } from '../../sim-core';
import { STRATEGIC_RESOURCES } from '../../sim-core/types';
import { sellersOf } from '../trade/ResourcesSection';

describe('quick import offers', () => {
  it('lists more than eight offers and never the importer itself', () => {
    const all = listQuickImportOffers('');
    expect(all.length).toBeGreaterThan(8);
    const own = all[0].exporterId;
    expect(listQuickImportOffers(own).some((o) => o.exporterId === own)).toBe(false);
  });

  it('shows every offer under its resource, the friendliest seller first', () => {
    const buyer = COUNTRIES[0].countryId;
    const relations = COUNTRIES.map((_, i) => (i * 37) % 100);
    const shown = STRATEGIC_RESOURCES.map((r) => sellersOf(buyer, r, relations));
    expect(shown.flat().length).toBe(listQuickImportOffers(buyer).length);
    for (const list of shown) {
      expect(list.map((i) => relations[i])).toEqual(list.map((i) => relations[i]).sort((a, b) => b - a));
    }
  });
});
