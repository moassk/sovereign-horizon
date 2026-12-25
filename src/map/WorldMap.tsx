import { getTile, getZoneTiles } from '../data/tiles';
import { findTileAt, getTileBorders } from './tileGeoJson';
import { ZOOM_MIDDLE } from './MapLabelsCanvas';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type ExpressionSpecification,
  type FilterSpecification,
  LngLat,
  Map as MapLibreMap,
  type GeoJSONSource,
  type ImageSource,
  setWorkerUrl,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import type { Feature, FeatureCollection, MultiPolygon, Point, Position } from 'geojson';
import { Cloud, CloudOff, Palette, X } from 'lucide-react';
import { create } from 'zustand';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { COUNTRIES } from '../data';
import { getCountryStrategicZones, getStrategicZoneById } from '../sim-core/theater';
import { BUILDING_DEFS } from '../sim-core/construction';
import { BUILDING_TYPES, type AnnexedZone, type BuildingType, type PlayerCommand } from '../sim-core/types';
import { formatGdpAr, type MapLens, MAP_UI_AR, QUICK_BUILD_AR, TIER_LABEL_AR, UI_AR, PLAIN_LABEL_AR } from '../i18n/ar';
import { ESCAPE_PRIORITY, getClickModifiers, registerKey } from '../ui/keyboard';
import { useSimStore } from '../ui/store';
import { conflictHeatColor, econHeatColor } from './lensColors';
import { MapLabelsCanvas, MAP_CITIES } from './MapLabelsCanvas';
import { TacticalMapOverlay } from './TacticalMapOverlay';
import { buildGraticule, getWorldGeoJson, type CountryFeatureProps } from './worldGeoJson';
import { Bidi } from '../i18n/numberFormat';

// Preserve working offline fix: load local MapLibre worker bundle (zero network calls).
setWorkerUrl(maplibreWorkerUrl);

export const useCloudsStore = create<{ on: boolean; toggle: () => void }>((set) => ({
  on: false,
  toggle: () => set((s) => ({ on: !s.on })),
}));

export type GraphicsTier = 'low' | 'medium' | 'high';

export const GRAPHICS_TIERS: Record<GraphicsTier, { satellite: string; maxPixelRatio: number; animations: boolean }> = {
  low: { satellite: '/data/satellite_world_low.webp', maxPixelRatio: 0.75, animations: false },
  medium: { satellite: '/data/satellite_world.webp', maxPixelRatio: 1, animations: true },
  high: { satellite: '/data/satellite_world.webp', maxPixelRatio: 2, animations: true },
};

/** Corner coordinates of the Web Mercator images built by scripts/build-satellite.py. */
const WORLD_IMAGE_CORNERS: [[number, number], [number, number], [number, number], [number, number]] = [
  [-180, 85.051129],
  [180, 85.051129],
  [180, -85.051129],
  [-180, -85.051129],
];
const MIDEAST_IMAGE_CORNERS: typeof WORLD_IMAGE_CORNERS = [
  [24, 42],
  [66, 42],
  [66, 10],
  [24, 10],
];

const GRAPHICS_KEY = 'sh2000_graphics';

export function loadGraphicsTier(): GraphicsTier {
  try {
    const saved = localStorage.getItem(GRAPHICS_KEY);
    return saved === 'low' || saved === 'high' ? saved : 'medium';
  } catch {
    return 'medium';
  }
}

export const useGraphicsStore = create<{ tier: GraphicsTier; setTier: (tier: GraphicsTier) => void }>((set) => ({
  tier: loadGraphicsTier(),
  setTier: (tier) => {
    try {
      localStorage.setItem(GRAPHICS_KEY, tier);
    } catch {
      // Storage is unavailable: the choice lasts until the game is closed.
    }
    set({ tier });
  },
}));

/** Shifts a longitude by whole turns so it lies within 180° of the camera centre. */
export function nearestLng(lng: number, centerLng: number): number {
  return lng + 360 * Math.round((centerLng - lng) / 360);
}

/** With world copies on, HTML/canvas overlays must project onto the copy the camera is looking at. */
function wrapProjection(map: MapLibreMap): void {
  const project = map.project.bind(map);
  map.project = (lngLat) => {
    const at = LngLat.convert(lngLat);
    return project([nearestLng(at.lng, map.getCenter().lng), at.lat]);
  };
}

