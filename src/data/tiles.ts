/**
 * Land tiles. The Middle East zones are split by scripts/build-tiles.mjs; every other zone of the
 * world is exactly one tile. A zone's main (city) tile always carries the zone's own id.
 */
import { SEA_ZONE_DEFS } from '../sim-core/naval';
import { getStrategicZoneGraph } from '../sim-core/theater';
import type { SeaZoneId, ZoneTerrain } from '../sim-core/types';
import generated from './generated/tiles.json';

export interface LandTile {
  id: string;
  zoneId: string;
  /** The tile holding the zone's city. */
  main: boolean;
  terrain: ZoneTerrain;
  center: [number, number];
  /** MultiPolygon rings for the map; null where the whole zone is one tile. */
  polygon: number[][][][] | null;
  neighbors: readonly string[];
  /** Neighbors reached only across a major river. */
  riverNeighbors: readonly string[];
}

interface TileSet {
  list: LandTile[];
  byId: Map<string, LandTile>;
  byZone: Map<string, LandTile[]>;
}

let cached: TileSet | null = null;

function build(): TileSet {
  const graph = getStrategicZoneGraph();
  const neighbors = new Map<string, Set<string>>();
  const list: LandTile[] = [];
  const byZone = new Map<string, LandTile[]>();

  const add = (tile: LandTile) => {
    list.push(tile);
    neighbors.set(tile.id, new Set(tile.neighbors));
    const zone = byZone.get(tile.zoneId) ?? [];
    zone.push(tile);
    byZone.set(tile.zoneId, zone);
  };

  for (const t of generated.tiles) {
    if (!graph.byId.has(t.zoneId)) continue;
    add({ ...t, terrain: t.terrain as ZoneTerrain, center: t.center as [number, number] });
  }
  for (const z of graph.zones) {
    if (byZone.has(z.id)) continue;
    add({
      id: z.id,
      zoneId: z.id,
      main: true,
      terrain: z.terrain,
      center: [z.lng, z.lat],
      polygon: null,
      neighbors: [],
      riverNeighbors: [],
    });
  }

  // Zones that border each other must have at least one pair of bordering tiles.
  for (const zone of graph.zones) {
    for (const otherId of zone.landNeighbors) {
      const mine = byZone.get(zone.id)!;
      const theirs = byZone.get(otherId);
      if (!theirs || mine.some((a) => theirs.some((b) => neighbors.get(a.id)!.has(b.id)))) continue;
      let best: [LandTile, LandTile] | null = null;
      let bestD = Infinity;
      for (const a of mine) {
        for (const b of theirs) {
          const d = (a.center[0] - b.center[0]) ** 2 + (a.center[1] - b.center[1]) ** 2;
          if (d < bestD) [bestD, best] = [d, [a, b]];
        }
      }
      neighbors.get(best![0].id)!.add(best![1].id);
      neighbors.get(best![1].id)!.add(best![0].id);
    }
  }
  for (const tile of list) tile.neighbors = [...neighbors.get(tile.id)!].sort();

  return { list, byId: new Map(list.map((t) => [t.id, t])), byZone };
}

function tiles(): TileSet {
  cached ??= build();
  return cached;
}

export function getLandTiles(): readonly LandTile[] {
  return tiles().list;
}

export function getTile(tileId: string): LandTile | undefined {
  return tiles().byId.get(tileId);
}

export function getZoneTiles(zoneId: string): readonly LandTile[] {
  return tiles().byZone.get(zoneId) ?? [];
}

/* ---------------- Sea tiles ---------------- */

export interface SeaTile {
  id: string;
  zoneId: SeaZoneId;
  center: [number, number];
  neighbors: readonly string[];
}

let cachedSea: Map<string, SeaTile> | null = null;

/** Split seas come from the generated data; every other sea zone is one tile with the zone's id. */
function seaTiles(): Map<string, SeaTile> {
  if (cachedSea) return cachedSea;
  const out = new Map<string, SeaTile>();
  const links = new Map<string, Set<string>>();
  for (const t of generated.sea) {
    out.set(t.id, { ...t, zoneId: t.zoneId as SeaZoneId, center: t.center as [number, number] });
    links.set(t.id, new Set(t.neighbors));
  }
  const split = new Set(generated.sea.map((t) => t.zoneId));
  for (const zone of Object.values(SEA_ZONE_DEFS)) {
    if (split.has(zone.id)) continue;
    out.set(zone.id, { id: zone.id, zoneId: zone.id, center: [zone.lng, zone.lat], neighbors: [] });
    links.set(zone.id, new Set(zone.adjacentSeaZones.filter((z) => !split.has(z))));
  }
  for (const [id, set] of links) {
    for (const n of set) links.get(n)?.add(id);
  }
  for (const [id, set] of links) out.get(id)!.neighbors = [...set].sort();
  cachedSea = out;
  return out;
}

export function getSeaTile(tileId: string): SeaTile | undefined {
  return seaTiles().get(tileId);
}

export function getSeaTiles(): SeaTile[] {
  return [...seaTiles().values()];
}

/** Outline stretches between sea tiles, for the navy lens. */
export function getSeaBorders(): number[][][] {
  return generated.seaBorders;
}

/** Shortest way over sea tiles: the tiles after `from` up to `to` (empty when already there). */
export function findSeaPath(from: string, to: string): string[] {
  const came = new Map<string, string>([[from, from]]);
  const open = [from];
  for (let i = 0; i < open.length && !came.has(to); i++) {
    for (const next of getSeaTile(open[i])?.neighbors ?? []) {
      if (came.has(next)) continue;
      came.set(next, open[i]);
      open.push(next);
    }
  }
  if (!came.has(to)) return [];
  const path: string[] = [];
  for (let step = to; step !== from; step = came.get(step)!) path.unshift(step);
  return path;
}
