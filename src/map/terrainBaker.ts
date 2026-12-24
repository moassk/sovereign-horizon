/**
 * Offline high-resolution terrain patch for the Middle East.
 *
 * The world relief stays the static image; this patch is baked once at startup from the same
 * 50m `world-atlas` polygons as the borders, so coastlines stay sharp at near zoom. Colour comes
 * from a climate mask (desert by default, green only where the land is really green) and height
 * from multi-point mountain ranges with branches. Sea pixels are transparent and the outer edge
 * fades out, so the patch blends into the world image.
 */
import type { Geometry } from 'geojson';
import type { WorldFeatureCollection } from './worldGeoJson';

export const REGION = { west: 24, east: 64, south: 10, north: 43 };
export const REGION_TEX_W = 1600;
const FEATHER_DEG = 2.5;

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const mercY = (lat: number) => Math.log(Math.tan(Math.PI * 0.25 + lat * DEG2RAD * 0.5));
const MERC_TOP = mercY(REGION.north);
const MERC_BOT = mercY(REGION.south);
const LON_SPAN = REGION.east - REGION.west;

/** Height that keeps pixels square in Web Mercator. */
export const REGION_TEX_H = Math.round((REGION_TEX_W * (MERC_TOP - MERC_BOT)) / (LON_SPAN * DEG2RAD));

const pxToLat = (py: number, h: number) =>
  (2 * Math.atan(Math.exp(MERC_TOP - (py / h) * (MERC_TOP - MERC_BOT))) - Math.PI * 0.5) * RAD2DEG;

type Point = [number, number];
interface Line {
  points: Point[];
  width: number;
  strength: number;
}
const line = (strength: number, width: number, ...points: Point[]): Line => ({ points, width, strength });

/** Mountain ranges: a spine followed by its branches. Degrees. */
export const RANGES: Line[] = [
  // Yemen highlands and branches
  line(1.0, 0.75, [43.0, 17.3], [43.6, 16.4], [43.9, 15.4], [44.2, 14.6], [44.0, 13.8], [43.9, 13.2]),
  line(0.75, 0.55, [43.9, 15.4], [44.8, 15.1], [45.6, 14.4], [46.4, 14.0]),
  line(0.6, 0.5, [44.2, 14.6], [45.0, 13.9], [45.8, 13.7]),
  line(0.45, 0.8, [46.4, 14.0], [48.0, 15.2], [49.6, 15.9], [51.4, 16.4]),
  // Hijaz and Asir
  line(0.8, 0.7, [35.4, 28.6], [36.5, 26.8], [37.9, 24.9], [39.2, 22.9], [40.4, 21.3], [41.6, 19.6], [42.6, 18.2], [43.0, 17.3]),
  line(0.4, 0.5, [39.2, 22.9], [40.6, 23.6]),
  // Tuwaiq escarpment
  line(0.3, 0.35, [44.9, 27.0], [46.3, 25.0], [46.5, 23.2], [45.6, 20.8]),
  // Oman
  line(0.85, 0.5, [56.2, 25.9], [56.2, 24.8], [56.8, 23.6], [57.7, 23.1], [58.8, 22.6], [59.5, 22.4]),
  line(0.4, 0.6, [54.0, 17.1], [55.2, 17.3]),
  // Zagros: main spine, parallel folds, and the Kurdish branch
  line(0.95, 1.1, [44.2, 37.4], [45.9, 35.8], [47.4, 34.3], [49.2, 32.8], [51.2, 31.0], [53.2, 29.3], [55.6, 28.0], [57.6, 27.3]),
  line(0.6, 0.55, [45.8, 34.3], [47.6, 32.9], [49.6, 31.4], [51.6, 29.5], [53.4, 27.8], [55.4, 26.9]),
  line(0.55, 0.6, [48.6, 34.6], [50.6, 33.0], [52.8, 31.4], [55.0, 30.0], [57.6, 29.0]),
  line(0.7, 0.8, [42.6, 37.3], [44.2, 37.4], [45.0, 38.8]),
  // Alborz and Kopet Dag
  line(0.9, 0.7, [48.6, 38.4], [49.6, 36.9], [51.4, 36.0], [53.2, 36.1], [55.2, 36.6], [57.4, 37.6], [60.0, 36.8]),
  // Taurus, Anti-Taurus, Pontic
  line(0.85, 0.8, [29.6, 36.8], [31.6, 37.0], [33.4, 36.6], [35.2, 37.6], [37.4, 38.1], [39.8, 38.4], [42.6, 37.3]),
  line(0.55, 0.55, [35.2, 37.6], [36.2, 38.8], [38.2, 39.6]),
  line(0.75, 0.7, [31.2, 40.9], [34.0, 41.4], [37.0, 40.6], [39.8, 40.6], [42.0, 40.9], [43.6, 40.2]),
  // Caucasus
  line(1.0, 0.75, [38.6, 44.0], [41.8, 43.2], [44.6, 42.7], [47.0, 41.8], [48.8, 41.0]),
  line(0.6, 0.6, [43.0, 41.6], [45.4, 40.4], [46.6, 39.2], [48.2, 38.6]),
  // Levant: Lebanon, Anti-Lebanon, coast ridge, Judean and Jordan heights, Sinai
  line(0.7, 0.28, [35.6, 33.4], [36.0, 34.1], [36.4, 34.6]),
  line(0.6, 0.25, [35.9, 33.3], [36.6, 33.9], [37.1, 34.3]),
  line(0.45, 0.3, [36.2, 34.8], [36.2, 35.8], [36.4, 36.6]),
  line(0.35, 0.3, [35.3, 32.6], [35.2, 31.4]),
  line(0.45, 0.35, [35.8, 32.3], [35.7, 31.0], [35.5, 29.9], [35.2, 29.2]),
  line(0.55, 0.45, [33.9, 29.2], [34.1, 28.4], [34.3, 27.9]),
  // Red Sea hills and the Ethiopian highlands
  line(0.55, 0.6, [32.6, 28.4], [34.0, 25.8], [35.6, 23.2], [36.8, 20.6], [37.6, 18.4], [38.4, 16.2]),
  line(0.9, 1.4, [38.4, 16.2], [39.0, 14.0], [39.5, 12.0], [39.2, 10.0]),
  line(0.6, 0.9, [39.0, 13.0], [37.6, 12.6], [37.0, 11.0], [36.2, 10.0]),
];

