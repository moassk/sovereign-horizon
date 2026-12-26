/**
 * Pure Headless Construction System & Regional Building Slots Engine (Phase 2-A).
 * Deterministic build queue powered by Civilian Factories, power grid efficiency,
 * railway/supply hub logistics, coastal restrictions, and defensive structures.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { lockedByResearch, researchMul, researchValue } from './researchValues';
import { treeValue } from './systems/treeValues';
import { FREE_BUILD_RESISTANCE } from './occupation';
import { leasedFactories } from './leases';
import { pledgedFactories } from './pledges';
import { spendTreasuryOrDebt, creditBlockReason } from './economy';
import { getTile, getZoneTiles } from '../data/tiles';
import { getStrategicZoneById, getZoneOwner } from './theater';
import type { ZoneWorkType } from './types';
import type { CountryMetadata } from '../data/types';
import { emitEvent, getCause, setCause } from './causality';
import { getCompanyBonuses } from './companies';
import { getConscriptionModifiers } from './manpower';
import {
  BUILDING_INDEX,
  BUILDING_TYPES,
  BUILDING_TYPE_COUNT,
  CAUSE_SLOT,
  STRATEGIC_RESOURCE_COUNT,
  type BuildQueueItem,
  type BuildingType,
  type WorldState,
} from './types';
import { clamp } from './util';

export interface BuildingDef {
  type: BuildingType;
  nameAr: string;
  descAr: string;
  /** Construction points required (1 Civilian Factory produces ~10 pts/day at 100% efficiency). */
  buildCost: number;
  /** Upfront Treasury cost in USD Billions. */
  treasuryCostB: number;
  /** Whether this building occupies a regional industrial slot. */
  usesSlot: boolean;
  /** Coastal countries only (navalDockyard, navalBase, coastalFort). */
  coastalOnly: boolean;
  /** Maximum count/level per nation. */
  maxCount: number;
  /** Power demand units (0 for powerPlant itself). */
  powerDemand: number;
}

