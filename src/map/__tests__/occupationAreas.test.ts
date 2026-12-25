import { describe, expect, it, vi } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

describe('live occupation recolour', () => {
  it('appears when a zone is taken and disappears when it is lost again', async () => {
    const { buildOccupationAreas } = await import('../WorldMap');
    const SAU = COUNTRY_INDEX_BY_ID.SAU;
    const IRQ = COUNTRY_INDEX_BY_ID.IRQ;
    expect(buildOccupationAreas({}).features).toHaveLength(0);

    const taken = buildOccupationAreas({ IRQ_basra: SAU }).features;
    expect(taken).toHaveLength(1);
    expect(taken[0].properties.occupier).toBe(SAU);
    // Only the Basra part of Iraq, not the whole country.
    const pts = taken[0].geometry.coordinates.flat(2);
    expect(Math.min(...pts.map((p) => p[0]))).toBeGreaterThan(43); // Iraq reaches 38.8° E
    expect(Math.max(...pts.map((p) => p[1]))).toBeLessThan(34); // Basra's tiles; Iraq reaches 37° N

    // Back to its owner, whether the override is removed or set to the owner.
    expect(buildOccupationAreas({ IRQ_basra: IRQ }).features).toHaveLength(0);
  });

  it('covers a one-zone nation completely', async () => {
    const { buildOccupationAreas } = await import('../WorldMap');
    const areas = buildOccupationAreas({ JOR_capital: COUNTRY_INDEX_BY_ID.SAU, JOR_frontier: COUNTRY_INDEX_BY_ID.SAU });
    expect(areas.features).toHaveLength(2);
  });

  it('U4: annexed zones get solid areas with no occupation stripes and grow the owner label', async () => {
    const { buildOccupationAreas, buildAnnexedAreas } = await import('../WorldMap');
    const { expandAnchorsForAnnexations, countryLabelAlpha } = await import('../MapLabelsCanvas');
    const SAU = COUNTRY_INDEX_BY_ID.SAU;
    const IRQ = COUNTRY_INDEX_BY_ID.IRQ;
    const annexed = { IRQ_basra: { owner: SAU, from: IRQ, day: 120 } };

    // Annexed zone must NOT appear in striped occupation layer
    expect(buildOccupationAreas({ IRQ_basra: SAU }, {}, annexed).features).toHaveLength(0);
    // Annexed zone appears in solid annexed layer with player gold border flag
    const solid = buildAnnexedAreas(annexed, SAU);
    expect(solid.features).toHaveLength(1);
    expect(solid.features[0]!.properties.isPlayer).toBe(true);

    // Label anchor grows after annexation and fades at near zoom
    const base = [{ countryIndex: SAU, countryId: 'SAU', nameAr: 'السعودية', lon: 45, lat: 24, spanDeg: 6, aiTier: 2, regionId: 'me' }];
    const grown = expandAnchorsForAnnexations(base, annexed);
    expect(grown[0]!.spanDeg).toBeGreaterThan(base[0]!.spanDeg);
    expect(countryLabelAlpha(3)).toBe(1);
    expect(countryLabelAlpha(6.5)).toBeLessThan(0.3);
  });
});
