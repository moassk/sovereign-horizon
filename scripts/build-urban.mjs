/**
 * Builds public/data/urban_areas.geojson (city shapes) from Natural Earth's ne_10m_urban_areas,
 * which is in the public domain. Usage: node scripts/build-urban.mjs <source.geojson>
 * The Middle East keeps every shape, exact to about 90 m; elsewhere small towns go and outlines are simplified.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const [source] = process.argv.slice(2);
if (!source) throw new Error('Usage: node scripts/build-urban.mjs <ne_10m_urban_areas.geojson>');
const OUT = 'public/data/urban_areas.geojson';
const MAX_BYTES = 1_500_000;
/** Egypt to Iran, Yemen to Turkey: west, south, east, north. */
const MIDDLE_EAST = [24, 12, 64, 42.5];
const NEAR = { tolerance: 0.0008, digits: 4, minKm2: 0 };

function segmentDistance2([x, y], [ax, ay], [bx, by]) {
  const [dx, dy] = [bx - ax, by - ay];
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len));
  return (x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2;
}

/** Douglas-Peucker on an open line. */
function simplify(line, tolerance) {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const stack = [[0, line.length - 1]];
  while (stack.length > 0) {
    const [a, b] = stack.pop();
    let worst = tolerance * tolerance;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = segmentDistance2(line[i], line[a], line[b]);
      if (d > worst) [worst, at] = [d, i];
    }
    if (at > 0) {
      keep[at] = 1;
      stack.push([a, at], [at, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** A closed ring is split at its far point, so both halves have distinct ends. */
function simplifyRing(ring, { tolerance, digits }) {
  let far = 0;
  const d2 = (p) => (p[0] - ring[0][0]) ** 2 + (p[1] - ring[0][1]) ** 2;
  ring.forEach((p, i) => {
    if (d2(p) > d2(ring[far])) far = i;
  });
  if (far === 0) return null;
  const line = [...simplify(ring.slice(0, far + 1), tolerance), ...simplify(ring.slice(far), tolerance).slice(1)];
  const round = line.map((p) => p.map((v) => Number(v.toFixed(digits))));
  const out = round.filter((p, i) => i === 0 || p[0] !== round[i - 1][0] || p[1] !== round[i - 1][1]);
  return out.length >= 4 ? out : null;
}

const isNear = ([w, s, e, n]) =>
  e >= MIDDLE_EAST[0] && w <= MIDDLE_EAST[2] && n >= MIDDLE_EAST[1] && s <= MIDDLE_EAST[3];

const features = JSON.parse(readFileSync(source, 'utf8')).features;

function build(far) {
  const out = [];
  for (const f of features) {
    const near = isNear(f.bbox);
    const level = near ? NEAR : far;
    if (f.properties.area_sqkm < level.minKm2) continue;
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    const kept = polygons
      .map((p) => {
        const outer = simplifyRing(p[0], level);
        return outer && [outer, ...p.slice(1).map((r) => simplifyRing(r, level)).filter(Boolean)];
      })
      .filter(Boolean);
    if (kept.length === 0) continue;
    out.push({
      type: 'Feature',
      properties: { km2: Math.round(f.properties.area_sqkm) },
      geometry:
        kept.length === 1 ? { type: 'Polygon', coordinates: kept[0] } : { type: 'MultiPolygon', coordinates: kept },
    });
  }
  return { count: out.length, near: features.filter((f) => isNear(f.bbox)).length, text: JSON.stringify({ type: 'FeatureCollection', features: out }) };
}

// The finest world detail that fits the size limit.
const LEVELS = [
  { tolerance: 0.008, digits: 3, minKm2: 40 },
  { tolerance: 0.01, digits: 2, minKm2: 60 },
  { tolerance: 0.01, digits: 2, minKm2: 70 },
  { tolerance: 0.015, digits: 2, minKm2: 90 },
  { tolerance: 0.02, digits: 2, minKm2: 130 },
];
for (const level of LEVELS) {
  const result = build(level);
  const size = Buffer.byteLength(result.text);
  console.log(`tolerance ${level.tolerance}, min ${level.minKm2} km2: ${result.count} shapes (${result.near} Middle East), ${(size / 1024).toFixed(0)} KB`);
  if (size > MAX_BYTES) continue;
  writeFileSync(OUT, result.text);
  console.log(`wrote ${OUT}`);
  process.exit(0);
}
throw new Error('No level fits the size limit');