export const BUILDING_DEFS: Readonly<Record<BuildingType, BuildingDef>> = {
  civilianFactory: {
    type: 'civilianFactory',
    nameAr: 'مصنع مدني',
    descAr: 'يزيد الناتج المحلي 0.5 مليار $ في السنة، ويسرّع البناء، ويوسّع التجارة',
    buildCost: 4200,
    treasuryCostB: 1.6,
    usesSlot: true,
    coastalOnly: false,
    maxCount: 60,
    powerDemand: 1.0,
  },
  militaryFactory: {
    type: 'militaryFactory',
    nameAr: 'مصنع عسكري',
    descAr: 'يرفع إنتاج المعدات والذخائر والقدرة التسليحية',
    buildCost: 3600,
    treasuryCostB: 1.8,
    usesSlot: true,
    coastalOnly: false,
    maxCount: 50,
    powerDemand: 1.2,
  },
  navalDockyard: {
    type: 'navalDockyard',
    nameAr: 'حوض بناء سفن',
    descAr: 'ساحلي فقط — يرفع قدرة بناء وتجديد الأساطيل البحرية والنقل',
    buildCost: 3800,
    treasuryCostB: 2.0,
    usesSlot: true,
    coastalOnly: true,
    maxCount: 30,
    powerDemand: 1.1,
  },
  refinery: {
    type: 'refinery',
    nameAr: 'مصفاة نفط ووقود',
    descAr: 'تعزز إنتاج النفط والوقود الاستراتيجي (+6 نفط/مصفاة)',
    buildCost: 3400,
    treasuryCostB: 1.7,
    usesSlot: true,
    coastalOnly: false,
    maxCount: 25,
    powerDemand: 0.9,
  },
  extractionSite: {
    type: 'extractionSite',
    nameAr: 'موقع تعدين واستخراج',
    descAr: 'يرفع استخراج الفولاذ والألمنيوم والكروم والعناصر النادرة',
    buildCost: 3200,
    treasuryCostB: 1.5,
    usesSlot: true,
    coastalOnly: false,
    maxCount: 25,
    powerDemand: 0.8,
  },
  railwayLevel: {
    type: 'railwayLevel',
    nameAr: 'شبكة سكك حديدية',
    descAr: 'ترفع تدفق الإمدادات إلى الجبهات وتوسّع سعة الخانات الصناعية',
    buildCost: 1800,
    treasuryCostB: 1.2,
    usesSlot: false,
    coastalOnly: false,
    maxCount: 10,
    powerDemand: 0.3,
  },
  supplyHub: {
    type: 'supplyHub',
    nameAr: 'مركز إمداد لوجستي',
    descAr: 'يحسّن كفاءة الإمداد الحدودي ويقلل استنزاف القوات والذخيرة',
    buildCost: 1800,
    treasuryCostB: 1.4,
    usesSlot: false,
    coastalOnly: false,
    maxCount: 10,
    powerDemand: 0.4,
  },
  airbase: {
    type: 'airbase',
    nameAr: 'قاعدة جوية',
    descAr: 'تعزز فاعلية سلاح الجو والعمليات الجوية',
    buildCost: 1500,
    treasuryCostB: 1.2,
    usesSlot: false,
    coastalOnly: false,
    maxCount: 10,
    powerDemand: 0.4,
  },
  navalBase: {
    type: 'navalBase',
    nameAr: 'قاعدة بحرية',
    descAr: 'ساحلية فقط — تعزز قدرة الانتشار والإسقاط البحري',
    buildCost: 1500,
    treasuryCostB: 1.2,
    usesSlot: false,
    coastalOnly: true,
    maxCount: 10,
    powerDemand: 0.4,
  },
  landFort: {
    type: 'landFort',
    nameAr: 'تحصين بري',
    descAr: 'يرفع الدفاع البري الوطني ضد الغزو',
    buildCost: 1300,
    treasuryCostB: 1.0,
    usesSlot: false,
    coastalOnly: false,
    maxCount: 10,
    powerDemand: 0.2,
  },
  coastalFort: {
    type: 'coastalFort',
    nameAr: 'تحصين ساحلي',
    descAr: 'ساحلي فقط — يصد عمليات الإنزال والحروب الاستكشافية',
    buildCost: 1300,
    treasuryCostB: 1.0,
    usesSlot: false,
    coastalOnly: true,
    maxCount: 10,
    powerDemand: 0.2,
  },
  radar: {
    type: 'radar',
    nameAr: 'محطة رادار وإنذار',
    descAr: 'تقلل ضباب الإسناد الاستخباراتي وتعزز الدفاع الجوي',
    buildCost: 1300,
    treasuryCostB: 1.3,
    usesSlot: false,
    coastalOnly: false,
    maxCount: 10,
    powerDemand: 0.7,
  },
  antiAir: {
    type: 'antiAir',
    nameAr: 'منظومة دفاع جوي ثابتة',
    descAr: 'تعزز قدرة الاعتراض الجوي وحماية المنشآت',
    buildCost: 1200,
    treasuryCostB: 1.1,
    usesSlot: false,
    coastalOnly: false,
    maxCount: 10,
    powerDemand: 0.5,
  },
  powerPlant: {
    type: 'powerPlant',
    nameAr: 'محطة طاقة كهربائية',
    descAr: 'ترفع كفاءة المصانع والرادارات؛ عرضة لهجمات تعطيل الشبكات السيبرانية',
    buildCost: 2400,
    treasuryCostB: 1.4,
    usesSlot: true,
    coastalOnly: false,
    maxCount: 30,
    powerDemand: 0,
  },
  fuelMunitionsSilo: {
    type: 'fuelMunitionsSilo',
    nameAr: 'مستودع وقود وذخائر',
    descAr: 'يوسّع سقف تخزين الموارد الاستراتيجية والصواريخ والمسيّرات',
    buildCost: 1200,
    treasuryCostB: 0.9,
    usesSlot: true,
    coastalOnly: false,
    maxCount: 20,
    powerDemand: 0.2,
  },
};

