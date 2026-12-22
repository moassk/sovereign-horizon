/**
 * Pure Headless Strategic Zones, Division Movement & Frontlines Engine (Phase 3-B).
 * - 4–8 named strategic land zones with (lng, lat), terrain, ports & airbases for the 9 core nations,
 *   and 1–3 zones for all other nations.
 * - Land adjacency + sea-crossing links through named SeaZoneIds.
 * - Strict sea-crossing enforcement via `canCrossSeaZone` (zero magic crossings).
 * - Paratrooper airdrop validation (requires paratroopers + transportPlanes + local air superiority).
 * - Manual `moveDivision` and automated `assignFrontline` distribution along borders.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { ADJACENCY } from '../data/adjacency';
import { COUNTRIES } from '../data/countries';
import type { CountryMetadata, GeoRegion } from '../data/types';
import { getAirSuperiority } from './air';
import { emitEvent, getCause, setCause } from './causality';
import { getSupplyThroughput, isCoastalCountry } from './construction';
import { evaluateAirdropConditions, isParatrooperDivision } from './divisions';
import { getEquipmentCount } from './equipment';
import {
  canCrossSeaZone,
  getOverseasConvoyEfficiency,
  primarySeaZoneForCountry,
} from './naval';
import { getZoneTotalLogisticsDamage } from './occupation';
import {
  CAUSE_SLOT,
  type DivisionUnit,
  type SeaCrossingLink,
  type SeaZoneId,
  type StrategicZoneDef,
  type WorldState,
  type ZoneTerrain,
} from './types';
import { clamp, findWar } from './util';

interface RawZoneSeed {
  slug: string;
  nameAr: string;
  lng: number;
  lat: number;
  terrain: ZoneTerrain;
  hasPort: boolean;
  hasAirbase: boolean;
}

/** 4–8 historical strategic land zones per core nation (SAU, ARE, IRN, IRQ, EGY, TUR, USA, RUS, CHN). */
const CORE_NATION_ZONES: Readonly<Record<string, readonly RawZoneSeed[]>> = {
  SAU: [
    { slug: 'riyadh', nameAr: 'الرياض (الوسطى)', lng: 46.7, lat: 24.7, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'eastern', nameAr: 'المنطقة الشرقية والظهران', lng: 50.1, lat: 26.3, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'jeddah', nameAr: 'جدة ومكة (الحجاز)', lng: 39.2, lat: 21.5, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'tabuk', nameAr: 'تبوك (الشمال الغربي)', lng: 36.6, lat: 28.4, terrain: 'desert', hasPort: false, hasAirbase: true },
    { slug: 'north_border', nameAr: 'الحدود الشمالية وحفر الباطن', lng: 45.9, lat: 28.4, terrain: 'desert', hasPort: false, hasAirbase: false },
    { slug: 'asir', nameAr: 'عسير وجازان (الجنوب)', lng: 42.5, lat: 18.2, terrain: 'mountain', hasPort: true, hasAirbase: true },
  ],
  ARE: [
    { slug: 'abudhabi', nameAr: 'أبوظبي', lng: 54.4, lat: 24.5, terrain: 'urban', hasPort: true, hasAirbase: true },
    { slug: 'dubai', nameAr: 'دبي والشارقة', lng: 55.3, lat: 25.2, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'fujairah', nameAr: 'الفجيرة (الساحل الشرقي)', lng: 56.3, lat: 25.1, terrain: 'mountain', hasPort: true, hasAirbase: false },
    { slug: 'alain', nameAr: 'العين والظفرة', lng: 55.7, lat: 24.2, terrain: 'desert', hasPort: false, hasAirbase: true },
  ],
  IRN: [
    { slug: 'tehran', nameAr: 'طهران والبرز', lng: 51.4, lat: 35.7, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'khuzestan', nameAr: 'الأحواز وخوزستان', lng: 48.7, lat: 31.3, terrain: 'plains', hasPort: true, hasAirbase: true },
    { slug: 'bandar_abbas', nameAr: 'بندر عباس وهرمزغان', lng: 56.3, lat: 27.2, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'zagros', nameAr: 'كرمنشاه وجبال زاغروس', lng: 47.1, lat: 34.3, terrain: 'mountain', hasPort: false, hasAirbase: true },
    { slug: 'mashhad', nameAr: 'مشهد وخراسان', lng: 59.6, lat: 36.3, terrain: 'mountain', hasPort: false, hasAirbase: true },
    { slug: 'isfahan', nameAr: 'أصفهان (الوسط الصناعي)', lng: 51.7, lat: 32.6, terrain: 'desert', hasPort: false, hasAirbase: true },
  ],
  IRQ: [
    { slug: 'baghdad', nameAr: 'بغداد', lng: 44.4, lat: 33.3, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'basra', nameAr: 'البصرة والفاو', lng: 47.8, lat: 30.5, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'mosul', nameAr: 'الموصل ونينوى', lng: 43.1, lat: 36.3, terrain: 'plains', hasPort: false, hasAirbase: true },
    { slug: 'anbar', nameAr: 'الأنبار والصحراء الغربية', lng: 41.9, lat: 33.4, terrain: 'desert', hasPort: false, hasAirbase: true },
    { slug: 'erbil', nameAr: 'أربيل وكركوك (الشمال)', lng: 44.0, lat: 36.2, terrain: 'mountain', hasPort: false, hasAirbase: false },
  ],
  EGY: [
    { slug: 'cairo', nameAr: 'القاهرة والدلتا', lng: 31.2, lat: 30.0, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'alexandria', nameAr: 'الإسكندرية والساحل الشمالي', lng: 29.9, lat: 31.2, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'sinai', nameAr: 'سيناء وقناة السويس', lng: 33.6, lat: 29.9, terrain: 'desert', hasPort: true, hasAirbase: true },
    { slug: 'upper_egypt', nameAr: 'الصعيد وأسوان', lng: 32.9, lat: 24.1, terrain: 'desert', hasPort: false, hasAirbase: true },
    { slug: 'matrouh', nameAr: 'مرسى مطروح (الحدود الغربية)', lng: 27.2, lat: 31.3, terrain: 'desert', hasPort: true, hasAirbase: false },
  ],
  TUR: [
    { slug: 'ankara', nameAr: 'أنقرة والأناضول الأوسط', lng: 32.9, lat: 39.9, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'istanbul', nameAr: 'إسطنبول ومضيق البوسفور', lng: 29.0, lat: 41.0, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'izmir', nameAr: 'إزمير وساحل إيجة', lng: 27.1, lat: 38.4, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'adana', nameAr: 'أضنة وإنجرليك (الجنوب)', lng: 35.3, lat: 37.0, terrain: 'plains', hasPort: true, hasAirbase: true },
    { slug: 'erzurum', nameAr: 'أرضروم وشرق الأناضول', lng: 41.3, lat: 39.9, terrain: 'mountain', hasPort: false, hasAirbase: true },
  ],
  USA: [
    { slug: 'east_coast', nameAr: 'واشنطن ونيويورك (الساحل الشرقي)', lng: -77.0, lat: 38.9, terrain: 'urban', hasPort: true, hasAirbase: true },
    { slug: 'midwest', nameAr: 'شيكاغو والوسط الصناعي', lng: -87.6, lat: 41.9, terrain: 'plains', hasPort: false, hasAirbase: true },
    { slug: 'texas', nameAr: 'تكساس وساحل الخليج', lng: -95.4, lat: 29.8, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'california', nameAr: 'كاليفورنيا (الساحل الغربي)', lng: -118.2, lat: 34.0, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'rockies', nameAr: 'جبال روكي والغرب الأوسط', lng: -105.0, lat: 39.7, terrain: 'mountain', hasPort: false, hasAirbase: true },
    { slug: 'pacific_nw', nameAr: 'سياتل والشمال الغربي', lng: -122.3, lat: 47.6, terrain: 'coastal', hasPort: true, hasAirbase: true },
  ],
  RUS: [
    { slug: 'moscow', nameAr: 'موسكو (المركز الغربي)', lng: 37.6, lat: 55.8, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'st_petersburg', nameAr: 'سانت بطرسبرغ والبلطيق', lng: 30.3, lat: 59.9, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'caucasus', nameAr: 'روستوف وشمال القوقاز', lng: 39.7, lat: 47.2, terrain: 'mountain', hasPort: true, hasAirbase: true },
    { slug: 'urals', nameAr: 'الأورال والفولغا', lng: 60.6, lat: 56.8, terrain: 'plains', hasPort: false, hasAirbase: true },
    { slug: 'siberia', nameAr: 'سيبيريا الوسطى', lng: 82.9, lat: 55.0, terrain: 'plains', hasPort: false, hasAirbase: true },
    { slug: 'vladivostok', nameAr: 'فلاديفوستوك (الشرق الأقصى)', lng: 131.9, lat: 43.1, terrain: 'coastal', hasPort: true, hasAirbase: true },
  ],
  CHN: [
    { slug: 'beijing', nameAr: 'بكين وتيانجين (الشمال)', lng: 116.4, lat: 39.9, terrain: 'urban', hasPort: true, hasAirbase: true },
    { slug: 'shanghai', nameAr: 'شنغهاي ودلتا اليانغتسي', lng: 121.5, lat: 31.2, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'guangdong', nameAr: 'قوانغدونغ وبحر الصين الجنوبي', lng: 113.3, lat: 23.1, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'sichuan', nameAr: 'سيتشوان وتشونغتشينغ', lng: 104.1, lat: 30.7, terrain: 'mountain', hasPort: false, hasAirbase: true },
    { slug: 'manchuria', nameAr: 'شنيانغ والشمال الشرقي', lng: 123.4, lat: 41.8, terrain: 'plains', hasPort: false, hasAirbase: true },
    { slug: 'xinjiang', nameAr: 'شينجيانغ (الغرب)', lng: 87.6, lat: 43.8, terrain: 'desert', hasPort: false, hasAirbase: true },
  ],
};

