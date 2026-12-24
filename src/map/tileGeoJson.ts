/** Map geometry of the land tiles: tile outlines, borders between zones, and hit testing. */
import type { FeatureCollection, MultiLineString, Position } from 'geojson';
import { getLandTiles, type LandTile } from '../data/tiles';

/** Even-odd test over every ring of a tile. */
function contains(tile: LandTile, lng: number, lat: number): boolean {
  let inside = false;
  for (const rings of tile.polygon ?? []) {
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[i];
        if (y1 > lat !== y2 > lat && lng < x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside;
      }
    }
  }
  return inside;
}

/** The split tile under a point, if any (single-tile zones have no shape of their own). */
export function findTileAt(lng: number, lat: number): LandTile | undefined {
  return getLandTiles().find((t) => t.polygon && contains(t, lng, lat));
}

export type TileBorderKind = 'tile' | 'zone';

let cached: FeatureCollection<MultiLineString, { kind: TileBorderKind }> | null = null;

/** All tile outlines, plus the stretches of them that separate two different zones. */
export function getTileBorders(): FeatureCollection<MultiLineString, { kind: TileBorderKind }> {
  if (cached) return cached;
  const split = getLandTiles().filter((t) => t.polygon);
  const outlines: Position[][] = [];
  const zoneEdges: Position[][] = [];
  for (const tile of split) {
    for (const rings of tile.polygon!) {
      for (const ring of rings) {
        outlines.push(ring);
        for (let i = 0; i + 1 < ring.length; i++) {
          const [a, b] = [ring[i], ring[i + 1]];
          const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (length === 0) continue;
          // Look just across the edge, on both sides, for a tile of another zone.
          const mx = (a[0] + b[0]) / 2;
          const my = (a[1] + b[1]) / 2;
          const nx = (-(b[1] - a[1]) / length) * 0.03;
          const ny = ((b[0] - a[0]) / length) * 0.03;
          const across = split.some(
            (o) => o.zoneId !== tile.zoneId && (contains(o, mx + nx, my + ny) || contains(o, mx - nx, my - ny)),
          );
          if (across) zoneEdges.push([a, b]);
        }
      }
    }
  }
  const line = (kind: TileBorderKind, coordinates: Position[][]) => ({
    type: 'Feature' as const,
    properties: { kind },
    geometry: { type: 'MultiLineString' as const, coordinates },
  });
  cached = { type: 'FeatureCollection', features: [line('tile', outlines), line('zone', zoneEdges)] };
  return cached;
}
