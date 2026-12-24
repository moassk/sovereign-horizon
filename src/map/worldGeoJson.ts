import type { Feature, FeatureCollection, Geometry, LineString } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import worldAtlasRaw from 'world-atlas/countries-50m.json';
import { COUNTRIES, COUNTRY_INDEX_BY_ID, MAP_FEATURE_LINKS, REGIONS, regionCountry, type GeoRegion } from '../data';

export interface CountryFeatureProps {
  featureId: number;
  featureKey: string;
  countryId: string | null;
  countryIndex: number;
  regionId: string | null;
  provinceId: string | null;
  nameAr: string;
  geoRegion: GeoRegion | 'other';
  aiTier: number;
  mapColor: string;
  disputed: boolean;
}

export interface CountryLabelAnchor {
  countryIndex: number;
  countryId: string;
  nameAr: string;
  aiTier: number;
  lon: number;
  lat: number;
  spanDeg: number;
}

export type WorldFeatureCollection = FeatureCollection<Geometry, CountryFeatureProps>;

export interface BuiltWorldGeo {
  geo: WorldFeatureCollection;
  countryToFeatures: number[][];
  labelAnchors: CountryLabelAnchor[];
}

let cached: BuiltWorldGeo | null = null;

/** Optical label centers for countries with overseas territories or sprawling shapes. */
const LABEL_CENTER_OVERRIDES: Record<string, [number, number]> = {
  USA: [-98.5, 39.5],
  RUS: [92, 62],
  FRA: [2.4, 46.6],
  NOR: [9.5, 61.8],
  CAN: [-104, 57],
  CHN: [104, 35.5],
  SAU: [44.8, 24.2],
  IDN: [114.5, -1.5],
  JPN: [138.2, 36.2],
  GBR: [-2.2, 54.0],
  MYS: [102.2, 4.1],
  CHL: [-70.7, -33.5],
  IND: [79.0, 22.4],
  BRA: [-52.5, -10.5],
  AUS: [134.5, -25.2],
  EGY: [30.2, 26.8],
  TUR: [35.2, 39.0],
  IRN: [53.7, 32.5],
  IRQ: [43.7, 33.2],
  ARE: [54.4, 23.9],
  ISR: [35.0, 31.3],
  DNK: [9.5, 56.1],
};

function fixRingAntimeridian(ring: number[][]): number[][] {
  let crosses = false;
  for (let i = 1; i < ring.length; i++) {
    if (Math.abs(ring[i][0] - ring[i - 1][0]) > 180) {
      crosses = true;
      break;
    }
  }
  if (!crosses) return ring;
  // Unwrap negative longitudes across the +180° date line so geojson-vt never draws a cross-globe band.
  return ring.map(([lon, lat]) => [lon < 0 ? 179.99 : lon, lat]);
}

function fixAntimeridian(geom: Geometry): Geometry {
  if (geom.type === 'Polygon') {
    return { type: 'Polygon', coordinates: geom.coordinates.map(fixRingAntimeridian) };
  }
  if (geom.type === 'MultiPolygon') {
    return {
      type: 'MultiPolygon',
      coordinates: geom.coordinates.map((poly) => poly.map(fixRingAntimeridian)),
    };
  }
  return geom;
}

function ringBoundsAndArea(ring: number[][]): { area: number; lon: number; lat: number; span: number } {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let area2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x0, y0] = ring[i];
    const [x1, y1] = ring[(i + 1) % ring.length];
    if (x0 < minLon) minLon = x0;
    if (x0 > maxLon) maxLon = x0;
    if (y0 < minLat) minLat = y0;
    if (y0 > maxLat) maxLat = y0;
    const cross = x0 * y1 - x1 * y0;
    area2 += cross;
    cx += (x0 + x1) * cross;
    cy += (y0 + y1) * cross;
  }
  const absArea = Math.abs(area2) * 0.5;
  const lon = Math.abs(area2) > 1e-6 ? cx / (3 * area2) : (minLon + maxLon) * 0.5;
  const lat = Math.abs(area2) > 1e-6 ? cy / (3 * area2) : (minLat + maxLat) * 0.5;
  return { area: absArea, lon, lat, span: Math.max(maxLon - minLon, maxLat - minLat) };
}

function bestGeometryCenter(geom: Geometry): { area: number; lon: number; lat: number; span: number } {
  if (geom.type === 'Polygon' && geom.coordinates[0]) {
    return ringBoundsAndArea(geom.coordinates[0]);
  }
  if (geom.type === 'MultiPolygon') {
    let best = { area: -1, lon: 0, lat: 0, span: 0 };
    for (const poly of geom.coordinates) {
      if (!poly[0]) continue;
      const b = ringBoundsAndArea(poly[0]);
      if (b.area > best.area) best = b;
    }
    return best;
  }
  return { area: 0, lon: 0, lat: 0, span: 0 };
}