/** Strategic sea-crossing pairs connecting coastal zones across named SeaZoneIds. */
const CORE_SEA_CROSSINGS: ReadonlyArray<[string, string, SeaZoneId]> = [
  ['SAU_eastern', 'IRN_bandar_abbas', 'arabian_gulf'],
  ['SAU_eastern', 'IRN_khuzestan', 'arabian_gulf'],
  ['ARE_abudhabi', 'IRN_bandar_abbas', 'strait_of_hormuz'],
  ['ARE_fujairah', 'IRN_bandar_abbas', 'strait_of_hormuz'],
  ['SAU_jeddah', 'EGY_sinai', 'red_sea'],
  ['SAU_jeddah', 'EGY_upper_egypt', 'red_sea'],
  ['EGY_alexandria', 'TUR_adana', 'mediterranean'],
  ['EGY_alexandria', 'TUR_izmir', 'mediterranean'],
  ['TUR_istanbul', 'RUS_caucasus', 'black_sea'],
  ['USA_east_coast', 'EGY_alexandria', 'atlantic'],
  ['USA_california', 'CHN_shanghai', 'pacific'],
  ['CHN_guangdong', 'SAU_eastern', 'south_china_sea'],
];

const REGION_BASE_COORDS: Record<GeoRegion, [number, number]> = {
  mena: [40, 27],
  europe: [15, 50],
  asia: [95, 28],
  americas: [-75, 10],
  africa: [20, 4],
  oceania: [140, -25],
};

