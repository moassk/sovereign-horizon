import { describe, expect, it } from 'vitest';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../../data';
import { getWorldGeoJson } from '../worldGeoJson';

describe('world map geometry (50m)', () => {
  const { geo, countryToFeatures, labelAnchors } = getWorldGeoJson();

  it('uses the detailed borders', () => {
    expect(geo.features.length).toBeGreaterThan(220);
    for (const id of ['SAU', 'GRC', 'QAT', 'KWT', 'ARE']) {
      expect(countryToFeatures[COUNTRY_INDEX_BY_ID[id]].length).toBeGreaterThan(0);
    }
  });

  it('keeps unmatched territories neutral', () => {
    for (const f of geo.features) {
      const i = f.properties.countryIndex;
      if (i < 0) expect(f.properties.countryId).toBeNull();
      else expect(COUNTRIES[i].countryId).toBe(f.properties.countryId);
    }
  });

  it('has no ring edge that jumps across the date line', () => {
    for (const f of geo.features) {
      const g = f.geometry;
      const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      for (const poly of polys)
        for (const ring of poly)
          for (let i = 1; i < ring.length; i++)
            expect(Math.abs(ring[i][0] - ring[i - 1][0])).toBeLessThanOrEqual(180);
    }
  });

  it('gives every anchor finite coordinates', () => {
    for (const a of labelAnchors) {
      expect(Number.isFinite(a.lon)).toBe(true);
      expect(Math.abs(a.lat)).toBeLessThan(90);
    }
  });
});
