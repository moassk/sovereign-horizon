import { describe, expect, it } from 'vitest';
import { climateAt, heightAt, REGION, REGION_TEX_W, shadeRegion } from '../terrainBaker';

describe('regional terrain patch', () => {
  it('is much sharper than the world image (about 11 px per degree)', () => {
    expect(REGION_TEX_W / (REGION.east - REGION.west)).toBeGreaterThanOrEqual(40);
  });

  it('keeps deserts dry and only real green belts green', () => {
    expect(climateAt(50, 20).green).toBeLessThan(0.1); // Empty Quarter
    expect(climateAt(42, 28).green).toBeLessThan(0.1); // Nafud
    expect(climateAt(35, 40).green).toBeLessThan(0.1); // central Anatolia
    expect(climateAt(31.1, 30.7).green).toBeGreaterThan(0.6); // Nile delta
    expect(climateAt(51.2, 36.6).green).toBeGreaterThan(0.6); // Caspian coast
  });

  it('raises the Yemen highlands, Oman and Zagros above the flat desert', () => {
    const flat = heightAt(50, 20);
    for (const [lon, lat] of [[44.2, 14.6], [45.6, 14.4], [57.7, 23.1], [49.2, 32.8]] as const) {
      expect(heightAt(lon, lat)).toBeGreaterThan(flat + 0.3);
    }
  });

  it('leaves the sea transparent and fades out at the outer edge', () => {
    const w = 80;
    const h = 70;
    const land = new Uint8Array(w * h).fill(255);
    land[35 * w + 40] = 0;
    const rgba = shadeRegion(land, w, h);
    expect(rgba[(35 * w + 40) * 4 + 3]).toBe(0);
    expect(rgba[(35 * w + 41) * 4 + 3]).toBe(255);
    expect(rgba[35 * w * 4 + 3]).toBeLessThan(64);
  });
});
