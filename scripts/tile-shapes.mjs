/**
 * Natural tile borders for scripts/build-tiles.mjs. Offline and deterministic.
 *  1. relief(): how rugged the land is and where the rivers run, from the project's own map files.
 *  2. growTiles(): tiles grow from their seeds over a raster; mountains and rivers slow them down, so
 *     two tiles tend to meet there, and a fixed-seed noise bends the line on flat ground.
 *  3. buildPolygons(): one planar graph of every coast, frontier and tile line, so two neighbours
 *     always share the very same points: no gaps and no overlaps.
 */
import sharp from 'sharp';

/* ---------------- Relief ---------------- */

/** Box of public/data/satellite_mideast.webp (scripts/build-satellite.py). */
const PICTURE = { west: 24, east: 66, north: 42, south: 10 };
const merc = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

export async function relief(rivers, step) {
  const { data, info } = await sharp('public/data/satellite_mideast.webp').removeAlpha().greyscale().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const top = merc(PICTURE.north);
  const span = top - merc(PICTURE.south);
  const reach = Math.round((step * w) / (PICTURE.east - PICTURE.west));
  const rugged = (lng, lat) => {
    const px = Math.round(((lng - PICTURE.west) / (PICTURE.east - PICTURE.west)) * w);
    const py = Math.round(((top - merc(lat)) / span) * h);
    if (px < reach + 1 || py < reach + 1 || px >= w - reach - 1 || py >= h - reach - 1) return 0;
    let sum = 0;
    let n = 0;
    for (let y = py - reach; y <= py + reach; y++) {
      for (let x = px - reach; x <= px + reach; x++) {
        const i = y * w + x;
        sum += Math.abs(data[i] - data[i + 1]) + Math.abs(data[i] - data[i + w]);
        n++;
      }
    }
    return Math.min(1, Math.max(0, sum / n / 2 - 1.5) / 7);
  };

  const river = new Set();
  for (const f of rivers) {
    const lines = f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const line of lines) {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const n = Math.ceil((Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) / (step / 3)) + 1;
        for (let k = 0; k <= n; k++) {
          river.add(`${Math.floor((a[0] + ((b[0] - a[0]) * k) / n) / step)},${Math.floor((a[1] + ((b[1] - a[1]) * k) / n) / step)}`);
        }
      }
    }
  }
  return { rugged, isRiver: (key) => river.has(key) };
}

const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
function noise(x, y, s) {
  const [x0, y0] = [Math.floor(x), Math.floor(y)];
  const f = (t) => t * t * (3 - 2 * t);
  const [u, v] = [f(x - x0), f(y - y0)];
  const row = (yy) => hash(x0, yy, s) * (1 - u) + hash(x0 + 1, yy, s) * u;
  return row(y0) * (1 - v) + row(y0 + 1) * v;
}

/* ---------------- Growing the tiles ---------------- */

const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const NOISE_SEED = 22;
const ROUNDS = 40;
/** How far (degrees) a tile on the road between two cities may drift from it. */
const ROAD_DRIFT = 0.15;
/** Size of a city's tile and of a road tile next to an ordinary one. */
const CITY_SHARE = 0.4;
const ROAD_SHARE = 0.65;

/**
 * Gives every cell the index of its seed. Seeds keep their order; those that are not a city drift
 * towards the middle of their land, and each seed's speed is tuned until the sizes are even. With
 * `even` false every seed grows at one speed from where it is: the land nearest to each city.
 */
