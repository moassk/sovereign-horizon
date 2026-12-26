/**
 * Offline, deterministic split of the Middle East strategic zones into small land tiles.
 * Run: npx tsx scripts/build-tiles.mjs   (writes src/data/generated/tiles.json)
 *
 * Each country's land grows into tiles around seed points (scripts/tile-shapes.mjs), with borders that
 * follow mountains, rivers and coasts. A zone's main tile is seeded on the zone's city, is the smaller
 * one, and keeps the zone's id; its other tiles are `<zoneId>.2`, `.3`, ...
 * Neighbours are found on a fine raster, so borders between countries need no special case.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
import { COUNTRIES } from '../src/data/countries';
import { getStrategicZoneGraph } from '../src/sim-core/theater';
import { buildPolygons, growTiles, relief, tileLines } from './tile-shapes.mjs';

const SPLIT = ['SAU', 'IRQ', 'IRN', 'ARE', 'KWT', 'QAT', 'BHR', 'OMN', 'YEM', 'JOR', 'SYR', 'ISR', 'PSE', 'LBN', 'EGY', 'TUR'].filter((id) => COUNTRIES.some((c) => c.countryId === id));
const ARID = new Set(['SAU', 'ARE', 'KWT', 'QAT', 'BHR', 'OMN', 'YEM', 'JOR', 'EGY']);
const STEP = 0.04; // raster cell in degrees (~4 km)
const KM_PER_DEG = 111;
/** Target area of one tile; a zone gets between 1 and MAX_TILES. */
const TILE_AREA_KM2 = 45_000;
/** Nations the player fights over are cut finer. */
const AREA = { SAU: 27_000, YEM: 20_000, IRQ: 16_000, SYR: 12_500, JOR: 10_500, IRN: 30_000, OMN: 18_000, EGY: 28_000 };
/** Small land that matters is cut finer: tile area, distance between seeds and border needed, for these nations. */
const FINE = { PSE: { area: 1_100, seedKm: 14, contact: 1, least: 2 } };
const MAX_TILES = 16;
/** Zones that are real provinces: each grows inside its own borders (scripts/data, from Natural Earth). */
const PROVINCES = { SAU: JSON.parse(readFileSync('scripts/data/sau-provinces.json', 'utf8')).provinces };
/** Shared border (in raster cell edges, ~4 km each) below which two tiles do not touch. */
const MIN_CONTACT_CELLS = 11;
/** Zone cities further apart than this get waypoint tiles on the road between them. */
const WAYPOINT_KM = 280;

const topo = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8'));
const atlas = feature(topo, topo.objects.countries).features;
const rivers = JSON.parse(readFileSync('public/data/rivers.geojson', 'utf8')).features;
const graph = getStrategicZoneGraph();
const r3 = (v) => Math.round(v * 1000) / 1000;

const km = (a, b) => {
  const cos = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot((a[0] - b[0]) * cos, a[1] - b[1]) * KM_PER_DEG;
};

function polygonsOf(id) {
  const meta = COUNTRIES.find((c) => c.countryId === id);
  const out = [];
  for (const f of atlas) {
    if (String(f.id) !== meta.isoNumeric) continue;
    out.push(...(f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
  }
  if (out.length === 0) throw new Error(`no atlas geometry for ${id}`);
  return out;
}

/** Raster cells [x, y] whose centre lies inside the polygons (even-odd scanline). */
function rasterize(polygons) {
  const cells = [];
  for (const rings of polygons) {
    const ys = rings[0].map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys) / STEP); y <= Math.ceil(Math.max(...ys) / STEP); y++) {
      const lat = (y + 0.5) * STEP;
      const xs = [];
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [x1, y1] = ring[j];
          const [x2, y2] = ring[i];
          if (y1 > lat !== y2 > lat) xs.push(x1 + ((lat - y1) / (y2 - y1)) * (x2 - x1));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.ceil(xs[i] / STEP - 0.5); (x + 0.5) * STEP <= xs[i + 1]; x++) cells.push([x, y]);
      }
    }
  }
  return cells;
}

const at = ([x, y]) => [(x + 0.5) * STEP, (y + 0.5) * STEP];

const nearest = (point, list, pos) => {
  let best = 0;
  let bestD = Infinity;
  list.forEach((item, i) => {
    const d = km(point, pos(item));
    if (d < bestD) [bestD, best] = [d, i];
  });
  return best;
};

/** The province of every cell; a cell just off the coast or the frontier belongs to the nearest one. */
function provinceOfCells(cells, zones, provinces) {
  const labels = new Map();
  zones.forEach((z, zi) => {
    for (const [x, y] of rasterize(provinces[z.id].map((ring) => [ring]))) labels.set(`${x},${y}`, zi);
  });
  const known = cells.filter(([x, y]) => labels.has(`${x},${y}`));
  return cells.map((cell) => labels.get(`${cell[0]},${cell[1]}`) ?? labels.get(`${known[nearest(at(cell), known, at)]}`));
}

