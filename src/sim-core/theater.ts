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
import { getBuildingCount, getSupplyThroughput, isCoastalCountry } from './construction';
import { researchMul } from './researchValues';
import { AIRDROP_MAX_RANGE_KM, evaluateAirdropConditions, isParatrooperDivision, STANDING_DIVISIONS_2000 } from './divisions';
import { getEquipmentCount } from './equipment';
import {
  canCrossSeaZone,
  getOverseasConvoyEfficiency,
  primarySeaZoneForCountry,
} from './naval';
import { getZoneTotalLogisticsDamage } from './occupation';
import { overseasSupplyFactor } from './seaTransport';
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
  /** Does not touch the other zones of its nation. */
  apart?: boolean;
}

/** 4–8 historical strategic land zones per core nation (SAU, ARE, IRN, IRQ, EGY, TUR, USA, RUS, CHN). */
const CORE_NATION_ZONES: Readonly<Record<string, readonly RawZoneSeed[]>> = {
  // The thirteen provinces, each on its real seat. The ids of the first six are older than the provinces.
  SAU: [
    { slug: 'riyadh', nameAr: 'منطقة الرياض', lng: 46.7, lat: 24.7, terrain: 'urban', hasPort: false, hasAirbase: true },
    { slug: 'eastern', nameAr: 'المنطقة الشرقية', lng: 50.0, lat: 26.35, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'jeddah', nameAr: 'منطقة مكة المكرمة', lng: 39.25, lat: 21.5, terrain: 'coastal', hasPort: true, hasAirbase: true },
    { slug: 'tabuk', nameAr: 'منطقة تبوك', lng: 36.6, lat: 28.4, terrain: 'desert', hasPort: true, hasAirbase: true },
    { slug: 'north_border', nameAr: 'منطقة الحدود الشمالية', lng: 41.02, lat: 30.95, terrain: 'desert', hasPort: false, hasAirbase: false },
    { slug: 'asir', nameAr: 'منطقة عسير', lng: 42.5, lat: 18.25, terrain: 'mountain', hasPort: false, hasAirbase: true },
    { slug: 'madinah', nameAr: 'منطقة المدينة المنورة', lng: 39.6, lat: 24.47, terrain: 'desert', hasPort: true, hasAirbase: true },
    { slug: 'qassim', nameAr: 'منطقة القصيم', lng: 43.97, lat: 26.33, terrain: 'desert', hasPort: false, hasAirbase: false },
    { slug: 'hail', nameAr: 'منطقة حائل', lng: 41.7, lat: 27.52, terrain: 'desert', hasPort: false, hasAirbase: false },
    { slug: 'jouf', nameAr: 'منطقة الجوف', lng: 40.2, lat: 29.97, terrain: 'desert', hasPort: false, hasAirbase: false },
    { slug: 'jazan', nameAr: 'منطقة جازان', lng: 42.6, lat: 16.95, terrain: 'coastal', hasPort: true, hasAirbase: false },
    { slug: 'najran', nameAr: 'منطقة نجران', lng: 44.2, lat: 17.5, terrain: 'desert', hasPort: false, hasAirbase: false },
    { slug: 'baha', nameAr: 'منطقة الباحة', lng: 41.47, lat: 20.02, terrain: 'mountain', hasPort: false, hasAirbase: false },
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
  PSE: [
    { slug: 'capital', nameAr: 'رام الله وضواحي القدس', lng: 35.2, lat: 31.91, terrain: 'urban', hasPort: false, hasAirbase: false },
    { slug: 'nablus', nameAr: 'نابلس وجنين (شمال الضفة)', lng: 35.26, lat: 32.23, terrain: 'mountain', hasPort: false, hasAirbase: false },
    { slug: 'hebron', nameAr: 'الخليل وبيت لحم (جنوب الضفة)', lng: 35.1, lat: 31.53, terrain: 'mountain', hasPort: false, hasAirbase: false },
    { slug: 'gaza', nameAr: 'قطاع غزة', lng: 34.44, lat: 31.49, terrain: 'coastal', hasPort: true, hasAirbase: true, apart: true },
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
 * Zone points of non-core nations as [lng, lat], in capital / frontier / coast order. The first one is
 * the real capital (moved to the nearest land of the 50m map where the city sits on the shore).
 * Each lies inside the nation's own 50m world-atlas polygon (checked by zoneAnchors.test.ts).
 */
const NON_CORE_ZONE_POINTS: Readonly<Record<string, ReadonlyArray<readonly [number, number]>>> = {
  DEU: [[13.4, 52.52], [10.38, 49.04], [10.37, 51.09]], FRA: [[2.35, 48.86], [1.61, 44.47], [3.06, 48.74]],
  GBR: [[-0.13, 51.51], [-2.64, 52.45], [-1.55, 53.31]], IND: [[77.21, 28.61], [78.56, 20.25], [77.83, 24.36]],
  JPN: [[139.69, 35.69], [139.43, 36.74], [136.93, 35.74]], BRA: [[-47.88, -15.79], [-50.24, -11.07], [-49.26, -13.02]],
  ISR: [[34.86, 30.94], [34.84, 30.49], [34.65, 31.33]], KOR: [[126.98, 37.57], [127.87, 36.46]],
  PAK: [[73.05, 33.69], [71.48, 31.14]], IDN: [[106.85, -6.2], [112.37, -0.91]],
  MEX: [[-99.13, 19.43], [-101.38, 21.93]], CAN: [[-75.7, 45.42], [-107.4, 55.88]],
  AUS: [[149.13, -35.28], [133.15, -23.33]], ITA: [[12.5, 41.9], [11.74, 46]], ESP: [[-3.7, 40.42], [-4.77, 38.4]],
  POL: [[21.01, 52.23], [16.19, 53.13]], UKR: [[30.52, 50.45], [34.39, 48.39]],
  BHR: [[50.54, 26.2]], QAT: [[51.53, 25.29], [51.18, 24.91]], SYR: [[36.29, 33.51], [38.51, 35.03]], DZA: [[3.06, 36.75], [3.58, 26.12]],
  MAR: [[-6.83, 34.02], [-4.75, 33.3]], NGA: [[7.49, 9.06], [10.23, 10.21]], ZAF: [[28.19, -25.75], [23.12, -30.28]],
  ETH: [[38.75, 9.02], [37.4, 8.66]], ARG: [[-58.38, -34.6], [-64.24, -33.07]], COL: [[-74.07, 4.71], [-72.88, 1.7]],
  VEN: [[-66.9, 10.49], [-63.97, 7.08]], CHL: [[-70.65, -33.45], [-71.52, -34.56]],
  THA: [[100.5, 13.76], [103.01, 16.08]], VNM: [[105.83, 21.03], [103.91, 21.78]],
  MYS: [[101.69, 3.14], [114.46, 3.27]], PHL: [[120.98, 14.6], [121.1, 17.9]], BGD: [[90.41, 23.81], [90.87, 24.58]],
  KAZ: [[71.43, 51.13], [70.27, 49.02]], NLD: [[4.9, 52.37], [6.05, 52.92]], SWE: [[18.05, 59.3], [18.71, 66.38]],
  NOR: [[10.75, 59.91], [9.5, 61.8]], GRC: [[23.73, 37.98], [21.78, 38.86]], ROU: [[26.1, 44.43], [24.97, 45.85]],
  PRK: [[125.75, 39.03], [127.19, 40.15]], TWN: [[121.53, 25.05], [120.71, 23.12]],
  JOR: [[35.93, 31.95], [35.85, 29.9]], LBY: [[13.19, 32.88], [20.3, 26.25]], KWT: [[47.98, 29.36], [47.26, 29.34]],
  OMN: [[58.4, 23.58], [56.65, 20.45]], YEM: [[44.2, 15.35], [47.54, 15.94]], FJI: [[178.45, -18.11]],
  TZA: [[35.74, -6.17]], UZB: [[69.24, 41.3]], PNG: [[147.18, -9.44]], COD: [[15.31, -4.32]], SOM: [[45.33, 2.06]],
  KEN: [[36.82, -1.29]], SDN: [[32.53, 15.59]], TCD: [[15.05, 12.11]], HTI: [[-72.34, 18.54]], DOM: [[-69.93, 18.47]],
  BHS: [[-77.35, 25.06]], TLS: [[125.57, -8.56]], LSO: [[27.48, -29.32]], URY: [[-56.15, -34.88]],
  BOL: [[-68.15, -16.5]], PER: [[-77.04, -12.05]], PAN: [[-79.52, 8.98]], CRI: [[-84.09, 9.93]],
  NIC: [[-86.25, 12.13]], HND: [[-87.21, 14.07]], SLV: [[-89.19, 13.69]], GTM: [[-90.51, 14.63]],
  BLZ: [[-88.77, 17.25]], GUY: [[-58.16, 6.8]], SUR: [[-55.17, 5.87]], ECU: [[-78.47, -0.18]],
  JAM: [[-76.78, 18]], CUB: [[-82.38, 23.11]], ZWE: [[31.05, -17.83]], BWA: [[25.91, -24.65]], NAM: [[17.08, -22.56]],
  SEN: [[-17.45, 14.7]], MLI: [[-8, 12.65]], MRT: [[-15.98, 18.08]], BEN: [[2.61, 6.5]], NER: [[2.11, 13.51]],
  CMR: [[11.52, 3.87]], TGO: [[1.22, 6.13]], GHA: [[-0.19, 5.57]], CIV: [[-5.28, 6.82]], GIN: [[-13.66, 9.56]],
  GNB: [[-15.61, 11.87]], LBR: [[-10.76, 6.32]], SLE: [[-13.24, 8.46]], BFA: [[-1.52, 12.37]], CAF: [[18.56, 4.39]],
  COG: [[15.24, -4.27]], GAB: [[9.47, 0.4]], GNQ: [[8.77, 3.73]], ZMB: [[28.28, -15.42]], MWI: [[33.79, -13.96]],
  MOZ: [[32.58, -25.97]], SWZ: [[31.14, -26.32]], AGO: [[13.24, -8.84]], BDI: [[29.92, -3.43]],
  LBN: [[35.54, 33.89]], MDG: [[47.52, -18.91]], GMB: [[-16.64, 13.43]], TUN: [[10.18, 36.81]],
  VUT: [[168.32, -17.73]], KHM: [[104.92, 11.56]], LAO: [[102.6, 17.97]], MMR: [[96.13, 19.75]],
  MNG: [[106.92, 47.92]], BTN: [[89.64, 27.47]], NPL: [[85.32, 27.72]], AFG: [[69.18, 34.53]], TJK: [[68.77, 38.56]],
  KGZ: [[74.59, 42.87]], TKM: [[58.38, 37.95]], ARM: [[44.51, 40.18]], BLR: [[27.56, 53.9]], AUT: [[16.37, 48.21]],
  HUN: [[19.04, 47.5]], MDA: [[28.86, 47.01]], LTU: [[25.28, 54.69]], LVA: [[24.11, 56.95]], EST: [[24.75, 59.44]],
  BGR: [[23.32, 42.7]], ALB: [[19.82, 41.33]], HRV: [[15.98, 45.81]], CHE: [[7.45, 46.95]], LUX: [[6.13, 49.61]],
  BEL: [[4.35, 50.85]], PRT: [[-9.15, 38.76]], IRL: [[-6.26, 53.35]], SLB: [[159.95, -9.44]],
  NZL: [[174.78, -41.29]], LKA: [[79.89, 6.9]], DNK: [[12.54, 55.7]], ISL: [[-21.94, 64.13]], AZE: [[49.87, 40.41]],
  GEO: [[44.79, 41.72]], BRN: [[114.94, 4.9]], SVN: [[14.51, 46.06]], FIN: [[24.95, 60.18]], SVK: [[17.11, 48.15]],
  CZE: [[14.42, 50.09]], ERI: [[38.93, 15.32]], PRY: [[-57.58, -25.28]], CYP: [[33.37, 35.14]], DJI: [[43.13, 11.55]],
  UGA: [[32.58, 0.32]], RWA: [[30.06, -1.95]], BIH: [[18.41, 43.86]], MKD: [[21.43, 42]], SRB: [[20.46, 44.81]],
  MNE: [[19.26, 42.44]], XKX: [[20.87, 42.57]], TTO: [[-61.51, 10.67]], SSD: [[31.58, 4.85]],
};

/** Nations whose zones touch as on a real map, instead of a ring around the capital. */
const REAL_BORDERS: Readonly<Record<string, ReadonlyArray<readonly [string, string]>>> = {
  SAU: [
    ['riyadh', 'eastern'], ['riyadh', 'qassim'], ['riyadh', 'hail'], ['riyadh', 'madinah'], ['riyadh', 'jeddah'], ['riyadh', 'asir'], ['riyadh', 'najran'],
    ['eastern', 'north_border'], ['eastern', 'hail'], ['eastern', 'qassim'], ['eastern', 'najran'],
    ['jeddah', 'madinah'], ['jeddah', 'baha'], ['jeddah', 'asir'], ['asir', 'baha'], ['asir', 'jazan'], ['asir', 'najran'],
    ['madinah', 'tabuk'], ['madinah', 'hail'], ['madinah', 'qassim'], ['qassim', 'hail'], ['tabuk', 'hail'], ['tabuk', 'jouf'],
    ['jouf', 'hail'], ['jouf', 'north_border'], ['north_border', 'hail'],
  ],
};

/** Borders of small, broken-up land that the nearest pair of zones alone does not cover. */
const EXTRA_LAND_LINKS: ReadonlyArray<readonly [string, string]> = [
  ['PSE_gaza', 'ISR_coast'],
  ['PSE_gaza', 'EGY_sinai'],
  ['PSE_capital', 'ISR_coast'],
  ['PSE_nablus', 'ISR_coast'],
  ['PSE_hebron', 'ISR_capital'],
  ['PSE_capital', 'JOR_capital'],
  ['PSE_nablus', 'JOR_capital'],
  // The long borders of Saudi Arabia, which two pairs of zones do not cover.
  ['SAU_jazan', 'YEM_capital'],
  ['SAU_najran', 'YEM_capital'],
  ['SAU_najran', 'YEM_frontier'],
  ['SAU_eastern', 'YEM_frontier'],
  ['SAU_eastern', 'IRQ_basra'],
  ['SAU_north_border', 'IRQ_basra'],
  ['SAU_eastern', 'OMN_frontier'],
  ['SAU_jouf', 'JOR_capital'],
  ['SAU_jouf', 'JOR_frontier'],
  ['SAU_tabuk', 'JOR_frontier'],
];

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
      const real = REAL_BORDERS[d.countryId];
      for (const [a, b] of real ?? []) {
        const [x, y] = [a, b].map((slug) => created.find((z) => z.id === `${d.countryId}_${slug}`)!);
        x.landNeighbors.push(y.id);
        y.landNeighbors.push(x.id);
      }
      for (let i = 0; i < created.length && !real; i++) {
        // Land that does not touch the rest of its nation (Gaza) has no road to it.
        if (core[i].apart) continue;
        if (i > 0) {
          created[0].landNeighbors.push(created[i].id);
          created[i].landNeighbors.push(created[0].id);
        }
        if (i + 1 < created.length && i > 0 && !core[i + 1].apart) {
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

  // Connect cross-border land neighbors from LAND_ADJACENCY (closest pair of zones between adjacent nations)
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
      // Borders drawn by hand below.
      if ([cid, nCid].includes('PSE')) continue;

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

  for (const [aId, bId] of EXTRA_LAND_LINKS) {
    const [a, b] = [byId.get(aId), byId.get(bId)];
    if (a && b) addLandLink(a, b);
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
  // Neighbours across a strait sail between their nearest ports.
  for (const [idA, idB, sz] of SEA_LINKS) {
    const [a, b] = [indexById[idA], indexById[idB]];
    if (a === undefined || b === undefined || LAND_ADJACENCY[idA]?.includes(idB)) continue;
    const shores = (c: number) => (byCountry[c].some((z) => z.hasPort) ? byCountry[c].filter((z) => z.hasPort) : byCountry[c]);
    let best: [string, string] | null = null;
    let bestD = Infinity;
    for (const from of shores(a)) {
      for (const to of shores(b)) {
        const dLng = Math.abs(from.lng - to.lng);
        const d = Math.min(dLng, 360 - dLng) ** 2 + (from.lat - to.lat) ** 2;
        if (d < bestD) [bestD, best] = [d, [from.id, to.id]];
      }
    }
    if (best) addSeaLink(best[0], best[1], sz as SeaZoneId);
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
      // Neighbours by land need no ferry, and a ferry would erase their border.
      if (hub.landNeighbors.includes(ports[i].id)) continue;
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

/** The zone, and city tile, of the capital: its id is `XXX_capital` for most nations, not for all. */
export const capitalZoneId = (countryIndex: number): string | undefined => getCountryStrategicZones(countryIndex)[0]?.id;

export const capitalLatitude = (countryIndex: number): number => getTile(capitalZoneId(countryIndex) ?? '')?.center[1] ?? 35;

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

/** The nation a zone belongs to by right: the winner of a treaty that annexed it, else its home nation. */
export function getZoneSovereign(w: WorldState, zoneId: string): number {
  return w.annexedZones[zoneId]?.owner ?? getStrategicZoneById(zoneId)?.countryIndex ?? -1;
}

/** The zones that are a nation's own: its home zones without those it signed away, and those it annexed. */
export function getNationZones(w: WorldState, c: number): StrategicZoneDef[] {
  const home = getCountryStrategicZones(c);
  const annexed = Object.keys(w.annexedZones);
  if (annexed.length === 0) return home;
  const gained = annexed.filter((id) => w.annexedZones[id].owner === c).sort();
  return [
    ...home.filter((z) => getZoneSovereign(w, z.id) === c),
    ...gained.flatMap((id) => getStrategicZoneById(id) ?? []).filter((z) => z.countryIndex !== c),
  ];
}

/** Gives a zone back to the nation it belongs to, with every trace of its occupation. */
export function returnZone(w: WorldState, zoneId: string): void {
  const sovereign = getZoneSovereign(w, zoneId);
  if (sovereign === getStrategicZoneById(zoneId)?.countryIndex) delete w.zoneControl[zoneId];
  else w.zoneControl[zoneId] = sovereign;
  for (const tile of getZoneTiles(zoneId)) delete w.tileControl[tile.id];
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
  for (const zone of [...getCountryStrategicZones(c), ...getCountryStrategicZones(enemy)]) {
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

/** What the land can feed: a zone carries this many divisions of a nation, more with railways and supply hubs of the owner. */
export const ZONE_CAPACITY = { base: 6, perTile: 0.25, undividedTiles: 40, perRailway: 1, perHub: 1.5, abroad: 0.5 } as const;
/** Supply never falls under this share for crowding alone. */
const LEAST_CROWDED_SUPPLY = 0.5;

export function zoneCapacity(w: WorldState, c: number, zoneId: string): number {
  const tiles = getZoneTiles(zoneId);
  // Nations the map does not cut into tiles have few zones, each of them a vast land.
  const size = tiles[0]?.polygon ? tiles.length : ZONE_CAPACITY.undividedTiles;
  const works = getBuildingCount(w, c, 'railwayLevel') * ZONE_CAPACITY.perRailway + getBuildingCount(w, c, 'supplyHub') * ZONE_CAPACITY.perHub;
  return Math.floor(ZONE_CAPACITY.base + size * ZONE_CAPACITY.perTile + works * (getStrategicZoneById(zoneId)?.countryIndex === c ? 1 : ZONE_CAPACITY.abroad));
}

export const divisionsInZone = (w: WorldState, c: number, zoneId: string): number => w.divisions[c].reduce((n, d) => n + (d.zoneId === zoneId ? 1 : 0), 0);

/**
 * Computes deterministic division supply status (0..100) from railways, supply hubs, convoys, crowding, CAS & scorched-earth damage.
 * `crowd`: divisions of the nation in the zone, when the caller has counted them already.
 */
export function computeDivisionSupplyStatus(w: WorldState, c: number, zoneId: string, crowd = divisionsInZone(w, c, zoneId)): number {
  const throughput = getSupplyThroughput(w, c); // 0.75..1.45
  const zone = getStrategicZoneById(zoneId);
  const isOverseas = zone ? zone.countryIndex !== c && !w.adjacency[c]?.includes(zone.countryIndex) : false;
  const convoyEff = isOverseas ? getOverseasConvoyEfficiency(w, c) : 1.0;
  const logisticsDmg = getZoneTotalLogisticsDamage(w, zoneId);
  const capacity = crowd > ZONE_CAPACITY.base ? zoneCapacity(w, c, zoneId) : crowd;
  const room = crowd > capacity ? Math.max(LEAST_CROWDED_SUPPLY, capacity / crowd) : 1;
  const raw = 78 * room * throughput * convoyEff * (isOverseas ? overseasSupplyFactor(w, c, zoneId) : 1) * (1 - logisticsDmg);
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
      transportPlanes: getEquipmentCount(w, c, 'transportPlanes') * researchMul(w, c, 'airlift'),
      maxRangeKm: Math.round(AIRDROP_MAX_RANGE_KM * researchMul(w, c, 'airRange')),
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
  const landWay = findTilePath(w, c, divisionTileId(div), tileTarget);
  // Between Gaza and the West Bank there is only the land of others.
  const cutOff = isSameNationDomestic && landWay === null && fromZone.countryId === 'PSE';
  if ((isDirectLand || isSameNationDomestic || fromZone.id === toZone.id) && !cutOff) {
    div.path = landWay ?? [tileTarget];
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

/** The nearest zone of `c`'s front against `enemy` that can be reached from `from` over its own ground. */
function nearestFrontZone(w: WorldState, c: number, enemy: number, from: string): string | null {
  const seen = new Set([from]);
  let layer = [from];
  while (layer.length > 0) {
    const next: string[] = [];
    for (const zoneId of layer) {
      for (const n of getStrategicZoneById(zoneId)?.landNeighbors ?? []) {
        if (seen.has(n) || getZoneOwner(w, n) !== c) continue;
        if (isFrontZone(w, c, enemy, n)) return n;
        seen.add(n);
        next.push(n);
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
      // A front plan keeps its own reserves behind the line.
      if (enemy === undefined || w.frontPlans.some((p) => p.countryIndex === c && p.generalIds.includes(g.id))) continue;
      for (const div of w.divisions[c]) {
        if (!g.assignedDivisionIds.includes(div.id) || div.targetZoneId) continue;
        if ((div.entrenchDays ?? 0) < MAX_IDLE_OFF_FRONT_DAYS || isFrontZone(w, c, enemy, div.zoneId)) continue;
        if (getTile(divisionTileId(div))?.neighbors.some((n) => getTileOwner(w, n) === enemy)) continue;
        if (w.activeBattles.some((b) => b.defenderIndex === c && b.zoneId === div.zoneId)) continue;
        // The whole way in one march: no week of rest in every zone it crosses.
        const goal = nearestFrontZone(w, c, enemy, div.zoneId);
        if (goal) moveDivision(w, c, div.id, goal, false);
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
