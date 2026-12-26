import { getTile, getZoneTiles } from '../data/tiles';
import { useEffect } from 'react';
import {
  type ExpressionSpecification,
  type FilterSpecification,
  LngLat,
  type Map as MapLibreMap,
} from 'maplibre-gl';
import type { Feature, FeatureCollection, MultiPolygon, Point, Position } from 'geojson';
import { X } from 'lucide-react';
import { create } from 'zustand';
import { COUNTRIES } from '../data';
import { getCountryStrategicZones, getStrategicZoneById } from '../sim-core/theater';
import { BUILDING_DEFS } from '../sim-core/construction';
import { BUILDING_TYPES, type AnnexedZone, type BuildingType, type PlayerCommand } from '../sim-core/types';
import { type MapLens, QUICK_BUILD_AR, UI_AR } from '../i18n/ar';
import { ESCAPE_PRIORITY, getClickModifiers, registerKey } from '../ui/keyboard';
import { useSimStore } from '../ui/store';
import { MAP_CITIES } from './MapLabelsCanvas';
import { getWorldGeoJson } from './worldGeoJson';
import { Bidi } from '../i18n/numberFormat';

export const useCloudsStore = create<{ on: boolean; toggle: () => void }>((set) => ({
  on: false,
  toggle: () => set((s) => ({ on: !s.on })),
}));

export const usePoliticalColorsStore = create<{ on: boolean; setOn: (on: boolean) => void; toggle: () => void }>(
  (set) => ({
    on: false,
    setOn: (on) => set({ on }),
    toggle: () => set((s) => ({ on: !s.on })),
  }),
);

export type GraphicsTier = 'low' | 'medium' | 'high';

export const GRAPHICS_TIERS: Record<GraphicsTier, { satellite: string; maxPixelRatio: number; animations: boolean }> = {
  low: { satellite: '/data/satellite_world_low.webp', maxPixelRatio: 0.75, animations: false },
  medium: { satellite: '/data/satellite_world.webp', maxPixelRatio: 1, animations: true },
  high: { satellite: '/data/satellite_world.webp', maxPixelRatio: 2, animations: true },
};

/** Corner coordinates of the Web Mercator images built by scripts/build-satellite.py. */
export const WORLD_IMAGE_CORNERS: [[number, number], [number, number], [number, number], [number, number]] = [
  [-180, 85.051129],
  [180, 85.051129],
  [180, -85.051129],
  [-180, -85.051129],
];
export const MIDEAST_IMAGE_CORNERS: typeof WORLD_IMAGE_CORNERS = [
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
export function wrapProjection(map: MapLibreMap): void {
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
export function buildCloudImage(): string {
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
        const period = 8 << o;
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
export function buildUrbanGridPattern(): ImageData | null {
  if (typeof document === 'undefined') return null;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#242d3a';
  for (let y = 2; y < size; y += 8) {
    for (let x = 2; x < size; x += 8) {
      ctx.fillRect(x, y, 5, 5);
    }
  }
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
    if (annexed && annexed.owner === zoneHolder) continue;
    const tiles = getZoneTiles(zoneId).filter((t) => t.polygon);
    if (tiles.length > 0) {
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
export function stripePattern(color: string): ImageData | null {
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
  ctx.globalAlpha = 0.28;
  ctx.fillRect(0, 0, size, size);
  stripes(5.5, '#11161B', 0.6);
  stripes(3.2, muted, 0.95);
  return ctx.getImageData(0, 0, size, size);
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

export const HOVER: ExpressionSpecification = ['boolean', ['feature-state', 'hover'], false];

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
export function borderWidth(far: number, mid: number, near: number): ExpressionSpecification {
  return ['interpolate', ['linear'], ['zoom'], 1.2, far, 4, mid, 7, near];
}

export interface QuickBuildAt {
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
        {BUILDING_TYPES.filter((type) => !detail.notResearched?.[type]).map((type) => {
          const def = BUILDING_DEFS[type];
          const priceB = detail.construction?.pricesB[type] ?? def.treasuryCostB;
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
                    : treasury < priceB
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
                {reason ?? QUICK_BUILD_AR.cost(priceB.toFixed(1), count)}
              </Bidi></span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