const tiles = [];
const cellTile = new Map(); // "x,y" -> tile index
const land3d = await relief(rivers, STEP);
const shapes = []; // per country, for buildPolygons

/** The land of a nation to cut in one go; broken-up land (FINE) is cut piece by piece, each with its own zones. */
const parts = SPLIT.flatMap((id) => {
  const c = COUNTRIES.findIndex((x) => x.countryId === id);
  const zones = graph.byCountry[c];
  const polygons = polygonsOf(id);
  if (!FINE[id]) return [{ id, c, zones, polygons }];
  const pieces = polygons.map((p) => ({ polygon: p, cells: rasterize([p]).map(at) }));
  const home = zones.map((z) => nearest([z.lng, z.lat], pieces, (p) => p.cells[nearest([z.lng, z.lat], p.cells, (x) => x)]));
  return pieces.map((p, i) => ({ id, c, zones: zones.filter((_, zi) => home[zi] === i), polygons: [p.polygon] })).filter((p) => p.zones.length > 0);
});

for (const { id, c, zones, polygons } of parts) {
  const cells = rasterize(polygons);
  // Each zone of these is one piece of land: real provinces, or land grown from its city along mountains and rivers.
  const provinces = Boolean(AREA[id]);
  const zoneOfCell = PROVINCES[id]
    ? provinceOfCells(cells, zones, PROVINCES[id])
    : provinces
      ? growTiles(cells, zones.map((z) => ({ zone: z, point: [z.lng, z.lat], main: true })), land3d, STEP, false)
      : cells.map((cell) => nearest(at(cell), zones, (z) => [z.lng, z.lat]));

  const seeds = [];
  zones.forEach((z) => seeds.push({ zone: z, point: [z.lng, z.lat], main: true }));
  // Waypoints on long roads between neighbouring cities of the same country.
  zones.forEach((a) => {
    if (provinces) return; // Filled each by itself below.
    for (const bid of a.landNeighbors) {
      const b = graph.byId.get(bid);
      if (b.countryIndex !== c || a.id >= b.id) continue;
      const dist = km([a.lng, a.lat], [b.lng, b.lat]);
      if (dist <= WAYPOINT_KM) continue;
      for (const t of [1 / 3, 2 / 3]) {
        const point = [a.lng + (b.lng - a.lng) * t, a.lat + (b.lat - a.lat) * t];
        const inside = cells.length > 0 && km(point, at(cells[nearest(point, cells, at)])) < 8;
        if (inside && seeds.every((s) => km(point, s.point) > 60)) {
          seeds.push({ zone: t < 0.5 ? a : b, point, main: false, road: true });
        }
      }
    }
  });
  // Fill each zone up to its size by farthest-point sampling.
  zones.forEach((z, zi) => {
    const own = cells.filter((_, i) => zoneOfCell[i] === zi);
    const area = own.reduce((s, cell) => s + (STEP * KM_PER_DEG) ** 2 * Math.cos((at(cell)[1] * Math.PI) / 180), 0);
    const fine = FINE[id];
    const want = Math.max(fine?.least ?? (provinces ? 2 : 1), Math.min(MAX_TILES, Math.round(area / (fine?.area ?? AREA[id] ?? TILE_AREA_KM2))));
    const sample = own.filter((_, i) => fine || i % 7 === 0).map(at);
    while (seeds.filter((s) => s.zone === z).length < want && sample.length > 0) {
      let best = null;
      let bestD = fine?.seedKm ?? (AREA[id] ? 25 : 40);
      for (const p of sample) {
        const d = Math.min(...seeds.map((s) => km(p, s.point)));
        if (d > bestD) [bestD, best] = [d, p];
      }
      if (!best) break;
      seeds.push({ zone: z, point: best, main: false });
    }
  });

  const first = tiles.length;
  const serial = new Map();
  const members = seeds.map(() => []);
  const grown = new Array(cells.length);
  if (!provinces) growTiles(cells, seeds, land3d, STEP).forEach((s, i) => (grown[i] = s));
  else {
    zones.forEach((z, zi) => {
      const own = cells.map((_, i) => i).filter((i) => zoneOfCell[i] === zi);
      const mine = seeds.map((_, i) => i).filter((i) => seeds[i].zone === z);
      growTiles(own.map((i) => cells[i]), mine.map((i) => seeds[i]), land3d, STEP).forEach((s, k) => (grown[own[k]] = mine[s]));
    });
  }
  cells.forEach((cell, i) => members[grown[i]].push(cell));
  const labels = new Map();
  seeds.forEach((s, i) => {
    if (members[i].length === 0 && !s.main) return;
    const n = s.main ? 1 : (serial.get(s.zone.id) ?? 1) + 1;
    if (!s.main) serial.set(s.zone.id, n);
    const mine = members[i];
    let center = s.point;
    if (mine.length > 0) {
      const mean = mine.reduce((m, cell) => [m[0] + at(cell)[0] / mine.length, m[1] + at(cell)[1] / mine.length], [0, 0]);
      const anchor = s.main ? s.point : mean;
      center = at(mine[nearest(anchor, mine, at)]);
    }
    const terrain =
      s.main || s.zone.terrain !== 'urban' ? s.zone.terrain : ARID.has(id) ? 'desert' : 'plains';
    for (const cell of mine) {
      labels.set(`${cell[0]},${cell[1]}`, tiles.length);
      cellTile.set(`${cell[0]},${cell[1]}`, tiles.length);
    }
    tiles.push({
      id: s.main ? s.zone.id : `${s.zone.id}.${n}`,
      zoneId: s.zone.id,
      countryId: id,
      main: s.main,
      terrain,
      center: [r3(center[0]), r3(center[1])],
      polygon: [],
      neighbors: new Set(),
      riverNeighbors: [],
    });
  });
  const keys = [...labels.keys()].map((k) => k.split(',').map(Number));
  shapes.push({
    polygons,
    lines: tileLines(labels, STEP),
    tileAt: (p) => labels.get(`${keys[nearest(p, keys, at)]}`),
  });
  console.log(id, `${tiles.length - first} tiles`, zones.map((z) => `${z.id.slice(4)}:${tiles.filter((t) => t.zoneId === z.id).length}`).join(' '));
}

