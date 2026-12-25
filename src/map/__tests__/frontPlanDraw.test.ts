import { describe, expect, it } from 'vitest';
import {
  buildToothedFrontPath,
  divisionStatusLabelAr,
  ensureMinArrowLength,
  ensureMinFrontSpan,
  frontPlanStyle,
  lineToTileIds,
} from '../frontPlanDraw';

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

  it('distinguishes preparing, attacking, and paused front plans by both shape and color, with distinct arrow colors and dark outlines', () => {
    const prep = frontPlanStyle('preparing');
    const atk = frontPlanStyle('attacking');
    const paused = frontPlanStyle('paused');
    expect(new Set([prep.stroke, atk.stroke, paused.stroke]).size).toBe(3);
    expect(new Set([prep.dasharray, atk.dasharray, paused.dasharray]).size).toBe(3);
    for (const s of [prep, atk, paused]) {
      expect(s.arrowStroke).not.toBe(s.stroke);
      expect(s.outlineStroke).toBe('#020617');
      expect(s.width).toBeGreaterThanOrEqual(5);
      expect(s.arrowWidth).toBeGreaterThanOrEqual(9);
    }
  });

  it('enforces minimum screen span for front lines and attack arrows at far zoom', () => {
    const expanded = ensureMinFrontSpan([{ x: 100, y: 100 }, { x: 104, y: 100 }], 48);
    expect(Math.hypot(expanded[1]!.x - expanded[0]!.x, expanded[1]!.y - expanded[0]!.y)).toBeGreaterThanOrEqual(47.9);
    const tip = ensureMinArrowLength({ x: 50, y: 50 }, { x: 55, y: 50 }, 44);
    expect(Math.hypot(tip.x - 50, tip.y - 50)).toBeGreaterThanOrEqual(43.9);
  });

  it('formats live division status with recovery days when recovering', () => {
    expect(divisionStatusLabelAr('ready')).toBe('جاهزة');
    expect(divisionStatusLabelAr('recovering', 14)).toContain('14');
  });
});
