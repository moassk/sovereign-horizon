/**
 * Lines that follow the ground: the border between what each nation really holds today, and the
 * stretch of it that a front plan covers. Both are cut from the real outlines of the tiles.
 */
import type { FeatureCollection, MultiLineString, Position } from 'geojson';
import { getLandTiles, getTile, type LandTile } from '../data/tiles';
import { getStrategicZoneById } from '../sim-core/theater';
import { findTileAt } from './tileGeoJson';

export interface TileEdge {
  a: Position;
  b: Position;
  /** The tile just across the edge. */
  across: string;
}

const edgeCache = new Map<string, TileEdge[]>();

/** The stretches of a tile's outline that touch another tile. Only tiles with a shape have any. */
export function tileEdges(tile: LandTile): TileEdge[] {
  const known = edgeCache.get(tile.id);
  if (known) return known;
  const out: TileEdge[] = [];
  for (const rings of tile.polygon ?? []) {
    for (const ring of rings) {
      for (let i = 0; i + 1 < ring.length; i++) {
        const [a, b] = [ring[i], ring[i + 1]];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length === 0) continue;
        const mx = (a[0] + b[0]) / 2;
        const my = (a[1] + b[1]) / 2;
        const nx = -(b[1] - a[1]) / length;
        const ny = (b[0] - a[0]) / length;
        // The outlines of two countries do not meet exactly: look a little further when needed.
        let across: LandTile | undefined;
        for (const step of [0.03, 0.1]) {
          across = [findTileAt(mx + nx * step, my + ny * step), findTileAt(mx - nx * step, my - ny * step)].find(
            (t) => t && t.id !== tile.id,
          );
          if (across) break;
        }
        if (across) out.push({ a, b, across: across.id });
      }
    }
  }
  edgeCache.set(tile.id, out);
  return out;
}

export type HolderOf = (tileId: string) => number;

/** Who holds each tile now: the tile itself, then its zone, then the nation it belongs to. */
export function holderLookup(zoneControl: Record<string, number>, tileControl: Record<string, number>): HolderOf {
  return (tileId) => {
    const zoneId = getTile(tileId)?.zoneId ?? tileId;
    return tileControl[tileId] ?? zoneControl[zoneId] ?? getStrategicZoneById(zoneId)?.countryIndex ?? -1;
  };
}

/** The moved border: every edge with a different holder on each side, where one side is not at home. */
export function buildFrontier(
  zoneControl: Record<string, number>,
  tileControl: Record<string, number>,
): FeatureCollection<MultiLineString, Record<string, never>> {
  const holder = holderLookup(zoneControl, tileControl);
  const home = (id: string) => getStrategicZoneById(getTile(id)!.zoneId)?.countryIndex ?? -1;
  const touched = new Set<string>([
    ...Object.keys(tileControl),
    ...getLandTiles().filter((t) => zoneControl[t.zoneId] !== undefined).map((t) => t.id),
  ]);
  const lines: Position[][] = [];
  for (const id of touched) {
    const tile = getTile(id);
    if (!tile || holder(id) === home(id)) continue;
    for (const e of tileEdges(tile)) if (holder(e.across) !== holder(id)) lines.push([e.a, e.b]);
  }
  return {
    type: 'FeatureCollection',
    features: lines.length > 0 ? [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: lines } }] : [],
  };
}

/** Joins loose edges that share an end into as few long lines as possible. */
export function joinEdges(edges: readonly { a: Position; b: Position }[], tolerance = 0.12): Position[][] {
  const near = (p: Position, q: Position) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= tolerance;
  const left = edges.map((e) => [e.a, e.b]);
  const out: Position[][] = [];
  while (left.length > 0) {
    const line = left.pop()!;
    for (let grown = true; grown; ) {
      grown = false;
      for (let i = 0; i < left.length; i++) {
        const [a, b] = left[i];
        const head = line[0];
        const tail = line[line.length - 1];
        if (near(a, tail)) line.push(b);
        else if (near(b, tail)) line.push(a);
        else if (near(b, head)) line.unshift(a);
        else if (near(a, head)) line.unshift(b);
        else continue;
        left.splice(i, 1);
        grown = true;
        break;
      }
    }
    out.push(line);
  }
  return out;
}

/** The line of a front plan: where its own tiles touch land that the target holds. */
export function frontPlanLines(frontTiles: readonly string[], target: number, holder: HolderOf): Position[][] {
  const edges = frontTiles.flatMap((id) => {
    const tile = getTile(id);
    return tile ? tileEdges(tile).filter((e) => holder(e.across) === target) : [];
  });
  return joinEdges(edges);
}