/** ISO-3 codes of landlocked nations (cannot build coastalOnly structures). */
const LANDLOCKED_COUNTRIES: ReadonlySet<string> = new Set([
  'AFG',
  'AND',
  'ARM',
  'AUT',
  'AZE',
  'BDI',
  'BFA',
  'BLR',
  'BOL',
  'BTN',
  'BWA',
  'CAF',
  'CHE',
  'CZE',
  'ETH',
  'HUN',
  'KAZ',
  'KGZ',
  'LAO',
  'LIE',
  'LSO',
  'LUX',
  'MDA',
  'MKD',
  'MLI',
  'MNG',
  'MWI',
  'NER',
  'NPL',
  'PRY',
  'RWA',
  'SMR',
  'SRB',
  'SSD',
  'SVK',
  'SWZ',
  'TCD',
  'TJK',
  'TKM',
  'UGA',
  'UZB',
  'VAT',
  'ZMB',
  'ZWE',
]);

export function isCoastalCountry(countryId: string): boolean {
  return !LANDLOCKED_COUNTRIES.has(countryId);
}

export function getBuildingCount(w: WorldState, c: number, type: BuildingType): number {
  if (!w.buildings || c < 0 || c >= w.n) return 0;
  const built = w.buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX[type]];
  // A pledged factory works for the other country until the contract ends.
  if (type !== 'civilianFactory' && type !== 'militaryFactory') return built;
  const fromTree = type === 'civilianFactory' ? treeValue(w, c, 'civilianFactories') : 0;
  return Math.max(0, built + pledgedFactories(w, c, type) + leasedFactories(w, c, type) + fromTree);
}

export function getCountryBuildingsRecord(w: WorldState, c: number): Record<BuildingType, number> {
  const out = {} as Record<BuildingType, number>;
  for (const t of BUILDING_TYPES) {
    out[t] = getBuildingCount(w, c, t);
  }
  return out;
}

export function getBuildingSlotsUsed(w: WorldState, c: number): number {
  if (!w.buildings || c < 0 || c >= w.n) return 0;
  let used = 0;
  const base = c * BUILDING_TYPE_COUNT;
  for (let i = 0; i < BUILDING_TYPE_COUNT; i++) {
    const t = BUILDING_TYPES[i];
    if (BUILDING_DEFS[t].usesSlot) {
      used += w.buildings[base + i];
    }
  }
  // Include queued slot-consuming items
  const q = w.buildQueue?.[c];
  if (q) {
    for (const item of q) {
      if (BUILDING_DEFS[item.type].usesSlot) used++;
    }
  }
  return used;
}

/** Expandable regional slot cap: base cap + bonus from infrastructure investment & railwayLevel. */
export function getEffectiveBuildingSlotsMax(w: WorldState, c: number): number {
  if (!w.buildingSlotsMax || c < 0 || c >= w.n) return 12;
  const base = w.buildingSlotsMax[c];
  const railwayBonus = getBuildingCount(w, c, 'railwayLevel') * 2;
  const infraBonus = Math.floor(Math.max(0, (w.infraInvestment?.[c] ?? 1.6) - 1.5) * 2);
  return base + railwayBonus + infraBonus;
}