/** River valleys (green strips). */
const RIVERS: Line[] = [
  line(0.95, 0.22, [32.9, 24.1], [32.6, 25.7], [31.8, 26.6], [30.9, 27.9], [31.2, 29.9], [31.2, 30.6]),
  line(0.95, 0.75, [31.1, 30.5], [31.2, 31.3]),
  line(0.8, 0.3, [38.0, 36.8], [39.0, 36.0], [40.4, 34.9], [42.0, 34.4], [43.6, 33.4], [44.6, 32.2], [46.2, 31.0], [47.8, 30.5]),
  line(0.8, 0.3, [41.8, 37.2], [43.2, 36.3], [43.8, 34.8], [44.4, 33.4], [45.6, 32.6], [47.2, 31.8], [47.8, 30.5]),
  line(0.75, 0.7, [44.6, 32.4], [46.6, 31.1], [48.0, 30.4]),
  line(0.6, 0.18, [35.6, 33.0], [35.55, 31.8]),
];

/** Green belts: coasts and highlands that get real rain. */
const GREEN: Line[] = [
  line(0.9, 0.55, [34.6, 31.4], [35.2, 32.8], [35.9, 34.6], [36.2, 36.2], [36.0, 36.8]),
  line(0.85, 0.8, [27.0, 38.4], [28.6, 36.9], [31.0, 36.9], [33.6, 36.3], [36.0, 36.8]),
  line(1.0, 1.0, [27.0, 41.0], [31.0, 41.2], [35.0, 41.7], [39.0, 40.9], [42.0, 41.4]),
  line(1.0, 1.1, [39.6, 43.4], [42.0, 42.2], [45.0, 41.9], [47.5, 41.2]),
  line(1.0, 0.6, [48.7, 38.8], [49.5, 37.3], [51.5, 36.6], [54.3, 36.8]),
  line(0.75, 1.0, [37.0, 36.8], [40.0, 37.2], [43.0, 36.9], [45.6, 35.6]),
  line(0.8, 0.7, [43.3, 16.6], [44.0, 15.0], [44.2, 13.8]),
  line(0.45, 0.5, [41.8, 19.4], [42.8, 17.9]),
  line(0.55, 0.5, [53.4, 16.9], [55.0, 17.2]),
  line(0.9, 2.0, [38.6, 14.6], [38.4, 11.6], [36.6, 10.0]),
  line(0.55, 2.6, [24.0, 10.0], [30.0, 10.4], [35.0, 10.2]),
];

