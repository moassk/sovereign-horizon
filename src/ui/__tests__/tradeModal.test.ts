import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { COUNTRIES } from '../../data';
import { listQuickImportOffers } from '../../sim-core';
import { ResourcesSection } from '../InfluenceMarketModal';

describe('quick import offers', () => {
  it('lists more than eight offers and never the importer itself', () => {
    const all = listQuickImportOffers('');
    expect(all.length).toBeGreaterThan(8);
    const own = all[0].exporterId;
    expect(listQuickImportOffers(own).some((o) => o.exporterId === own)).toBe(false);
  });

  it('shows every offer in the trade window', () => {
    const html = renderToStaticMarkup(createElement(ResourcesSection));
    const expected = listQuickImportOffers(COUNTRIES[0].countryId).length;
    expect(html.match(/data-offer/g)?.length).toBe(expected);
  });
});
