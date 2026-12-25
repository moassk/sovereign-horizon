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
import { mayCross } from './access';
import { LAND_ADJACENCY, SEA_LINKS } from '../data/adjacency';
import { COUNTRIES } from '../data/countries';
import type { CountryMetadata, GeoRegion } from '../data/types';
import { getAirSuperiority } from './air';
import { emitEvent, getCause, setCause } from './causality';
import { getSupplyThroughput, isCoastalCountry } from './construction';
import { evaluateAirdropConditions, isParatrooperDivision, STANDING_DIVISIONS_2000 } from './divisions';
import { getEquipmentCount } from './equipment';
import {
  canCrossSeaZone,
  getOverseasConvoyEfficiency,
  primarySeaZoneForCountry,
} from './naval';
import { getZoneTotalLogisticsDamage } from './occupation';
import { getTile, getZoneTiles } from '../data/tiles';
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

/**
 * Zone points of non-core nations as [lng, lat], in capital / frontier / coast order.
 * Each lies inside the nation's own 50m world-atlas polygon (checked by zoneAnchors.test.ts).
 */
const NON_CORE_ZONE_POINTS: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  DEU: [[10.37, 51.09], [10.38, 49.04], [12.1, 52.85]], FRA: [[2.4, 46.6], [1.61, 44.47], [3.06, 48.74]],
  GBR: [[-0.96, 52.12], [-2.64, 52.45], [-1.55, 53.31]], IND: [[79, 22.4], [78.56, 20.25], [77.83, 24.36]],
  JPN: [[138.2, 36.2], [139.43, 36.74], [136.93, 35.74]], BRA: [[-52.5, -10.5], [-50.24, -11.07], [-49.26, -13.02]],
  ISR: [[34.86, 30.94], [34.84, 30.49], [34.65, 31.33]], KOR: [[127.87, 36.46], [127.59, 37.63]],
  PAK: [[69.34, 29.95], [71.48, 31.14]], IDN: [[114.5, -1.5], [112.37, -0.91]],
  MEX: [[-102.51, 23.94], [-101.38, 21.93]], CAN: [[-104, 57], [-107.4, 55.88]],
  AUS: [[134.5, -25.2], [133.15, -23.33]], ITA: [[10.56, 45.08], [11.74, 46]], ESP: [[-3.56, 40.4], [-4.77, 38.4]],
  POL: [[19.39, 52.13], [16.19, 53.13]], UKR: [[31.25, 49.16], [34.39, 48.39]],
  QAT: [[51.18, 25.31], [51.18, 24.91]], SYR: [[38.51, 35.03], [37.29, 33.53]], DZA: [[2.62, 28.16], [3.58, 26.12]],
  MAR: [[-6.54, 31.85], [-4.75, 33.3]], NGA: [[8.09, 9.6], [10.23, 10.21]], ZAF: [[25.16, -29.01], [23.12, -30.28]],
  ETH: [[39.6, 8.62], [37.4, 8.66]], ARG: [[-65.16, -35.18], [-64.24, -33.07]], COL: [[-73.08, 3.91], [-72.88, 1.7]],
  VEN: [[-66.19, 7.12], [-63.97, 7.08]], CHL: [[-70.7, -33.5], [-71.52, -34.56]],
  THA: [[101.01, 15.13], [103.01, 16.08]], VNM: [[105.38, 21.78], [103.91, 21.78]],
  MYS: [[113.73, 2.43], [114.46, 3.27]], PHL: [[121.38, 16.91], [121.1, 17.9]], BGD: [[89.78, 24.3], [90.87, 24.58]],
  KAZ: [[67.29, 48.16], [70.27, 49.02]], NLD: [[5.64, 52.28], [6.05, 52.92]], SWE: [[17.73, 64.84], [18.71, 66.38]],
  NOR: [[9.5, 61.8], [9.31, 60.55]], GRC: [[21.61, 39.72], [21.78, 38.86]], ROU: [[24.97, 45.85], [27.64, 44.79]],
  PRK: [[127.19, 40.15], [126.45, 39.34]], TWN: [[120.96, 23.75], [120.71, 23.12]],
  JOR: [[36.39, 30.73], [35.85, 29.9]], LBY: [[18.01, 27.03], [20.3, 26.25]], KWT: [[47.45, 29.72], [47.26, 29.34]],
  OMN: [[57.43, 22.12], [56.65, 20.45]], YEM: [[47.54, 15.94], [45.33, 15.36]], FJI: [[177.97, -17.82]],
  TZA: [[34.8, -6.28]], UZB: [[63.13, 41.76]], PNG: [[144.24, -6.61]], COD: [[23.64, -2.88]], SOM: [[42.98, 2.49]],
  KEN: [[37.8, 0.6]], SDN: [[29.94, 15.99]], TCD: [[18.65, 15.33]], HTI: [[-72.27, 19.23]], DOM: [[-70.51, 18.89]],
  BHS: [[-78.04, 24.7]], TLS: [[125.92, -8.81]], LSO: [[28.23, -29.58]], URY: [[-56.02, -32.8]],
  BOL: [[-64.69, -16.71]], PER: [[-73.04, -12.97]], PAN: [[-80.95, 8.36]], CRI: [[-84.19, 9.98]],
  NIC: [[-85.03, 12.85]], HND: [[-86.62, 14.82]], SLV: [[-88.87, 13.74]], GTM: [[-90.51, 14.99]],
  BLZ: [[-88.72, 17.2]], GUY: [[-58.98, 4.79]], SUR: [[-55.91, 4.13]], ECU: [[-78.39, -1.45]],
  JAM: [[-77.31, 18.16]], CUB: [[-76.49, 20.67]], ZWE: [[29.85, -19]], BWA: [[23.8, -22.18]], NAM: [[17.21, -22.13]],
  SEN: [[-14.47, 14.37]], MLI: [[-3.54, 17.35]], MRT: [[-10.35, 20.26]], BEN: [[2.33, 9.64]], NER: [[9.39, 17.42]],
  CMR: [[12.74, 5.69]], TGO: [[0.96, 8.53]], GHA: [[-1.22, 7.95]], CIV: [[-5.57, 7.63]], GIN: [[-10.03, 10.73]],
  GNB: [[-14.53, 12.13]], LBR: [[-9.32, 6.45]], SLE: [[-11.79, 8.57]], BFA: [[-1.75, 12.27]], CAF: [[20.47, 6.57]],
  COG: [[15.95, 0.05]], GAB: [[11.79, -0.59]], GNQ: [[10.47, 1.57]], ZMB: [[26.14, -14.78]], MWI: [[33.74, -13.41]],
  MOZ: [[38.25, -14.46]], SWZ: [[31.48, -26.56]], AGO: [[17.56, -12.33]], BDI: [[29.88, -3.36]],
  LBN: [[35.88, 33.92]], MDG: [[46.7, -19.38]], PSE: [[35.25, 31.95]], GMB: [[-15.31, 13.62]], TUN: [[9.64, 35.25]],
  VUT: [[166.91, -15.37]], KHM: [[104.91, 12.72]], LAO: [[102.61, 19.66]], MMR: [[96.49, 21.22]],
  MNG: [[103.05, 46.83]], BTN: [[90.4, 27.41]], NPL: [[83.92, 28.25]], AFG: [[66, 33.84]], TJK: [[72.64, 38.34]],
  KGZ: [[74.53, 41.46]], TKM: [[59.37, 39.12]], ARM: [[44.93, 40.29]], BLR: [[28.03, 53.53]], AUT: [[14.13, 47.59]],
  HUN: [[19.4, 47.16]], MDA: [[28.46, 47.19]], LTU: [[23.89, 55.33]], LVA: [[24.91, 56.85]], EST: [[25.83, 58.69]],
  BGR: [[25.22, 42.77]], ALB: [[20.05, 41.14]], HRV: [[16.5, 45.79]], CHE: [[8.21, 46.8]], LUX: [[6.07, 49.77]],
  BEL: [[4.64, 50.64]], PRT: [[-7.78, 40.63]], IRL: [[-8.13, 53.17]], SLB: [[160.17, -9.62]],
  NZL: [[170.53, -43.97]], LKA: [[80.7, 7.61]], DNK: [[-40.2, 76.32]], ISL: [[-18.57, 65]], AZE: [[47.66, 40.34]],
  GEO: [[43.51, 42.17]], BRN: [[114.59, 4.49]], SVN: [[14.8, 46.12]], FIN: [[26.15, 62.57]], SVK: [[19.48, 48.71]],
  CZE: [[15.31, 49.73]], ERI: [[38.84, 15.36]], PRY: [[-58.4, -23.23]], CYP: [[33.01, 34.92]], DJI: [[42.17, 11.39]],
  UGA: [[32.37, 1.27]], RWA: [[29.92, -1.99]], BIH: [[17.77, 44.17]], MKD: [[21.68, 41.6]], SRB: [[20.79, 44.22]],
  MNE: [[19.24, 42.79]], XKX: [[20.87, 42.57]], TTO: [[-61.29, 10.42]], SSD: [[30.25, 7.31]],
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
      const point = NON_CORE_ZONE_POINTS[d.countryId]?.[i];
      created.push({
        id: `${d.countryId}_${slug}`,
        countryIndex: c,
        countryId: d.countryId,
        nameAr: i === 0 ? `${d.nameAr} (العاصمة)` : i === 1 ? `${d.nameAr} (القطاع الحدودي)` : `${d.nameAr} (القطاع الساحلي)`,
        lng: point ? point[0] : Math.round((lng + i * 1.4) * 10) / 10,
        lat: point ? point[1] : Math.round((lat + (i === 1 ? 1.1 : -0.9)) * 10) / 10,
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

  /** Pairs of zones of two nations, closest first; longitudes are compared around the globe. */
  const closestPairs = (mine: StrategicZoneDef[], theirs: StrategicZoneDef[]) => {
    const pairs: Array<{ a: StrategicZoneDef; b: StrategicZoneDef; dist: number }> = [];
    for (const a of mine) {
      for (const b of theirs) {
        const across = Math.abs(a.lng - b.lng);
        const dLng = Math.min(across, 360 - across);
        pairs.push({ a, b, dist: dLng * dLng + (a.lat - b.lat) * (a.lat - b.lat) });
      }
    }
    return pairs.sort((x, y) => x.dist - y.dist);
  };

  // Connect cross-border land neighbors (closest pair of zones between nations whose land touches)
  const addLandLink = (a: StrategicZoneDef, b: StrategicZoneDef) => {
    if (!a.landNeighbors.includes(b.id)) a.landNeighbors.push(b.id);
    if (!b.landNeighbors.includes(a.id)) b.landNeighbors.push(a.id);
  };

  for (let c = 0; c < n; c++) {
    const cid = defs[c].countryId;
    const neighbors = LAND_ADJACENCY[cid] ?? [];
    const myZones = byCountry[c];
    for (const nCid of neighbors) {
      const nc = indexById[nCid];
      if (nc === undefined || nc <= c) continue;
      const theirZones = byCountry[nc];
      if (myZones.length === 0 || theirZones.length === 0) continue;

      // Pick closest pair of zones (and second closest if both have >= 4 zones)
      const pairs = closestPairs(myZones, theirZones);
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
  // Short crossings between neighbours with no common border run port to port where both have one.
  for (const [aCid, bCid, sz] of SEA_LINKS) {
    const [mine, theirs] = [aCid, bCid].map((id) => {
      const all = byCountry[indexById[id]] ?? [];
      const ports = all.filter((z) => z.hasPort);
      return ports.length > 0 ? ports : all;
    });
    const nearest = closestPairs(mine, theirs)[0];
    if (nearest) addSeaLink(nearest.a.id, nearest.b.id, sz);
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

/** The nation whose land a zone is by right: its nation of 2000, or whoever a treaty gave it to. */
export function getZoneHome(w: WorldState, zoneId: string): number {
  return w.annexedZones[zoneId]?.owner ?? getStrategicZoneById(zoneId)?.countryIndex ?? -1;
}

/** A nation's own land, capital first: its zones of 2000 less those signed away, and those it annexed. */
export function getHomeZones(w: WorldState, c: number): StrategicZoneDef[] {
  const own = getCountryStrategicZones(c);
  const annexed = Object.keys(w.annexedZones);
  if (annexed.length === 0) return own;
  const gained = annexed.filter((id) => w.annexedZones[id].owner === c && getStrategicZoneById(id)?.countryIndex !== c).sort();
  return [
    ...own.filter((z) => getZoneHome(w, z.id) === c),
    ...gained.map((id) => getStrategicZoneById(id)!),
  ];
}

/** Gives a zone back to the nation it belongs to, whole. */
export function returnZoneHome(w: WorldState, zoneId: string): void {
  const home = getZoneHome(w, zoneId);
  if (home === getStrategicZoneById(zoneId)?.countryIndex) delete w.zoneControl[zoneId];
  else w.zoneControl[zoneId] = home;
  for (const t of getZoneTiles(zoneId)) delete w.tileControl[t.id];
}

/**
 * A treaty makes a zone the land of `c` at once: nothing of the occupation is left behind. A nation
 * that gets back land it held in 2000 simply owns it again.
 */
export function annexZone(w: WorldState, zoneId: string, c: number): void {
  const from = getZoneHome(w, zoneId);
  if (getStrategicZoneById(zoneId)?.countryIndex === c) delete w.annexedZones[zoneId];
  else w.annexedZones[zoneId] = { owner: c, from, day: w.day };
  returnZoneHome(w, zoneId);
  delete w.zoneOccupation[zoneId];
}

/** The share of a zone's tiles `c` holds, from 0 to 1. */
export function heldTileShare(w: WorldState, zoneId: string, c: number): number {
  const tiles = getZoneTiles(zoneId);
  if (tiles.length === 0) return getZoneOwner(w, zoneId) === c ? 1 : 0;
  return tiles.filter((t) => getTileOwner(w, t.id) === c).length / tiles.length;
}

/** The tile a division stands on; a stale tile id (the zone changed under it) falls back to the city. */
export function divisionTileId(div: Pick<DivisionUnit, 'zoneId' | 'tileId'>): string {
  return div.tileId && getTile(div.tileId)?.zoneId === div.zoneId ? div.tileId : div.zoneId;
}

export function getTileOwner(w: WorldState, tileId: string): number {
  return w.tileControl[tileId] ?? getZoneOwner(w, getTile(tileId)?.zoneId ?? tileId);
}

/**
 * Gives a tile to `c`. The zone changes hands only when `c` holds its main-city tile and more than
 * half of its tiles. Returns true when the zone flipped.
 */
export function captureTile(w: WorldState, tileId: string, c: number): boolean {
  const zoneId = getTile(tileId)?.zoneId ?? tileId;
  const zoneOwner = getZoneOwner(w, zoneId);
  if (c === zoneOwner) {
    delete w.tileControl[tileId];
    return false;
  }
  w.tileControl[tileId] = c;
  const tiles = getZoneTiles(zoneId);
  const held = tiles.filter((t) => getTileOwner(w, t.id) === c).length;
  if (getTileOwner(w, zoneId) !== c || held * 2 <= tiles.length) return false;

  const owners = tiles.map((t) => [t.id, getTileOwner(w, t.id)] as const);
  w.zoneControl[zoneId] = c;
  for (const [id, owner] of owners) {
    if (owner === c) delete w.tileControl[id];
    else w.tileControl[id] = owner;
  }
  return true;
}

/** Drops tile holdings that no war backs any more (peace, liberation or a returned zone). */
export function cleanTileControl(w: WorldState): void {
  for (const id of Object.keys(w.tileControl)) {
    const zoneOwner = getZoneOwner(w, getTile(id)?.zoneId ?? id);
    const holder = w.tileControl[id];
    if (holder === zoneOwner || !findWar(w, holder, zoneOwner)) delete w.tileControl[id];
  }
}

/**
 * Shortest tile path for `c`, over the start zone, the goal zone and ground it or its allies hold.
 * Returns the tiles after `from` up to `to`, or null when there is no such way.
 */
export function findTilePath(w: WorldState, c: number, from: string, to: string): string[] | null {
  const zones = new Set([getTile(from)?.zoneId, getTile(to)?.zoneId]);
  const came = new Map<string, string>([[from, from]]);
  const open = [from];
  for (let i = 0; i < open.length; i++) {
    for (const next of getTile(open[i])?.neighbors ?? []) {
      if (came.has(next)) continue;
      const zoneId = getTile(next)!.zoneId;
      if (!zones.has(zoneId)) {
        const owner = getZoneOwner(w, zoneId);
        if (!mayCross(w, c, owner)) continue;
      }
      came.set(next, open[i]);
      if (next === to) {
        const path = [to];
        for (let step = open[i]; step !== from; step = came.get(step)!) path.unshift(step);
        return path;
      }
      open.push(next);
    }
  }
  return null;
}

/** Tiles of `c` that touch tiles held by `enemy`, in zone order. */
export function getBorderTiles(w: WorldState, c: number, enemy: number): string[] {
  const out: string[] = [];
  for (const zone of [...getHomeZones(w, c), ...getHomeZones(w, enemy)]) {
    for (const tile of getZoneTiles(zone.id)) {
      if (getTileOwner(w, tile.id) === c && tile.neighbors.some((n) => getTileOwner(w, n) === enemy)) {
        out.push(tile.id);
      }
    }
  }
  return out;
}

/** Zones bordering the worst-related neighbour first, then other borders, then the interior. */
function orderZonesByThreat(zones: StrategicZoneDef[], c: number, relations: Float32Array, n: number): StrategicZoneDef[] {
  const threat = (zone: StrategicZoneDef) => {
    let worst = 101; // no foreign border
    for (const id of zone.landNeighbors) {
      const other = getStrategicZoneById(id)?.countryIndex ?? c;
      if (other !== c) worst = Math.min(worst, relations[c * n + other]);
    }
    return worst;
  };
  return [...zones].sort((a, b) => threat(a) - threat(b));
}

/**
 * Places initial standing divisions across each nation's strategic zones. Nations listed in
 * `STANDING_DIVISIONS_2000` fill their hostile borders first.
 */
export function assignInitialDivisionZones(
  divisions: DivisionUnit[][],
  defs: readonly CountryMetadata[],
  relations: Float32Array,
): void {
  const graph = getStrategicZoneGraph();
  for (let c = 0; c < defs.length; c++) {
    const zones = STANDING_DIVISIONS_2000[defs[c].countryId]
      ? orderZonesByThreat(graph.byCountry[c], c, relations, defs.length)
      : graph.byCountry[c];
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
  const isOverseas = zone ? getZoneHome(w, zone.id) !== c && !w.adjacency[c]?.includes(zone.countryIndex) : false;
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
  targetTileId?: string,
): MoveDivisionResult {
  if (c < 0 || c >= w.n) return { ok: false, code: 'INVALID_COUNTRY', reasonAr: 'دولة غير صالحة' };
  const div = w.divisions[c]?.find((d) => d.id === divisionId);
  if (!div) return { ok: false, code: 'DIVISION_NOT_FOUND', reasonAr: 'الفرقة غير موجودة' };
  const fromZone = getStrategicZoneById(div.zoneId);
  const toZone = getStrategicZoneById(targetZoneId);
  if (!fromZone || !toZone) return { ok: false, code: 'ZONE_NOT_FOUND', reasonAr: 'المنطقة الاستراتيجية غير موجودة' };
  const tileTarget = targetTileId && getTile(targetTileId)?.zoneId === toZone.id ? targetTileId : toZone.id;
  if (divisionTileId(div) === tileTarget) return { ok: false, code: 'ALREADY_THERE', reasonAr: 'الفرقة متمركزة في هذه المنطقة بالفعل' };

  const targetOwner = getZoneOwner(w, targetZoneId);
  const isHostileZone = targetOwner !== c && findWar(w, c, targetOwner) !== undefined;
  if (targetOwner !== c && !isHostileZone && !mayCross(w, c, targetOwner)) {
    const reasonAr = 'لا يمكن مهاجمة أو دخول أراضي دولة أخرى بدون إعلان حرب رسمي أو تحالف أو إذن مرور';
    setCommandError(w, c, 'NO_OFFICIAL_WAR', reasonAr);
    return { ok: false, code: 'NO_OFFICIAL_WAR', reasonAr };
  }

  // A new marching order takes the division off the train.
  delete div.byRail;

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
    div.path = [tileTarget];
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
  if (isDirectLand || isSameNationDomestic || fromZone.id === toZone.id) {
    div.path = findTilePath(w, c, divisionTileId(div), tileTarget) ?? [tileTarget];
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
    div.path = [tileTarget];
    div.moveProgress = 0;
    div.moveSeaZoneId = seaLink.seaZoneId;
    return { ok: true, code: 'SEA_CROSSING_STARTED' };
  }

  // A long march: walk there tile by tile through friendly ground.
  const way = findTilePath(w, c, divisionTileId(div), tileTarget);
  if (way) {
    div.path = way;
    div.targetZoneId = targetZoneId;
    div.moveProgress = 0;
    div.moveSeaZoneId = null;
    return { ok: true, code: 'LAND_MOVE_STARTED' };
  }

  // Not connected -> reject cleanly (no teleportation!)
  const reasonAr = 'لا يوجد طريق بري أو ممر بحري نحو المنطقة المستهدفة';
  setCommandError(w, c, 'NO_DIRECT_ROUTE', reasonAr);
  return { ok: false, code: 'NO_DIRECT_ROUTE', reasonAr };
}

export const PLAN_BONUS_PER_DAY = 2;
export const PLAN_BONUS_MAX = 20;
export const PLAN_BONUS_LOSS_PER_ATTACK_DAY = 4;

/** Daily: a planned front prepares while it waits and spends its preparation while it attacks. */
export function dailyFrontPlanningTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    for (const g of w.generals[c] ?? []) {
      if (g.planTargetIndex === undefined || g.assignedDivisionIds.length === 0) continue;
      const attacking = w.activeBattles.some(
        (b) => b.attackerIndex === c && b.attackerDivisionIds.some((id) => g.assignedDivisionIds.includes(id)),
      );
      g.planBonusPct = attacking
        ? Math.max(0, (g.planBonusPct ?? 0) - PLAN_BONUS_LOSS_PER_ATTACK_DAY)
        : Math.min(PLAN_BONUS_MAX, (g.planBonusPct ?? 0) + PLAN_BONUS_PER_DAY);
    }
  }
}

/** A front division left standing away from its front for this long is sent back. */
export const MAX_IDLE_OFF_FRONT_DAYS = 7;

/** A zone of `c` that touches ground held by `enemy`. */
export function isFrontZone(w: WorldState, c: number, enemy: number, zoneId: string): boolean {
  if (getZoneOwner(w, zoneId) !== c) return false;
  return getStrategicZoneById(zoneId)?.landNeighbors.some((n) => getZoneOwner(w, n) === enemy) ?? false;
}

/** First step of the shortest way over `c`'s own ground from `from` to its front against `enemy`. */
function stepTowardFront(w: WorldState, c: number, enemy: number, from: string): string | null {
  const seen = new Set([from]);
  let layer: Array<[string, string | null]> = [[from, null]];
  while (layer.length > 0) {
    const next: Array<[string, string | null]> = [];
    for (const [zoneId, first] of layer) {
      for (const n of getStrategicZoneById(zoneId)?.landNeighbors ?? []) {
        if (seen.has(n) || getZoneOwner(w, n) !== c) continue;
        seen.add(n);
        if (isFrontZone(w, c, enemy, n)) return first ?? n;
        next.push([n, first ?? n]);
      }
    }
    layer = next;
  }
  return null;
}

/** Daily: divisions of a general's front that stand idle away from it move back toward it. */
export function dailyStrandedDivisionTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    for (const g of w.generals[c] ?? []) {
      const enemy = g.planTargetIndex;
      if (enemy === undefined) continue;
      for (const div of w.divisions[c]) {
        if (!g.assignedDivisionIds.includes(div.id) || div.targetZoneId) continue;
        if ((div.entrenchDays ?? 0) < MAX_IDLE_OFF_FRONT_DAYS || isFrontZone(w, c, enemy, div.zoneId)) continue;
        if (getTile(divisionTileId(div))?.neighbors.some((n) => getTileOwner(w, n) === enemy)) continue;
        if (w.activeBattles.some((b) => b.defenderIndex === c && b.zoneId === div.zoneId)) continue;
        const step = stepTowardFront(w, c, enemy, div.zoneId);
        if (step) moveDivision(w, c, div.id, step, false);
      }
    }
  }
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
  const myZones = getHomeZones(w, c).filter((z) => getZoneOwner(w, z.id) === c);
  const targetZoneIds = new Set(getHomeZones(w, targetCountry).map((z) => z.id));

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

  // A general's frontline carries an attack plan; a new target starts preparing from zero.
  const planner = generalId !== undefined ? w.generals[c]?.find((g) => g.id === generalId) : undefined;
  if (planner && targetDivs.length > 0 && planner.planTargetIndex !== targetCountry) {
    planner.planTargetIndex = targetCountry;
    planner.planBonusPct = 0;
  }

  // Spread over the tiles that touch the enemy; without any, over the border zones' cities.
  const borderTiles = getBorderTiles(w, c, targetCountry);
  const destinations = borderTiles.length > 0 ? borderTiles : borderZones.map((z) => z.id);

  let moved = 0;
  for (let i = 0; i < targetDivs.length; i++) {
    const div = targetDivs[i];
    const dest = destinations[i % destinations.length];
    if (divisionTileId(div) === dest) {
      div.targetZoneId = null;
      div.moveProgress = 0;
      moved++;
      continue;
    }
    const res = moveDivision(w, c, div.id, getTile(dest)!.zoneId, false, dest);
    if (res.ok) moved++;
  }
  return moved;
}
