import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapLibreMap,
  setWorkerUrl,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { COUNTRIES } from '../data';
import { formatGdpAr, TIER_LABEL_AR } from '../i18n/ar';
import { useSimStore } from '../ui/store';
import { MapLabelsCanvas } from './MapLabelsCanvas';
import { TacticalMapOverlay } from './TacticalMapOverlay';
import { bakeNaturalTerrain } from './terrainBaker';
import { buildGraticule, getWorldGeoJson, type CountryFeatureProps } from './worldGeoJson';

// Preserve working offline fix: load local MapLibre worker bundle (zero network calls).
setWorkerUrl(maplibreWorkerUrl);

interface HoverState {
  x: number;
  y: number;
  props: CountryFeatureProps;
}

function econHeatColor(gdp: number, stability: number): string {
  // Composite economic/stability score (0..100)
  const gdpScore = Math.min(45, Math.log10(Math.max(1, gdp)) * 12);
  const score = gdpScore + stability * 0.55;
  if (score >= 82) return '#10b981'; // Emerald — strong & stable
  if (score >= 66) return '#38bdf8'; // Sky — healthy
  if (score >= 52) return '#eab308'; // Amber — moderate
  if (score >= 38) return '#f97316'; // Orange — strained
  return '#e11d48'; // Crimson — distressed
}

function conflictHeatColor(rel: number, isAllied: boolean, atWar: boolean, isPlayer: boolean): string {
  if (atWar) return '#dc2626'; // Active war crimson
  if (isPlayer) return '#fbbf24'; // Player gold
  if (isAllied) return '#06b6d4'; // Allied cyan
  if (rel >= 40) return '#10b981'; // Friendly emerald
  if (rel >= 10) return '#3b82f6'; // Warm blue
  if (rel > -25) return '#475569'; // Neutral slate
  if (rel > -55) return '#f59e0b'; // Tense amber
  return '#be123c'; // Hostile red
}

/**
 * 100% Offline HOI4-Style Top-Down Natural Terrain MapLibre GL JS Renderer.
 * - Baked offline Web-Mercator relief + biome + NW hillshade image layer
 * - Zoom-interpolated political tint (0.52 zoomed out -> 0.19 zoomed in)
 * - 3 Map Lenses: Political+Terrain, Economy, Conflict/Relations
 * - Centered RTL Arabic labels via synced 2D canvas (zero external glyph servers)
 */