/** Round building clusters around each city (golden-angle spiral, deterministic). */
export function buildCityClusters(): FeatureCollection<Point, { big: boolean; size: number }> {
  const features: Array<Feature<Point, { big: boolean; size: number }>> = [];
  for (const c of MAP_CITIES) {
    const count = c.big ? 42 : 8;
    const radius = c.big ? 0.42 : 0.12;
    for (let i = 0; i < count; i++) {
      const r = radius * Math.sqrt((i + 0.5) / count);
      const a = i * 2.39996;
      features.push({
        type: 'Feature',
        properties: { big: c.big, size: (i % 3) + 1 },
        geometry: {
          type: 'Point',
          coordinates: [c.lng + r * Math.cos(a), c.lat + r * Math.sin(a) * 0.85],
        },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

/** Soft cloud texture baked once from value noise; blank outside the browser. */
function buildCloudImage(): string {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas.toDataURL();
  const img = ctx.createImageData(w, h);
  const hash = (x: number, y: number) => {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const noise = (x: number, y: number, period: number) => {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const at = (dx: number, dy: number) => hash((ix + dx) % period, iy + dy);
    const top = at(0, 0) + (at(1, 0) - at(0, 0)) * ux;
    const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * ux;
    return top + (bottom - top) * uy;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let o = 0; o < 4; o++) {
        const period = 8 << o; // wraps cleanly across the date line
        v += noise((x / w) * period, (y / h) * period * 0.5, period) / (2 << o);
      }
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.max(0, Math.min(235, (v - 0.4) * 1100));
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/** Keeps the part of a ring where `side(p) <= 0` (Sutherland–Hodgman against one half-plane). */
function clipRing(ring: Position[], side: (p: Position) => number): Position[] {
  const out: Position[] = [];
  for (let i = 0; i + 1 < ring.length; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    const da = side(a);
    const db = side(b);
    if (da <= 0) out.push(a);
    if (da <= 0 !== db <= 0) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  if (out.length >= 3) out.push(out[0]);
  return out;
}

/** Dark built-up urban texture with fine street grid (32×32 ImageData for MapLibre fill-pattern). */
function buildUrbanGridPattern(): ImageData | null {
  if (typeof document === 'undefined') return null;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  // Dark urban base
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, size, size);
  // Subtle city blocks
  ctx.fillStyle = '#242d3a';
  for (let y = 2; y < size; y += 8) {
    for (let x = 2; x < size; x += 8) {
      ctx.fillRect(x, y, 5, 5);
    }
  }
  // Fine street grid lines
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1;
  for (let p = 0; p < size; p += 8) {
    ctx.beginPath();
    ctx.moveTo(p + 0.5, 0);
    ctx.lineTo(p + 0.5, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p + 0.5);
    ctx.lineTo(size, p + 0.5);
    ctx.stroke();
  }
  return ctx.getImageData(0, 0, size, size);
}

/**
 * One area per zone held by a foreign power (occupied, NOT annexed): the part of the owner's
 * territory nearer to that zone than to any other zone of the same country.
 */
export function buildOccupationAreas(
  zoneControl: Record<string, number>,
  tileControl: Record<string, number> = {},
  annexedZones: Record<string, AnnexedZone> = {},
): FeatureCollection<MultiPolygon, { zoneId: string; occupier: number; pattern: string }> {
  const { geo, countryToFeatures } = getWorldGeoJson();
  const features: Array<Feature<MultiPolygon, { zoneId: string; occupier: number; pattern: string }>> = [];
  const zoneIds = new Set([...Object.keys(zoneControl), ...Object.keys(tileControl).map((t) => getTile(t)?.zoneId ?? t)]);
  for (const zoneId of [...zoneIds].sort()) {
    const zone = getStrategicZoneById(zoneId);
    if (!zone) continue;
    const zoneHolder = zoneControl[zoneId] ?? zone.countryIndex;
    const annexed = annexedZones[zoneId];
    // Annexed zones are owned land, never striped occupation (unless later re-occupied by a third party).
    if (annexed && annexed.owner === zoneHolder) continue;
    const tiles = getZoneTiles(zoneId).filter((t) => t.polygon);
    if (tiles.length > 0) {
      // A split zone is coloured tile by tile, one area for each foreign holder.
      const held = new Map<number, Position[][][]>();
      for (const tile of tiles) {
        const holder = tileControl[tile.id] ?? zoneHolder;
        if (holder === zone.countryIndex || holder < 0) continue;
        if (annexed && holder === annexed.owner) continue;
        held.set(holder, [...(held.get(holder) ?? []), ...tile.polygon!]);
      }
      for (const [occupier, coordinates] of held) {
        features.push({
          type: 'Feature',
          properties: { zoneId, occupier, pattern: `occupied-${occupier}` },
          geometry: { type: 'MultiPolygon', coordinates },
        });
      }
      continue;
    }
    const occupier = tileControl[zoneId] ?? zoneHolder;
    if (occupier === zone.countryIndex || occupier < 0) continue;
    const ids = new Set(countryToFeatures[zone.countryIndex] ?? []);
    let polys: Position[][][] = [];
    for (const f of geo.features) {
      if (!ids.has(f.properties.featureId)) continue;
      if (f.geometry.type === 'Polygon') polys.push(f.geometry.coordinates);
      else if (f.geometry.type === 'MultiPolygon') polys.push(...f.geometry.coordinates);
    }
    const k = Math.cos((zone.lat * Math.PI) / 180);
    for (const other of getCountryStrategicZones(zone.countryIndex)) {
      if (other.id === zone.id) continue;
      const nx = (other.lng - zone.lng) * k;
      const ny = other.lat - zone.lat;
      const mx = ((other.lng + zone.lng) / 2) * k;
      const my = (other.lat + zone.lat) / 2;
      const side = (p: Position) => (p[0] * k - mx) * nx + (p[1] - my) * ny;
      polys = polys
        .map((rings) => {
          const outer = clipRing(rings[0], side);
          if (outer.length < 4) return [];
          return [outer, ...rings.slice(1).map((r) => clipRing(r, side)).filter((r) => r.length >= 4)];
        })
        .filter((rings) => rings.length > 0);
    }
    if (polys.length === 0) continue;
    features.push({
      type: 'Feature',
      properties: { zoneId, occupier, pattern: `occupied-${occupier}` },
      geometry: { type: 'MultiPolygon', coordinates: polys },
    });
  }
  return { type: 'FeatureCollection', features };
}

/** Solid-fill polygons for treaty-annexed zones so they join the new owner's color and gold border without stripes. */
export function buildAnnexedAreas(
  annexedZones: Record<string, AnnexedZone>,
  playerCountry: number,
): FeatureCollection<MultiPolygon, { zoneId: string; owner: number; color: string; isPlayer: boolean }> {
  const { geo, countryToFeatures } = getWorldGeoJson();
  const features: Array<Feature<MultiPolygon, { zoneId: string; owner: number; color: string; isPlayer: boolean }>> = [];
  for (const [zoneId, info] of Object.entries(annexedZones)) {
    const zone = getStrategicZoneById(zoneId);
    if (!zone) continue;
    const ownerColor = softenColor(COUNTRIES[info.owner]?.mapColor ?? '#64748b');
    const tiles = getZoneTiles(zoneId).filter((t) => t.polygon);
    let coordinates: Position[][][] = [];
    if (tiles.length > 0) {
      for (const tile of tiles) coordinates.push(...tile.polygon!);
    } else {
      const ids = new Set(countryToFeatures[zone.countryIndex] ?? []);
      for (const f of geo.features) {
        if (!ids.has(f.properties.featureId)) continue;
        if (f.geometry.type === 'Polygon') coordinates.push(f.geometry.coordinates);
        else if (f.geometry.type === 'MultiPolygon') coordinates.push(...f.geometry.coordinates);
      }
      const k = Math.cos((zone.lat * Math.PI) / 180);
      for (const other of getCountryStrategicZones(zone.countryIndex)) {
        if (other.id === zone.id) continue;
        const nx = (other.lng - zone.lng) * k;
        const ny = other.lat - zone.lat;
        const mx = ((other.lng + zone.lng) / 2) * k;
        const my = (other.lat + zone.lat) / 2;
        const side = (p: Position) => (p[0] * k - mx) * nx + (p[1] - my) * ny;
        coordinates = coordinates
          .map((rings) => {
            const outer = clipRing(rings[0], side);
            if (outer.length < 4) return [];
            return [outer, ...rings.slice(1).map((r) => clipRing(r, side)).filter((r) => r.length >= 4)];
          })
          .filter((rings) => rings.length > 0);
      }
    }
    if (coordinates.length === 0) continue;
    features.push({
      type: 'Feature',
      properties: { zoneId, owner: info.owner, color: ownerColor, isPlayer: info.owner === playerCountry },
      geometry: { type: 'MultiPolygon', coordinates },
    });
  }
  return { type: 'FeatureCollection', features };
}

/** Occupier's muted colour in diagonal stripes, so occupation never relies on colour alone. */
function stripePattern(color: string): ImageData | null {
  const size = 16;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const muted = softenColor(color);
  const stripes = (width: number, style: string, alpha: number) => {
    ctx.strokeStyle = style;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (const offset of [-size, 0, size]) {
      ctx.moveTo(offset, size);
      ctx.lineTo(offset + size, 0);
    }
    ctx.stroke();
  };
  ctx.fillStyle = muted;
  ctx.globalAlpha = 0.28; // the ground still shows between the stripes
  ctx.fillRect(0, 0, size, size);
  stripes(5.5, '#11161B', 0.6);
  stripes(3.2, muted, 0.95);
  return ctx.getImageData(0, 0, size, size);
}

interface HoverState {
  x: number;
  y: number;
  props: CountryFeatureProps;
}

/** Lighter, less saturated version of a country colour, so the terrain reads through it. */
export function softenColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  if (hex.length !== 7 || Number.isNaN(n)) return hex;
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const gray = 0.3 * rgb[0]! + 0.59 * rgb[1]! + 0.11 * rgb[2]!;
  return `#${rgb
    .map((v) => Math.round((v * 0.65 + gray * 0.35) * 0.85 + 255 * 0.15))
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Countries at war with the player; wars between others are not included. */
export function playerEnemies(
  wars: readonly { attacker: number; defender: number }[],
  player: number,
): Set<number> {
  const out = new Set<number>();
  for (const w of wars) {
    if (w.attacker === player) out.add(w.defender);
    else if (w.defender === player) out.add(w.attacker);
  }
  return out;
}

/** Small rivers (high scalerank) appear only as the player zooms in. */
export const RIVER_FILTER: FilterSpecification = [
  'step',
  ['zoom'],
  ['<=', ['get', 'sr'], 4],
  3,
  ['<=', ['get', 'sr'], 5],
  4,
  true,
];

const HOVER: ExpressionSpecification = ['boolean', ['feature-state', 'hover'], false];

/**
 * What the country fill shows. The normal view leaves the satellite ground bare apart from a
 * faint hover highlight; political colours and the other lenses wash the map.
 */
export function countryFillPaint(
  lens: MapLens,
  politicalColors: boolean,
): { color: ExpressionSpecification; opacity: ExpressionSpecification } {
  if (lens === 'political') {
    return politicalColors
      ? { color: ['get', 'softColor'], opacity: ['case', HOVER, 0.6, 0.42] }
      : { color: ['literal', '#FFFFFF'], opacity: ['case', HOVER, 0.14, 0] };
  }
  const atWar: ExpressionSpecification = ['boolean', ['feature-state', 'atWar'], false];
  if (lens === 'economy') {
    return {
      color: ['coalesce', ['feature-state', 'econColor'], '#334155'],
      opacity: ['interpolate', ['linear'], ['zoom'], 1.4, ['case', HOVER, 0.74, 0.62], 4.8, ['case', HOVER, 0.52, 0.4]],
    };
  }
  return {
    color: ['coalesce', ['feature-state', 'conflictColor'], '#334155'],
    opacity: [
      'interpolate',
      ['linear'],
      ['zoom'],
      1.4,
      ['case', atWar, 0.74, HOVER, 0.72, 0.6],
      4.8,
      ['case', atWar, 0.58, HOVER, 0.5, 0.38],
    ],
  };
}

/** Border width that grows with zoom, so lines stay clear from world view to street view. */
function borderWidth(far: number, mid: number, near: number): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], 1.2, far, 4, mid, 7, near];
}

/**
 * 100% Offline HOI4-Style Top-Down Natural Terrain MapLibre GL JS Renderer.
 * - Offline Web Mercator satellite ground (Blue Marble colour, Natural Earth relief)
 * - Bare ground in the normal view; political colours are an opt-in toggle
 * - 3 Map Lenses: Political, Economy, Conflict/Relations
 * - Centered RTL Arabic labels via synced 2D canvas (zero external glyph servers)
 */
interface QuickBuildAt {
  x: number;
  y: number;
  placeAr: string;
}

/** Name of the city under the click (within its drawn cluster), else the country's. */
export function placeNameAt(lng: number, lat: number, countryAr: string): string {
  const city = MAP_CITIES.find((c) => Math.hypot(nearestLng(c.lng, lng) - lng, c.lat - lat) <= (c.big ? 0.5 : 0.2));
  return city ? city.nameAr : countryAr;
}

/** The order a click on a quick-build button sends: Shift = maximum, Ctrl = top of the queue. */
export function quickBuildCommand(
  country: number,
  buildingType: BuildingType,
  event: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean },
): PlayerCommand {
  const { shift, ctrl } = getClickModifiers(event);
  return { type: 'queueBuilding', country, buildingType, max: shift, toTop: ctrl };
}

export function QuickBuild({ at, onClose }: { at: QuickBuildAt; onClose: () => void }) {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const fields = useSimStore((s) => s.fields);
  const sendCommand = useSimStore((s) => s.sendCommand);
  useSimStore((s) => s.dataVersion);

  useEffect(
    () =>
      registerKey(
        'Escape',
        () => {
          onClose();
          return true;
        },
        ESCAPE_PRIORITY.CLEAR_SELECTION + 10,
      ),
    [onClose],
  );

  const detail = playerDetail?.countryIndex === playerCountry ? playerDetail : null;
  if (!detail) return null;
  const treasury = fields.treasury[playerCountry];
  const queued = detail.buildQueue.length;

  return (
    <div
      dir="rtl"
      role="dialog"
      aria-label={QUICK_BUILD_AR.title(at.placeAr)}
      className="fixed z-40 w-[330px] rounded-xl border border-gold/60 bg-surface/97 p-2.5 text-right shadow-2xl"
      style={{
        left: Math.max(8, Math.min(at.x + 16, window.innerWidth - 346)),
        top: Math.max(64, Math.min(at.y - 40, window.innerHeight - 470)),
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-slate-100"><Bidi>{QUICK_BUILD_AR.title(at.placeAr)}</Bidi></h3>
        <button
          type="button"
          onClick={onClose}
          aria-label={UI_AR.close}
          className="rounded border border-border p-1 text-slate-300 transition duration-150 hover:border-gold/60"
        >
          <X size={12} />
        </button>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-slate-400"><Bidi>{QUICK_BUILD_AR.hint}</Bidi></p>
      <p className="text-[11px] text-slate-300"><Bidi>{QUICK_BUILD_AR.status(treasury.toFixed(1), queued)}</Bidi></p>
      <div className="mt-2 grid max-h-[340px] grid-cols-2 gap-1 overflow-y-auto">
        {BUILDING_TYPES.map((type) => {
          const def = BUILDING_DEFS[type];
          const count = detail.buildings[type] ?? 0;
          const ordered = detail.buildQueue.filter((q) => q.type === type).length;
          const reason =
            def.coastalOnly && !detail.isCoastal
              ? QUICK_BUILD_AR.coastal
              : queued >= 8
                ? QUICK_BUILD_AR.queueFull
                : def.usesSlot && detail.buildingSlotsUsed >= detail.buildingSlotsMax
                  ? QUICK_BUILD_AR.noSlot
                  : count + ordered >= def.maxCount
                    ? QUICK_BUILD_AR.maxed
                    : treasury < def.treasuryCostB
                      ? QUICK_BUILD_AR.noMoney
                      : null;
          return (
            <button
              key={type}
              type="button"
              data-build={type}
              disabled={reason !== null}
              title={def.descAr}
              onClick={(e) => {
                const command = quickBuildCommand(playerCountry, type, e);
                sendCommand(command, QUICK_BUILD_AR.queued(def.nameAr, e.shiftKey, e.ctrlKey || e.metaKey));
              }}
              className="rounded-lg border border-border bg-panel px-2 py-1 text-right transition duration-150 hover:border-gold/70 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="block text-[11px] font-bold text-slate-100">{def.nameAr}</span>
              <span className={`block text-[11px] ${reason ? 'text-rose-300' : 'text-slate-400'}`}><Bidi>
                {reason ?? QUICK_BUILD_AR.cost(def.treasuryCostB.toFixed(1), count)}
              </Bidi></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function WorldMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null);
  const loadedRef = useRef(false);
  const hoveredIdRef = useRef<number | null>(null);
  const prevSelectedRef = useRef<number | null>(null);
  const prevPlayerRef = useRef<number | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);
  const [quickBuild, setQuickBuild] = useState<QuickBuildAt | null>(null);

  const { geo, countryToFeatures, labelAnchors } = useMemo(() => getWorldGeoJson(), []);
  const graticule = useMemo(() => buildGraticule(), []);

  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const lens = useSimStore((s) => s.lens);
  const reducedEffects = useSimStore((s) => s.reducedEffects);
  const wars = useSimStore((s) => s.wars);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const cloudsOn = useCloudsStore((s) => s.on);
  const toggleClouds = useCloudsStore((s) => s.toggle);
  const phase = useSimStore((s) => s.phase);
  const zoneControl = useSimStore((s) => s.zoneControl);
  const tileControl = useSimStore((s) => s.tileControl);
  const annexedZones = useSimStore((s) => s.annexedZones);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const occupationSigRef = useRef('');

  const playerAnchor = useMemo(
    () => labelAnchors.find((a) => a.countryIndex === playerCountry),
    [labelAnchors, playerCountry],
  );

  const warCountries = useMemo(() => {
    const s = new Set<number>();
    for (const w of wars) {
      s.add(w.attacker);
      s.add(w.defender);
    }
    return s;
  }, [wars]);
  const enemies = useMemo(() => playerEnemies(wars, playerCountry), [wars, playerCountry]);
  const [politicalColors, setPoliticalColors] = useState(false);
  const tier = useGraphicsStore((s) => s.tier);

  // Graphics tier: satellite resolution and render sharpness.
  useEffect(() => {
    const map = mapInstance;
    if (!map) return;
    const apply = () => {
      const look = GRAPHICS_TIERS[tier];
      map.setPixelRatio(Math.min(window.devicePixelRatio || 1, look.maxPixelRatio));
      (map.getSource('terrain') as ImageSource | undefined)?.updateImage({
        url: look.satellite,
        coordinates: WORLD_IMAGE_CORNERS,
      });
    };
    if (loadedRef.current) apply();
    else map.once('load', apply);
    return () => void map.off('load', apply);
  }, [tier, mapInstance]);

  // A new war against the player clears the screen: close the side panel and fold the guide.
  const knownEnemiesRef = useRef<Set<number>>(new Set());
  useEffect(() => {
    const started = [...enemies].some((c) => !knownEnemiesRef.current.has(c));
    knownEnemiesRef.current = enemies;
    if (!started) return;
    useSimStore.getState().selectCountry(null);
    setQuickBuild(null);
    // The guide keeps its fold state to itself; press its own fold button if it is open.
    document.querySelector<HTMLButtonElement>('button[aria-label="طي الدليل"]')?.click();
  }, [enemies]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const offlineStyle: StyleSpecification = {
      version: 8,
      sources: {
        'tile-borders': { type: 'geojson', data: getTileBorders() },
        terrain: {
          type: 'image',
          url: GRAPHICS_TIERS[useGraphicsStore.getState().tier].satellite,
          coordinates: WORLD_IMAGE_CORNERS,
        },
        'terrain-mideast': {
          type: 'image',
          url: '/data/satellite_mideast.webp',
          coordinates: MIDEAST_IMAGE_CORNERS,
        },
        rivers: {
          type: 'geojson',
          data: '/data/rivers.geojson',
        },
        graticule: { type: 'geojson', data: graticule },
        countries: {
          type: 'geojson',
          data: {
            ...geo,
            features: geo.features.map((f) => ({
              ...f,
              properties: { ...f.properties, softColor: softenColor(f.properties.mapColor) },
            })),
          },
        },
        'urban-areas': { type: 'geojson', data: '/data/urban_areas.geojson' },
        annexed: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        occupation: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
        clouds: {
          type: 'image',
          url: buildCloudImage(),
          coordinates: [
            [-180, 75],
            [180, 75],
            [180, -60],
            [-180, -60],
          ],
        },
      },
      layers: [
        {
          id: 'ocean-bg',
          type: 'background',
          paint: { 'background-color': '#233B52' },
        },
        {
          id: 'terrain-relief',
          type: 'raster',
          source: 'terrain',
          paint: {
            'raster-resampling': 'linear',
            'raster-brightness-max': 0.9,
            'raster-fade-duration': 0,
          },
        },
        {
          // Sharper satellite patch over the Middle East, faded in as the player zooms.
          id: 'terrain-mideast',
          type: 'raster',
          source: 'terrain-mideast',
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 3, 0, 4, 1],
            'raster-brightness-max': 0.9,
            'raster-fade-duration': 0,
          },
        },
        {
          id: 'graticule-lines',
          type: 'line',
          source: 'graticule',
          paint: {
            'line-color': '#7dd3fc',
            'line-width': 0.55,
            'line-opacity': 0.12,
          },
        },
        {
          id: 'country-fill',
          type: 'fill',
          source: 'countries',
          paint: {
            'fill-color': countryFillPaint('political', false).color,
            'fill-opacity': countryFillPaint('political', false).opacity,
          },
        },
        {
          id: 'annexed-fill',
          type: 'fill',
          source: 'annexed',
          paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.55 },
        },
        {
          id: 'occupation-fill',
          type: 'fill',
          source: 'occupation',
          paint: { 'fill-pattern': ['get', 'pattern'], 'fill-opacity': 0.9 },
        },
        {
          // Built-up urban areas with procedural dark street grid, visible from middle zoom.
          id: 'urban-areas-fill',
          type: 'fill',
          source: 'urban-areas',
          minzoom: ZOOM_MIDDLE,
          paint: {
            'fill-color': '#1b222c',
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], ZOOM_MIDDLE, 0.55, 5.5, 0.85],
          },
        },
        {
          id: 'urban-areas-outline',
          type: 'line',
          source: 'urban-areas',
          minzoom: ZOOM_MIDDLE,
          paint: { 'line-color': '#0b1016', 'line-width': 0.7, 'line-opacity': 0.65 },
        },
        {
          id: 'rivers-bank',
          type: 'line',
          source: 'rivers',
          filter: RIVER_FILTER,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#1C3346',
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.2, 1.0,
              3, 2.2,
              5, 3.8,
              7, 5.5,
            ],
            'line-opacity': 0.45,
          },
        },
        {
          id: 'rivers-core',
          type: 'line',
          source: 'rivers',
          filter: RIVER_FILTER,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#3F6F8F',
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.2, 0.5,
              3, 1.15,
              5, 2.2,
              7, 3.4,
            ],
            'line-opacity': 0.75,
          },
        },
        {
          // Thin dashed tile borders and thicker zone borders, clearer when a unit is selected.
          id: 'tile-borders',
          type: 'line',
          source: 'tile-borders',
          minzoom: ZOOM_MIDDLE,
          filter: ['==', ['get', 'kind'], 'tile'],
          paint: { 'line-color': '#F3ECDA', 'line-width': 0.65, 'line-dasharray': [3, 3], 'line-opacity': 0.26 },
        },
        {
          id: 'zone-borders',
          type: 'line',
          source: 'tile-borders',
          minzoom: ZOOM_MIDDLE,
          filter: ['==', ['get', 'kind'], 'zone'],
          paint: { 'line-color': '#F3ECDA', 'line-width': 1.35, 'line-opacity': 0.42 },
        },
        {
          // Every border is a thin light line over a wider dark one: readable on sand, forest and sea.
          id: 'country-border-casing',
          type: 'line',
          source: 'countries',
          layout: { 'line-join': 'round' },
          paint: {
            'line-color': '#0B1014',
            'line-width': borderWidth(1.5, 2.8, 4),
            'line-opacity': 0.7,
          },
        },
        {
          id: 'country-border-line',
          type: 'line',
          source: 'countries',
          layout: { 'line-join': 'round' },
          paint: {
            'line-color': ['case', HOVER, '#FFFFFF', '#F3ECDA'],
            'line-width': borderWidth(0.5, 1, 1.4),
            'line-opacity': 0.9,
          },
        },
        {
          // Drawn apart from the shared lines, so a neighbour's border never paints over the gold.
          id: 'player-border',
          type: 'line',
          source: 'countries',
          layout: { 'line-join': 'round' },
          paint: {
            'line-color': '#D4A13E',
            'line-width': borderWidth(1.8, 2.8, 3.6),
            'line-opacity': ['case', ['boolean', ['feature-state', 'isPlayer'], false], 1, 0],
          },
        },
        {
          // Dashes so an enemy border does not rely on red alone.
          id: 'enemy-border',
          type: 'line',
          source: 'countries',
          paint: {
            'line-color': '#DC2626',
            'line-width': 3,
            'line-dasharray': [2, 1.2],
            'line-opacity': ['case', ['boolean', ['feature-state', 'playerEnemy'], false], 1, 0],
          },
        },
        {
          id: 'country-selected',
          type: 'line',
          source: 'countries',
          paint: {
            'line-color': '#D4A13E',
            'line-width': 3,
            'line-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 1, 0],
          },
        },
        {
          id: 'annexed-player-border',
          type: 'line',
          source: 'annexed',
          filter: ['==', ['get', 'isPlayer'], true],
          layout: { 'line-join': 'round' },
          paint: {
            'line-color': '#D4A13E',
            'line-width': borderWidth(1.8, 2.8, 3.6),
            'line-opacity': 1,
          },
        },
        {
          id: 'clouds',
          type: 'raster',
          source: 'clouds',
          layout: { visibility: 'none' },
          paint: {
            'raster-opacity': ['interpolate', ['linear'], ['zoom'], 1.2, 0.7, 5, 0.3],
          },
        },
      ],
    };

    const map = new MapLibreMap({
      container: containerRef.current,
      style: offlineStyle,
      center: [45, 21.5], // Centered on Saudi Arabia (shifted slightly south so selection dock never covers it)
      zoom: 3.4,
      minZoom: 1.2,
      maxZoom: 7,
      attributionControl: false,
      renderWorldCopies: true,
    });
    wrapProjection(map);

    map.on('load', () => {
      loadedRef.current = true;
      const urbanImg = buildUrbanGridPattern();
      if (urbanImg && !map.hasImage('urban-grid')) {
        map.addImage('urban-grid', urbanImg);
        if (map.getLayer('urban-areas-fill')) {
          map.setPaintProperty('urban-areas-fill', 'fill-pattern', 'urban-grid');
        }
      }
      const st = useSimStore.getState();
      if (st.selectedCountry !== null) {
        for (const fid of countryToFeatures[st.selectedCountry] ?? []) {
          map.setFeatureState({ source: 'countries', id: fid }, { selected: true });
        }
        prevSelectedRef.current = st.selectedCountry;
      }
      if (st.playerCountry >= 0) {
        for (const fid of countryToFeatures[st.playerCountry] ?? []) {
          map.setFeatureState({ source: 'countries', id: fid }, { isPlayer: true });
        }
        prevPlayerRef.current = st.playerCountry;
      }
    });

    map.on('mousemove', 'country-fill', (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || f.id === undefined) return;
      map.getCanvas().style.cursor = 'pointer';
      const fid = Number(f.id);
      if (hoveredIdRef.current !== null && hoveredIdRef.current !== fid) {
        map.setFeatureState({ source: 'countries', id: hoveredIdRef.current }, { hover: false });
      }
      if (hoveredIdRef.current !== fid) map.setFeatureState({ source: 'countries', id: fid }, { hover: true });
      hoveredIdRef.current = fid;
      setHover({
        x: e.point.x,
        y: e.point.y,
        props: f.properties as unknown as CountryFeatureProps,
      });
    });

    map.on('mouseleave', 'country-fill', () => {
      map.getCanvas().style.cursor = '';
      if (hoveredIdRef.current !== null) {
        map.setFeatureState({ source: 'countries', id: hoveredIdRef.current }, { hover: false });
        hoveredIdRef.current = null;
      }
      setHover(null);
    });

    map.on('click', 'country-fill', (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      const props = f.properties as unknown as CountryFeatureProps;
      // With divisions selected, a click on a tile is a march order.
      const orders = useSimStore.getState();
      const tile = orders.selectedDivisionIds.length > 0 ? findTileAt(e.lngLat.lng, e.lngLat.lat) : undefined;
      if (tile && orders.phase === 'playing') {
        for (const divisionId of orders.selectedDivisionIds) {
          orders.sendCommand(
            {
              type: 'moveDivision',
              country: orders.playerCountry,
              divisionId,
              targetZoneId: tile.zoneId,
              targetTileId: tile.id,
            },
            MAP_UI_AR.marchOrdered(getStrategicZoneById(tile.zoneId)?.nameAr ?? ''),
          );
        }
        return;
      }
      // Resolve annexed zone owner so clicking annexed land opens its true owner (and never shows hostile actions on own land).
      const clickedTile = findTileAt(e.lngLat.lng, e.lngLat.lat);
      const st = useSimStore.getState();
      const annexedOwner = clickedTile ? st.annexedZones[clickedTile.zoneId]?.owner : undefined;
      const effectiveOwner = annexedOwner ?? props.countryIndex;
      if (effectiveOwner >= 0) {
        selectCountry(effectiveOwner, props.regionId);
      }
      // Own land or city opens quick-build. Division orders go through the zone markers, not this click.
      const own = effectiveOwner === st.playerCountry && st.phase === 'playing';
      const ownerName = COUNTRIES[effectiveOwner]?.nameAr ?? props.nameAr;
      setQuickBuild(
        own ? { x: e.point.x, y: e.point.y, placeAr: placeNameAt(e.lngLat.lng, e.lngLat.lat, ownerName) } : null,
      );
    });

    mapRef.current = map;
    setMapInstance(map);
    return () => {
      loadedRef.current = false;
      map.remove();
      mapRef.current = null;
      setMapInstance(null);
    };
  }, [geo, graticule, countryToFeatures, selectCountry]);

  // Update selected & player neon highlights via feature-state
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    const prevSel = prevSelectedRef.current;
    if (prevSel !== null && prevSel !== selectedCountry) {
      for (const fid of countryToFeatures[prevSel] ?? []) {
        map.setFeatureState({ source: 'countries', id: fid }, { selected: false });
      }
    }
    if (selectedCountry !== null) {
      for (const fid of countryToFeatures[selectedCountry] ?? []) {
        map.setFeatureState({ source: 'countries', id: fid }, { selected: true });
      }
    }
    prevSelectedRef.current = selectedCountry;

    const prevPlr = prevPlayerRef.current;
    if (prevPlr !== null && prevPlr !== playerCountry) {
      for (const fid of countryToFeatures[prevPlr] ?? []) {
        map.setFeatureState({ source: 'countries', id: fid }, { isPlayer: false });
      }
    }
    if (playerCountry >= 0) {
      for (const fid of countryToFeatures[playerCountry] ?? []) {
        map.setFeatureState({ source: 'countries', id: fid }, { isPlayer: true });
      }
    }
    prevPlayerRef.current = playerCountry;
  }, [selectedCountry, playerCountry, countryToFeatures]);

  // Country wash for the current lens and the political-colours toggle.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !map.getLayer('country-fill')) return;
    const { color, opacity } = countryFillPaint(lens, politicalColors);
    map.setPaintProperty('country-fill', 'fill-color', color);
    map.setPaintProperty('country-fill', 'fill-opacity', opacity);
  }, [lens, politicalColors]);

  // Respect Reduced Visual Effects setting on graticule lines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (map.getLayer('graticule-lines')) {
      map.setLayoutProperty('graticule-lines', 'visibility', reducedEffects ? 'none' : 'visible');
    }
  }, [reducedEffects]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current || !map.getLayer('clouds')) return;
    map.setLayoutProperty('clouds', 'visibility', cloudsOn ? 'visible' : 'none');
  }, [cloudsOn]);

  // Keep the start camera focused on the previewed player country above the selection dock.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !playerAnchor) return;
    if (phase === 'select') {
      map.easeTo({
        center: [playerAnchor.lon, Math.max(-50, playerAnchor.lat - 4.5)],
        zoom: Math.max(2.6, Math.min(4.2, 5.2 - Math.sqrt(playerAnchor.spanDeg) * 0.45)),
        duration: 450,
      });
    }
  }, [phase, playerAnchor]);

  // Make tile & zone borders clearer whenever a division is selected.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const hasUnit = selectedDivisionIds.length > 0;
    if (map.getLayer('tile-borders')) {
      map.setPaintProperty('tile-borders', 'line-opacity', hasUnit ? 0.62 : 0.26);
      map.setPaintProperty('tile-borders', 'line-width', hasUnit ? 1.0 : 0.65);
    }
    if (map.getLayer('zone-borders')) {
      map.setPaintProperty('zone-borders', 'line-opacity', hasUnit ? 0.68 : 0.42);
    }
  }, [selectedDivisionIds.length]);

  // Occupied and annexed zones follow the front, in both directions.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const sig = JSON.stringify([zoneControl, tileControl, annexedZones, playerCountry]);
    if (sig === occupationSigRef.current) return;
    occupationSigRef.current = sig;
    const areas = buildOccupationAreas(zoneControl, tileControl, annexedZones);
    for (const f of areas.features) {
      const { pattern, occupier } = f.properties;
      if (map.hasImage(pattern)) continue;
      const image = stripePattern(COUNTRIES[occupier]?.mapColor ?? '#DC2626');
      if (image) map.addImage(pattern, image);
    }
    (map.getSource('occupation') as GeoJSONSource | undefined)?.setData(areas);
    const annexedAreas = buildAnnexedAreas(annexedZones, playerCountry);
    (map.getSource('annexed') as GeoJSONSource | undefined)?.setData(annexedAreas);
  }, [zoneControl, tileControl, annexedZones, playerCountry, dataVersion]);

  // Sync live economy/conflict colors & war highlight into MapLibre feature-state
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const { fields } = useSimStore.getState();
    const allySet = new Set(playerDetail?.allies ?? []);

    for (let c = 0; c < COUNTRIES.length; c++) {
      const fids = countryToFeatures[c];
      if (!fids || fids.length === 0) continue;
      const atWar = warCountries.has(c);
      const econColor = econHeatColor(fields.gdpBillions[c], fields.stability[c]);
      const conflictColor = conflictHeatColor(
        playerRelations[c] ?? 0,
        allySet.has(c),
        atWar,
        c === playerCountry,
      );
      const next = { atWar, playerEnemy: enemies.has(c), econColor, conflictColor };
      for (const id of fids) {
        // Each write repaints the whole map, so only real changes are written.
        const now = map.getFeatureState({ source: 'countries', id });
        if ((Object.keys(next) as Array<keyof typeof next>).some((k) => now[k] !== next[k])) {
          map.setFeatureState({ source: 'countries', id }, next);
        }
      }
    }
  }, [dataVersion, lens, warCountries, playerRelations, playerDetail, playerCountry, countryToFeatures, enemies]);

  const hoverLive = useMemo(() => {
    if (!hover || hover.props.countryIndex < 0) return null;
    const { fields } = useSimStore.getState();
    const c = hover.props.countryIndex;
    return {
      gdp: formatGdpAr(fields.gdpBillions[c]),
      stability: Math.round(fields.stability[c]),
      rel: playerRelations[c] ?? 0,
      atWar: warCountries.has(c),
    };
  }, [hover, dataVersion, playerRelations, warCountries]);

  return (
    <div
      className="absolute inset-0 h-full w-full"
      data-gfx={tier}>
      {!GRAPHICS_TIERS[tier].animations && <style>{`[data-gfx] .animate-pulse { animation: none; }`}</style>}
      <div ref={containerRef} className="h-full w-full" />
      <MapLabelsCanvas
        map={mapInstance}
        anchors={labelAnchors}
        annexedZones={annexedZones}
        selectedCountry={selectedCountry}
        playerCountry={playerCountry}
        warCountries={warCountries}
        namedCountry={phase === 'playing' && playerAnchor ? playerCountry : -1}
      />
      <TacticalMapOverlay map={mapInstance} playerName={playerAnchor} />
      {phase === 'playing' && (
        <div className="absolute bottom-4 left-4 z-20 flex gap-1.5">
          <button
            type="button"
            onClick={toggleClouds}
            aria-pressed={cloudsOn}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-surface/94 px-2.5 py-1.5 text-xs font-bold text-slate-200 shadow-lg transition duration-150 hover:bg-panel"
          >
            {cloudsOn ? <Cloud size={14} className="text-gold" /> : <CloudOff size={14} className="text-slate-400" />}
            <span>
              {MAP_UI_AR.clouds}: {cloudsOn ? MAP_UI_AR.cloudsOn : MAP_UI_AR.cloudsOff}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setPoliticalColors((v) => !v)}
            disabled={lens !== 'political'}
            aria-pressed={politicalColors}
            title={lens === 'political' ? undefined : MAP_UI_AR.politicalColorsOnlyPlain}
            className={`flex items-center gap-1.5 rounded-lg border bg-surface/94 px-2.5 py-1.5 text-xs font-bold text-slate-200 shadow-lg transition duration-150 hover:bg-panel disabled:cursor-not-allowed disabled:opacity-50 ${politicalColors ? 'border-gold' : 'border-border'}`}
          >
            <Palette size={14} className={politicalColors ? 'text-gold' : 'text-slate-400'} />
            <span>
              {MAP_UI_AR.politicalColors}: {politicalColors ? MAP_UI_AR.politicalColorsOn : MAP_UI_AR.politicalColorsOff}
            </span>
          </button>
        </div>
      )}
      {quickBuild && phase === 'playing' && selectedCountry === playerCountry && (
        <QuickBuild at={quickBuild} onClose={() => setQuickBuild(null)} />
      )}
      {!quickBuild && hover && hover.props.countryIndex >= 0 && hoverLive && (
        <div
          className="pointer-events-none fixed z-40 min-w-[215px] rounded-lg border border-sky-400/40 bg-[#0b1120]/94 px-3 py-2 shadow-2xl backdrop-blur-md"
          style={{
            left: Math.min(hover.x + 14, window.innerWidth - 245),
            top: Math.min(Math.max(hover.y - 12, 74), window.innerHeight - 260),
          }}
        >
          <div className="flex items-center justify-between gap-2 text-sm font-bold text-slate-100">
            <span>{hover.props.nameAr}</span>
            <div className="flex items-center gap-1">
              {hoverLive.atWar && (
                <span className="rounded-full border border-rose-500/50 bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
                  في حرب
                </span>
              )}
              <span className="rounded-full border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 text-[11px] font-semibold text-sky-300">
                {PLAIN_LABEL_AR.tierShort(hover.props.aiTier)}
              </span>
            </div>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {TIER_LABEL_AR[hover.props.aiTier]}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
            <span>الناتج: {hoverLive.gdp}</span>
            <span><Bidi>الاستقرار: {hoverLive.stability}%</Bidi></span>
          </div>
          {hover.props.countryIndex !== playerCountry && (
            <div className="mt-1 text-[11px] text-slate-400">
              العلاقة معنا:{' '}
              <strong
                className={
                  hoverLive.rel >= 25
                    ? 'text-emerald-400'
                    : hoverLive.rel <= -25
                      ? 'text-rose-400'
                      : 'text-slate-200'
                }
              ><Bidi>
                {hoverLive.rel > 0 ? `+${hoverLive.rel}` : hoverLive.rel}
              </Bidi></strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