interface StrategicZoneGraph {
  zones: StrategicZoneDef[];
  byId: Map<string, StrategicZoneDef>;
  byCountry: StrategicZoneDef[][];
}

let cachedGraph: StrategicZoneGraph | null = null;

function buildStrategicZoneGraph(): StrategicZoneGraph {
  const defs = COUNTRIES;
  const n = defs.length;
  const zones: StrategicZoneDef[] = [];
  const byId = new Map<string, StrategicZoneDef>();
  const byCountry: StrategicZoneDef[][] = Array.from({ length: n }, () => []);
  const indexById: Record<string, number> = {};
  defs.forEach((d, i) => (indexById[d.countryId] = i));

  defs.forEach((d, c) => {
    const core = CORE_NATION_ZONES[d.countryId];
    if (core) {
      const created: StrategicZoneDef[] = core.map((z) => ({
        id: `${d.countryId}_${z.slug}`,
        countryIndex: c,
        countryId: d.countryId,
        nameAr: z.nameAr,
        lng: z.lng,
        lat: z.lat,
        terrain: z.terrain,
        hasPort: z.hasPort,
        hasAirbase: z.hasAirbase,
        landNeighbors: [],
        seaLinks: [],
      }));
      // Connect internal zones in a connected chain + hub-to-capital links
      for (let i = 0; i < created.length; i++) {
        if (i > 0) {
          created[0].landNeighbors.push(created[i].id);
          created[i].landNeighbors.push(created[0].id);
        }
        if (i + 1 < created.length && i > 0) {
          created[i].landNeighbors.push(created[i + 1].id);
          created[i + 1].landNeighbors.push(created[i].id);
        }
      }
      for (const z of created) {
        zones.push(z);
        byId.set(z.id, z);
        byCountry[c].push(z);
      }
      return;
    }

    // Deterministic 1–3 zones for non-core countries
    const [baseLng, baseLat] = REGION_BASE_COORDS[d.geoRegion];
    const hash = d.countryId.charCodeAt(0) * 31 + d.countryId.charCodeAt(1) * 17 + d.countryId.charCodeAt(2);
    const lng = Math.round((baseLng + ((hash % 31) - 15) * 0.9) * 10) / 10;
    const lat = Math.round((baseLat + (((hash >> 3) % 21) - 10) * 0.8) * 10) / 10;
    const coastal = isCoastalCountry(d.countryId);
    const zoneCount = d.aiTier === 1 ? 3 : d.aiTier === 2 ? 2 : 1;

    const created: StrategicZoneDef[] = [];
    for (let i = 0; i < zoneCount; i++) {
      const slug = i === 0 ? 'capital' : i === 1 ? 'frontier' : 'coast';
      const terrain: ZoneTerrain =
        i === 0 ? 'urban' : i === 2 && coastal ? 'coastal' : d.geoRegion === 'mena' ? 'desert' : 'plains';
      created.push({
        id: `${d.countryId}_${slug}`,
        countryIndex: c,
        countryId: d.countryId,
        nameAr: i === 0 ? `${d.nameAr} (العاصمة)` : i === 1 ? `${d.nameAr} (القطاع الحدودي)` : `${d.nameAr} (القطاع الساحلي)`,
        lng: Math.round((lng + i * 1.4) * 10) / 10,
        lat: Math.round((lat + (i === 1 ? 1.1 : -0.9)) * 10) / 10,
        terrain,
        hasPort: coastal && (i === 0 || i === zoneCount - 1),
        hasAirbase: i === 0 || d.aiTier <= 2,
        landNeighbors: [],
        seaLinks: [],
      });
    }
    for (let i = 0; i + 1 < created.length; i++) {
      created[i].landNeighbors.push(created[i + 1].id);
      created[i + 1].landNeighbors.push(created[i].id);
    }
    for (const z of created) {
      zones.push(z);
      byId.set(z.id, z);
      byCountry[c].push(z);
    }
  });

  // Connect cross-border land neighbors from ADJACENCY (closest pair of zones between adjacent nations)
  const addLandLink = (a: StrategicZoneDef, b: StrategicZoneDef) => {
    if (!a.landNeighbors.includes(b.id)) a.landNeighbors.push(b.id);
    if (!b.landNeighbors.includes(a.id)) b.landNeighbors.push(a.id);
  };

  for (let c = 0; c < n; c++) {
    const cid = defs[c].countryId;
    const neighbors = ADJACENCY[cid] ?? [];
    const myZones = byCountry[c];
    for (const nCid of neighbors) {
      const nc = indexById[nCid];
      if (nc === undefined || nc <= c) continue;
      const theirZones = byCountry[nc];
      if (myZones.length === 0 || theirZones.length === 0) continue;

      // Pick closest pair of zones (and second closest if both have >= 4 zones)
      const pairs: Array<{ a: StrategicZoneDef; b: StrategicZoneDef; dist: number }> = [];
      for (const a of myZones) {
        for (const b of theirZones) {
          const dist = (a.lng - b.lng) * (a.lng - b.lng) + (a.lat - b.lat) * (a.lat - b.lat);
          pairs.push({ a, b, dist });
        }
      }
      pairs.sort((x, y) => x.dist - y.dist);
      addLandLink(pairs[0].a, pairs[0].b);
      if (myZones.length >= 4 && theirZones.length >= 4 && pairs.length > 1) {
        const second = pairs.find((p) => p.a.id !== pairs[0].a.id && p.b.id !== pairs[0].b.id);
        if (second) addLandLink(second.a, second.b);
      }
    }
  }

  // Connect named sea crossings (and ensure sea-crossing pairs are NEVER treated as landNeighbors)
  const addSeaLink = (aId: string, bId: string, seaZoneId: SeaZoneId) => {
    const a = byId.get(aId);
    const b = byId.get(bId);
    if (!a || !b) return;
    a.landNeighbors = a.landNeighbors.filter((nid) => nid !== bId);
    b.landNeighbors = b.landNeighbors.filter((nid) => nid !== aId);
    if (!a.seaLinks.some((l) => l.targetZoneId === bId)) {
      a.seaLinks.push({ targetZoneId: bId, seaZoneId });
    }
    if (!b.seaLinks.some((l) => l.targetZoneId === aId)) {
      b.seaLinks.push({ targetZoneId: aId, seaZoneId });
    }
  };
  for (const [aId, bId, sz] of CORE_SEA_CROSSINGS) {
    addSeaLink(aId, bId, sz);
  }

  // Also connect non-core coastal nations sharing a primary sea zone to major regional ports
  const portBySeaZone = new Map<SeaZoneId, StrategicZoneDef[]>();
  for (let c = 0; c < n; c++) {
    if (!isCoastalCountry(defs[c].countryId)) continue;
    const sz = primarySeaZoneForCountry(defs[c].countryId, defs[c].geoRegion);
    const portZone = byCountry[c].find((z) => z.hasPort) ?? byCountry[c][0];
    if (!portZone) continue;
    const arr = portBySeaZone.get(sz) ?? [];
    arr.push(portZone);
    portBySeaZone.set(sz, arr);
  }
  for (const [sz, ports] of portBySeaZone.entries()) {
    const hub = ports[0];
    for (let i = 1; i < ports.length; i++) {
      addSeaLink(hub.id, ports[i].id, sz);
    }
  }

  return { zones, byId, byCountry };
}

