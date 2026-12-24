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
});