for (const [i, polygon] of buildPolygons(shapes)) tiles[i].polygon = polygon;

const link = (a, b) => {
  if (a === b) return;
  tiles[a].neighbors.add(tiles[b].id);
  tiles[b].neighbors.add(tiles[a].id);
};
// Tiles that only touch at a corner or a sliver are not neighbours: a real shared stretch is needed.
const contacts = new Map(); // "a,b" -> touching cell pairs
for (const [key, a] of cellTile) {
  const [x, y] = key.split(',').map(Number);
  for (const other of [`${x + 1},${y}`, `${x},${y + 1}`]) {
    const b = cellTile.get(other);
    if (b === undefined || b === a) continue;
    const pair = a < b ? `${a},${b}` : `${b},${a}`;
    contacts.set(pair, (contacts.get(pair) ?? 0) + 1);
  }
}
for (const [pair, count] of contacts) {
  const [a, b] = pair.split(',').map(Number);
  const needed = Math.min(...[a, b].map((i) => FINE[tiles[i].countryId]?.contact ?? MIN_CONTACT_CELLS));
  if (count >= needed) link(a, b);
}

// A country's tiles must hang together: join separate pieces (islands, exclaves) by their closest pair.
for (const id of SPLIT) {
  if (id === 'PSE') continue; // Gaza and the West Bank are really apart.
  const mine = tiles.map((t, i) => i).filter((i) => tiles[i].countryId === id);
  for (;;) {
    const seen = new Set([mine[0]]);
    const open = [mine[0]];
    while (open.length) {
      const i = open.pop();
      for (const j of mine) {
        if (!seen.has(j) && tiles[i].neighbors.has(tiles[j].id)) {
          seen.add(j);
          open.push(j);
        }
      }
    }
    const rest = mine.filter((i) => !seen.has(i));
    if (rest.length === 0) break;
    let pair = null;
    for (const a of seen) for (const b of rest) {
      const d = km(tiles[a].center, tiles[b].center);
      if (!pair || d < pair.d) pair = { a, b, d };
    }
    link(pair.a, pair.b);
  }
}

const crosses = (p1, p2, q1, q2) => {
  const o = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  return o(p1, p2, q1) * o(p1, p2, q2) < 0 && o(q1, q2, p1) * o(q1, q2, p2) < 0;
};
const segments = rivers.flatMap((f) => {
  const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return lines.flatMap((line) => line.slice(1).map((p, i) => [line[i], p]));
});
const byId = new Map(tiles.map((t) => [t.id, t]));
for (const t of tiles) {
  t.neighbors = [...t.neighbors].sort();
  t.riverNeighbors = t.neighbors.filter((n) => segments.some(([a, b]) => crosses(t.center, byId.get(n).center, a, b)));
}

/* ---------------- Sea tiles ---------------- */

