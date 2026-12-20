/**
 * 100% Offline HOI4-Style Top-Down Realistic Natural Terrain Baker.
 *
 * Bakes a 1800x960 Web-Mercator-projected natural relief + biome + bathymetry + NW-hillshade
 * texture ONCE at startup directly against the antimeridian-fixed `world-atlas` polygons so:
 *  - Coastlines align pixel-for-pixel with GeoJSON country borders in MapLibre's `image` source.
 *  - Zero external map tiles, zero external image requests, ~6.9 MB GPU texture (fast on RX 6600 XT).
 *  - Clearly depicts oceans & continental shelves, golden deserts (Arabia, Sahara, Central Asia, Gobi),
 *    lush green valleys/forests (Nile, Mesopotamia, Europe, Amazon, Congo, Monsoon Asia), tundra,
 *    and shaded mountain chains (Himalayas, Zagros, Alborz, Hijaz/Asir, Alps, Andes, Rockies, Caucasus).
 */
import type { Geometry } from 'geojson';
import type { WorldFeatureCollection } from './worldGeoJson';

export interface BakedTerrain {
  url: string;
  coordinates: [[number, number], [number, number], [number, number], [number, number]];
}

const TEX_W = 1800;
const TEX_H = 960;
const MAX_LAT = 82;
const MIN_LAT = -62;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function latToMercY(latDeg: number): number {
  const rad = latDeg * DEG2RAD;
  return Math.log(Math.tan(Math.PI * 0.25 + rad * 0.5));
}

const MERC_TOP = latToMercY(MAX_LAT);
const MERC_BOT = latToMercY(MIN_LAT);
const MERC_SPAN = MERC_TOP - MERC_BOT;

function lonToPx(lon: number): number {
  return ((lon + 180) / 360) * TEX_W;
}

function latToPx(lat: number): number {
  const clamped = Math.max(MIN_LAT, Math.min(MAX_LAT, lat));
  return ((MERC_TOP - latToMercY(clamped)) / MERC_SPAN) * TEX_H;
}

function pxToLat(py: number): number {
  const mercY = MERC_TOP - (py / TEX_H) * MERC_SPAN;
  return (2 * Math.atan(Math.exp(mercY)) - Math.PI * 0.5) * RAD2DEG;
}

// Fast deterministic 2D value noise (zero allocations)
function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm3(x: number, y: number): number {
  return (
    smoothNoise(x, y) * 0.55 +
    smoothNoise(x * 2.13 + 11.7, y * 2.13 - 7.3) * 0.3 +
    smoothNoise(x * 4.31 - 5.2, y * 4.31 + 19.1) * 0.15
  );
}

function ridgeFbm(x: number, y: number): number {
  const r1 = 1 - Math.abs(smoothNoise(x, y) * 2 - 1);
  const r2 = 1 - Math.abs(smoothNoise(x * 2.25 + 4.3, y * 2.25 - 9.1) * 2 - 1);
  return r1 * r1 * 0.65 + r2 * r2 * 0.35;
}