export function getStrategicZoneGraph(): StrategicZoneGraph {
  if (!cachedGraph) cachedGraph = buildStrategicZoneGraph();
  return cachedGraph;
}

export function getStrategicZoneById(zoneId: string): StrategicZoneDef | undefined {
  return getStrategicZoneGraph().byId.get(zoneId);
}

export function getCountryStrategicZones(countryIndex: number): StrategicZoneDef[] {
  return getStrategicZoneGraph().byCountry[countryIndex] ?? [];
}

/**
 * Returns sorted unique country indices sharing a direct land border with `countryIndex`
 * in the strategic zone graph. Used for peacetime defensive frontline assignment.
 */
export function getBorderingCountries(countryIndex: number): number[] {
  const graph = getStrategicZoneGraph();
  const zones = graph.byCountry[countryIndex] ?? [];
  const neighbors = new Set<number>();
  for (const z of zones) {
    for (const nid of z.landNeighbors) {
      const nz = graph.byId.get(nid);
      if (nz && nz.countryIndex !== countryIndex) {
        neighbors.add(nz.countryIndex);
      }
    }
  }
  return Array.from(neighbors).sort((a, b) => a - b);
}

/** Returns current controlling countryIndex for `zoneId`. */
export function getZoneOwner(w: WorldState, zoneId: string): number {
  const override = w.zoneControl?.[zoneId];
  if (override !== undefined) return override;
  return getStrategicZoneById(zoneId)?.countryIndex ?? -1;
}

