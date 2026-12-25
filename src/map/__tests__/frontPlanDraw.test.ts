import { describe, expect, it } from 'vitest';
import { buildToothedFrontPath, divisionStatusLabelAr, frontPlanStyle, lineToTileIds } from '../frontPlanDraw';

describe('U5 — front plan drawing helpers', () => {
  it('converts a drawn polyline into ordered unique tile IDs without skipping intermediate tiles', () => {
    const mockResolve = (lng: number, _lat: number) => {
      if (lng < 42) return { id: 'tile_a' };
      if (lng < 44) return { id: 'tile_b' };
      if (lng < 46) return { id: 'tile_c' };
      return { id: 'tile_d' };
    };
    // Only two endpoints far apart; intermediate sampling must catch tile_b and tile_c in order.
    const tiles = lineToTileIds(
      [
        { lng: 41, lat: 24 },
        { lng: 47, lat: 24 },
      ],
      mockResolve,
    );
    expect(tiles).toEqual(['tile_a', 'tile_b', 'tile_c', 'tile_d']);
  });

  it('builds a toothed SVG path along a front line', () => {
    const path = buildToothedFrontPath([
      { x: 0, y: 0 },
      { x: 60, y: 0 },
    ]);
    expect(path.startsWith('M 0.0 0.0 L 60.0 0.0')).toBe(true);
    // Contains perpendicular tooth segments
    expect(path.split(' M ').length).toBeGreaterThan(2);
  });

  it('distinguishes preparing, attacking, and paused front plans by both shape and color', () => {
    const prep = frontPlanStyle('preparing');
    const atk = frontPlanStyle('attacking');
    const paused = frontPlanStyle('paused');
    expect(new Set([prep.stroke, atk.stroke, paused.stroke]).size).toBe(3);
    expect(new Set([prep.dasharray, atk.dasharray, paused.dasharray]).size).toBe(3);
  });

  it('formats live division status with recovery days when recovering', () => {
    expect(divisionStatusLabelAr('ready')).toBe('جاهزة');
    expect(divisionStatusLabelAr('recovering', 14)).toContain('14');
  });
});