export function growTiles(cells, seeds, { rugged, isRiver }, step, even = true) {
  const index = new Map(cells.map(([x, y], i) => [`${x},${y}`, i]));
  const n = cells.length;
  const next = cells.map(([x, y]) => SIDES.map(([dx, dy]) => index.get(`${x + dx},${y + dy}`) ?? -1));
  const cos = cells.map(([, y]) => Math.cos(((y + 0.5) * step * Math.PI) / 180));
  const cost = cells.map(([x, y]) => {
    const [lng, lat] = [(x + 0.5) * step, (y + 0.5) * step];
    const bend = 0.6 * noise(lng * 1.7, lat * 1.7, NOISE_SEED) + 0.4 * noise(lng * 5, lat * 5, NOISE_SEED + 12);
    // Land around the city itself is quick to take, so the city sits inside its tile and not on its edge.
    if (seeds.some((s) => s.main && Math.hypot((lng - s.point[0]) * 0.87, lat - s.point[1]) < 0.3)) return 0.35;
    return 0.35 + 2.4 * bend * bend + 3 * rugged(lng, lat) + (isRiver(`${x},${y}`) ? 9 : 0);
  });
  // Seeds stand on land with room for a tile: Abu Dhabi's own island is a single cell.
  const roomy = new Uint8Array(n);
  const seenLand = new Uint8Array(n);
  let widest = [];
  for (let i = 0; i < n; i++) {
    if (seenLand[i]) continue;
    const piece = [i];
    seenLand[i] = 1;
    for (let k = 0; k < piece.length; k++) {
      for (const j of next[piece[k]]) if (j >= 0 && !seenLand[j]) piece.push(j), (seenLand[j] = 1);
    }
    if (piece.length >= 200) for (const j of piece) roomy[j] = 1;
    if (piece.length > widest.length) widest = piece;
  }
  for (const j of widest) roomy[j] = 1;
  const near = (p) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      if (!roomy[i]) continue;
      const d = (((cells[i][0] + 0.5) * step - p[0]) * cos[i]) ** 2 + ((cells[i][1] + 0.5) * step - p[1]) ** 2;
      if (d < bestD) [bestD, best] = [d, i];
    }
    return best;
  };

  const total = cos.reduce((a, b) => a + b, 0);
  const others = seeds.filter((s) => !s.main).length;
  const share = seeds.map((s) => (others === 0 ? 1 : s.main ? CITY_SHARE : s.road ? ROAD_SHARE : 1));
  const unit = total / share.reduce((a, b) => a + b, 0);
  const want = share.map((v) => v * unit);
  const slow = seeds.map((s) => (s.main && others > 0 ? 1.4 : 1));
  const at = seeds.map((s) => near(s.point));
  let label;
  let best = { uneven: Infinity, label: null };

  for (let round = 0; round < ROUNDS; round++) {
    label = new Int32Array(n).fill(-1);
    const dist = new Float64Array(n).fill(Infinity);
    const heap = [];
    const push = (d, i, s) => {
      let k = heap.length;
      heap.push([d, i, s]);
      while (k > 0) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    };
    const pop = () => {
      const out = heap[0];
      const last = heap.pop();
      if (heap.length > 0) {
        heap[0] = last;
        for (let k = 0; ; ) {
          let m = k;
          for (const c of [2 * k + 1, 2 * k + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return out;
    };
    at.forEach((i, s) => {
      if (dist[i] > 0) push((dist[i] = 0), i, s);
    });
    while (heap.length > 0) {
      const [d, i, s] = pop();
      if (label[i] >= 0) continue;
      label[i] = s;
      next[i].forEach((j, side) => {
        if (j < 0 || label[j] >= 0) return;
        const nd = d + slow[s] * cost[j] * (side < 2 ? cos[j] : 1);
        if (nd < dist[j]) push((dist[j] = nd), j, s);
      });
    }

    const area = seeds.map(() => 0);
    const mid = seeds.map(() => [0, 0]);
    for (let i = 0; i < n; i++) {
      const s = label[i];
      if (s < 0) continue;
      area[s] += cos[i];
      mid[s][0] += (cells[i][0] + 0.5) * step * cos[i];
      mid[s][1] += (cells[i][1] + 0.5) * step * cos[i];
    }
    if (!even) {
      best = { uneven: 0, label };
      break;
    }
    // Speeds swing around the right value: keep the most even round once the seeds stand still.
    const uneven = area.reduce((sum, v, k) => sum + Math.abs(Math.log((v + 1) / (want[k] + 1))), 0);
    if (round > 14 && uneven < best.uneven) best = { uneven, label };
    seeds.forEach((s, k) => {
      if (area[k] === 0) return;
      slow[k] = Math.min(5, Math.max(0.3, slow[k] * (area[k] / want[k]) ** (round > 24 ? 0.15 : 0.3)));
      if (s.main || round > 14) return;
      const here = cells[at[k]];
      const go = near([
        ((here[0] + 0.5) * step + mid[k][0] / area[k]) / 2,
        ((here[1] + 0.5) * step + mid[k][1] / area[k]) / 2,
      ]);
      // A road tile stays near its road, so the way between two cities keeps its steps.
      const off = Math.hypot(((cells[go][0] + 0.5) * step - s.point[0]) * cos[go], (cells[go][1] + 0.5) * step - s.point[1]);
      if (!at.includes(go) && !(s.road && off > ROAD_DRIFT)) at[k] = go;
    });
  }

  label = best.label;

  // Islands: the tile of the nearest land that has one.
  const known = [];
  for (let i = 0; i < n; i++) if (label[i] >= 0) known.push(i);
  const lost = [];
  for (let i = 0; i < n; i++) {
    if (label[i] >= 0) continue;
    let bestD = Infinity;
    let tile = 0;
    for (const k of known) {
      const d = ((cells[k][0] - cells[i][0]) * cos[i]) ** 2 + (cells[k][1] - cells[i][1]) ** 2;
      if (d < bestD) [bestD, tile] = [d, label[k]];
    }
    lost.push([i, tile]);
  }
  for (const [i, tile] of lost) label[i] = tile;
  return Array.from(label);
}

/* ---------------- Lines between the tiles ---------------- */

/** Carries the labels a few cells over the coast and frontier, so the lines reach across them. */
function spill(labels, reach) {
  const out = new Map(labels);
  let edge = [...labels.keys()];
  for (let r = 0; r < reach; r++) {
    const fresh = new Map();
    for (const key of edge) {
      const [x, y] = key.split(',').map(Number);
      for (const [dx, dy] of SIDES) {
        const k = `${x + dx},${y + dy}`;
        if (!out.has(k) && !fresh.has(k)) fresh.set(k, out.get(key));
      }
    }
    for (const [k, v] of fresh) out.set(k, v);
    edge = [...fresh.keys()];
  }
  return out;
}

function simplify(line, tolerance) {
  if (line.length < 3) return line;
  const [a, b] = [line[0], line[line.length - 1]];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0;
  let farD = -1;
  for (let i = 1; i < line.length - 1; i++) {
    const [px, py] = [line[i][0] - a[0], line[i][1] - a[1]];
    const d = len === 0 ? Math.hypot(px, py) : Math.abs(px * (b[1] - a[1]) - py * (b[0] - a[0])) / len;
    if (d > farD) [farD, far] = [d, i];
  }
  if (farD <= tolerance) return [a, b];
  return [...simplify(line.slice(0, far + 1), tolerance).slice(0, -1), ...simplify(line.slice(far), tolerance)];
}

/** Lines of one country: `{ points, left, right }`, the tile on each side of the walking direction. */
export function tileLines(labels, step) {
  const wide = spill(labels, 5);
  const edges = new Map(); // corner -> outgoing [corner, left, right]
  const add = (from, to, left, right) => {
    for (const [a, b, l, r] of [[from, to, left, right], [to, from, right, left]]) {
      if (!edges.has(a)) edges.set(a, []);
      edges.get(a).push({ to: b, left: l, right: r });
    }
  };
  for (const [key, a] of wide) {
    const [x, y] = key.split(',').map(Number);
    const e = wide.get(`${x + 1},${y}`);
    if (e !== undefined && e !== a) add(`${x + 1},${y}`, `${x + 1},${y + 1}`, a, e);
    const t = wide.get(`${x},${y + 1}`);
    if (t !== undefined && t !== a) add(`${x},${y + 1}`, `${x + 1},${y + 1}`, t, a);
  }
  const used = new Set();
  const lines = [];
  const walk = (start, first) => {
    const corners = [start];
    let from = start;
    let e = first;
    for (;;) {
      used.add(`${from}>${e.to}`).add(`${e.to}>${from}`);
      corners.push(e.to);
      const out = edges.get(e.to);
      if (out.length !== 2 || e.to === start) break;
      const on = out.find((o) => o.to !== from);
      from = e.to;
      e = on;
    }
    let pts = corners.map((c) => c.split(',').map((v) => Number(v) * step));
    for (let pass = 0; pass < 3; pass++) {
      pts = pts.map((p, i) =>
        i === 0 || i === pts.length - 1 ? p : [(pts[i - 1][0] + 2 * p[0] + pts[i + 1][0]) / 4, (pts[i - 1][1] + 2 * p[1] + pts[i + 1][1]) / 4],
      );
    }
    lines.push({ points: simplify(pts, 0.014), left: first.left, right: first.right });
  };
  for (const [corner, out] of edges) if (out.length !== 2) for (const e of out) if (!used.has(`${corner}>${e.to}`)) walk(corner, e);
  for (const [corner, out] of edges) if (!used.has(`${corner}>${out[0].to}`)) walk(corner, out[0]);
  return lines;
}

/* ---------------- One planar graph for all tiles ---------------- */

const UNIT = 1000; // points sit on a grid of 0.001 degrees
const snap = ([x, y]) => [Math.round(x * UNIT), Math.round(y * UNIT)];

export function insideRings([x, y], rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[j];
      const [x2, y2] = ring[i];
      if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) inside = !inside;
    }
  }
  return inside;
}