interface EllipticalFeature {
  lon: number;
  lat: number;
  rx: number;
  ry: number;
  strength: number;
  /** Bounding box precomputed for O(1) skip. */
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

interface RidgeSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
  height: number;
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

function ellipse(lon: number, lat: number, rx: number, ry: number, strength: number): EllipticalFeature {
  return {
    lon,
    lat,
    rx,
    ry,
    strength,
    minLon: lon - rx * 1.65,
    maxLon: lon + rx * 1.65,
    minLat: lat - ry * 1.65,
    maxLat: lat + ry * 1.65,
  };
}

function ridge(x1: number, y1: number, x2: number, y2: number, width: number, height: number): RidgeSegment {
  const pad = width * 2.2;
  return {
    x1,
    y1,
    x2,
    y2,
    width,
    height,
    minLon: Math.min(x1, x2) - pad,
    maxLon: Math.max(x1, x2) + pad,
    minLat: Math.min(y1, y2) - pad,
    maxLat: Math.max(y1, y2) + pad,
  };
}

/** Real-world desert / arid belts (golden sands & dry steppes). */
const DESERTS: EllipticalFeature[] = [
  // Arabian Peninsula (Rub' al Khali, Nafud, Syrian Desert)
  ellipse(46, 23, 10, 7.5, 1.0),
  ellipse(50, 20, 6.5, 4.5, 0.95),
  ellipse(40, 31, 6.5, 4.5, 0.78),
  // Sahara (West, Central, Libyan, Nubian)
  ellipse(5, 23, 24, 8.5, 1.0),
  ellipse(24, 24, 13, 8.0, 1.0),
  ellipse(-7, 22, 11, 7.0, 0.95),
  // Iranian Plateau & Balochistan & Thar
  ellipse(56, 31, 7.5, 5.2, 0.85),
  ellipse(66, 27, 7.5, 5.0, 0.8),
  // Central Asia (Karakum, Kyzylkum, Kazakh steppe)
  ellipse(62, 42, 12, 6.5, 0.78),
  // Gobi & Taklamakan
  ellipse(84, 39, 9.5, 4.2, 0.92),
  ellipse(104, 42, 12, 4.5, 0.85),
  // Australia Outback
  ellipse(132, -25, 15, 8.5, 0.92),
  // North America Southwest & Sonora
  ellipse(-111, 32, 8.5, 6.5, 0.82),
  // Atacama & Patagonia
  ellipse(-69, -23, 3.2, 8.5, 0.9),
  ellipse(-69, -44, 5.0, 8.0, 0.6),
  // Kalahari / Namib / Horn of Africa
  ellipse(19, -24, 6.5, 6.5, 0.75),
  ellipse(46, 6, 5.5, 5.5, 0.7),
];

/** Real-world lush green zones & river valleys (override aridity smoothly). */
const LUSH_ZONES: EllipticalFeature[] = [
  // Nile Delta & Valley
  ellipse(31.2, 29.8, 2.3, 2.5, 0.95),
  // Tigris-Euphrates Mesopotamia & Fertile Crescent
  ellipse(44.2, 33.0, 3.2, 3.6, 0.62),
  // Europe (Western, Central, Eastern, UK)
  ellipse(12, 50, 22, 10, 0.88),
  ellipse(34, 53, 18, 9, 0.82),
  // Amazon & Tropical South America
  ellipse(-61, -4, 17, 11, 1.0),
  // Congo Basin & West Africa Coast
  ellipse(20, 0, 14, 8.5, 0.95),
  ellipse(-3, 7, 11, 4.5, 0.85),
  // Monsoon India, Bangladesh & Southeast Asia
  ellipse(82, 21, 9, 8.5, 0.82),
  ellipse(104, 15, 11, 10, 0.95),
  ellipse(115, -1, 18, 8, 0.98),
  // Eastern China, Korea & Japan
  ellipse(115, 31, 10, 8.5, 0.85),
  ellipse(135, 36, 8, 6, 0.88),
  // Eastern North America & Pacific NW
  ellipse(-84, 38, 15, 10, 0.88),
  ellipse(-122, 48, 6, 8, 0.85),
  // New Zealand & East Australia Coast
  ellipse(150, -30, 5, 10, 0.72),
  ellipse(172, -41, 6, 7, 0.88),
];

/** Major real-world mountain ranges rendered with directional NW hillshade. */
const MOUNTAIN_RIDGES: RidgeSegment[] = [
  // Himalayas & Tibetan Plateau
  ridge(73, 35, 96, 27, 4.8, 1.0),
  ridge(79, 34, 99, 33, 6.2, 0.84),
  // Hindu Kush / Karakoram / Pamir
  ridge(66, 35, 76, 39, 3.8, 0.86),
  // Tian Shan & Altai
  ridge(74, 41, 92, 46, 3.4, 0.74),
  // Zagros (Iran/Iraq border) & Alborz (Caspian)
  ridge(45, 36, 55, 28, 2.8, 0.76),
  ridge(49, 37, 58, 36, 2.0, 0.72),
  // Hijaz & Asir Mountains (Western Arabia + Yemen Highlands)
  ridge(36, 28, 43.5, 15, 2.1, 0.62),
  // Oman Hajar Mountains
  ridge(56, 24.5, 59, 22.5, 1.4, 0.54),
  // Taurus & Pontic (Turkey) & Caucasus
  ridge(29, 37.5, 43, 39.5, 2.5, 0.68),
  ridge(39, 43.5, 48, 40.5, 2.2, 0.78),
  // Alps, Pyrenees, Carpathians, Apennines
  ridge(6, 45.2, 16, 47.0, 2.2, 0.82),
  ridge(-2, 42.8, 3, 42.4, 1.4, 0.64),
  ridge(19, 49, 26, 45.5, 2.0, 0.56),
  ridge(10, 44, 16, 39.5, 1.4, 0.52),
  // Scandinavian & Ural Mountains
  ridge(7, 60, 20, 69, 2.8, 0.62),
  ridge(59, 52, 62, 66, 2.6, 0.54),
  // Atlas Mountains (Maghreb)
  ridge(-9, 31, 9, 36, 2.2, 0.66),
  // Ethiopian Highlands & East African Rift
  ridge(37, 13, 40, 6, 3.5, 0.74),
  ridge(30, 0, 35, -12, 2.8, 0.54),
  // Rockies & Coast Ranges & Sierra Madre
  ridge(-132, 61, -106, 35, 4.8, 0.84),
  ridge(-108, 30, -97, 17, 3.0, 0.68),
  ridge(-83, 35, -72, 44, 2.5, 0.48),
  // Andes (full South American spine)
  ridge(-77, 8, -70, -18, 3.4, 0.94),
  ridge(-70, -18, -72, -53, 3.0, 0.92),
  // Siberia Verkhoyansk / Stanovoy & Japanese Alps
  ridge(125, 68, 145, 58, 4.5, 0.64),
  ridge(137, 35, 141, 40, 1.6, 0.62),
];

function distToSegmentSq(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return (px - x1) * (px - x1) + (py - y1) * (py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const nx = x1 + t * dx;
  const ny = y1 + t * dy;
  return (px - nx) * (px - nx) + (py - ny) * (py - ny);
}

function drawRing(ctx: CanvasRenderingContext2D, ring: number[][]): void {
  if (ring.length < 3) return;
  ctx.moveTo(lonToPx(ring[0][0]), latToPx(ring[0][1]));
  for (let i = 1; i < ring.length; i++) {
    ctx.lineTo(lonToPx(ring[i][0]), latToPx(ring[i][1]));
  }
  ctx.closePath();
}

function rasterizeLandMask(geo: WorldFeatureCollection): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, TEX_W, TEX_H);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (const feat of geo.features) {
    const geom: Geometry = feat.geometry;
    if (geom.type === 'Polygon') {
      for (const ring of geom.coordinates) drawRing(ctx, ring);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        for (const ring of poly) drawRing(ctx, ring);
      }
    }
  }
  ctx.fill('evenodd');
  const rgba = ctx.getImageData(0, 0, TEX_W, TEX_H).data;
  const mask = new Uint8Array(TEX_W * TEX_H);
  for (let i = 0; i < mask.length; i++) {
    mask[i] = rgba[i * 4] > 96 ? 1 : 0;
  }
  return mask;
}

