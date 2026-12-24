import { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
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

/** Country name size in px: grows with the square root of its width, and gently with zoom. */
export function countryLabelSize(spanDeg: number, zoom: number): number {
  return Math.max(11, Math.min(19, 8.5 + Math.sqrt(spanDeg) * 1.15 + zoom * 0.55));
}

type Box = [number, number, number, number];

/** Screen boxes of the division counters, relative to the element the label sits in. */
export function counterBoxes(host: Element | null | undefined, frame: { left: number; top: number }): Box[] {
  return [...(host?.querySelectorAll('[data-counter-card]') ?? [])].map((el): Box => {
    const r = el.getBoundingClientRect();
    return [r.left - frame.left, r.top - frame.top, r.right - frame.left, r.bottom - frame.top];
  });
}

/**
 * Where a country name goes so that it does not cover a division counter: its own spot,
 * else just below or just above the counters in the way. Returns the new centre height.
 */
export function labelClearOf(box: Box, counters: readonly Box[]): number {
  const half = (box[3] - box[1]) / 2;
  const hits = (y: number) =>
    counters.filter(([x0, y0, x1, y1]) => box[0] < x1 && box[2] > x0 && y - half < y1 && y + half > y0);
  const home = (box[1] + box[3]) / 2;
  const inWay = hits(home);
  if (inWay.length === 0) return home;
  const below = Math.max(...inWay.map((c) => c[3])) + half;
  const above = Math.min(...inWay.map((c) => c[1])) - half;
  const near = Math.abs(below - home) <= Math.abs(above - home) ? [below, above] : [above, below];
  return near.find((y) => hits(y).length === 0) ?? home;
}

interface MapLabelsCanvasProps {
  map: MapLibreMap | null;
  anchors: CountryLabelAnchor[];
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
  selectedCountry,
  playerCountry,
  warCountries,
  namedCountry = -1,
}: MapLabelsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ selectedCountry, playerCountry, warCountries, namedCountry });
  stateRef.current = { selectedCountry, playerCountry, warCountries, namedCountry };

  useEffect(() => {
    const draw = () => {
      const canvas = canvasRef.current;
      if (!map || !canvas) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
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
      const { selectedCountry: sel, playerCountry: plr, warCountries: wars, namedCountry: named } = stateRef.current;

      // Priority order: selected & player first, then belligerents, then the largest countries
      const prioritized = anchors.slice().sort((a, b) => {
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

      const counters = counterBoxes(canvas.parentElement, canvas.getBoundingClientRect());

      // Capitals (ring) and cities (dot), drawn under the country names and left out behind counters.
      for (const c of MAP_CITIES) {
        const pt = map.project([c.lng, c.lat]);
        if (pt.x < 0 || pt.x > w || pt.y < 52 || pt.y > h - 52) continue;
        if (counters.some(([x0, y0, x1, y1]) => pt.x > x0 && pt.x < x1 && pt.y > y0 && pt.y < y1)) continue;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, c.capital ? 3 : 2, 0, Math.PI * 2);
        ctx.fillStyle = '#f8fafc';
        ctx.strokeStyle = 'rgba(7, 13, 25, 0.9)';
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();
        if (c.capital) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const placed: Box[] = [];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';

      for (const a of prioritized) {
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
        ctx.font = `${weight} ${baseSize.toFixed(1)}px "Cairo", "IBM Plex Sans Arabic", system-ui, sans-serif`;

        const tw = ctx.measureText(a.nameAr).width;
        const padX = 7;
        const padY = 4;
        const x0 = pt.x - tw * 0.5 - padX;
        const x1 = pt.x + tw * 0.5 + padX;
        const textY = labelClearOf([x0, pt.y - baseSize * 0.5 - 4, x1, pt.y + baseSize * 0.5 + 4], counters);
        const y0 = textY - baseSize * 0.5 - padY;
        const y1 = textY + baseSize * 0.5 + padY;

        // Collision check (skip overlap unless selected or player)
        let collides = false;
        if (!isSel && !isPlr) {
          for (let i = 0; i < placed.length; i++) {
            const [bx0, by0, bx1, by1] = placed[i];
            if (x0 < bx1 && x1 > bx0 && y0 < by1 && y1 > by0) {
              collides = true;
              break;
            }
          }
        }
        if (collides) continue;
        placed.push([x0, y0, x1, y1]);
        if (a.countryIndex === named) continue;

        ctx.lineJoin = 'round';
        ctx.lineWidth = isSel || isPlr ? 3.8 : 3.0;
        ctx.strokeStyle = 'rgba(7, 13, 25, 0.88)';
        ctx.strokeText(a.nameAr, pt.x, textY);

        ctx.fillStyle = isWar
          ? '#fecaca'
          : isSel
            ? '#7dd3fc'
            : isPlr
              ? '#fde68a'
              : a.aiTier === 1
                ? '#f8fafc'
                : 'rgba(226, 232, 240, 0.9)';
        ctx.fillText(a.nameAr, pt.x, textY);
      }

      // City names appear as the player zooms in, and give way to counters.
      placed.push(...counters);
      const band = zoomBand(zoom);
      for (const c of MAP_CITIES) {
        const pt = map.project([c.lng, c.lat]);
        if (pt.x < 0 || pt.x > w || pt.y < 52 || pt.y > h - 52) continue;
        if (band === 'far' || (band === 'middle' && !(c.big && zoom >= 3))) continue;
        const size = c.big ? 12 : 11;
        ctx.font = `600 ${size}px "IBM Plex Sans Arabic", system-ui, sans-serif`;
        const tw = ctx.measureText(c.nameAr).width;
        const ty = pt.y + 13;
        const box: [number, number, number, number] = [pt.x - tw / 2 - 3, ty - 8, pt.x + tw / 2 + 3, ty + 8];
        if (placed.some(([x0, y0, x1, y1]) => box[0] < x1 && box[2] > x0 && box[1] < y1 && box[3] > y0)) continue;
        placed.push(box);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(7, 13, 25, 0.88)';
        ctx.strokeText(c.nameAr, pt.x, ty);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(c.nameAr, pt.x, ty);
      }

      // Names sit above the tactical overlay; keep its popovers readable.
      const origin = canvas.getBoundingClientRect();
      for (const el of canvas.parentElement?.querySelectorAll('.fixed.pointer-events-auto') ?? []) {
        const r = el.getBoundingClientRect();
        ctx.clearRect(r.left - origin.left, r.top - origin.top, r.width, r.height);
      }

      ctx.restore();
    };

    draw();
    if (!map) return;

    let lastSig = '';
    const onRender = () => {
      const c = map.getCenter();
      const z = map.getZoom();
      const canvas = map.getCanvas();
      const sig = `${c.lng.toFixed(5)}|${c.lat.toFixed(5)}|${z.toFixed(5)}|${canvas.clientWidth}|${canvas.clientHeight}`;
      if (sig === lastSig) return;
      lastSig = sig;
      draw();
    };

    // Redraw when the overlay opens or closes a popover.
    let frame = 0;
    const observer = new MutationObserver(() => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        draw();
      });
    });
    const host = canvasRef.current?.parentElement;
    if (host) observer.observe(host, { childList: true, subtree: true });

    map.on('move', draw);
    map.on('zoom', draw);
    map.on('moveend', draw);
    map.on('zoomend', draw);
    map.on('render', onRender);
    map.on('resize', draw);
    map.on('load', draw);
    map.on('idle', draw); // the counters have settled by now
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      map.off('move', draw);
      map.off('zoom', draw);
      map.off('moveend', draw);
      map.off('zoomend', draw);
      map.off('render', onRender);
      map.off('resize', draw);
      map.off('load', draw);
      map.off('idle', draw);
      window.removeEventListener('resize', onResize);
    };
  }, [map, anchors, selectedCountry, playerCountry, warCountries, namedCountry]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[16] h-full w-full"
    />
  );
}