export function WorldMap() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [mapInstance, setMapInstance] = useState<MapLibreMap | null>(null);
  const loadedRef = useRef(false);
  const hoveredIdRef = useRef<number | null>(null);
  const prevSelectedRef = useRef<number | null>(null);
  const prevPlayerRef = useRef<number | null>(null);
  const [hover, setHover] = useState<HoverState | null>(null);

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

  const warCountries = useMemo(() => {
    const s = new Set<number>();
    for (const w of wars) {
      s.add(w.attacker);
      s.add(w.defender);
    }
    return s;
  }, [wars]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const terrain = bakeNaturalTerrain(geo);

    const offlineStyle: StyleSpecification = {
      version: 8,
      sources: {
        terrain: {
          type: 'image',
          url: terrain.url,
          coordinates: terrain.coordinates,
        },
        graticule: { type: 'geojson', data: graticule },
        countries: { type: 'geojson', data: geo },
      },
      layers: [
        {
          id: 'ocean-bg',
          type: 'background',
          paint: { 'background-color': '#071628' },
        },
        {
          id: 'terrain-relief',
          type: 'raster',
          source: 'terrain',
          paint: {
            'raster-opacity': 1,
            'raster-resampling': 'linear',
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
            'fill-color': [
              'case',
              ['boolean', ['feature-state', 'hover'], false],
              '#38bdf8',
              ['get', 'mapColor'],
            ],
            // Satellite war-room zoom-interpolated tint so relief & deserts shine through clearly
            'fill-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.4,
              ['case', ['boolean', ['feature-state', 'hover'], false], 0.54, 0.42],
              3.0,
              ['case', ['boolean', ['feature-state', 'hover'], false], 0.38, 0.25],
              4.8,
              ['case', ['boolean', ['feature-state', 'hover'], false], 0.3, 0.16],
              6.5,
              ['case', ['boolean', ['feature-state', 'hover'], false], 0.26, 0.13],
            ],
          },
        },
        {
          id: 'country-war-glow',
          type: 'line',
          source: 'countries',
          paint: {
            'line-color': '#ef4444',
            'line-width': ['case', ['boolean', ['feature-state', 'atWar'], false], 5.5, 0],
            'line-blur': 3,
            'line-opacity': ['case', ['boolean', ['feature-state', 'atWar'], false], 0.85, 0],
          },
        },
        {
          id: 'country-border-glow',
          type: 'line',
          source: 'countries',
          paint: {
            'line-color': [
              'case',
              ['boolean', ['feature-state', 'selected'], false],
              '#38bdf8',
              ['boolean', ['feature-state', 'isPlayer'], false],
              '#fbbf24',
              ['boolean', ['feature-state', 'hover'], false],
              '#bae6fd',
              '#0f172a',
            ],
            'line-width': [
              'case',
              ['boolean', ['feature-state', 'selected'], false],
              7.5,
              ['boolean', ['feature-state', 'isPlayer'], false],
              5.5,
              ['boolean', ['feature-state', 'hover'], false],
              3.8,
              0,
            ],
            'line-blur': [
              'case',
              ['boolean', ['feature-state', 'selected'], false],
              4,
              ['boolean', ['feature-state', 'isPlayer'], false],
              3,
              2,
            ],
            'line-opacity': [
              'case',
              ['boolean', ['feature-state', 'selected'], false],
              0.82,
              ['boolean', ['feature-state', 'isPlayer'], false],
              0.68,
              ['boolean', ['feature-state', 'hover'], false],
              0.55,
              0,
            ],
          },
        },
        {
          id: 'country-border-crisp',
          type: 'line',
          source: 'countries',
          paint: {
            'line-color': [
              'case',
              ['boolean', ['feature-state', 'selected'], false],
              '#7dd3fc',
              ['boolean', ['feature-state', 'isPlayer'], false],
              '#fde047',
              ['boolean', ['feature-state', 'atWar'], false],
              '#f87171',
              ['boolean', ['feature-state', 'hover'], false],
              '#e0f2fe',
              'rgba(203, 213, 225, 0.32)',
            ],
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.5,
              [
                'case',
                ['boolean', ['feature-state', 'selected'], false],
                2.5,
                ['boolean', ['feature-state', 'isPlayer'], false],
                2.1,
                ['boolean', ['feature-state', 'atWar'], false],
                2.0,
                ['boolean', ['feature-state', 'hover'], false],
                1.6,
                0.8,
              ],
              5.0,
              [
                'case',
                ['boolean', ['feature-state', 'selected'], false],
                3.4,
                ['boolean', ['feature-state', 'isPlayer'], false],
                2.8,
                ['boolean', ['feature-state', 'atWar'], false],
                2.6,
                ['boolean', ['feature-state', 'hover'], false],
                2.2,
                1.5,
              ],
            ],
          },
        },
      ],
    };

    const map = new MapLibreMap({
      container: containerRef.current,
      style: offlineStyle,
      center: [43, 25], // Centered on Middle East / Arabia in Year 2000
      zoom: 2.35,
      minZoom: 1.2,
      maxZoom: 7,
      attributionControl: false,
      renderWorldCopies: false,
    });

    map.on('load', () => {
      loadedRef.current = true;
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
      hoveredIdRef.current = fid;
      map.setFeatureState({ source: 'countries', id: fid }, { hover: true });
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
      if (props.countryIndex >= 0) {
        selectCountry(props.countryIndex, props.regionId);
      }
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

  // Switch MapLens paint expression cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (!map.getLayer('country-fill')) return;

    if (lens === 'political') {
      map.setPaintProperty('country-fill', 'fill-color', [
        'case',
        ['boolean', ['feature-state', 'hover'], false],
        '#38bdf8',
        ['get', 'mapColor'],
      ]);
      map.setPaintProperty('country-fill', 'fill-opacity', [
        'interpolate',
        ['linear'],
        ['zoom'],
        1.4,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.54, 0.42],
        3.0,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.38, 0.25],
        4.8,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.3, 0.16],
        6.5,
        ['case', ['boolean', ['feature-state', 'hover'], false], 0.26, 0.13],
      ]);
    } else if (lens === 'economy') {
      map.setPaintProperty('country-fill', 'fill-color', [
        'coalesce',
        ['feature-state', 'econColor'],
        '#334155',
      ]);
      map.setPaintProperty('country-fill', 'fill-opacity', [
        'interpolate',
        ['linear'],
        ['zoom'],
        1.4,
        0.64,
        4.8,
        0.38,
      ]);
    } else {
      map.setPaintProperty('country-fill', 'fill-color', [
        'coalesce',
        ['feature-state', 'conflictColor'],
        '#334155',
      ]);
      map.setPaintProperty('country-fill', 'fill-opacity', [
        'interpolate',
        ['linear'],
        ['zoom'],
        1.4,
        ['case', ['boolean', ['feature-state', 'atWar'], false], 0.74, 0.62],
        4.8,
        ['case', ['boolean', ['feature-state', 'atWar'], false], 0.58, 0.36],
      ]);
    }
  }, [lens]);

  // Respect Reduced Visual Effects setting on graticule lines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    if (map.getLayer('graticule-lines')) {
      map.setLayoutProperty('graticule-lines', 'visibility', reducedEffects ? 'none' : 'visible');
    }
  }, [reducedEffects]);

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
      for (const fid of fids) {
        map.setFeatureState(
          { source: 'countries', id: fid },
          { atWar, econColor, conflictColor },
        );
      }
    }
  }, [dataVersion, lens, warCountries, playerRelations, playerDetail, playerCountry, countryToFeatures]);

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
    <div className="absolute inset-0 h-full w-full">
      <div ref={containerRef} className="h-full w-full" />
      <MapLabelsCanvas
        map={mapInstance}
        anchors={labelAnchors}
        selectedCountry={selectedCountry}
        playerCountry={playerCountry}
        warCountries={warCountries}
      />
      <TacticalMapOverlay map={mapInstance} />
      {hover && hover.props.countryIndex >= 0 && hoverLive && (
        <div
          className="pointer-events-none fixed z-40 min-w-[215px] rounded-lg border border-sky-400/40 bg-[#0b1120]/94 px-3 py-2 shadow-2xl backdrop-blur-md"
          style={{
            left: Math.min(hover.x + 14, window.innerWidth - 245),
            top: Math.max(hover.y - 12, 74),
          }}
        >
          <div className="flex items-center justify-between gap-2 text-sm font-bold text-slate-100">
            <span>{hover.props.nameAr}</span>
            <div className="flex items-center gap-1">
              {hoverLive.atWar && (
                <span className="rounded-full border border-rose-500/50 bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                  في حرب
                </span>
              )}
              <span className="rounded-full border border-slate-700 bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                T{hover.props.aiTier}
              </span>
            </div>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400" dir="ltr">
            {hover.props.regionId} · {TIER_LABEL_AR[hover.props.aiTier]}
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
            <span>الناتج: {hoverLive.gdp}</span>
            <span>الاستقرار: {hoverLive.stability}%</span>
          </div>
          {hover.props.countryIndex !== playerCountry && (
            <div className="mt-1 text-[10px] text-slate-400">
              العلاقة معنا:{' '}
              <strong
                className={
                  hoverLive.rel >= 25
                    ? 'text-emerald-400'
                    : hoverLive.rel <= -25
                      ? 'text-rose-400'
                      : 'text-slate-200'
                }
              >
                {hoverLive.rel > 0 ? `+${hoverLive.rel}` : hoverLive.rel}
              </strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
