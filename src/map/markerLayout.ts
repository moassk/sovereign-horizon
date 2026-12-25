/**
 * One layout pass for everything drawn above the map: battles, division counters, the player's name,
 * march targets, air wings, fleets and convoys. Markers are placed in priority order and a later one
 * slides to the nearest free spot, so nothing sits on top of anything else.
 */

import type { Map as MapLibreMap } from 'maplibre-gl';

/** Map size in CSS pixels, without asking the page to lay itself out. */
export function viewSize(map: MapLibreMap): { width: number; height: number } {
  const { width, height } = map.getCanvas();
  const ratio = map.getPixelRatio();
  return { width: width / ratio, height: height / ratio };
}

/** Changes whenever markers must be placed again. */
export function cameraKey(map: MapLibreMap): string {
  const c = map.getCenter();
  const { width, height } = map.getCanvas();
  return `${c.lng}|${c.lat}|${map.getZoom()}|${width}|${height}`;
}

/** Left, top, right, bottom in screen pixels. */
export type Box = [number, number, number, number];

const GAP = 3;

export function overlaps(a: Box, b: Box): boolean {
  return a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
}

/** The smallest shift (up to `maxShift` pixels) that takes `home` clear of every taken box, or null. */
export function placeBox(home: Box, taken: readonly Box[], maxShift: number): { dx: number; dy: number } | null {
  if (!taken.some((b) => overlaps(home, b))) return { dx: 0, dy: 0 };
  const near = taken.filter(
    (b) =>
      b[0] < home[2] + maxShift && b[2] > home[0] - maxShift && b[1] < home[3] + maxShift && b[3] > home[1] - maxShift,
  );
  const xs = [0];
  const ys = [0];
  for (const b of near) {
    xs.push(b[0] - GAP - home[2], b[2] + GAP - home[0]);
    ys.push(b[1] - GAP - home[3], b[3] + GAP - home[1]);
  }
  let best: { dx: number; dy: number } | null = null;
  let bestD = maxShift * maxShift + 1;
  for (const dx of xs) {
    for (const dy of ys) {
      const d = dx * dx + dy * dy;
      if (d >= bestD) continue;
      const moved: Box = [home[0] + dx, home[1] + dy, home[2] + dx, home[3] + dy];
      if (near.some((b) => overlaps(moved, b))) continue;
      bestD = d;
      best = { dx, dy };
    }
  }
  return best;
}

export interface Marker<T> {
  /** The true place on the map; a marker moved far from it gets a leader line back to it. */
  x: number;
  y: number;
  box: Box;
  maxShift: number;
  /** Left out when there is no room, instead of covering something more important. */
  optional?: boolean;
  data: T;
}

export interface PlacedMarker<T> extends Marker<T> {
  dx: number;
  dy: number;
}

/** Places markers in the order given: the first ones keep their own spot. */
export function layoutMarkers<T>(markers: readonly Marker<T>[]): PlacedMarker<T>[] {
  const taken: Box[] = [];
  const out: PlacedMarker<T>[] = [];
  for (const m of markers) {
    const spot = placeBox(m.box, taken, m.maxShift);
    if (!spot && m.optional) continue;
    const { dx, dy } = spot ?? { dx: 0, dy: 0 };
    const box: Box = [m.box[0] + dx, m.box[1] + dy, m.box[2] + dx, m.box[3] + dy];
    taken.push(box);
    out.push({ ...m, box, dx, dy });
  }
  return out;
}

// The label canvas reads the marker boxes from here, for the same camera, without touching the DOM.
let source: (() => Box[]) | null = null;
const listeners = new Set<() => void>();

export function publishMarkerBoxes(boxes: (() => Box[]) | null): void {
  source = boxes;
  listeners.forEach((l) => l());
}

export function currentMarkerBoxes(): Box[] {
  return source?.() ?? [];
}

export function onMarkerBoxes(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Counters and badges lie above the map and would swallow its gestures. This hands the wheel, a drag
 * and a right-click on one of them to the map below; a plain click still belongs to the marker.
 */
export function passGesturesToMap(root: HTMLElement, canvas: HTMLElement): () => void {
  let down: { x: number; y: number } | null = null;
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    canvas.dispatchEvent(new WheelEvent('wheel', e));
  };
  const onMouse = (e: MouseEvent) => {
    if (e.type === 'mousedown') down = { x: e.clientX, y: e.clientY };
    if (e.type === 'contextmenu') {
      e.preventDefault();
      // A counter knows its own zone and takes the march order itself.
      if (e.target instanceof Element && e.target.closest('[data-march]')) return;
    }
    canvas.dispatchEvent(new MouseEvent(e.type, e));
  };
  const onClick = (e: MouseEvent) => {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) e.stopPropagation();
  };
  root.addEventListener('wheel', onWheel, { passive: false });
  root.addEventListener('mousedown', onMouse);
  root.addEventListener('contextmenu', onMouse);
  root.addEventListener('click', onClick, { capture: true });
  return () => {
    root.removeEventListener('wheel', onWheel);
    root.removeEventListener('mousedown', onMouse);
    root.removeEventListener('contextmenu', onMouse);
    root.removeEventListener('click', onClick, { capture: true });
  };
}