/** Splits segments where they cross or touch until none do. */
function splitAll(segments) {
  const CELL = 100;
  for (let pass = 0; pass < 12; pass++) {
    const grid = new Map();
    segments.forEach((s, i) => {
      for (let gx = Math.floor(Math.min(s.a[0], s.b[0]) / CELL); gx <= Math.floor(Math.max(s.a[0], s.b[0]) / CELL); gx++) {
        for (let gy = Math.floor(Math.min(s.a[1], s.b[1]) / CELL); gy <= Math.floor(Math.max(s.a[1], s.b[1]) / CELL); gy++) {
          const k = `${gx},${gy}`;
          if (!grid.has(k)) grid.set(k, []);
          grid.get(k).push(i);
        }
      }
    });
    const cuts = segments.map(() => new Map());
    const cut = (i, p) => {
      const { a, b } = segments[i];
      if ((p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1])) return;
      cuts[i].set(`${p[0]},${p[1]}`, p);
    };
    const touches = (i, p) => {
      const { a, b } = segments[i];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
      if (t > 0 && t < 1 && Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]) < 0.5) cut(i, p);
    };
    const seen = new Set();
    for (const list of grid.values()) {
      for (let m = 0; m < list.length; m++) {
        for (let k = m + 1; k < list.length; k++) {
          const [i, j] = [list[m], list[k]];
          const pair = i * segments.length + j;
          if (seen.has(pair)) continue;
          seen.add(pair);
          const [s, t] = [segments[i], segments[j]];
          touches(i, t.a);
          touches(i, t.b);
          touches(j, s.a);
          touches(j, s.b);
          const [rx, ry, qx, qy] = [s.b[0] - s.a[0], s.b[1] - s.a[1], t.b[0] - t.a[0], t.b[1] - t.a[1]];
          const den = rx * qy - ry * qx;
          if (den === 0) continue;
          const u = ((t.a[0] - s.a[0]) * qy - (t.a[1] - s.a[1]) * qx) / den;
          const v = ((t.a[0] - s.a[0]) * ry - (t.a[1] - s.a[1]) * rx) / den;
          if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
          const p = [Math.round(s.a[0] + u * rx), Math.round(s.a[1] + u * ry)];
          cut(i, p);
          cut(j, p);
        }
      }
    }
    if (cuts.every((c) => c.size === 0)) return segments;
    segments = segments.flatMap((s, i) => {
      if (cuts[i].size === 0) return [s];
      const d = (p) => (p[0] - s.a[0]) ** 2 + (p[1] - s.a[1]) ** 2;
      const pts = [s.a, ...[...cuts[i].values()].sort((p, q) => d(p) - d(q)), s.b];
      return pts.slice(1).map((p, k) => ({ ...s, a: pts[k], b: p })).filter((x) => x.a[0] !== x.b[0] || x.a[1] !== x.b[1]);
    });
  }
  throw new Error('tile lines still cross after 12 passes');
}

