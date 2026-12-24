import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { GRAPHICS_TIERS, loadGraphicsTier, useGraphicsStore } from '../WorldMap';

afterEach(() => vi.unstubAllGlobals());

describe('graphics tiers', () => {
  it('rises in sharpness, and low uses the smaller ground image', () => {
    const { low, medium, high } = GRAPHICS_TIERS;
    expect(low.satellite).not.toBe(medium.satellite);
    expect(medium.satellite).toBe(high.satellite);
    expect(low.maxPixelRatio).toBeLessThan(medium.maxPixelRatio);
    expect(medium.maxPixelRatio).toBeLessThan(high.maxPixelRatio);
  });

  it('saves the choice and falls back to medium on a bad value', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
    useGraphicsStore.getState().setTier('low');
    expect(loadGraphicsTier()).toBe('low');
    store.set('sh2000_graphics', 'ultra');
    expect(loadGraphicsTier()).toBe('medium');
  });
});