/** Places initial standing divisions across each nation's strategic zones. */
export function assignInitialDivisionZones(divisions: DivisionUnit[][], defs: readonly CountryMetadata[]): void {
  const graph = getStrategicZoneGraph();
  for (let c = 0; c < defs.length; c++) {
    const zones = graph.byCountry[c];
    const fallbackZone = zones?.[0]?.id ?? `${defs[c].countryId}_capital`;
    const list = divisions[c] ?? [];
    for (let i = 0; i < list.length; i++) {
      const z = zones && zones.length > 0 ? zones[i % zones.length] : null;
      list[i].zoneId = z ? z.id : fallbackZone;
      list[i].targetZoneId = null;
      list[i].moveProgress = 0;
      list[i].moveSeaZoneId = null;
      list[i].supplyStatus = 100;
    }
  }
}

/** Computes deterministic division supply status (0..100) from railways, supply hubs, convoys, CAS & scorched-earth damage. */
export function computeDivisionSupplyStatus(w: WorldState, c: number, zoneId: string): number {
  const throughput = getSupplyThroughput(w, c); // 0.75..1.45
  const zone = getStrategicZoneById(zoneId);
  const isOverseas = zone ? zone.countryIndex !== c && !w.adjacency[c]?.includes(zone.countryIndex) : false;
  const convoyEff = isOverseas ? getOverseasConvoyEfficiency(w, c) : 1.0;
  const logisticsDmg = getZoneTotalLogisticsDamage(w, zoneId);
  const raw = 78 * throughput * convoyEff * (1 - logisticsDmg);
  return Math.round(clamp(raw, 10, 100));
}

function setCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

export interface MoveDivisionResult {
  ok: boolean;
  code: string;
  reasonAr?: string;
}

/**
 * Issues a deterministic movement order for a deployed division:
 * - Land neighbor movement: immediate movement order (`targetZoneId`).
 * - Sea-crossing link: STRICTLY enforced by `canCrossSeaZone` (zero magic crossings!).
 * - Paratrooper airdrop (`airdrop = true`): ONLY if division has paratrooper battalions,
 *   nation has >= 8 `transportPlanes`, AND local Air Superiority >= 50%.
 */
export function moveDivision(
  w: WorldState,
  c: number,
  divisionId: number,
  targetZoneId: string,
  airdrop = false,
): MoveDivisionResult {
  if (c < 0 || c >= w.n) return { ok: false, code: 'INVALID_COUNTRY', reasonAr: 'دولة غير صالحة' };
  const div = w.divisions[c]?.find((d) => d.id === divisionId);
  if (!div) return { ok: false, code: 'DIVISION_NOT_FOUND', reasonAr: 'الفرقة غير موجودة' };
  const fromZone = getStrategicZoneById(div.zoneId);
  const toZone = getStrategicZoneById(targetZoneId);
  if (!fromZone || !toZone) return { ok: false, code: 'ZONE_NOT_FOUND', reasonAr: 'المنطقة الاستراتيجية غير موجودة' };
  if (fromZone.id === toZone.id) return { ok: false, code: 'ALREADY_THERE', reasonAr: 'الفرقة متمركزة في هذه المنطقة بالفعل' };

  const targetOwner = getZoneOwner(w, targetZoneId);
  const isHostileZone = targetOwner !== c && findWar(w, c, targetOwner) !== undefined;
  if (targetOwner !== c && !isHostileZone && w.alliances[c * w.n + targetOwner] !== 1) {
    const reasonAr = 'لا يمكن مهاجمة أو دخول أراضي دولة أخرى بدون إعلان حرب رسمي أو تحالف';
    setCommandError(w, c, 'NO_OFFICIAL_WAR', reasonAr);
    return { ok: false, code: 'NO_OFFICIAL_WAR', reasonAr };
  }

  // Case 1: Paratrooper Airdrop into enemy rear zone
  if (airdrop) {
    const check = evaluateAirdropConditions({
      hasParatroopers: isParatrooperDivision(div, w.divisionTemplates[c]),
      transportPlanes: getEquipmentCount(w, c, 'transportPlanes'),
      airSuperiority: getAirSuperiority(w, c, targetZoneId),
      fromZone,
      toZone,
      organization: div.organization,
      maxOrganization: div.stats.organization,
    });
    if (!check.ok) {
      const reasonAr = check.reasonAr ?? 'تعذر تنفيذ الإنزال الجوي';
      setCommandError(w, c, check.code, reasonAr);
      return { ok: false, code: check.code, reasonAr };
    }

    div.targetZoneId = targetZoneId;
    div.moveProgress = 100;
    div.moveSeaZoneId = null;
    div.supplyStatus = computeDivisionSupplyStatus(w, c, targetZoneId);
    w.stats.airdropsExecuted++;
    const id = emitEvent(
      w,
      'airdrop_executed',
      c,
      targetOwner,
      [getCause(w, c, CAUSE_SLOT.war)],
      div.stats.totalBattalions,
      `${div.nameAr} -> ${toZone.nameAr}`,
    );
    setCause(w, c, CAUSE_SLOT.war, id);
    return { ok: true, code: 'AIRDROP_LAUNCHED' };
  }

  // Case 2: Direct land adjacency or friendly domestic redeployment
  const isDirectLand = fromZone.landNeighbors.includes(targetZoneId);
  const isSameNationDomestic = fromZone.countryIndex === c && toZone.countryIndex === c && targetOwner === c;
  if (isDirectLand || isSameNationDomestic) {
    div.targetZoneId = targetZoneId;
    div.moveProgress = 0;
    div.moveSeaZoneId = null;
    return { ok: true, code: 'LAND_MOVE_STARTED' };
  }

  // Case 3: Sea-crossing link (STRICTLY gated by transportShips + Naval/Air Supremacy!)
  const seaLink: SeaCrossingLink | undefined = fromZone.seaLinks.find((l) => l.targetZoneId === targetZoneId);
  if (seaLink) {
    const check = canCrossSeaZone(w, c, seaLink.seaZoneId);
    if (!check.ok) {
      const reasonAr = check.reasonAr ?? 'العبور البحري محظور';
      setCommandError(w, c, check.code, reasonAr);
      emitEvent(
        w,
        'sea_crossing_blocked',
        c,
        targetOwner,
        [getCause(w, c, CAUSE_SLOT.war)],
        check.availableTransports,
        reasonAr,
      );
      return { ok: false, code: check.code, reasonAr };
    }
    div.targetZoneId = targetZoneId;
    div.moveProgress = 0;
    div.moveSeaZoneId = seaLink.seaZoneId;
    return { ok: true, code: 'SEA_CROSSING_STARTED' };
  }

  // Not directly connected -> reject cleanly (no teleportation!)
  const reasonAr = 'لا يوجد اتصال بري أو ممر بحري مباشر نحو المنطقة المستهدفة';
  setCommandError(w, c, 'NO_DIRECT_ROUTE', reasonAr);
  return { ok: false, code: 'NO_DIRECT_ROUTE', reasonAr };
}