const DISTANCE_CUT = 2.4;

/** Strongest gaussian influence of a set of polylines at a point. */
function influence(lines: readonly Line[], lon: number, lat: number): number {
  let best = 0;
  for (const l of lines) {
    const reach = l.width * DISTANCE_CUT;
    for (let i = 1; i < l.points.length; i++) {
      const [x1, y1] = l.points[i - 1]!;
      const [x2, y2] = l.points[i]!;
      if (lon < Math.min(x1, x2) - reach || lon > Math.max(x1, x2) + reach) continue;
      if (lat < Math.min(y1, y2) - reach || lat > Math.max(y1, y2) + reach) continue;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy || 1e-9;
      const t = Math.max(0, Math.min(1, ((lon - x1) * dx + (lat - y1) * dy) / lenSq));
      const ex = lon - x1 - t * dx;
      const ey = lat - y1 - t * dy;
      const q = (ex * ex + ey * ey) / (l.width * l.width);
      if (q < DISTANCE_CUT * DISTANCE_CUT) best = Math.max(best, Math.exp(-q) * l.strength);
    }
  }
  return best;
}

/**
 * Line influence precomputed on a 0.1° grid and sampled bilinearly: smooth enough for gaussian
 * falloffs, and far cheaper than testing every segment for every texture pixel.
 */
const CELL = 0.1;
const MARGIN = 1;
const COLS = Math.ceil((LON_SPAN + MARGIN * 2) / CELL) + 1;
const ROWS = Math.ceil((REGION.north - REGION.south + MARGIN * 2) / CELL) + 1;

function field(lines: readonly Line[]): (lon: number, lat: number) => number {
  let grid: Float32Array | null = null;
  return (lon, lat) => {
    if (!grid) {
      grid = new Float32Array(COLS * ROWS);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          grid[r * COLS + c] = influence(lines, REGION.west - MARGIN + c * CELL, REGION.south - MARGIN + r * CELL);
        }
      }
    }
    const fx = Math.max(0, Math.min(COLS - 1.001, (lon - REGION.west + MARGIN) / CELL));
    const fy = Math.max(0, Math.min(ROWS - 1.001, (lat - REGION.south + MARGIN) / CELL));
    const x = Math.floor(fx);
    const y = Math.floor(fy);
    const i = y * COLS + x;
    const top = grid[i]! + (grid[i + 1]! - grid[i]!) * (fx - x);
    const bottom = grid[i + COLS]! + (grid[i + COLS + 1]! - grid[i + COLS]!) * (fx - x);
    return top + (bottom - top) * (fy - y);
  };
}

const rangeField = field(RANGES);
const riverField = field(RIVERS);
const greenField = field(GREEN);

