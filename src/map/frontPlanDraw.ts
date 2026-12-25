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
  toothHeight = 5,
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

/** Visual style for front plans: preparing, attacking, and paused differ in both shape (dash) and color. */
export function frontPlanStyle(state: FrontPlan['state']): {
  stroke: string;
  dasharray: string;
  width: number;
  labelAr: string;
} {
  switch (state) {
    case 'attacking':
      return {
        stroke: '#22c55e',
        dasharray: 'none',
        width: 5,
        labelAr: FRONT_PLAN_AR.states.attacking,
      };
    case 'paused':
      return {
        stroke: '#94a3b8',
        dasharray: '2 6',
        width: 3,
        labelAr: FRONT_PLAN_AR.states.paused,
      };
    case 'preparing':
    default:
      return {
        stroke: '#f59e0b',
        dasharray: '8 4',
        width: 4,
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