/** Fast separable 2-pass blur of the binary land mask to compute smooth continental shelf bathymetry. */
function computeShelfField(mask: Uint8Array, radius: number): Float32Array {
  const n = TEX_W * TEX_H;
  const tmp = new Float32Array(n);
  const out = new Float32Array(n);
  const inv = 1 / (radius * 2 + 1);

  // Horizontal pass
  for (let y = 0; y < TEX_H; y++) {
    const row = y * TEX_W;
    let sum = 0;
    for (let x = -radius; x <= radius; x++) {
      const cx = (x + TEX_W) % TEX_W;
      sum += mask[row + cx];
    }
    for (let x = 0; x < TEX_W; x++) {
      tmp[row + x] = sum * inv;
      const addX = (x + radius + 1) % TEX_W;
      const subX = (x - radius + TEX_W) % TEX_W;
      sum += mask[row + addX] - mask[row + subX];
    }
  }

  // Vertical pass
  for (let x = 0; x < TEX_W; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) {
      const cy = Math.max(0, Math.min(TEX_H - 1, y));
      sum += tmp[cy * TEX_W + x];
    }
    for (let y = 0; y < TEX_H; y++) {
      out[y * TEX_W + x] = sum * inv;
      const addY = Math.min(TEX_H - 1, y + radius + 1);
      const subY = Math.max(0, y - radius);
      sum += tmp[addY * TEX_W + x] - tmp[subY * TEX_W + x];
    }
  }
  return out;
}

let cachedTerrain: BakedTerrain | null = null;