// Deterministic value noise.
function hash2(ix: number, iy: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise(x: number, y: number): number {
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

type Rgb = [number, number, number];
/** Palette matched to the world relief image. */
const DESERT: Rgb = [190, 174, 148];
const STEPPE: Rgb = [170, 164, 134];
const FOREST: Rgb = [122, 150, 112];
const VALLEY: Rgb = [112, 146, 100];
const ROCK: Rgb = [164, 140, 118];
const SNOW: Rgb = [222, 222, 224];

function mix(c: Rgb, to: Rgb, t: number): void {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  c[0] += (to[0] - c[0]) * k;
  c[1] += (to[1] - c[1]) * k;
  c[2] += (to[2] - c[2]) * k;
}

export interface Climate {
  color: Rgb;
  green: number;
}

/** Climate mask: ground colour before mountains and shading. */
export function climateAt(lon: number, lat: number): Climate {
  const patch = noise(lon * 0.9 + 3.1, lat * 0.9 - 7.7) - 0.5;
  // The north of the region is steppe, the south is desert.
  const steppe = Math.max(0, Math.min(1, (lat + patch * 3 - 33.5) / 4));
  const color: Rgb = [...DESERT];
  mix(color, STEPPE, steppe);
  const wet = greenField(lon + patch * 0.35, lat + patch * 0.35);
  mix(color, FOREST, wet * (1.05 + patch * 0.6));
  const valley = riverField(lon, lat);
  mix(color, VALLEY, valley);
  return { color, green: Math.max(wet, valley) };
}

export function heightAt(lon: number, lat: number): number {
  const rough = noise(lon * 3.1, lat * 3.1);
  const fine = noise(lon * 9.3 + 17, lat * 9.3 - 4);
  // Warp the ranges a little so ridges are not smooth tubes.
  const range = rangeField(lon + (rough - 0.5) * 0.5, lat + (fine - 0.5) * 0.35);
  const spurs = 1 - Math.abs(noise(lon * 2.6 - 8 + fine, lat * 2.6 + 2 + rough) * 2 - 1);
  return range * (0.72 + 0.4 * spurs * spurs + 0.14 * fine) + rough * 0.015 + fine * 0.006;
}

/** RGBA pixels of the patch. `land` is a width×height coverage mask (0–255). */
export function shadeRegion(land: Uint8Array, width: number, height: number): Uint8ClampedArray {
  const heights = new Float32Array(width * height);
  const lats = new Float32Array(height);
  const lonAt = (x: number) => REGION.west + ((x + 0.5) / width) * LON_SPAN;
  for (let y = 0; y < height; y++) {
    lats[y] = pxToLat(y + 0.5, height);
    for (let x = 0; x < width; x++) {
      if (land[y * width + x]) heights[y * width + x] = heightAt(lonAt(x), lats[y]!);
    }
  }

  const out = new Uint8ClampedArray(width * height * 4);
  const slope = (width / LON_SPAN) * 0.085;
  for (let y = 0; y < height; y++) {
    const lat = lats[y]!;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      if (!land[i]) continue;
      const lon = lonAt(x);
      const h = heights[i]!;
      const { color, green } = climateAt(lon, lat);
      mix(color, ROCK, (h - 0.15) * 1.5 * (1 - green * 0.65));
      mix(color, SNOW, (h - 0.92) * 2.2 * (lat > 34 ? 1 : 0));
      // North-west light.
      const dx = (heights[y * width + Math.min(width - 1, x + 1)]! - heights[y * width + Math.max(0, x - 1)]!) * slope;
      const dy = (heights[Math.min(height - 1, y + 1) * width + x]! - heights[Math.max(0, y - 1) * width + x]!) * slope;
      const shade = Math.max(0.55, Math.min(1.28, 1 + (dx + dy) * 0.42));
      const edge = Math.min(lon - REGION.west, REGION.east - lon, lat - REGION.south, REGION.north - lat);
      const p = i * 4;
      out[p] = color[0] * shade;
      out[p + 1] = color[1] * shade;
      out[p + 2] = color[2] * shade;
      out[p + 3] = land[i]! * Math.max(0, Math.min(1, edge / FEATHER_DEG));
    }
  }
  return out;
}

function rasterizeLand(geo: WorldFeatureCollection, width: number, height: number): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const px = (lon: number) => ((lon - REGION.west) / LON_SPAN) * width;
  const py = (lat: number) => ((MERC_TOP - mercY(Math.max(-85, Math.min(85, lat)))) / (MERC_TOP - MERC_BOT)) * height;
  ctx.fillStyle = '#fff';
  for (const feature of geo.features) {
    const geometry: Geometry = feature.geometry;
    const polygons =
      geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
    for (const polygon of polygons) {
      ctx.beginPath();
      for (const ring of polygon) {
        ring.forEach(([lon, lat], i) => (i ? ctx.lineTo(px(lon!), py(lat!)) : ctx.moveTo(px(lon!), py(lat!))));
        ctx.closePath();
      }
      ctx.fill('evenodd');
    }
  }
  const rgba = ctx.getImageData(0, 0, width, height).data;
  const mask = new Uint8Array(width * height);
  for (let i = 0; i < mask.length; i++) mask[i] = rgba[i * 4 + 3]!;
  return mask;
}

export interface BakedTerrain {
  canvas: HTMLCanvasElement;
  coordinates: [Point, Point, Point, Point];
  /** Bake time, for the load-time report. */
  ms: number;
}

let cached: BakedTerrain | null = null;

export function bakeRegionalTerrain(geo: WorldFeatureCollection): BakedTerrain {
  if (cached) return cached;
  const started = performance.now();
  const width = REGION_TEX_W;
  const height = REGION_TEX_H;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  image.data.set(shadeRegion(rasterizeLand(geo, width, height), width, height));
  ctx.putImageData(image, 0, 0);
  cached = {
    canvas,
    coordinates: [
      [REGION.west, REGION.north],
      [REGION.east, REGION.north],
      [REGION.east, REGION.south],
      [REGION.west, REGION.south],
    ],
    ms: Math.round(performance.now() - started),
  };
  return cached;
}
