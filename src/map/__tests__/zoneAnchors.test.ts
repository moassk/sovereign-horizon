import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../../data';
import { getStrategicZoneGraph } from '../../sim-core/theater';
import { isPointInCountry } from '../worldGeoJson';

const CORE = new Set(['SAU', 'ARE', 'IRN', 'IRQ', 'EGY', 'TUR', 'USA', 'RUS', 'CHN']);

describe('zone coordinates', () => {
  const { zones } = getStrategicZoneGraph();

  it('places every non-core zone inside its own country', () => {
    const wrong = zones
      .filter((z) => !CORE.has(z.countryId) && !isPointInCountry(z.countryIndex, z.lng, z.lat))
      .map((z) => z.id);
    expect(wrong).toEqual([]);
  });

  it('never places a core zone inside a neighbour', () => {
    for (const z of zones.filter((x) => CORE.has(x.countryId))) {
      const other = COUNTRIES.findIndex((_, i) => i !== z.countryIndex && isPointInCountry(i, z.lng, z.lat));
      expect(other < 0 ? null : `${z.id} in ${COUNTRIES[other].countryId}`).toBeNull();
    }
  });

  it('no longer draws Yemen at Jordan', () => {
    const yem = zones.find((z) => z.id === 'YEM_capital')!;
    expect(yem.lat).toBeLessThan(20);
    expect(zones.find((z) => z.id === 'SAU_tabuk')!.landNeighbors).not.toContain('YEM_capital');
  });
});