/** Computes initial Year-2000 buildings and base slot cap for each country deterministically. */
export function initializeBuildingsForWorld(
  defs: readonly CountryMetadata[],
  industryLevel: Uint8Array,
): { buildings: Uint16Array; buildingSlotsMax: Uint16Array } {
  const n = defs.length;
  const buildings = new Uint16Array(n * BUILDING_TYPE_COUNT);
  const buildingSlotsMax = new Uint16Array(n);

  defs.forEach((d, c) => {
    const base = c * BUILDING_TYPE_COUNT;
    const coastal = isCoastalCountry(d.countryId);
    const ind = industryLevel[c] ?? 0;
    const gdpLog = Math.log10(Math.max(2, d.gdpBillions));
    const tierBonus = d.aiTier === 1 ? 3 : d.aiTier === 2 ? 1 : 0;

    const civ = Math.round(clamp(2 + gdpLog * 3.2 + tierBonus, 2, 26));
    const mil = Math.round(clamp(1 + ind * 2.5 + (d.milSpendPct / 3) + (d.aiTier === 1 ? 2 : 0), 1, 18));
    const dock = coastal ? Math.round(clamp(1 + (d.aiTier === 1 ? 2 : 0) + (ind >= 2 ? 2 : 0), 1, 10)) : 0;
    const refinery = d.energyBalance > 20 ? Math.round(clamp(2 + d.energyBalance / 30, 2, 6)) : d.gdpBillions > 200 ? 2 : 1;
    const extraction = Math.round(clamp(1 + (d.aiTier === 1 ? 2 : d.aiTier === 2 ? 1 : 0) + (ind >= 2 ? 1 : 0), 1, 8));
    const railway = Math.round(clamp(1 + ind + (d.aiTier === 1 ? 2 : d.aiTier === 2 ? 1 : 0), 1, 6));
    const supplyHub = Math.round(clamp(1 + (d.aiTier === 1 ? 2 : d.aiTier === 2 ? 1 : 0), 1, 5));
    const airbase = Math.round(clamp(1 + (d.aiTier === 1 ? 2 : d.aiTier === 2 ? 1 : 0), 1, 6));
    const navalBase = coastal ? Math.round(clamp(1 + (d.aiTier === 1 ? 2 : 0), 1, 5)) : 0;
    const landFort = d.aiTier === 1 ? 2 : 1;
    const coastalFort = coastal ? (d.aiTier === 1 ? 2 : 1) : 0;
    const radar = Math.round(clamp(1 + ind + (d.aiTier === 1 ? 1 : 0), 1, 5));
    const antiAir = Math.round(clamp(1 + ind + (d.milSpendPct > 4 ? 1 : 0), 1, 5));
    const powerDemand = civ * 1.0 + mil * 1.2 + dock * 1.1 + refinery * 0.9 + extraction * 0.8 + radar * 0.7;
    const powerPlant = Math.round(clamp(Math.ceil(powerDemand / 5.5), 1, 16));
    const silo = Math.round(clamp(1 + (d.aiTier === 1 ? 2 : d.aiTier === 2 ? 1 : 0), 1, 6));

    buildings[base + BUILDING_INDEX.civilianFactory] = civ;
    buildings[base + BUILDING_INDEX.militaryFactory] = mil;
    buildings[base + BUILDING_INDEX.navalDockyard] = dock;
    buildings[base + BUILDING_INDEX.refinery] = refinery;
    buildings[base + BUILDING_INDEX.extractionSite] = extraction;
    buildings[base + BUILDING_INDEX.railwayLevel] = railway;
    buildings[base + BUILDING_INDEX.supplyHub] = supplyHub;
    buildings[base + BUILDING_INDEX.airbase] = airbase;
    buildings[base + BUILDING_INDEX.navalBase] = navalBase;
    buildings[base + BUILDING_INDEX.landFort] = landFort;
    buildings[base + BUILDING_INDEX.coastalFort] = coastalFort;
    buildings[base + BUILDING_INDEX.radar] = radar;
    buildings[base + BUILDING_INDEX.antiAir] = antiAir;
    buildings[base + BUILDING_INDEX.powerPlant] = powerPlant;
    buildings[base + BUILDING_INDEX.fuelMunitionsSilo] = silo;

    const usedSlots = civ + mil + dock + refinery + extraction + powerPlant + silo;
    const spareSlots = d.aiTier === 1 ? 16 : d.aiTier === 2 ? 10 : 6;
    buildingSlotsMax[c] = usedSlots + spareSlots;
  });

  return { buildings, buildingSlotsMax };
}

