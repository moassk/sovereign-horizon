/** Pure helpers for U5 front plans: converting a drawn line to tile IDs, toothed SVG paths, and state styles. */
import { FRONT_PLAN_AR, daysAr } from '../i18n/ar';
import type { FrontPlan } from '../sim-core';

export type DivisionStatusCode = 'ready' | 'moving' | 'fighting' | 'retreating' | 'recovering';
import { findTileAt } from './tileGeoJson';

export interface LngLatPoint {
  lng: number;
  lat: number;
}

export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Converts a sequence of drawn map coordinates into an ordered list of unique land tile IDs.
 * Samples intermediate points along long segments so fast pointer drags never skip over tiles.
 */
export function lineToTileIds(
  points: readonly LngLatPoint[],
  resolveTile: (lng: number, lat: number) => { id: string } | undefined = findTileAt,
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const record = (lng: number, lat: number) => {
    const tile = resolveTile(lng, lat);
    if (tile && !seen.has(tile.id)) {
      seen.add(tile.id);
      out.push(tile.id);
    }
  };

  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    record(a.lng, a.lat);
    if (i + 1 < points.length) {
      const b = points[i + 1]!;
      const dist = Math.hypot(b.lng - a.lng, b.lat - a.lat);
      const steps = Math.min(32, Math.max(1, Math.ceil(dist / 0.25)));
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        record(a.lng + (b.lng - a.lng) * t, a.lat + (b.lat - a.lat) * t);
      }
    }
  }
  return out;
}

/** Builds an SVG path string with perpendicular teeth along a polyline (HOI4-style front line). */
export function buildToothedFrontPath(
  points: readonly ScreenPoint[],
  toothHeight = 8,
  spacing = 14,
): string {
  if (points.length < 2) return '';
  let d = `M ${points[0]!.x.toFixed(1)} ${points[0]!.y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i]!.x.toFixed(1)} ${points[i]!.y.toFixed(1)}`;
  }
  // Add alternating teeth along each segment
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!;
    const b = points[i + 1]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < spacing) continue;
    const nx = -dy / len;
    const ny = dx / len;
    const count = Math.floor(len / spacing);
    for (let k = 1; k <= count; k++) {
      const t = k / (count + 1);
      const mx = a.x + dx * t;
      const my = a.y + dy * t;
      d += ` M ${mx.toFixed(1)} ${my.toFixed(1)} L ${(mx + nx * toothHeight).toFixed(1)} ${(my + ny * toothHeight).toFixed(1)}`;
    }
  }
  return d;
}

/** Drops points closer than `gap` pixels to the last one kept, so that a jagged border reads as one line. */
export function thinOut(points: readonly ScreenPoint[], gap: number): ScreenPoint[] {
  const out: ScreenPoint[] = [];
  points.forEach((p, i) => {
    const last = out[out.length - 1];
    if (!last || i === points.length - 1 || Math.hypot(p.x - last.x, p.y - last.y) >= gap) out.push(p);
  });
  return out;
}

/**
 * Ensures a polyline or vector stays clearly visible on the map even at far zoom levels
 * by enforcing a minimum screen-pixel span around its midpoint (for fronts) or from start (for arrows).
 */
export function ensureMinFrontSpan(points: readonly ScreenPoint[], minPx = 48): ScreenPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    const p = points[0]!;
    const half = minPx / 2;
    return [
      { x: p.x - half, y: p.y },
      { x: p.x + half, y: p.y },
    ];
  }
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const span = Math.hypot(last.x - first.x, last.y - first.y);
  if (span >= minPx) return [...points];
  const mx = (first.x + last.x) / 2;
  const my = (first.y + last.y) / 2;
  const ux = span > 0.01 ? (last.x - first.x) / span : 1;
  const uy = span > 0.01 ? (last.y - first.y) / span : 0;
  const half = minPx / 2;
  return [
    { x: mx - ux * half, y: my - uy * half },
    { x: mx + ux * half, y: my + uy * half },
  ];
}

export function ensureMinArrowLength(start: ScreenPoint, end: ScreenPoint, minPx = 44): ScreenPoint {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy);
  if (len >= minPx) return end;
  const ux = len > 0.01 ? dx / len : 1;
  const uy = len > 0.01 ? dy / len : 0;
  return { x: start.x + ux * minPx, y: start.y + uy * minPx };
}

/**
 * Visual style for front plans:
 * - Front line uses cool/defensive colors (cyan / emerald / bright silver) with dark outline.
 * - Attack arrow uses warm/offensive colors (orange-red / crimson / rose) with dark outline.
 * Preparing, attacking, and paused differ in both shape (dash) and color.
 */
export function frontPlanStyle(state: FrontPlan['state']): {
  stroke: string;
  arrowStroke: string;
  outlineStroke: string;
  dasharray: string;
  width: number;
  arrowWidth: number;
  labelAr: string;
} {
  switch (state) {
    case 'attacking':
      return {
        // Blue like every line of ours: a thick green one was taken for a stray model over Yemen.
        stroke: '#7dd3fc',
        arrowStroke: '#ef4444',
        outlineStroke: '#020617',
        dasharray: 'none',
        width: 5.5,
        arrowWidth: 9.5,
        labelAr: FRONT_PLAN_AR.states.attacking,
      };
    case 'paused':
      return {
        stroke: '#e2e8f0',
        arrowStroke: '#fb7185',
        outlineStroke: '#020617',
        dasharray: '3 6',
        width: 5,
        arrowWidth: 9,
        labelAr: FRONT_PLAN_AR.states.paused,
      };
    case 'preparing':
    default:
      return {
        stroke: '#38bdf8',
        arrowStroke: '#f97316',
        outlineStroke: '#020617',
        dasharray: '10 5',
        width: 5.5,
        arrowWidth: 9.5,
        labelAr: FRONT_PLAN_AR.states.preparing,
      };
  }
}

/** Plain Arabic label for a division's live operational status. */
export function divisionStatusLabelAr(
  status: DivisionStatusCode | undefined,
  daysToFull?: number | null,
): string {
  const base = FRONT_PLAN_AR.divStatus[status ?? 'ready'];
  if (status === 'recovering' && typeof daysToFull === 'number' && daysToFull > 0) {
    return `${base} (${daysAr(daysToFull)})`;
  }
  return base;
}
