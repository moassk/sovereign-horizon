/** Box selection of division counters and click-vs-drag gesture classification. */
import { getTile } from '../data/tiles';
import { getStrategicZoneById, type DivisionUnit } from '../sim-core';

export interface SelectionBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Point2D {
  x: number;
  y: number;
}

/** Minimum pointer travel in pixels before a press becomes a drag gesture. */
export const DRAG_THRESHOLD_PX = 6;

export function boxBetween(a: Point2D, b: Point2D): SelectionBox {
  return {
    left: Math.min(a.x, b.x),
    top: Math.min(a.y, b.y),
    width: Math.abs(a.x - b.x),
    height: Math.abs(a.y - b.y),
  };
}

/** True when pointer travel meets or exceeds the drag threshold. */
export function isDragGesture(a: Point2D, b: Point2D, threshold = DRAG_THRESHOLD_PX): boolean {
  return Math.hypot(b.x - a.x, b.y - a.y) >= threshold;
}

/** Distinguishes a short click (e.g. right-click march) from a drag (e.g. right-drag pan). */
export function classifyPointerGesture(
  start: Point2D,
  end: Point2D,
  threshold = DRAG_THRESHOLD_PX,
): 'click' | 'drag' {
  return isDragGesture(start, end, threshold) ? 'drag' : 'click';
}

/** Ids of the divisions whose counter (at its tile or zone centre) lies inside the box. */
export function divisionsInBox(
  divisions: readonly DivisionUnit[],
  box: SelectionBox,
  project: (lng: number, lat: number) => Point2D | null,
): number[] {
  return divisions
    .filter((d) => {
      const tile = d.tileId ? getTile(d.tileId) : undefined;
      const zone = getStrategicZoneById(d.zoneId);
      const lng = tile ? tile.center[0] : zone?.lng;
      const lat = tile ? tile.center[1] : zone?.lat;
      if (lng === undefined || lat === undefined) return false;
      const pt = project(lng, lat);
      return (
        pt !== null &&
        pt.x >= box.left &&
        pt.x <= box.left + box.width &&
        pt.y >= box.top &&
        pt.y <= box.top + box.height
      );
    })
    .map((d) => d.id);
}