/** Index and demand of every building type that draws power. */
const POWER_USERS = BUILDING_TYPES.map((type, i) => [i, BUILDING_DEFS[type].powerDemand] as const).filter(([, each]) => each > 0);

/**
 * Power grid efficiency (0.55 .. 1.15) driving factory & radar performance.
 * Vulnerable to active `GRID_DISRUPTION` cyber operations (mitigated by `techComms` company resilience).
 */
export function getPowerEfficiency(w: WorldState, c: number): number {
  if (!w.buildings || c < 0 || c >= w.n) return 1.0;
  const base = c * BUILDING_TYPE_COUNT;
  const plants = w.buildings[base + BUILDING_INDEX.powerPlant];
  let demand = treeValue(w, c, 'powerDemand');
  for (const [i, each] of POWER_USERS) demand += w.buildings[base + i] * each;
  demand *= 1 - researchValue(w, c, 'powerUse') / 100;
  const baseCapacity = Math.max(4, plants * 6.0) * researchMul(w, c, 'power') + treeValue(w, c, 'power');
  const gridDisrupted =
    w.shadowOps?.some((op) => op.active && op.targetIndex === c && op.type === 'GRID_DISRUPTION') ?? false;
  const disruptionPenalty = gridDisrupted ? 0.35 * (1 - getCompanyBonuses(w, c).cyberResilience) * (1 - researchValue(w, c, 'gridDamage') / 100) : 0;
  const effectiveCapacity = baseCapacity * (1 - disruptionPenalty);
  if (demand <= 0.1) return 1.05;
  const ratio = effectiveCapacity / demand;
  return Math.round(clamp(0.55 + ratio * 0.45, 0.55, 1.15) * 100) / 100;
}

/**
 * Border supply throughput multiplier (0.75 .. 1.45) driven by railwayLevel + supplyHub + constructionLogistics company.
 */
export function getSupplyThroughput(w: WorldState, c: number): number {
  if (!w.buildings || c < 0 || c >= w.n) return 1.0;
  const railway = getBuildingCount(w, c, 'railwayLevel');
  const hub = getBuildingCount(w, c, 'supplyHub');
  const compMul = getCompanyBonuses(w, c).supplyEfficiencyMul;
  const raw = (0.8 + railway * 0.045 + hub * 0.055) * compMul;
  return Math.round(clamp(raw, 0.75, 1.45) * 100) / 100;
}

/** Combat & intel modifiers derived from buildings (airbase, navalBase, landFort, coastalFort, radar, antiAir, silo). */
export function getBuildingCombatBonuses(w: WorldState, c: number): {
  airbaseBonus: number;
  navalBaseProjectionBonus: number;
  landFortDefenseBonus: number;
  coastalFortDefenseBonus: number;
  radarIntelBonus: number;
  antiAirInterceptBonus: number;
  siloStorageMul: number;
} {
  if (!w.buildings || c < 0 || c >= w.n) {
    return {
      airbaseBonus: 0,
      navalBaseProjectionBonus: 0,
      landFortDefenseBonus: 0,
      coastalFortDefenseBonus: 0,
      radarIntelBonus: 0,
      antiAirInterceptBonus: 0,
      siloStorageMul: 1,
    };
  }
  const pwr = getPowerEfficiency(w, c);
  const airbase = getBuildingCount(w, c, 'airbase');
  const navalBase = getBuildingCount(w, c, 'navalBase');
  const landFort = getBuildingCount(w, c, 'landFort');
  const coastalFort = getBuildingCount(w, c, 'coastalFort');
  const radar = getBuildingCount(w, c, 'radar');
  const antiAir = getBuildingCount(w, c, 'antiAir');
  const silo = getBuildingCount(w, c, 'fuelMunitionsSilo');

  return {
    airbaseBonus: clamp(airbase * 0.03, 0, 0.25),
    navalBaseProjectionBonus: clamp(navalBase * 0.04, 0, 0.25),
    landFortDefenseBonus: clamp(landFort * 0.04, 0, 0.35),
    coastalFortDefenseBonus: clamp(coastalFort * 0.05, 0, 0.35),
    radarIntelBonus: clamp(radar * 3.5 * pwr, 0, 32),
    antiAirInterceptBonus: clamp(antiAir * 0.06 + radar * 0.025 * pwr, 0, 0.55),
    siloStorageMul: 1 + clamp(silo * 0.12, 0, 1.8),
  };
}