export function bakeNaturalTerrain(geo: WorldFeatureCollection): BakedTerrain {
  if (cachedTerrain) return cachedTerrain;

  const mask = rasterizeLandMask(geo);
  const shelfNear = computeShelfField(mask, 8);
  const shelfWide = computeShelfField(mask, 24);

  const elev = new Float32Array(TEX_W * TEX_H);
  const arid = new Float32Array(TEX_W * TEX_H);
  const lush = new Float32Array(TEX_W * TEX_H);

  // Precompute lat per row
  const rowLat = new Float32Array(TEX_H);
  for (let y = 0; y < TEX_H; y++) rowLat[y] = pxToLat(y + 0.5);

  // Pass 1: Compute heightfield, desert aridity, and lush vegetation across land pixels
  for (let y = 0; y < TEX_H; y++) {
    const lat = rowLat[y];
    const row = y * TEX_W;

    // Filter active features for this latitude band once per row
    const rowRidges = MOUNTAIN_RIDGES.filter((r) => lat >= r.minLat && lat <= r.maxLat);
    const rowDeserts = DESERTS.filter((d) => lat >= d.minLat && lat <= d.maxLat);
    const rowLush = LUSH_ZONES.filter((l) => lat >= l.minLat && lat <= l.maxLat);

    for (let x = 0; x < TEX_W; x++) {
      const idx = row + x;
      if (!mask[idx]) continue;

      const lon = ((x + 0.5) / TEX_W) * 360 - 180;
      const nLow = fbm3(lon * 0.065 + 31.4, lat * 0.065 + 17.2);
      const nRid = ridgeFbm(lon * 0.16 - 9.3, lat * 0.16 + 22.8);

      // Base continental relief (higher inland, tapered near coast)
      const inland = Math.min(1, shelfNear[idx] * 1.45);
      let h = 0.08 + inland * 0.1 + nLow * 0.16;

      // Mountain chain ridges
      for (let r = 0; r < rowRidges.length; r++) {
        const seg = rowRidges[r];
        if (lon < seg.minLon || lon > seg.maxLon) continue;
        const d2 = distToSegmentSq(lon, lat, seg.x1, seg.y1, seg.x2, seg.y2);
        const w2 = seg.width * seg.width;
        if (d2 < w2 * 4.5) {
          const falloff = Math.exp(-d2 / (w2 * 1.15));
          h += falloff * seg.height * (0.48 + 0.65 * nRid);
        }
      }
      elev[idx] = Math.min(1.25, h);

      // Desert aridity
      let ar = 0;
      for (let d = 0; d < rowDeserts.length; d++) {
        const dz = rowDeserts[d];
        if (lon < dz.minLon || lon > dz.maxLon) continue;
        const dx = (lon - dz.lon) / dz.rx;
        const dy = (lat - dz.lat) / dz.ry;
        const q = dx * dx + dy * dy;
        if (q < 2.6) {
          ar = Math.max(ar, Math.exp(-q * 1.1) * dz.strength);
        }
      }
      arid[idx] = Math.min(1, ar * (0.78 + 0.35 * nLow));

      // Lush vegetation
      let lu = 0;
      for (let l = 0; l < rowLush.length; l++) {
        const lz = rowLush[l];
        if (lon < lz.minLon || lon > lz.maxLon) continue;
        const dx = (lon - lz.lon) / lz.rx;
        const dy = (lat - lz.lat) / lz.ry;
        const q = dx * dx + dy * dy;
        if (q < 2.6) {
          lu = Math.max(lu, Math.exp(-q * 1.1) * lz.strength);
        }
      }
      lush[idx] = Math.min(1, lu * (0.8 + 0.3 * nLow));
    }
  }

  // Pass 2: Shade pixels (bathymetry for oceans, biomes + NW directional hillshade for land)
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(TEX_W, TEX_H);
  const data = img.data;

  // NW light direction vector (normalized)
  const lx = -0.62;
  const ly = -0.62;
  const lz = 0.48;

  for (let y = 0; y < TEX_H; y++) {
    const lat = rowLat[y];
    const absLat = Math.abs(lat);
    const row = y * TEX_W;
    const yUp = Math.max(0, y - 1) * TEX_W;
    const yDn = Math.min(TEX_H - 1, y + 1) * TEX_W;

    for (let x = 0; x < TEX_W; x++) {
      const idx = row + x;
      const p = idx * 4;
      const lon = ((x + 0.5) / TEX_W) * 360 - 180;

      if (!mask[idx]) {
        // Ocean bathymetry: deep abyssal slate-blue transitioning to sunlit coastal shelf
        const sNear = shelfNear[idx];
        const sWide = shelfWide[idx];
        const seaTex = smoothNoise(lon * 0.14 + 5, lat * 0.14 - 3) * 0.08;
        const shelf = Math.min(1, sNear * 1.45 + sWide * 0.65);

        // Deep satellite sapphire-indigo ocean -> sunlit turquoise-slate continental shelf
        let r = 6 + shelf * 20 + sNear * 18 + seaTex * 20;
        let g = 21 + shelf * 54 + sNear * 34 + seaTex * 36;
        let b = 42 + shelf * 66 + sNear * 32 + seaTex * 46;
        if (absLat > 68) {
          const polar = Math.min(1, (absLat - 68) / 14);
          r += polar * 20;
          g += polar * 26;
          b += polar * 30;
        }
        data[p] = r > 255 ? 255 : r;
        data[p + 1] = g > 255 ? 255 : g;
        data[p + 2] = b > 255 ? 255 : b;
        data[p + 3] = 255;
        continue;
      }

      const h = elev[idx];
      const ar = arid[idx];
      const lu = lush[idx];
      const tex = smoothNoise(lon * 0.45, lat * 0.45) - 0.5;

      // Base temperate grassland / savanna color (richer satellite olive-slate)
      let r = 74 + tex * 15;
      let g = 96 + tex * 16;
      let b = 60 + tex * 10;

      // Blend lush green forests & river valleys (deep satellite emerald)
      if (lu > 0.01) {
        const fR = 38 + tex * 12;
        const fG = 78 + tex * 14;
        const fB = 42 + tex * 8;
        r = r + (fR - r) * lu;
        g = g + (fG - g) * lu;
        b = b + (fB - b) * lu;
      }

      // Blend golden/ochre deserts (warm arid satellite contrast)
      const effArid = Math.max(0, ar - lu * 0.55);
      if (effArid > 0.01) {
        const dR = 186 + tex * 22;
        const dG = 152 + tex * 18;
        const dB = 98 + tex * 13;
        r = r + (dR - r) * effArid;
        g = g + (dG - g) * effArid;
        b = b + (dB - b) * effArid;
      }

      // Boreal taiga & Arctic tundra / polar snow
      if (lat > 54) {
        const boreal = Math.min(1, (lat - 54) / 12);
        const tR = 54;
        const tG = 78;
        const tB = 58;
        r = r + (tR - r) * boreal * 0.65;
        g = g + (tG - g) * boreal * 0.65;
        b = b + (tB - b) * boreal * 0.65;
      }
      if (lat > 65 || (lon > -58 && lon < -18 && lat > 60)) {
        const snow =
          lon > -58 && lon < -18 && lat > 60
            ? Math.min(1, (lat - 59) / 10) * 0.85
            : Math.min(1, (lat - 65) / 11) * 0.82;
        r = r + (188 - r) * snow;
        g = g + (198 - g) * snow;
        b = b + (206 - b) * snow;
      }

      // Mountain rock & alpine snow-caps
      if (h > 0.36) {
        const rock = Math.min(1, (h - 0.36) / 0.35);
        r = r + (122 - r) * rock * 0.72;
        g = g + (112 - g) * rock * 0.72;
        b = b + (98 - b) * rock * 0.72;
      }
      if (h > 0.72) {
        const peakSnow = Math.min(1, (h - 0.72) / 0.3);
        r = r + (222 - r) * peakSnow * 0.85;
        g = g + (226 - g) * peakSnow * 0.85;
        b = b + (232 - b) * peakSnow * 0.85;
      }

      // Directional NW hillshade from surface elevation gradient (crisp satellite relief)
      const xL = (x - 1 + TEX_W) % TEX_W;
      const xR = (x + 1) % TEX_W;
      const dzdx = (elev[row + xR] - elev[row + xL]) * 8.2;
      const dzdy = (elev[yDn + x] - elev[yUp + x]) * 8.2;
      const invLen = 1 / Math.sqrt(dzdx * dzdx + dzdy * dzdy + 1);
      const nx = -dzdx * invLen;
      const ny = -dzdy * invLen;
      const nz = invLen;
      const ndotl = Math.max(0.16, nx * lx + ny * ly + nz * lz);
      const shade = 0.58 + ndotl * 0.86;

      // Crisp coastal shoreline darkening for clear land-sea separation
      const coastEdge = shelfNear[idx] < 0.72 ? 0.88 : 1.0;
      const mul = shade * coastEdge;

      data[p] = Math.max(0, Math.min(255, Math.round(r * mul)));
      data[p + 1] = Math.max(0, Math.min(255, Math.round(g * mul)));
      data[p + 2] = Math.max(0, Math.min(255, Math.round(b * mul)));
      data[p + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  cachedTerrain = {
    url: canvas.toDataURL('image/png'),
    coordinates: [
      [-180, MAX_LAT],
      [180, MAX_LAT],
      [180, MIN_LAT],
      [-180, MIN_LAT],
    ],
  };
  return cachedTerrain;
}