// [id, lng, lat, neighbours]. An id equal to a sea zone's id is that zone's main tile; the others are
// `<zoneId>.<n>`. Seas not listed here are one tile each.
const SEA = [
  ['arabian_gulf', 51.2, 26.9, ['arabian_gulf.2', 'arabian_gulf.3', 'arabian_gulf.4']],
  ['arabian_gulf.2', 49.4, 29.0, ['arabian_gulf.6']],
  ['arabian_gulf.6', 48.7, 29.45, []],
  ['arabian_gulf.3', 50.6, 27.9, ['arabian_gulf.2']],
  ['arabian_gulf.4', 53.2, 25.7, ['arabian_gulf.5']],
  ['arabian_gulf.5', 54.9, 25.9, ['strait_of_hormuz']],
  ['strait_of_hormuz', 56.6, 25.8, ['strait_of_hormuz.2']],
  ['strait_of_hormuz.2', 57.8, 24.8, ['strait_of_hormuz.3']],
  ['strait_of_hormuz.3', 59.9, 23.4, ['indian_ocean', 'strait_of_hormuz.4']],
  ['strait_of_hormuz.4', 59.6, 20.6, ['indian_ocean', 'bab_el_mandeb.4']],
  ['red_sea', 38.2, 21.4, ['red_sea.3', 'red_sea.4']],
  ['red_sea.2', 34.0, 27.1, ['red_sea.6', 'mediterranean.2']],
  ['red_sea.6', 35.3, 25.9, ['red_sea.3']],
  ['red_sea.3', 36.4, 24.6, []],
  ['red_sea.4', 39.6, 19.2, ['red_sea.7']],
  ['red_sea.7', 40.7, 17.2, ['red_sea.5']],
  ['red_sea.5', 41.7, 15.6, ['red_sea.8']],
  ['red_sea.8', 42.6, 14.1, ['bab_el_mandeb']],
  ['bab_el_mandeb', 44.2, 12.6, ['bab_el_mandeb.2']],
  ['bab_el_mandeb.2', 45.8, 12.2, ['bab_el_mandeb.3']],
  ['bab_el_mandeb.3', 49.0, 13.0, ['indian_ocean', 'bab_el_mandeb.4']],
  ['bab_el_mandeb.4', 53.4, 15.0, ['indian_ocean']],
  ['mediterranean', 22.5, 34.8, ['atlantic', 'black_sea', 'mediterranean.3', 'mediterranean.4']],
  ['mediterranean.2', 31.8, 32.0, ['mediterranean.3', 'mediterranean.5']],
  ['mediterranean.3', 28.3, 33.4, ['mediterranean.4']],
  ['mediterranean.4', 29.5, 35.4, ['mediterranean.6']],
  ['mediterranean.5', 34.0, 33.2, ['mediterranean.6']],
  ['mediterranean.6', 33.5, 35.9, []],
];

const land = atlas.flatMap((f) =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates,
);
const onLand = ([x, y]) =>
  land.some((rings) => {
    let inside = false;
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[i];
        if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside;
      }
    }
    return inside;
  });

const seaLinks = new Map(SEA.map(([id]) => [id, new Set()]));
for (const [id, , , next] of SEA) {
  for (const n of next) {
    seaLinks.get(id).add(n);
    seaLinks.get(n)?.add(id);
  }
}

// Borders: where two sea tiles of the split area meet, keeping only the stretches over water.
const BOX = [21, 10, 62, 37]; // west, south, east, north
const seeds = SEA.map(([id, x, y]) => ({ id, point: [x, y] }));
const borders = [];
const GRID = 0.1;
const label = (p) => seeds[nearest(p, seeds, (s) => s.point)].id;
for (let x = BOX[0]; x < BOX[2]; x += GRID) {
  for (let y = BOX[1]; y < BOX[3]; y += GRID) {
    const here = label([x, y]);
    for (const [dx, dy] of [[GRID, 0], [0, GRID]]) {
      const there = label([x + dx, y + dy]);
      if (here === there || !seaLinks.get(here).has(there)) continue;
      const mid = [x + dx / 2, y + dy / 2];
      const reach = Math.min(km(mid, seeds.find((s) => s.id === here).point), 260);
      if (reach >= 260 || onLand(mid)) continue;
      borders.push([
        [r3(mid[0] - dy / 2), r3(mid[1] - dx / 2)],
        [r3(mid[0] + dy / 2), r3(mid[1] + dx / 2)],
      ]);
    }
  }
}

const sea = SEA.map(([id, x, y]) => {
  if (onLand([x, y])) throw new Error(`sea tile ${id} is on land`);
  return { id, zoneId: id.split('.')[0], center: [x, y], neighbors: [...seaLinks.get(id)].sort() };
});
console.log(`sea: ${sea.length} tiles, ${borders.length} border pieces`);

writeFileSync('src/data/generated/tiles.json', `${JSON.stringify({ step: STEP, tiles, sea, seaBorders: borders })}\n`);
console.log(`total ${tiles.length} tiles`);