/** Civilian factories that can work on one project at the same time; the others take the next ones. */
export const FACTORIES_PER_PROJECT = 5;
/** What a new civilian factory adds to yearly GDP, in USD billions. */
export const CIVILIAN_FACTORY_GDP_B = 0.5;

export interface QueueBuildingQuote {
  canQueue: boolean;
  treasuryCostB: number;
  buildCost: number;
  reasonAr?: string;
  /** Not known yet: the UI leaves it out of the list. */
  needsResearch?: boolean;
}

export function getQueueBuildingQuote(w: WorldState, c: number, type: BuildingType): QueueBuildingQuote {
  const def = BUILDING_DEFS[type];
  if (!def || c < 0 || c >= w.n) {
    return { canQueue: false, treasuryCostB: 0, buildCost: 0, reasonAr: 'منشأة غير صالحة' };
  }
  if (def.coastalOnly && !isCoastalCountry(w.ids[c])) {
    return {
      canQueue: false,
      treasuryCostB: def.treasuryCostB,
      buildCost: def.buildCost,
      reasonAr: 'هذه المنشأة تتطلب منفذاً ساحلياً',
    };
  }
  const locked = lockedByResearch(w, c, type);
  if (locked) return { canQueue: false, treasuryCostB: def.treasuryCostB, buildCost: def.buildCost, reasonAr: locked, needsResearch: true };
  const existing = getBuildingCount(w, c, type);
  const queuedSame = (w.buildQueue[c] ?? []).filter((q) => q.type === type).length;
  if (existing + queuedSame >= def.maxCount) {
    return {
      canQueue: false,
      treasuryCostB: def.treasuryCostB,
      buildCost: def.buildCost,
      reasonAr: `تم بلوغ الحد الأقصى (${def.maxCount}) لهذه المنشأة`,
    };
  }
  if (def.usesSlot) {
    const used = getBuildingSlotsUsed(w, c);
    const max = getEffectiveBuildingSlotsMax(w, c);
    if (used >= max) {
      return {
        canQueue: false,
        treasuryCostB: def.treasuryCostB,
        buildCost: def.buildCost,
        reasonAr: `لا توجد خانات بناء شاغرة (${used}/${max}) — طوّر البنية التحتية أو السكك`,
      };
    }
  }
  if ((w.buildQueue[c]?.length ?? 0) >= 8) {
    return {
      canQueue: false,
      treasuryCostB: def.treasuryCostB,
      buildCost: def.buildCost,
      reasonAr: 'طابور البناء ممتلئ (الحد الأقصى 8 مشاريع)',
    };
  }
  if (w.treasury[c] < def.treasuryCostB) {
    return {
      canQueue: false,
      treasuryCostB: def.treasuryCostB,
      buildCost: def.buildCost,
      reasonAr: `الرصيد النقدي غير كافٍ (المطلوب ${def.treasuryCostB} مليار $)`,
    };
  }
  return {
    canQueue: true,
    treasuryCostB: def.treasuryCostB,
    buildCost: def.buildCost,
  };
}

export interface QueueBuildingOptions {
  max?: boolean;
  toTop?: boolean;
}

/**
 * Player order: one project, or the maximum the quote allows, at the end or the front of the queue.
 * Returns the queued items; an empty list means the first one was refused.
 */
