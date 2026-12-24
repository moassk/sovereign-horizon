import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { MAP_CITIES } from '../MapLabelsCanvas';
import { placeNameAt, quickBuildCommand } from '../WorldMap';

describe('quick build on the map', () => {
  it('maps Shift to maximum and Ctrl to top of queue', () => {
    expect(quickBuildCommand(3, 'radar', {})).toMatchObject({ max: false, toTop: false });
    expect(quickBuildCommand(3, 'radar', { shiftKey: true })).toMatchObject({ max: true, toTop: false });
    expect(quickBuildCommand(3, 'radar', { ctrlKey: true })).toMatchObject({ max: false, toTop: true });
  });

  it('names the clicked city, else the country', () => {
    const city = MAP_CITIES[0];
    expect(placeNameAt(city.lng, city.lat, 'x')).toBe(city.nameAr);
    expect(placeNameAt(0, -60, 'x')).toBe('x');
  });
});
