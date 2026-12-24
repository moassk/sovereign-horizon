import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

describe('3D3.2 — sea tiles on the map', () => {
  it('turns a click on water into the nearest sea tile', async () => {
    const { nearestSeaTile } = await import('../TacticalMapOverlay');
    expect(nearestSeaTile(56.5, 25.9)?.id).toBe('strait_of_hormuz');
    expect(nearestSeaTile(50.7, 28.0)?.id).toBe('arabian_gulf.3');
    expect(nearestSeaTile(10, -60)).toBeUndefined();
  });

  it('shapes own, allied and other fleets differently', async () => {
    const { fleetBadgeShape } = await import('../TacticalMapOverlay');
    const shapes = [fleetBadgeShape(true), fleetBadgeShape(false, true), fleetBadgeShape(false, false)];
    expect(new Set(shapes).size).toBe(3);
  });
});
