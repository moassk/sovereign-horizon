import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

describe('fleet badges', () => {
  it('tell own and foreign ships apart without colour', async () => {
    const { fleetBadgeShape } = await import('../TacticalMapOverlay');
    const shape = (cls: string) => cls.split(' ').filter((c) => /^(rounded|border-(solid|dashed))/.test(c));
    expect(shape(fleetBadgeShape(true))).toEqual(['rounded-full', 'border-solid']);
    expect(shape(fleetBadgeShape(false))).toEqual(['rounded-none', 'border-dashed']);
  });
});
