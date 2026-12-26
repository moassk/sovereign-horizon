import { buildFrontier } from './frontierLines';
import { findTileAt, getTileBorders } from './tileGeoJson';
import { ZOOM_MIDDLE } from './MapLabelsCanvas';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Map as MapLibreMap,
  type GeoJSONSource,
  type ImageSource,
  setWorkerUrl,
  type MapLayerMouseEvent,
  type StyleSpecification,
} from 'maplibre-gl';
import { Cloud, CloudOff, Palette } from 'lucide-react';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { COUNTRIES } from '../data';
import { getStrategicZoneById } from '../sim-core/theater';
import { formatGdpAr, MAP_UI_AR, TIER_LABEL_AR, PLAIN_LABEL_AR } from '../i18n/ar';
import { useSimStore } from '../ui/store';
import { conflictHeatColor, econHeatColor } from './lensColors';
import { MapLabelsCanvas } from './MapLabelsCanvas';
import { TacticalMapOverlay } from './TacticalMapOverlay';
import { buildGraticule, getWorldGeoJson, type CountryFeatureProps } from './worldGeoJson';
import { Bidi } from '../i18n/numberFormat';
import {
  borderWidth,
  buildAnnexedAreas,
  buildCityClusters,
  buildCloudImage,
  buildOccupationAreas,
  buildUrbanGridPattern,
  countryFillPaint,
  GRAPHICS_TIERS,
  HOVER,
  loadGraphicsTier,
  MIDEAST_IMAGE_CORNERS,
  nearestLng,
  placeNameAt,
  playerEnemies,
  QuickBuild,
  quickBuildCommand,
  RIVER_FILTER,
  softenColor,
  stripePattern,
  useCloudsStore,
  useGraphicsStore,
  usePoliticalColorsStore,
  WORLD_IMAGE_CORNERS,
  wrapProjection,
  type GraphicsTier,
  type QuickBuildAt,
} from './worldMapLayers';

export {
  buildAnnexedAreas,
  buildCityClusters,
  buildOccupationAreas,
  countryFillPaint,
  GRAPHICS_TIERS,
  loadGraphicsTier,
  nearestLng,
  placeNameAt,
  playerEnemies,
  QuickBuild,
  quickBuildCommand,
  RIVER_FILTER,
  softenColor,
  useCloudsStore,
  useGraphicsStore,
  usePoliticalColorsStore,
  type GraphicsTier,
};

// Preserve working offline fix: load local MapLibre worker bundle (zero network calls).
setWorkerUrl(maplibreWorkerUrl);

interface HoverState {
  x: number;
  y: number;
  props: CountryFeatureProps;
}

/** Camera that fits a country `spanDeg` wide in the part of the screen no panel covers. */
export function startCamera(spanDeg: number, width: number, selecting: boolean): { offset: [number, number]; zoom: number } {
  const [right, left] = selecting ? [START_DOCK_PX.right, START_DOCK_PX.left] : [396, 264];
  const free = Math.max(320, width - right - left);
  // From zoom 4 every division gets its own card: only a tiny country starts that close.
  const ceiling = selecting || spanDeg < 4 ? 5 : 3.9;
  const fit = Math.log2((free * 0.72 * 360) / (512 * Math.max(1, spanDeg)));
  return { offset: [(left - right) / 2, selecting ? 12 : -50], zoom: Math.max(1.3, Math.min(ceiling, fit)) };
}

/** Width of the two docks of the start screen, margins included. */
export const START_DOCK_PX = { right: 348, left: 348 };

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
  const politicalColors = usePoliticalColorsStore((s) => s.on);
  const togglePoliticalColors = usePoliticalColorsStore((s) => s.toggle);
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
        frontier: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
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
          // Thin, faint dashed tile borders and subtle zone borders, slightly clearer when a unit is selected.
          id: 'tile-borders',
          type: 'line',
          source: 'tile-borders',
          minzoom: ZOOM_MIDDLE,
          filter: ['==', ['get', 'kind'], 'tile'],
          paint: { 'line-color': '#94a3b8', 'line-width': 0.45, 'line-dasharray': [3, 3], 'line-opacity': 0.1 },
        },
        {
          id: 'zone-borders',
          type: 'line',
          source: 'tile-borders',
          minzoom: ZOOM_MIDDLE,
          filter: ['==', ['get', 'kind'], 'zone'],
          paint: { 'line-color': '#e2e8f0', 'line-width': ['interpolate', ['linear'], ['zoom'], ZOOM_MIDDLE, 0.7, 5, 1.6], 'line-opacity': 0.55 },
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
          // The border as it stands today: it moves with every tile taken or lost.
          id: 'frontier-casing',
          type: 'line',
          source: 'frontier',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#0B1014', 'line-width': borderWidth(3, 5, 7), 'line-opacity': 0.85 },
        },
        {
          id: 'frontier-line',
          type: 'line',
          source: 'frontier',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': borderWidth(1.2, 2.2, 3) },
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

  // The player's country stays in the free middle of the screen: between the two start docks,
  // and left of the country panel once the campaign begins.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !playerAnchor) return;
    if (phase === 'select') {
      const { offset, zoom } = startCamera(playerAnchor.spanDeg, map.getContainer().clientWidth, true);
      map.easeTo({ center: [playerAnchor.lon, playerAnchor.lat], offset, zoom, duration: 450 });
    }
  }, [phase, playerAnchor]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !playerAnchor || phase !== 'playing') return;
    const { offset, zoom } = startCamera(playerAnchor.spanDeg, map.getContainer().clientWidth, false);
    map.easeTo({ center: [playerAnchor.lon, playerAnchor.lat], offset, zoom, duration: 450 });
    // Only when a campaign begins or is loaded: later the camera belongs to the player.
  }, [phase, playerCountry]);

  // The peace conference opens over the right half: bring the land it talks about to the left half.
  const conferenceLoser = useSimStore(
    (s) =>
      s.peaceConferences.find(
        (c) => c.status === 'open' && (c.loserIndex === s.playerCountry || c.victors.some((v) => v.countryIndex === s.playerCountry)),
      )?.loserIndex ?? null,
  );
  useEffect(() => {
    const map = mapRef.current;
    const anchor = labelAnchors.find((a) => a.countryIndex === conferenceLoser);
    if (!map || !anchor || phase !== 'playing') return;
    map.easeTo({ center: [anchor.lon, anchor.lat], offset: [-325, 0], duration: 450 });
  }, [conferenceLoser]);

  // Make tile & zone borders clearer whenever a division is selected.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const hasUnit = selectedDivisionIds.length > 0;
    if (map.getLayer('tile-borders')) {
      map.setPaintProperty('tile-borders', 'line-opacity', hasUnit ? 0.24 : 0.1);
      map.setPaintProperty('tile-borders', 'line-width', hasUnit ? 0.6 : 0.45);
    }
    if (map.getLayer('zone-borders')) {
      map.setPaintProperty('zone-borders', 'line-opacity', hasUnit ? 0.7 : 0.55);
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
    (map.getSource('frontier') as GeoJSONSource | undefined)?.setData(buildFrontier(zoneControl, tileControl));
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
            onClick={togglePoliticalColors}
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