/** Closed walks around every face. Outer rings run counter-clockwise (area > 0), holes clockwise. */
function faces(edges) {
  const out = new Map(); // point -> [{ to, edge }]
  for (const e of edges) {
    for (const [p, q] of [[e.a, e.b], [e.b, e.a]]) {
      const k = `${p[0]},${p[1]}`;
      if (!out.has(k)) out.set(k, []);
      out.get(k).push({ from: p, to: q, edge: e, angle: Math.atan2(q[1] - p[1], q[0] - p[0]) });
    }
  }
  for (const list of out.values()) list.sort((x, y) => x.angle - y.angle).forEach((h, i) => (h.at = i));
  const rings = [];
  const done = new Set();
  for (const list of out.values()) {
    for (const first of list) {
      if (done.has(first)) continue;
      const halves = [];
      let h = first;
      do {
        done.add(h);
        halves.push(h);
        const around = out.get(`${h.to[0]},${h.to[1]}`);
        const back = around.find((x) => x.edge === h.edge);
        h = around[(back.at - 1 + around.length) % around.length];
      } while (h !== first);
      const area = halves.reduce((s, x) => s + x.from[0] * x.to[1] - x.to[0] * x.from[1], 0) / 2;
      rings.push({ halves, area, ring: halves.map((x) => x.from) });
    }
  }
  const shells = rings.filter((r) => r.area > 0).map((r) => ({ ...r, holes: [] }));
  for (const hole of rings.filter((r) => r.area <= 0)) {
    // The smallest face around it, measured just off its first edge's middle point.
    const p = hole.ring.reduce((m, q) => (q[0] < m[0] || (q[0] === m[0] && q[1] < m[1]) ? q : m));
    const probe = [p[0] - 0.01, p[1] + 0.003];
    let home = null;
    for (const s of shells) if ((!home || s.area < home.area) && insideRings(probe, [s.ring])) home = s;
    home?.holes.push(hole);
  }
  return shells;
}

