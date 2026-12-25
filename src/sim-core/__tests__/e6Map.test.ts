import { describe, expect, it } from 'vitest';
import generated from '../../data/generated/tiles.json';
import { getLandTiles, getTile } from '../../data/tiles';
import { createWorld, exportWorldState, importWorldState, runDays } from '..';
import { getStrategicZoneGraph } from '../theater';

type Point = readonly number[];
const tiles = generated.tiles as unknown as Array<{ id: string; zoneId: string; countryId: string; main: boolean; center: Point; polygon: Point[][][] }>;
const graph = getStrategicZoneGraph();
const km = (a: Point, b: Point) =>
  Math.hypot((a[0] - b[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180), a[1] - b[1]) * 111.2;

function inside([x, y]: Point, polygon: Point[][][]): boolean {
  let odd = false;
  for (const ring of polygon.flat()) {
    for (let i = 1; i < ring.length; i++) {
      const [[x1, y1], [x2, y2]] = [ring[i - 1], ring[i]];
      if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) odd = !odd;
    }
  }
  return odd;
}

const ringArea = (ring: Point[]) =>
  Math.abs(ring.slice(1).reduce((s, p, i) => s + ring[i][0] * p[1] - p[0] * ring[i][1], 0) / 2);
const areaKm2 = (t: (typeof tiles)[number]) =>
  t.polygon.reduce((s, rings) => s + rings.reduce((r, ring, i) => r + (i === 0 ? 1 : -1) * ringArea(ring), 0), 0) *
  111.2 ** 2 * Math.cos((t.center[1] * Math.PI) / 180);

/** Every piece of line with its direction, and the tile that lies on its left. */
const walked = new Map<string, string[]>();
for (const t of tiles) {
  for (const ring of t.polygon.flat()) {
    for (let i = 1; i < ring.length; i++) {
      const key = `${ring[i - 1]}>${ring[i]}`;
      walked.set(key, [...(walked.get(key) ?? []), t.id]);
    }
  }
}