/**
 * Automatically distributes assigned divisions (from `generalId` or `divisionIds`)
 * evenly along friendly border zones facing `targetCountry`.
 * - In peacetime: allowed on any bordering country in defensive posture (stays strictly on own territory; no crossing until war).
 * - In wartime: prefers land border zones facing `targetCountry`, falling back to coastal ports if overseas.
 */
export function assignFrontline(
  w: WorldState,
  c: number,
  targetCountry: number,
  generalId?: number,
  divisionIds?: number[],
): number {
  if (c < 0 || c >= w.n || targetCountry < 0 || targetCountry >= w.n || c === targetCountry) return 0;

  const isAtWar = findWar(w, c, targetCountry) !== undefined;
  const myZones = getCountryStrategicZones(c).filter((z) => getZoneOwner(w, z.id) === c);
  const targetZoneIds = new Set(getCountryStrategicZones(targetCountry).map((z) => z.id));

  // Prefer friendly land border zones directly facing targetCountry
  let borderZones = myZones.filter((z) =>
    z.landNeighbors.some((nid) => targetZoneIds.has(nid) || getZoneOwner(w, nid) === targetCountry),
  );

  if (!isAtWar) {
    // Peacetime fronts require a shared land border and remain strictly defensive on own territory
    if (borderZones.length === 0) {
      setCommandError(
        w,
        c,
        'NO_BORDER_FOR_PEACE_FRONT',
        'يمكن رسم خط جبهة في وقت السلم فقط على حدود دولة مجاورة',
      );
      return 0;
    }
  } else {
    // Wartime overseas fallback to coastal ports or any friendly zone
    if (borderZones.length === 0) {
      borderZones = myZones.filter((z) => z.hasPort);
    }
    if (borderZones.length === 0) {
      borderZones = myZones;
    }
    if (borderZones.length === 0) return 0;
  }

  let targetDivs: DivisionUnit[] = [];
  if (generalId !== undefined) {
    const gen = w.generals[c]?.find((g) => g.id === generalId);
    if (gen) {
      const idSet = new Set(gen.assignedDivisionIds);
      targetDivs = w.divisions[c].filter((d) => idSet.has(d.id));
    }
  } else if (divisionIds && divisionIds.length > 0) {
    const idSet = new Set(divisionIds);
    targetDivs = w.divisions[c].filter((d) => idSet.has(d.id));
  } else {
    targetDivs = w.divisions[c].slice();
  }

  let moved = 0;
  for (let i = 0; i < targetDivs.length; i++) {
    const div = targetDivs[i];
    const dest = borderZones[i % borderZones.length];
    if (div.zoneId === dest.id) {
      div.targetZoneId = null;
      div.moveProgress = 0;
      moved++;
      continue;
    }
    const res = moveDivision(w, c, div.id, dest.id, false);
    if (res.ok) moved++;
  }
  return moved;
}