/** A point well inside a face. */
function innerPoint(face) {
  const rings = [face.ring, ...face.holes.map((h) => h.ring)];
  const ys = [...new Set(face.ring.map((p) => p[1]))].sort((a, b) => a - b);
  let best = null;
  const tries = Math.min(9, ys.length - 1);
  for (let t = 0; t < tries; t++) {
    const k = Math.floor(((t + 0.5) * (ys.length - 1)) / tries);
    const y = (ys[k] + ys[k + 1]) / 2 + 0.0137;
    const xs = [];
    for (const ring of rings) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[j];
        const [x2, y2] = ring[i];
        if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      if (!best || xs[i + 1] - xs[i] > best.width) best = { width: xs[i + 1] - xs[i], point: [(xs[i] + xs[i + 1]) / 2, y] };
    }
  }
  return best.point;
}

/**
 * countries: [{ polygons, lines, tileAt(point) }]. Returns a map: tile -> MultiPolygon coordinates.
 */
export function buildPolygons(countries) {
  const snapped = countries.map((c) => c.polygons.map((rings) => rings.map((ring) => ring.map(snap))));
  let segments = [];
  countries.forEach((c, owner) => {
    for (const rings of snapped[owner]) {
      for (const ring of rings) for (let i = 1; i < ring.length; i++) segments.push({ a: ring[i - 1], b: ring[i], owner: -1 });
    }
    for (const line of c.lines) {
      const pts = line.points.map(snap);
      for (let i = 1; i < pts.length; i++) segments.push({ a: pts[i - 1], b: pts[i], owner, left: line.left, right: line.right });
    }
  });
  segments = splitAll(segments.filter((s) => s.a[0] !== s.b[0] || s.a[1] !== s.b[1]));

  // A tile line only counts inside its own country.
  const box = snapped.map((polys) => polys.map((rings) => {
    const xs = rings[0].map((p) => p[0]);
    const ys = rings[0].map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }));
  const inCountry = (p, c) => snapped[c].some((rings, i) => {
    const [x0, y0, x1, y1] = box[c][i];
    return p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1 && insideRings(p, rings);
  });
  const edges = new Map();
  for (const s of segments) {
    if (s.owner >= 0 && !inCountry([(s.a[0] + s.b[0]) / 2 + 0.0011, (s.a[1] + s.b[1]) / 2 + 0.0017], s.owner)) continue;
    const swap = s.a[0] > s.b[0] || (s.a[0] === s.b[0] && s.a[1] > s.b[1]);
    const key = swap ? `${s.b},${s.a}` : `${s.a},${s.b}`;
    if (!edges.has(key) || s.owner < 0) edges.set(key, s);
  }
  let graph = [...edges.values()];

  const prune = () => {
    for (;;) {
      const degree = new Map();
      for (const e of graph) for (const p of [e.a, e.b]) degree.set(`${p}`, (degree.get(`${p}`) ?? 0) + 1);
      const kept = graph.filter((e) => degree.get(`${e.a}`) > 1 && degree.get(`${e.b}`) > 1);
      if (kept.length === graph.length) return;
      graph = kept;
    }
  };
  const nameFaces = () => {
    prune();
    const list = faces(graph);
    for (const f of list) {
      const p = innerPoint(f);
      const owner = countries.findIndex((_, c) => inCountry(p, c));
      f.tile = null;
      if (owner < 0) continue;
      const votes = new Map();
      for (const h of [f, ...f.holes].flatMap((r) => r.halves)) {
        if (h.edge.owner !== owner) continue;
        const forward = h.edge.a === h.from;
        const tile = forward ? h.edge.left : h.edge.right;
        votes.set(tile, (votes.get(tile) ?? 0) + Math.hypot(h.to[0] - h.from[0], h.to[1] - h.from[1]));
      }
      f.tile = votes.size > 0 ? [...votes].sort((x, y) => y[1] - x[1])[0][0] : countries[owner].tileAt([p[0] / UNIT, p[1] / UNIT]);
    }
    return list;
  };

  // Lines with the same tile on both sides (left over where a line crosses a coast twice) go away.
  const sides = new Map();
  for (const f of nameFaces()) {
    for (const h of [f, ...f.holes].flatMap((r) => r.halves)) sides.set(h.edge, [...(sides.get(h.edge) ?? []), f.tile]);
  }
  graph = graph.filter((e) => {
    const [x, y] = sides.get(e) ?? [];
    return x !== y;
  });

  const out = new Map();
  for (const f of nameFaces()) {
    if (f.tile === null) continue;
    const close = (ring) => [...ring, ring[0]].map(([x, y]) => [x / UNIT, y / UNIT]);
    out.set(f.tile, [...(out.get(f.tile) ?? []), [close(f.ring), ...f.holes.map((h) => close(h.ring))]]);
  }
  return out;
}