/**
 * Loads offline world boundaries from bundled world-atlas/countries-50m.json
 * via topojson-client and attaches hierarchical IDs (countryId -> regionId -> provinceId)
 * plus antimeridian fixes and Arabic label anchors.
 */
export function getWorldGeoJson(): BuiltWorldGeo {
  if (cached) return cached;

  const regionById = new Map(REGIONS.map((r) => [r.id, r]));
  const linkByKey = new Map(MAP_FEATURE_LINKS.map((l) => [l.featureKey, l.regionId]));

  const topo = worldAtlasRaw as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>;
  const rawFc = feature(topo, topo.objects.countries);

  const countryToFeatures: number[][] = COUNTRIES.map(() => []);
  const bestAnchorByCountry: Array<{ area: number; anchor: CountryLabelAnchor } | null> = COUNTRIES.map(() => null);
  const features: Array<Feature<Geometry, CountryFeatureProps>> = [];

  rawFc.features.forEach((f, idx) => {
    const rawId = f.id !== undefined ? String(f.id) : undefined;
    const rawName = f.properties?.name ?? '';
    const featureKey = rawId ?? `name:${rawName}`;

    // Exclude Antarctica for a focused geopolitical projection.
    if (featureKey === '010') return;

    const regionId = linkByKey.get(featureKey) ?? null;
    const countryId = regionId ? regionCountry(regionId) : null;
    const countryIndex = countryId !== null ? (COUNTRY_INDEX_BY_ID[countryId] ?? -1) : -1;
    const region = regionId ? regionById.get(regionId) : undefined;
    const country = countryIndex >= 0 ? COUNTRIES[countryIndex] : undefined;

    const fixedGeom = fixAntimeridian(f.geometry);
    const numericId = idx + 1;
    if (countryIndex >= 0) {
      countryToFeatures[countryIndex].push(numericId);
      // Track primary landmass anchor for centered Arabic country label (skip distant territories)
      if (regionId === country?.regionId) {
        const cInfo = bestGeometryCenter(fixedGeom);
        const override = country ? LABEL_CENTER_OVERRIDES[country.countryId] : undefined;
        const prev = bestAnchorByCountry[countryIndex];
        if (!prev || cInfo.area > prev.area) {
          bestAnchorByCountry[countryIndex] = {
            area: cInfo.area,
            anchor: {
              countryIndex,
              countryId: country!.countryId,
              nameAr: country!.nameAr,
              aiTier: country!.aiTier,
              lon: override ? override[0] : cInfo.lon,
              lat: override ? override[1] : cInfo.lat,
              spanDeg: cInfo.span,
            },
          };
        }
      }
    }

    features.push({
      type: 'Feature',
      id: numericId,
      geometry: fixedGeom,
      properties: {
        featureId: numericId,
        featureKey,
        countryId,
        countryIndex,
        regionId,
        provinceId: region?.provinces[0]?.id ?? null,
        nameAr: region?.nameAr ?? country?.nameAr ?? rawName,
        geoRegion: country?.geoRegion ?? 'other',
        aiTier: country?.aiTier ?? 3,
        mapColor: country?.mapColor ?? '#334155',
        disputed: Boolean(region?.disputed),
      },
    });
  });

  const labelAnchors: CountryLabelAnchor[] = [];
  for (const item of bestAnchorByCountry) {
    if (item) labelAnchors.push(item.anchor);
  }

  cached = {
    geo: { type: 'FeatureCollection', features },
    countryToFeatures,
    labelAnchors,
  };
  return cached;
}

/** True when the point lies inside one of the country's polygons (holes excluded). */
export function isPointInCountry(countryIndex: number, lng: number, lat: number): boolean {
  const { geo, countryToFeatures } = getWorldGeoJson();
  const ids = new Set(countryToFeatures[countryIndex] ?? []);
  for (const f of geo.features) {
    if (!ids.has(f.properties.featureId)) continue;
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    for (const rings of polys) {
      let inside = false;
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [ax, ay] = ring[i];
          const [bx, by] = ring[j];
          if (ay > lat !== by > lat && lng < ((bx - ax) * (lat - ay)) / (by - ay) + ax) inside = !inside;
        }
      }
      if (inside) return true;
    }
  }
  return false;
}

/** Procedural offline graticule grid lines for the tactical backdrop. */
export function buildGraticule(): FeatureCollection<LineString> {
  const features: Array<Feature<LineString>> = [];
  for (let lon = -180; lon <= 180; lon += 30) {
    features.push({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'LineString',
        coordinates: [
          [lon, -65],
          [lon, 80],
        ],
      },
    });
  }
  for (let lat = -60; lat <= 75; lat += 15) {
    const coords: number[][] = [];
    for (let lon = -180; lon <= 180; lon += 10) coords.push([lon, lat]);
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  return { type: 'FeatureCollection', features };
}