export function orderBuilding(
  w: WorldState,
  c: number,
  type: BuildingType,
  options: QueueBuildingOptions = {},
): BuildQueueItem[] {
  const added: BuildQueueItem[] = [];
  do {
    const item = queueBuilding(w, c, type);
    if (!item) break;
    added.push(item);
  } while (options.max);
  if (options.toTop && added.length > 0) {
    // The pushed items sit at the back; bring them forward. Older projects keep their progress.
    const q = w.buildQueue[c];
    q.unshift(...q.splice(q.length - added.length, added.length));
  }
  return added;
}

export function queueBuilding(w: WorldState, c: number, type: BuildingType): BuildQueueItem | null {
  const quote = getQueueBuildingQuote(w, c, type);
  if (!quote.canQueue) return null;

  w.treasury[c] = Math.round((w.treasury[c] - quote.treasuryCostB) * 100) / 100;
  const item: BuildQueueItem = {
    id: w.nextBuildItemId++,
    type,
    progress: 0,
    cost: quote.buildCost,
    treasuryPaid: quote.treasuryCostB,
    startedDay: w.day,
  };
  w.buildQueue[c].push(item);
  return item;
}

export function cancelBuilding(w: WorldState, c: number, itemId: number): boolean {
  if (c < 0 || c >= w.n) return false;
  const q = w.buildQueue[c];
  const idx = q.findIndex((item) => item.id === itemId);
  if (idx < 0) return false;
  const [removed] = q.splice(idx, 1);
  // Refund 70% of remaining unspent treasury cost
  const remFrac = clamp(1 - removed.progress / Math.max(1, removed.cost), 0, 1);
  const refund = Math.round(removed.treasuryPaid * remFrac * 0.7 * 100) / 100;
  w.treasury[c] = Math.round((w.treasury[c] + refund) * 100) / 100;
  return true;
}

/** Computes available Civilian Factories after subtracting factories allocated to active resource import contracts. */
export function getAvailableCivilianFactories(w: WorldState, c: number): number {
  const totalCiv = getBuildingCount(w, c, 'civilianFactory');
  let allocated = 0;
  if (w.resourceTrades) {
    for (const tr of w.resourceTrades) {
      if (tr.active && tr.importerIndex === c) {
        allocated += tr.civFactoriesAllocated;
      }
    }
  }
  return Math.max(1, totalCiv - allocated);
}

/** A project of the queue, by default the first one, is finished and stands. */
export function completeQueuedBuilding(w: WorldState, c: number, place = 0): void {
  const [head] = w.buildQueue[c].splice(place, 1);
  if (!head) return;
  const bIdx = c * BUILDING_TYPE_COUNT + BUILDING_INDEX[head.type];
  const def = BUILDING_DEFS[head.type];
  if (w.buildings[bIdx] < def.maxCount) {
    w.buildings[bIdx]++;
    if (head.type === 'civilianFactory') w.gdpBillions[c] += CIVILIAN_FACTORY_GDP_B;
  }
  w.stats.buildingsCompleted++;
  const id = emitEvent(w, 'building_completed', c, -1, [getCause(w, c, CAUSE_SLOT.gdp)], w.buildings[bIdx], def.nameAr);
  setCause(w, c, CAUSE_SLOT.gdp, id);
}

