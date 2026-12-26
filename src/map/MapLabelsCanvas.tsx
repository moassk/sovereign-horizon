import { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { getStrategicZoneById, type AnnexedZone } from '../sim-core';
import { cameraKey, currentMarkerBoxes, onMarkerBoxes, overlaps, placeBox, viewSize, type Box } from './markerLayout';
import type { CountryLabelAnchor } from './worldGeoJson';

/** Map zoom rule: far = capitals and cities only, middle = small counters, near = unit models. */
export type ZoomBand = 'far' | 'middle' | 'near';
export const ZOOM_MIDDLE = 2;
export const ZOOM_NEAR = 4;

export function zoomBand(zoom: number): ZoomBand {
  if (zoom < ZOOM_MIDDLE) return 'far';
  return zoom < ZOOM_NEAR ? 'middle' : 'near';
}

export interface ScreenItem {
  x: number;
  y: number;
  weight: number;
  group: number;
}

/** Greedy merge of same-group screen items closer than `radius`; cluster sits at the weighted centre. */
export function clusterByDistance<T extends ScreenItem>(
  items: readonly T[],
  radius: number,
): Array<{ x: number; y: number; weight: number; group: number; members: T[] }> {
  const clusters: Array<{ x: number; y: number; weight: number; group: number; members: T[] }> = [];
  for (const it of items.slice().sort((a, b) => b.weight - a.weight)) {
    const hit = clusters.find((c) => c.group === it.group && Math.hypot(c.x - it.x, c.y - it.y) < radius);
    if (!hit) {
      clusters.push({ x: it.x, y: it.y, weight: it.weight, group: it.group, members: [it] });
      continue;
    }
    const total = hit.weight + it.weight;
    hit.x = (hit.x * hit.weight + it.x * it.weight) / total;
    hit.y = (hit.y * hit.weight + it.y * it.weight) / total;
    hit.weight = total;
    hit.members.push(it);
  }
  return clusters;
}

export interface MapCity {
  nameAr: string;
  lng: number;
  lat: number;
  capital: boolean;
  big: boolean;
}

const city = (nameAr: string, lng: number, lat: number, capital = false, big = false): MapCity => ({
  nameAr,
  lng,
  lat,
  capital,
  big,
});

export const MAP_CITIES: readonly MapCity[] = [
  city('الرياض', 46.72, 24.69, true, true),
  city('جدة', 39.19, 21.49, false, true),
  city('مكة', 39.83, 21.39),
  city('المدينة', 39.61, 24.47),
  city('الدمام', 50.1, 26.43),
  city('تبوك', 36.57, 28.38),
  city('القاهرة', 31.24, 30.04, true, true),
  city('الإسكندرية', 29.92, 31.2),
  city('بغداد', 44.37, 33.31, true, true),
  city('البصرة', 47.78, 30.51),
  city('الموصل', 43.13, 36.34),
  city('طهران', 51.39, 35.69, true, true),
  city('أصفهان', 51.67, 32.65),
  city('مشهد', 59.57, 36.3),
  city('أبوظبي', 54.37, 24.47, true),
  city('دبي', 55.27, 25.2),
  city('الكويت', 47.98, 29.37, true),
  city('الدوحة', 51.53, 25.29, true),
  city('المنامة', 50.58, 26.22, true),
  city('مسقط', 58.41, 23.59, true),
  city('صنعاء', 44.21, 15.35, true),
  city('عمّان', 35.93, 31.95, true),
  city('دمشق', 36.29, 33.51, true),
  city('بيروت', 35.5, 33.89, true),
  city('أنقرة', 32.85, 39.93, true),
  city('إسطنبول', 28.98, 41.01, false, true),
  city('الخرطوم', 32.56, 15.5, true),
  city('طرابلس', 13.19, 32.89, true),
  city('الجزائر', 3.06, 36.75, true),
  city('الرباط', -6.85, 34.02, true),
  city('أثينا', 23.73, 37.98, true),
  city('روما', 12.5, 41.9, true),
  city('مدريد', -3.7, 40.42, true),
  city('باريس', 2.35, 48.86, true),
  city('لندن', -0.13, 51.51, true),
  city('برلين', 13.4, 52.52, true),
  city('موسكو', 37.62, 55.76, true),
  city('بكين', 116.4, 39.9, true),
  city('طوكيو', 139.69, 35.69, true),
  city('نيودلهي', 77.21, 28.61, true),
  city('إسلام آباد', 73.05, 33.68, true),
  city('كابل', 69.17, 34.53, true),
  city('أديس أبابا', 38.74, 9.03, true),
  city('واشنطن', -77.04, 38.9, true),
];

/** Country name size in px: grows with territory span and gently with zoom, capped at 19 px. */
export function countryLabelSize(spanDeg: number, zoom: number): number {
  return Math.max(11, Math.min(19, 9.5 + Math.sqrt(spanDeg) * 1.3 + zoom * 0.6));
}

/** Smooth opacity fade for country names at near zoom so cities, tiles, and units take focus. */
export function countryLabelAlpha(zoom: number): number {
  if (zoom <= 4.4) return 1;
  if (zoom >= 6.4) return 0.22;
  return 1 - ((zoom - 4.4) / 2.0) * 0.78;
}

/** Shifts and grows a country's label anchor when it annexes additional zones. */
export function expandAnchorsForAnnexations(
  anchors: readonly CountryLabelAnchor[],
  annexedZones: Record<string, AnnexedZone>,
): CountryLabelAnchor[] {
  const byOwner = new Map<number, Array<{ lng: number; lat: number }>>();
  for (const [zoneId, info] of Object.entries(annexedZones)) {
    const z = getStrategicZoneById(zoneId);
    if (!z) continue;
    const list = byOwner.get(info.owner) ?? [];
    list.push({ lng: z.lng, lat: z.lat });
    byOwner.set(info.owner, list);
  }
  if (byOwner.size === 0) return anchors as CountryLabelAnchor[];
  return anchors.map((a) => {
    const extra = byOwner.get(a.countryIndex);
    if (!extra || extra.length === 0) return a;
    let sumLon = a.lon * 2;
    let sumLat = a.lat * 2;
    let minLon = a.lon - a.spanDeg / 2;
    let maxLon = a.lon + a.spanDeg / 2;
    let minLat = a.lat - a.spanDeg / 2;
    let maxLat = a.lat + a.spanDeg / 2;
    for (const pt of extra) {
      sumLon += pt.lng;
      sumLat += pt.lat;
      minLon = Math.min(minLon, pt.lng);
      maxLon = Math.max(maxLon, pt.lng);
      minLat = Math.min(minLat, pt.lat);
      maxLat = Math.max(maxLat, pt.lat);
    }
    const denom = 2 + extra.length;
    const nextSpan = Math.max(a.spanDeg, Math.hypot(maxLon - minLon, maxLat - minLat) * 0.9);
    return { ...a, lon: sumLon / denom, lat: sumLat / denom, spanDeg: nextSpan };
  });
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

const widthPerPx = new Map<string, number>();

/** Text width, measured once per name: canvas measuring is slow and width grows in line with the size. */
function textWidth(ctx: CanvasRenderingContext2D, text: string, weight: number, size: number, family: string): number {
  const key = `${weight}|${family}|${text}`;
  let w = widthPerPx.get(key);
  if (w === undefined) {
    const font = ctx.font;
    ctx.font = `${weight} 100px ${family}`;
    w = ctx.measureText(text).width / 100;
    ctx.font = font;
    widthPerPx.set(key, w);
  }
  return w * size;
}

const COUNTRY_FONT = '"Cairo", "IBM Plex Sans Arabic", system-ui, sans-serif';
const CITY_FONT = '"IBM Plex Sans Arabic", system-ui, sans-serif';

interface MapLabelsCanvasProps {
  map: MapLibreMap | null;
  anchors: CountryLabelAnchor[];
  annexedZones?: Record<string, AnnexedZone>;
  selectedCountry: number | null;
  playerCountry: number;
  warCountries: Set<number>;
  /** Country whose name is already drawn above the map, so the canvas leaves it out. */
  namedCountry?: number;
}

/**
 * 100% Offline centered Arabic country labels rendered onto a single synced 2D canvas.
 * Zero external glyph PBF endpoints, native browser RTL Arabic shaping (Cairo),
 * zoom-based LOD, and 2D bounding-box collision culling.
 */
export function MapLabelsCanvas({
  map,
  anchors,
  annexedZones = {},
  selectedCountry: sel,
  playerCountry: plr,
  warCountries: wars,
  namedCountry: named = -1,
}: MapLabelsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const expanded = expandAnchorsForAnnexations(anchors, annexedZones);
    // Priority order: selected & player first, then belligerents, then the largest countries
    const prioritized = expanded.slice().sort((a, b) => {
      const pa =
        (a.countryIndex === sel ? 100 : 0) +
        (a.countryIndex === plr ? 80 : 0) +
        (wars.has(a.countryIndex) ? 50 : 0) +
        a.spanDeg +
        (3 - a.aiTier);
      const pb =
        (b.countryIndex === sel ? 100 : 0) +
        (b.countryIndex === plr ? 80 : 0) +
        (wars.has(b.countryIndex) ? 50 : 0) +
        b.spanDeg +
        (3 - b.aiTier);
      return pb - pa;
    });

    const draw = () => {
      const canvas = canvasRef.current;
      if (!map || !canvas) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const { width: w, height: h } = viewSize(map);
      if (w === 0 || h === 0) return;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const zoom = map.getZoom();

      const counters = currentMarkerBoxes();
      const dots: Box[] = [];

      // Capitals (5-pointed star) and big cities (small crisp square); no white dots.
      for (const c of MAP_CITIES) {
        if (!c.capital && !c.big && zoom < ZOOM_NEAR) continue;
        const pt = map.project([c.lng, c.lat]);
        if (pt.x < 0 || pt.x > w || pt.y < 52 || pt.y > h - 52) continue;
        if (counters.some(([x0, y0, x1, y1]) => pt.x > x0 && pt.x < x1 && pt.y > y0 && pt.y < y1)) continue;
        const reach = c.capital ? 7 : 4.5;
        dots.push([pt.x - reach, pt.y - reach, pt.x + reach, pt.y + reach]);
        if (c.capital) {
          drawStar(ctx, pt.x, pt.y, 5.8, 2.5);
          ctx.fillStyle = '#fde68a';
          ctx.strokeStyle = 'rgba(7, 13, 25, 0.92)';
          ctx.lineWidth = 1.4;
          ctx.fill();
          ctx.stroke();
        } else {
          const half = c.big ? 3.0 : 2.2;
          ctx.fillStyle = c.big ? '#e2e8f0' : '#94a3b8';
          ctx.strokeStyle = 'rgba(7, 13, 25, 0.9)';
          ctx.lineWidth = 1.3;
          ctx.fillRect(pt.x - half, pt.y - half, half * 2, half * 2);
          ctx.strokeRect(pt.x - half, pt.y - half, half * 2, half * 2);
        }
      }

      const placed: Box[] = [];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      const labelAlpha = countryLabelAlpha(zoom);

      for (const a of prioritized) {
        if (a.countryIndex === named) continue; // drawn among the markers
        const isSel = a.countryIndex === sel;
        const isPlr = a.countryIndex === plr;
        const isWar = wars.has(a.countryIndex);

        if (!isSel && !isPlr && !isWar) {
          if (a.aiTier === 2 && zoom < 1.85) continue;
          if (a.aiTier === 3 && zoom < 3.15) continue;
          if (a.spanDeg < 2.2 && zoom < 3.6) continue;
        }

        const pt = map.project([a.lon, a.lat]);
        if (pt.x < -60 || pt.x > w + 60 || pt.y < 52 || pt.y > h - 52) continue;

        const baseSize = countryLabelSize(a.spanDeg, zoom);

        const weight = isSel || isPlr || a.aiTier === 1 ? 700 : 600;
        ctx.font = `${weight} ${baseSize.toFixed(1)}px ${COUNTRY_FONT}`;

        const halfW = textWidth(ctx, a.nameAr, weight, baseSize, COUNTRY_FONT) / 2 + 4;
        const halfH = baseSize / 2 + 3;
        const home: Box = [pt.x - halfW, pt.y - halfH, pt.x + halfW, pt.y + halfH];
        // Clear of markers, other names and capitals; a name that matters more is never left out.
        const important = isSel || isPlr || isWar;
        const spot =
          placeBox(home, [...counters, ...placed, ...dots], 44) ??
          placeBox(home, [...counters, ...placed], important ? 140 : 30) ??
          (important ? { dx: 0, dy: 0 } : null);
        if (!spot) continue;
        const textX = pt.x + spot.dx;
        const textY = pt.y + spot.dy;
        placed.push([textX - halfW, textY - halfH, textX + halfW, textY + halfH]);

        ctx.save();
        ctx.globalAlpha = labelAlpha;
        ctx.lineJoin = 'round';
        ctx.lineWidth = isSel || isPlr ? 3.8 : 3.0;
        ctx.strokeStyle = 'rgba(7, 13, 25, 0.88)';
        ctx.strokeText(a.nameAr, textX, textY);

        ctx.fillStyle = isWar
          ? '#fecaca'
          : isSel
            ? '#7dd3fc'
            : isPlr
              ? '#fde68a'
              : a.aiTier === 1
                ? '#f8fafc'
                : 'rgba(226, 232, 240, 0.9)';
        ctx.fillText(a.nameAr, textX, textY);
        ctx.restore();
      }

      // City names appear as the player zooms in, and give way to counters.
      placed.push(...counters);
      const band = zoomBand(zoom);
      for (const c of MAP_CITIES) {
        const pt = map.project([c.lng, c.lat]);
        if (pt.x < 0 || pt.x > w || pt.y < 52 || pt.y > h - 52) continue;
        if (band === 'far' || (band === 'middle' && !(c.big && zoom >= 3))) continue;
        const size = c.big ? 12 : 11;
        ctx.font = `600 ${size}px ${CITY_FONT}`;
        const tw = textWidth(ctx, c.nameAr, 600, size, CITY_FONT);
        const boxAt = (y: number): Box => [pt.x - tw / 2 - 3, y - 8, pt.x + tw / 2 + 3, y + 8];
        const ty = [pt.y + 13, pt.y - 13].find((y) => !placed.some((b) => overlaps(boxAt(y), b)));
        if (ty === undefined) continue;
        const box = boxAt(ty);
        placed.push(box);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(7, 13, 25, 0.88)';
        ctx.strokeText(c.nameAr, pt.x, ty);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(c.nameAr, pt.x, ty);
      }

      ctx.restore();
    };

    draw();
    if (!map) return;

    // One draw per rendered frame, and only when the camera moved.
    let lastSig = '';
    const onRender = () => {
      const sig = cameraKey(map);
      if (sig === lastSig) return;
      lastSig = sig;
      draw();
    };

    // The markers changed under the names.
    let frame = 0;
    const redraw = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    };
    const offMarkers = onMarkerBoxes(redraw);
    map.on('render', onRender);
    map.on('resize', redraw);
    document.fonts?.ready
      .then(() => {
        widthPerPx.clear();
        redraw();
      })
      .catch(() => {});

    return () => {
      offMarkers();
      cancelAnimationFrame(frame);
      map.off('render', onRender);
      map.off('resize', redraw);
    };
  }, [map, anchors, annexedZones, sel, plr, wars, named]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[16] h-full w-full"
    />
  );
}
