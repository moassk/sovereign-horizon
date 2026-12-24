/** Box selection of division counters (shift-drag on the map). */
import { getStrategicZoneById, type DivisionUnit } from '../sim-core';

export interface SelectionBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function boxBetween(a: { x: number; y: number }, b: { x: number; y: number }): SelectionBox {
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) };
}

/** Ids of the divisions whose counter (at its zone's centre) lies inside the box. */
export function divisionsInBox(
  divisions: readonly DivisionUnit[],
  box: SelectionBox,
  project: (lng: number, lat: number) => { x: number; y: number } | null,
): number[] {
  return divisions
    .filter((d) => {
      const zone = getStrategicZoneById(d.zoneId);
      const pt = zone && project(zone.lng, zone.lat);
      return pt && pt.x >= box.left && pt.x <= box.left + box.width && pt.y >= box.top && pt.y <= box.top + box.height;
    })
    .map((d) => d.id);
}
