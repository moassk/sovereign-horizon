import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

describe('continuous world scrolling', () => {
  it('moves a point to the world copy under the camera', async () => {
    const { nearestLng } = await import('../WorldMap');
    expect(nearestLng(-175, 175)).toBe(185);
    expect(nearestLng(175, -175)).toBe(-185);
    expect(nearestLng(46, 43)).toBe(46);
    expect(nearestLng(-175, 535)).toBe(545);
  });
});