/** Daily deterministic construction tick powered by available Civilian Factories. */
export function dailyConstructionTick(w: WorldState): void {
  dailyZoneWorksTick(w);
  if (!w.buildQueue || !w.buildings) return;
  for (let c = 0; c < w.n; c++) {
    const q = w.buildQueue[c];
    if (!q || q.length === 0) continue;

    const availCiv = getAvailableCivilianFactories(w, c);
    const pwr = getPowerEfficiency(w, c);
    const compMul = getCompanyBonuses(w, c).buildSpeedMul;
    const warMul = 1 - clamp(w.warDamage[c], 0, 0.45) * 0.5;

    // Small penalty if steel/aluminum is in deficit
    let deficitSum = 0;
    if (w.resourceDeficit) {
      const rBase = c * STRATEGIC_RESOURCE_COUNT;
      deficitSum = w.resourceDeficit[rBase + 1] + w.resourceDeficit[rBase + 2];
    }
    const deficitMul = 1 - clamp(deficitSum / 80, 0, 0.35);
    const conscriptionMul = getConscriptionModifiers(w, c).factoryOutputMul;

    const workforceMul = 1 + treeValue(w, c, 'workforce') / 100;

    const perFactory = 10 * researchMul(w, c, 'buildSpeed') * workforceMul * pwr * compMul * warMul * deficitMul * conscriptionMul;
    let free = availCiv;

    // The first project takes its crew of factories, the next one the factories left, and so on.
    for (let i = 0; i < q.length && free > 0; ) {
      const crew = Math.min(free, FACTORIES_PER_PROJECT);
      free -= crew;
      const item = q[i];
      item.progress = Math.round((item.progress + crew * perFactory) * 100) / 100;
      if (item.progress >= item.cost) completeQueuedBuilding(w, c, i);
      else i++;
    }
  }
}

/** Bridges and military roads (P4.9c): built in one zone, helping attacks launched from its tiles. */
export const ZONE_WORK_DEFS: Record<ZoneWorkType, { costB: number; days: number; nameAr: string }> = {
  bridge: { costB: 1.5, days: 120, nameAr: 'جسر' },
  militaryRoad: { costB: 2, days: 150, nameAr: 'طريق عسكري' },
};

/** Whether an attack from the zone can meet the obstacle the work is for. */
export function zoneNeedsWork(zoneId: string, type: ZoneWorkType): boolean {
  return getZoneTiles(zoneId).some((from) =>
    from.neighbors.some((id) => {
      const to = getTile(id);
      if (!to || to.zoneId === zoneId) return false;
      return type === 'bridge' ? to.riverNeighbors.includes(from.id) : to.terrain === 'mountain';
    }),
  );
}

export function hasZoneWork(w: WorldState, zoneId: string, type: ZoneWorkType): boolean {
  return w.zoneWorks.some((z) => z.zoneId === zoneId && z.type === type && z.daysLeft === 0);
}

export function buildZoneWork(
  w: WorldState,
  c: number,
  zoneId: string,
  type: ZoneWorkType,
): { ok: true } | { ok: false; reasonAr: string } {
  const fail = (reasonAr: string) => ({ ok: false as const, reasonAr });
  if (!getStrategicZoneById(zoneId) || getZoneOwner(w, zoneId) !== c) return fail('المنطقة ليست تحت سيطرتك');
  if (w.zoneWorks.some((z) => z.zoneId === zoneId && z.type === type)) return fail('هذا المشروع قائم أو قيد البناء');
  const occupation = w.zoneOccupation[zoneId];
  if (occupation && occupation.originalOwnerIndex !== c && occupation.resistance >= FREE_BUILD_RESISTANCE) {
    return fail('المقاومة في هذه المنطقة تمنع البناء الآن');
  }
  if (!zoneNeedsWork(zoneId, type)) return fail('لا عائق أمام هذه المنطقة يخدمه المشروع');
  const def = ZONE_WORK_DEFS[type];
  const debtPct = clamp((def.costB / Math.max(10, w.gdpBillions[c])) * 100, 0.1, 8);
  if (w.treasury[c] < def.costB && w.debtToGdp[c] + debtPct > 285) return fail('الخزينة لا تكفي');
  const blocked = creditBlockReason(w, c, def.costB);
  if (blocked) return fail(blocked);
  spendTreasuryOrDebt(w, c, def.costB, debtPct);
  w.zoneWorks.push({ zoneId, type, builder: c, daysLeft: def.days });
  return { ok: true };
}

/** Work goes on only while the builder holds the zone. */
export function dailyZoneWorksTick(w: WorldState): void {
  for (const work of w.zoneWorks) {
    if (work.daysLeft > 0 && getZoneOwner(w, work.zoneId) === work.builder) work.daysLeft--;
  }
}