describe('E6 — natural tile borders', () => {
  it('never lays two tiles over the same ground, and inner borders are the same line for both', () => {
    // Each directed piece belongs to one tile; the other side of it, walked backwards, to its neighbour.
    expect([...walked.values()].filter((owners) => owners.length > 1)).toEqual([]);
    const countryOf = new Map(tiles.map((t) => [t.id, t.countryId]));
    let shared = 0;
    for (const [key, [id]] of walked) {
      const [a, b] = key.split('>');
      const other = walked.get(`${b}>${a}`)?.[0];
      if (other && countryOf.get(other) === countryOf.get(id)) shared++;
      expect(other).not.toBe(id);
    }
    expect(shared).toBeGreaterThan(2000);
  });

  it('leaves no gap: a grid point inside a country lies in exactly one tile, and no hole lies between tiles', () => {
    // Without gaps, a line that has a tile on one side only is a coast or an outer frontier. Such lines
    // close into rings; a gap would be a ring of them inside the land with no sea or foreign ground in it.
    const boxes = tiles.map((t) => {
      const pts = t.polygon.flat(2);
      return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
    });
    const at = (p: Point) => tiles.filter((t, i) => p[0] >= boxes[i][0] && p[0] <= boxes[i][2] && p[1] >= boxes[i][1] && p[1] <= boxes[i][3] && inside(p, t.polygon));
    let land = 0;
    for (let x = 34.51; x < 60; x += 0.5) {
      for (let y = 16.51; y < 38; y += 0.5) {
        const here = at([x, y]);
        expect(here.length).toBeLessThanOrEqual(1);
        land += here.length;
      }
    }
    expect(land).toBeGreaterThan(1200);
    // Both sides of every inner line are covered right next to it.
    let checked = 0;
    for (const [key, [id]] of walked) {
      const [a, b] = key.split('>').map((s) => s.split(',').map(Number));
      if (!walked.has(`${b}>${a}`) || ++checked % 9 !== 0) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len < 0.02) continue;
      const mid = [(a[0] + b[0]) / 2 - ((b[1] - a[1]) / len) * 0.0004, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / len) * 0.0004];
      expect(at(mid).map((t) => t.id)).toEqual([id]);
    }
  });

  it('bends its borders instead of drawing straight cells', () => {
    // Points on inner borders of Saudi Arabia: the old cells had a handful of long straight lines.
    const lengths: number[] = [];
    for (const [key, [id]] of walked) {
      const [a, b] = key.split('>');
      if (!id.startsWith('SAU_') || !walked.get(`${b}>${a}`)?.[0].startsWith('SAU_')) continue;
      lengths.push(km(a.split(',').map(Number), b.split(',').map(Number)));
    }
    lengths.sort((a, b) => a - b);
    expect(lengths[Math.floor(lengths.length / 2)]).toBeLessThan(30);
  });

  it('puts each city inside its own tile, and makes city tiles the small ones', () => {
    for (const t of tiles.filter((x) => x.main)) {
      const zone = graph.byId.get(t.zoneId)!;
      expect([t.id, inside(t.center, t.polygon)]).toEqual([t.id, true]);
      expect([t.id, km(t.center, [zone.lng, zone.lat]) < 12]).toEqual([t.id, true]);
    }
    for (const id of ['SAU', 'IRQ', 'IRN', 'EGY', 'TUR', 'YEM']) {
      const mine = tiles.filter((t) => t.countryId === id);
      const mean = (list: typeof tiles) => list.reduce((s, t) => s + areaKm2(t), 0) / list.length;
      expect([id, mean(mine.filter((t) => t.main)) < 0.75 * mean(mine.filter((t) => !t.main))]).toEqual([id, true]);
    }
  });

  it('reaches every tile of a mainland on foot', () => {
    const seen = new Set(['SAU_riyadh']);
    const open = ['SAU_riyadh'];
    while (open.length) for (const n of getTile(open.pop()!)!.neighbors) if (!seen.has(n)) seen.add(n), open.push(n);
    expect(tiles.filter((t) => t.countryId !== 'BHR' && !seen.has(t.id)).map((t) => t.id)).toEqual([]);
  });

  it('sits the capital zone and its tile on the real capital', () => {
    const real: Record<string, Point> = {
      SAU: [46.7, 24.7], ARE: [54.4, 24.45], IRN: [51.4, 35.7], IRQ: [44.4, 33.3], EGY: [31.24, 30.04], TUR: [32.86, 39.93],
      USA: [-77.04, 38.9], RUS: [37.62, 55.75], CHN: [116.4, 39.9], YEM: [44.2, 15.35], GBR: [-0.13, 51.5], FRA: [2.35, 48.85],
      SYR: [36.29, 33.51], JOR: [35.93, 31.95], KWT: [47.98, 29.37], OMN: [58.4, 23.6], QAT: [51.53, 25.29], IND: [77.2, 28.6],
    };
    const w = createWorld(1);
    for (const [id, point] of Object.entries(real)) {
      const zone = graph.byCountry[w.index[id]][0];
      expect([id, km([zone.lng, zone.lat], point) < 25]).toEqual([id, true]);
      expect([id, km(getTile(zone.id)!.center, point) < 30]).toEqual([id, true]);
    }
  });

  it('opens a save made on the old map: units on lost tiles move to their zone, and the game runs on', () => {
    const w = createWorld(3);
    const yem = w.index.YEM;
    const d = w.divisions[yem][0];
    d.tileId = 'YEM_capital.99';
    d.path = ['YEM_capital.98', 'YEM_capital'];
    d.targetZoneId = 'YEM_capital';
    w.tileControl['YEM_capital.97'] = w.index.SAU;
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(back.divisions[yem][0].tileId).toBeUndefined();
    expect(back.divisions[yem][0].path).toBeUndefined();
    expect(Object.keys(back.tileControl)).not.toContain('YEM_capital.97');
    runDays(back, 30);
    expect(getLandTiles().length).toBeGreaterThan(300);
  });
});
