import { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { CountryLabelAnchor } from './worldGeoJson';

interface MapLabelsCanvasProps {
  map: MapLibreMap | null;
  anchors: CountryLabelAnchor[];
  selectedCountry: number | null;
  playerCountry: number;
  warCountries: Set<number>;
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
}: MapLabelsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ selectedCountry, playerCountry, warCountries });
  stateRef.current = { selectedCountry, playerCountry, warCountries };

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
      const { selectedCountry: sel, playerCountry: plr, warCountries: wars } = stateRef.current;

      // Priority order: selected & player first, then belligerents, Tier-1, Tier-2, Tier-3
      const prioritized = anchors.slice().sort((a, b) => {
        const pa =
          (a.countryIndex === sel ? 100 : 0) +
          (a.countryIndex === plr ? 80 : 0) +
          (wars.has(a.countryIndex) ? 50 : 0) +
          (4 - a.aiTier) * 10 +
          a.spanDeg * 0.25;
        const pb =
          (b.countryIndex === sel ? 100 : 0) +
          (b.countryIndex === plr ? 80 : 0) +
          (wars.has(b.countryIndex) ? 50 : 0) +
          (4 - b.aiTier) * 10 +
          b.spanDeg * 0.25;
        return pb - pa;
      });

      const placed: Array<[number, number, number, number]> = [];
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

        const baseSize =
          isSel || isPlr
            ? Math.min(16, 11.5 + zoom * 0.9)
            : a.aiTier === 1
              ? Math.min(14.5, 10 + zoom * 0.85)
              : a.aiTier === 2
                ? Math.min(13, 8.8 + zoom * 0.75)
                : Math.min(11.5, 7.8 + zoom * 0.65);

        const weight = isSel || isPlr || a.aiTier === 1 ? 700 : 600;
        ctx.font = `${weight} ${baseSize.toFixed(1)}px "Cairo", "IBM Plex Sans Arabic", system-ui, sans-serif`;

        const tw = ctx.measureText(a.nameAr).width;
        const padX = 7;
        const padY = 4;
        const x0 = pt.x - tw * 0.5 - padX;
        const x1 = pt.x + tw * 0.5 + padX;
        const y0 = pt.y - baseSize * 0.5 - padY;
        const y1 = pt.y + baseSize * 0.5 + padY;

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

        ctx.lineJoin = 'round';
        ctx.lineWidth = isSel || isPlr ? 3.8 : 3.0;
        ctx.strokeStyle = 'rgba(7, 13, 25, 0.88)';
        ctx.strokeText(a.nameAr, pt.x, pt.y);

        ctx.fillStyle = isWar
          ? '#fecaca'
          : isSel
            ? '#7dd3fc'
            : isPlr
              ? '#fde68a'
              : a.aiTier === 1
                ? '#f8fafc'
                : 'rgba(226, 232, 240, 0.9)';
        ctx.fillText(a.nameAr, pt.x, pt.y);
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

    map.on('move', draw);
    map.on('zoom', draw);
    map.on('moveend', draw);
    map.on('zoomend', draw);
    map.on('render', onRender);
    map.on('resize', draw);
    map.on('load', draw);
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(draw).catch(() => {});
    }

    return () => {
      map.off('move', draw);
      map.off('zoom', draw);
      map.off('moveend', draw);
      map.off('zoomend', draw);
      map.off('render', onRender);
      map.off('resize', draw);
      map.off('load', draw);
      window.removeEventListener('resize', onResize);
    };
  }, [map, anchors, selectedCountry, playerCountry, warCountries]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10 h-full w-full"
    />
  );
}
