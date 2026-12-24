import { describe, expect, it, vi } from 'vitest';

// The map engine needs a browser; only the pure cluster builder is under test.
vi.mock('maplibre-gl', () => ({ Map: class {}, setWorkerUrl: () => {} }));

describe('city clusters', () => {
  it('draws a big city larger and denser than a small town', async () => {
    const { buildCityClusters } = await import('../WorldMap');
    const all = buildCityClusters().features;
    const near = (lng: number, lat: number) =>
      all.filter((f) => Math.hypot(f.geometry.coordinates[0] - lng, f.geometry.coordinates[1] - lat) < 0.45);
    const riyadh = near(46.72, 24.69);
    const tabuk = near(36.57, 28.38);
    expect(riyadh.length).toBeGreaterThan(tabuk.length * 3);
  });
});
