/**
 * Pure Headless Division Designer, Training Queue & Special Forces Engine (Phase 3-A).
 * - Templates: up to 9 combat battalions (3x3 grid: infantry, armor, artillery,
 *   mountaineer, marine, paratrooper) + up to 4 support companies (radio, engineer, logistics, medical).
 * - Special Forces Cap: 6% of total army battalions (min floor of 2 battalions).
 * - Deterministic training queue consuming manpowerPool & equipmentStockpile.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { mayCross } from './access';
import { dailyTerrainPrepTick } from './terrainPrep';
import type { TankCalculatedStats } from '../data/profiles/extendedTypes';
import type { CountryMetadata } from '../data/types';
import { getTile } from '../data/tiles';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT, STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX } from './types';
import { divisionTileId, getTileOwner } from './theater';
import { isFriendly } from './fogOfWar';
import { emitEvent, getCause, setCause } from './causality';
import { addEquipment, getEquipmentCount } from './equipment';
import { divisionLimit } from './palestineState';
import { drawReplacements } from './manpower';
import { lockedByResearch } from './researchValues';
import {
  computeDivisionSupplyStatus,
  getCountryStrategicZones,
  getStrategicZoneById,
  getZoneOwner,
} from './theater';
import {
  CAUSE_SLOT,
  SPECIAL_FORCES_BATTALIONS,
  type BattalionType,
  type DivisionEquipmentCost,
  type DivisionStats,
  type DivisionTemplate,
  type DivisionTrainingOrder,
  type DivisionUnit,
  type StrategicZoneDef,
  type SupportCompanyType,
  type WorldState,
} from './types';
import { clamp, findWar, isAtWar } from './util';

export const MAX_BATTALIONS_PER_DIVISION = 9;
export const MAX_SUPPORT_COMPANIES = 4;
export const SPECIAL_FORCES_CAP_RATIO = 0.06;
export const SPECIAL_FORCES_MIN_BATTALIONS = 2;
export const AIRDROP_MIN_TRANSPORT_PLANES = 8;
export const AIRDROP_MIN_AIR_SUPERIORITY = 0.5;
export const AIRDROP_MAX_RANGE_KM = 1500;
export const AIRDROP_MIN_ORG_RATIO = 0.5;
/** A division left without a supply path for this many days in a row is destroyed. */
export const ENCIRCLEMENT_DESTROY_DAYS = 7;
/** Strength points a damaged division can regain per day. */
export const REINFORCE_STRENGTH_PER_DAY = 1;
/** Organization a standing division regains in a day. */
export const ORG_RECOVERY_PER_DAY = 1.5;
/** A division fully dug in recovers this much faster; one on the march keeps only a part. */
export const ENTRENCHED_RECOVERY_BONUS = 0.5;
export const MARCH_RECOVERY_SHARE = 0.25;
const FULL_ENTRENCH_DAYS = 15;

/** Organization a division recovers in a quiet day. */
export function orgRecoveryPerDay(div: Pick<DivisionUnit, 'targetZoneId' | 'entrenchDays'>): number {
  if (div.targetZoneId) return ORG_RECOVERY_PER_DAY * MARCH_RECOVERY_SHARE;
  return ORG_RECOVERY_PER_DAY * (1 + ENTRENCHED_RECOVERY_BONUS * Math.min(1, (div.entrenchDays ?? 0) / FULL_ENTRENCH_DAYS));
}

/** For this long after a retreat a division recovers at half the pace. */
export const AFTER_RETREAT_DAYS = 20;
const AFTER_RETREAT_SHARE = 0.5;

const retreatedLately = (w: WorldState, div: DivisionUnit): boolean => div.retreatedDay !== undefined && w.day - div.retreatedDay < AFTER_RETREAT_DAYS;

export const afterRetreat = (w: WorldState, div: DivisionUnit): number => (retreatedLately(w, div) ? AFTER_RETREAT_SHARE : 1);

/** Driven off its ground and followed: an enemy division stands beside it. It gets no rest and no replacements. */
export function isPursued(w: WorldState, div: DivisionUnit): boolean {
  if (!retreatedLately(w, div)) return false;
  const near = getTile(divisionTileId(div))?.neighbors ?? [];
  return w.wars.some((x) => {
    const enemy = x.attacker === div.countryIndex ? x.defender : x.defender === div.countryIndex ? x.attacker : -1;
    return enemy >= 0 && w.divisions[enemy].some((d) => near.includes(divisionTileId(d)));
  });
}

/** Share of a surrendered division's equipment that the winner can use. */
export const CAPTURED_GEAR_SHARE = 0.4;
/** Strength an encircled division loses in a day. */
export const ENCIRCLED_STRENGTH_LOSS = 3;
/** Supply of an encircled division (the lowest value the supply formula gives). */
export const ENCIRCLED_SUPPLY = 10;
/** Below this supply a division is cut off and loses organization every day. */
export const OUT_OF_SUPPLY_THRESHOLD = 30;
/** Larger than the 1.5 a standing division recovers per day, so a cut-off one keeps falling. */
export const OUT_OF_SUPPLY_ORG_LOSS_PER_DAY = 5;

export interface BattalionDef {
  type: BattalionType;
  nameAr: string;
  isSpecialForces: boolean;
  softAttack: number;
  hardAttack: number;
  defense: number;
  organization: number;
  speed: number;
  supplyUse: number;
  manpower: number;
  equipment: DivisionEquipmentCost;
  extraTrainingDays: number;
  terrainBonus: {
    mountain: number;
    amphibious: number;
    airdrop: number;
    urban: number;
  };
}

export const BATTALION_DEFS: Readonly<Record<BattalionType, BattalionDef>> = {
  infantry: {
    type: 'infantry',
    nameAr: 'كتيبة مشاة',
    isSpecialForces: false,
    softAttack: 12,
    hardAttack: 3,
    defense: 22,
    organization: 60,
    speed: 4.5,
    supplyUse: 0.7,
    manpower: 1000,
    equipment: { infantryGear: 100, armor: 0, artillery: 0, supportGear: 0 },
    extraTrainingDays: 5,
    terrainBonus: { mountain: 0, amphibious: 0, airdrop: 0, urban: 0.05 },
  },
  armor: {
    type: 'armor',
    nameAr: 'كتيبة مدرعات ودبابات',
    isSpecialForces: false,
    softAttack: 18,
    hardAttack: 24,
    defense: 24,
    organization: 30,
    speed: 8.5,
    supplyUse: 1.6,
    manpower: 600,
    equipment: { infantryGear: 30, armor: 40, artillery: 0, supportGear: 0 },
    extraTrainingDays: 8,
    terrainBonus: { mountain: -0.15, amphibious: -0.2, airdrop: 0, urban: -0.1 },
  },
  artillery: {
    type: 'artillery',
    nameAr: 'كتيبة مدفعية ميدانية',
    isSpecialForces: false,
    softAttack: 28,
    hardAttack: 6,
    defense: 10,
    organization: 15,
    speed: 4.0,
    supplyUse: 1.4,
    manpower: 550,
    equipment: { infantryGear: 25, armor: 0, artillery: 36, supportGear: 0 },
    extraTrainingDays: 6,
    terrainBonus: { mountain: 0, amphibious: 0, airdrop: 0, urban: 0.08 },
  },
  mountaineer: {
    type: 'mountaineer',
    nameAr: 'قوات خاصة جبلية',
    isSpecialForces: true,
    softAttack: 15,
    hardAttack: 4,
    defense: 26,
    organization: 72,
    speed: 4.8,
    supplyUse: 0.8,
    manpower: 1000,
    equipment: { infantryGear: 140, armor: 0, artillery: 0, supportGear: 15 },
    extraTrainingDays: 16,
    terrainBonus: { mountain: 0.35, amphibious: 0.05, airdrop: 0, urban: 0.1 },
  },
  marine: {
    type: 'marine',
    nameAr: 'مشاة بحرية (إنزال برمائي)',
    isSpecialForces: true,
    softAttack: 15,
    hardAttack: 4,
    defense: 24,
    organization: 72,
    speed: 4.6,
    supplyUse: 0.85,
    manpower: 1000,
    equipment: { infantryGear: 140, armor: 0, artillery: 0, supportGear: 20 },
    extraTrainingDays: 16,
    terrainBonus: { mountain: 0.05, amphibious: 0.4, airdrop: 0, urban: 0.1 },
  },
  paratrooper: {
    type: 'paratrooper',
    nameAr: 'مظليون (إنزال جوي)',
    isSpecialForces: true,
    softAttack: 14,
    hardAttack: 3,
    defense: 22,
    organization: 75,
    speed: 5.0,
    supplyUse: 0.75,
    manpower: 900,
    equipment: { infantryGear: 150, armor: 0, artillery: 0, supportGear: 25 },
    extraTrainingDays: 18,
    terrainBonus: { mountain: 0.1, amphibious: 0.05, airdrop: 0.45, urban: 0.15 },
  },
};

export interface SupportCompanyDef {
  type: SupportCompanyType;
  nameAr: string;
  attackMul: number;
  defenseMul: number;
  orgBonus: number;
  speedBonus: number;
  supplyMul: number;
  supplyAdd: number;
  manpower: number;
  supportGear: number;
  extraTrainingDays: number;
  urbanBonus: number;
  amphibiousBonus: number;
}

export const SUPPORT_COMPANY_DEFS: Readonly<Record<SupportCompanyType, SupportCompanyDef>> = {
  radio: {
    type: 'radio',
    nameAr: 'سرية اتصالات وإشارة',
    attackMul: 1.08,
    defenseMul: 1.03,
    orgBonus: 6,
    speedBonus: 0,
    supplyMul: 1.0,
    supplyAdd: 0.25,
    manpower: 150,
    supportGear: 20,
    extraTrainingDays: 4,
    urbanBonus: 0,
    amphibiousBonus: 0,
  },
  engineer: {
    type: 'engineer',
    nameAr: 'سرية هندسة عسكرية',
    attackMul: 1.02,
    defenseMul: 1.15,
    orgBonus: 3,
    speedBonus: 0,
    supplyMul: 1.0,
    supplyAdd: 0.25,
    manpower: 200,
    supportGear: 25,
    extraTrainingDays: 5,
    urbanBonus: 0.12,
    amphibiousBonus: 0.12,
  },
  logistics: {
    type: 'logistics',
    nameAr: 'سرية لوجستيات وإمداد',
    attackMul: 1.0,
    defenseMul: 1.0,
    orgBonus: 2,
    speedBonus: 0.5,
    supplyMul: 0.82,
    supplyAdd: 0.1,
    manpower: 180,
    supportGear: 25,
    extraTrainingDays: 4,
    urbanBonus: 0,
    amphibiousBonus: 0,
  },
  medical: {
    type: 'medical',
    nameAr: 'سرية طبية وإخلاء',
    attackMul: 1.0,
    defenseMul: 1.04,
    orgBonus: 8,
    speedBonus: 0,
    supplyMul: 1.0,
    supplyAdd: 0.2,
    manpower: 160,
    supportGear: 20,
    extraTrainingDays: 4,
    urbanBonus: 0,
    amphibiousBonus: 0,
  },
};

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Computes deterministic division stats from template + active TankDesign + industry tier. */
export function computeDivisionStats(
  template: DivisionTemplate,
  tankStats: TankCalculatedStats | null = null,
  industryLevel = 0,
): DivisionStats {
  const battalions = template.battalions.slice(0, MAX_BATTALIONS_PER_DIVISION);
  const supportSet = new Set(template.supportCompanies.slice(0, MAX_SUPPORT_COMPANIES));

  const techMul = 1 + clamp(industryLevel, 0, 3) * 0.06;
  const tankFireMul = tankStats ? clamp(0.85 + tankStats.firepower / 220, 0.9, 1.35) : 1.0;
  const tankDefMul = tankStats ? clamp(0.85 + tankStats.protection / 220, 0.9, 1.35) : 1.0;
  const tankSpeedMul = tankStats ? clamp(0.88 + tankStats.reliability / 260, 0.88, 1.25) : 1.0;

  let softAttack = 0;
  let hardAttack = 0;
  let defense = 0;
  let orgSum = 0;
  let minSpeed = Infinity;
  let supplyUse = 0;
  let manpowerCost = 0;
  let trainingDays = 20;
  let sfCount = 0;
  let mountainSum = 0;
  let amphibiousSum = 0;
  let airdropSum = 0;
  let urbanSum = 0;

  const equipmentCost: DivisionEquipmentCost = {
    infantryGear: 0,
    armor: 0,
    artillery: 0,
    supportGear: 0,
  };

  for (const bType of battalions) {
    const def = BATTALION_DEFS[bType];
    if (!def) continue;
    const isArmor = bType === 'armor';
    softAttack += def.softAttack * techMul * (isArmor ? tankFireMul : 1);
    hardAttack += def.hardAttack * techMul * (isArmor ? tankFireMul : 1);
    defense += def.defense * techMul * (isArmor ? tankDefMul : 1);
    orgSum += def.organization;
    const bSpeed = isArmor ? def.speed * tankSpeedMul : def.speed;
    if (bSpeed < minSpeed) minSpeed = bSpeed;
    supplyUse += def.supplyUse;
    manpowerCost += def.manpower;
    trainingDays += def.extraTrainingDays;
    if (def.isSpecialForces) sfCount++;

    equipmentCost.infantryGear += def.equipment.infantryGear;
    equipmentCost.armor += def.equipment.armor;
    equipmentCost.artillery += def.equipment.artillery;
    equipmentCost.supportGear += def.equipment.supportGear;

    mountainSum += def.terrainBonus.mountain;
    amphibiousSum += def.terrainBonus.amphibious;
    airdropSum += def.terrainBonus.airdrop;
    urbanSum += def.terrainBonus.urban;
  }

  const count = Math.max(1, battalions.length);
  let attackMul = 1;
  let defenseMul = 1;
  let orgBonus = 0;
  let speedBonus = 0;
  let supplyMul = 1;
  let extraUrban = 0;
  let extraAmphibious = 0;

  for (const sType of supportSet) {
    const sDef = SUPPORT_COMPANY_DEFS[sType];
    if (!sDef) continue;
    attackMul *= sDef.attackMul;
    defenseMul *= sDef.defenseMul;
    orgBonus += sDef.orgBonus;
    speedBonus += sDef.speedBonus;
    supplyMul *= sDef.supplyMul;
    supplyUse += sDef.supplyAdd;
    manpowerCost += sDef.manpower;
    equipmentCost.supportGear += sDef.supportGear;
    trainingDays += sDef.extraTrainingDays;
    extraUrban += sDef.urbanBonus;
    extraAmphibious += sDef.amphibiousBonus;
  }

  return {
    softAttack: r1(softAttack * attackMul),
    hardAttack: r1(hardAttack * attackMul),
    defense: r1(defense * defenseMul),
    organization: r1(orgSum / count + orgBonus),
    speed: r1((Number.isFinite(minSpeed) ? minSpeed : 4.0) + speedBonus),
    supplyUse: r2(supplyUse * supplyMul),
    manpowerCost: Math.round(manpowerCost),
    equipmentCost,
    trainingDays: Math.round(trainingDays),
    specialForcesBattalions: sfCount,
    totalBattalions: battalions.length,
    terrainBonus: {
      mountain: r2(mountainSum / count),
      amphibious: r2(amphibiousSum / count + extraAmphibious),
      airdrop: r2(airdropSum / count),
      urban: r2(urbanSum / count + extraUrban),
    },
  };
}

/** Organization loss an attacker is spared per unit of armor share (breakthrough). */
export const ARMOR_BREAKTHROUGH = 0.6;

/** Share of a division's battalions that are armor, read back from its armor equipment. */
export function getArmorShare(stats: Pick<DivisionStats, 'equipmentCost' | 'totalBattalions'>): number {
  if (stats.totalBattalions <= 0) return 0;
  const armorBattalions = stats.equipmentCost.armor / BATTALION_DEFS.armor.equipment.armor;
  return clamp(armorBattalions / stats.totalBattalions, 0, 1);
}

export function createDefaultDivisionTemplates(): DivisionTemplate[] {
  return [
    {
      id: 'infantry_div',
      nameAr: 'فرقة مشاة قياسية',
      battalions: ['infantry', 'infantry', 'infantry', 'infantry', 'infantry', 'artillery'],
      supportCompanies: ['radio', 'engineer'],
    },
    {
      id: 'armored_bde',
      nameAr: 'لواء مدرع هجومي',
      battalions: ['armor', 'armor', 'armor', 'infantry', 'infantry', 'artillery'],
      supportCompanies: ['radio', 'logistics'],
    },
    {
      id: 'specops_bn',
      nameAr: 'كتيبة قوات خاصة',
      battalions: ['mountaineer', 'paratrooper'],
      supportCompanies: ['radio', 'medical'],
    },
  ];
}

/** Computes current Special Forces battalion usage and strict cap (6% of total army battalions, min floor 2). */
export function getSpecialForcesStatus(
  w: WorldState,
  c: number,
): { used: number; cap: number; totalArmyBattalions: number } {
  if (c < 0 || c >= w.n) return { used: 0, cap: SPECIAL_FORCES_MIN_BATTALIONS, totalArmyBattalions: 0 };
  let totalArmyBattalions = 0;
  let used = 0;

  const divs = w.divisions?.[c] ?? [];
  for (const d of divs) {
    if (d.isMercenary) continue;
    totalArmyBattalions += d.stats.totalBattalions;
    used += d.stats.specialForcesBattalions;
  }

  const queue = w.divisionTrainingQueue?.[c] ?? [];
  const templates = w.divisionTemplates?.[c] ?? [];
  for (const order of queue) {
    const tpl = templates.find((t) => t.id === order.templateId);
    if (!tpl) continue;
    totalArmyBattalions += tpl.battalions.length;
    for (const b of tpl.battalions) {
      if (SPECIAL_FORCES_BATTALIONS.has(b)) used++;
    }
  }

  const cap = Math.max(SPECIAL_FORCES_MIN_BATTALIONS, Math.floor(totalArmyBattalions * SPECIAL_FORCES_CAP_RATIO));
  return { used, cap, totalArmyBattalions };
}

/** Table B of docs/data/FORCES_2000.md: standing divisions on 1 January 2000. */
export const STANDING_DIVISIONS_2000: Readonly<
  Record<string, { armoured: number; infantry: number; strengthPct: number; experience?: number }>
> = {
  USA: { armoured: 6, infantry: 7, strengthPct: 95 },
  RUS: { armoured: 5, infantry: 23, strengthPct: 60 },
  CHN: { armoured: 5, infantry: 23, strengthPct: 75 },
  SAU: { armoured: 2, infantry: 4, strengthPct: 85 },
  ARE: { armoured: 1, infantry: 2, strengthPct: 85 },
  EGY: { armoured: 4, infantry: 8, strengthPct: 80 },
  TUR: { armoured: 6, infantry: 12, strengthPct: 85 },
  IRN: { armoured: 4, infantry: 13, strengthPct: 75 },
  IRQ: { armoured: 6, infantry: 17, strengthPct: 60 },
  // Three active divisions and the reserves it can call up within days, trained in many wars.
  ISR: { armoured: 9, infantry: 6, strengthPct: 90, experience: 45 },
  // Neighbours of Israel and Saudi Arabia: large armies on paper, short of men and parts.
  SYR: { armoured: 5, infantry: 6, strengthPct: 55 },
  JOR: { armoured: 1, infantry: 3, strengthPct: 85 },
  LBN: { armoured: 0, infantry: 3, strengthPct: 50 },
  YEM: { armoured: 1, infantry: 4, strengthPct: 50 },
  KWT: { armoured: 1, infantry: 1, strengthPct: 80 },
  OMN: { armoured: 0, infantry: 2, strengthPct: 85 },
  QAT: { armoured: 0, infantry: 1, strengthPct: 80 },
  BHR: { armoured: 0, infantry: 1, strengthPct: 65 },
  // The other large armies of the time.
  IND: { armoured: 4, infantry: 22, strengthPct: 75 },
  PAK: { armoured: 3, infantry: 14, strengthPct: 80 },
  PRK: { armoured: 4, infantry: 20, strengthPct: 50 },
  KOR: { armoured: 4, infantry: 14, strengthPct: 85 },
  JPN: { armoured: 1, infantry: 8, strengthPct: 90 },
  DEU: { armoured: 4, infantry: 3, strengthPct: 90 },
  FRA: { armoured: 3, infantry: 4, strengthPct: 90 },
  GBR: { armoured: 2, infantry: 4, strengthPct: 95 },
  ESP: { armoured: 1, infantry: 4, strengthPct: 85 },
  ITA: { armoured: 1, infantry: 5, strengthPct: 85 },
  UKR: { armoured: 3, infantry: 8, strengthPct: 50 },
  POL: { armoured: 2, infantry: 4, strengthPct: 70 },
  GRC: { armoured: 2, infantry: 5, strengthPct: 80 },
  TWN: { armoured: 1, infantry: 7, strengthPct: 85 },
  VNM: { armoured: 1, infantry: 12, strengthPct: 50 },
  BRA: { armoured: 1, infantry: 6, strengthPct: 75 },
  ETH: { armoured: 1, infantry: 9, strengthPct: 50 },
  ERI: { armoured: 0, infantry: 5, strengthPct: 60 },
  DZA: { armoured: 1, infantry: 4, strengthPct: 65 },
  MAR: { armoured: 1, infantry: 4, strengthPct: 70 },
  LBY: { armoured: 2, infantry: 2, strengthPct: 45 },
  SDN: { armoured: 0, infantry: 5, strengthPct: 50 },
};

/** Initializes default templates and realistic Year-2000 standing divisions for every nation. */
export function initializeDivisionsForWorld(
  defs: readonly CountryMetadata[],
  industryLevel: Uint8Array,
  customTankStats: (TankCalculatedStats | null)[],
  manpowerPool: Float64Array,
  manpowerUsed: Float64Array,
): {
  divisionTemplates: DivisionTemplate[][];
  divisions: DivisionUnit[][];
  divisionTrainingQueue: DivisionTrainingOrder[][];
  nextDivisionId: number;
} {
  const n = defs.length;
  const divisionTemplates: DivisionTemplate[][] = [];
  const divisions: DivisionUnit[][] = [];
  const divisionTrainingQueue: DivisionTrainingOrder[][] = Array.from({ length: n }, () => []);
  let nextDivisionId = 1;

  for (let c = 0; c < n; c++) {
    const templates = createDefaultDivisionTemplates();
    divisionTemplates.push(templates);
    const countryDivs: DivisionUnit[] = [];

    const infStats = computeDivisionStats(templates[0], customTankStats[c], industryLevel[c]);
    const armStats = computeDivisionStats(templates[1], customTankStats[c], industryLevel[c]);

    const d = defs[c];
    const table = STANDING_DIVISIONS_2000[d.countryId];
    const infCount = table?.infantry ?? (d.aiTier === 1 ? 4 : d.aiTier === 2 ? 2 : 1);
    const armCount = table?.armoured ?? (d.aiTier === 1 ? 2 : d.aiTier === 2 ? 1 : 0);
    const strength = table?.strengthPct ?? 100;

    for (let i = 0; i < infCount; i++) {
      countryDivs.push({
        id: nextDivisionId++,
        countryIndex: c,
        templateId: templates[0].id,
        nameAr: `فرقة المشاة ${i + 1}`,
        generalId: null,
        strength,
        organization: infStats.organization,
        experience: table?.experience ?? (d.aiTier === 1 ? 20 : 10),
        stats: { ...infStats, equipmentCost: { ...infStats.equipmentCost }, terrainBonus: { ...infStats.terrainBonus } },
        createdDay: 0,
        zoneId: `${d.countryId}_capital`,
        targetZoneId: null,
        moveProgress: 0,
        moveSeaZoneId: null,
        supplyStatus: 100,
      });
      manpowerUsed[c] += infStats.manpowerCost;
    }

    for (let i = 0; i < armCount; i++) {
      countryDivs.push({
        id: nextDivisionId++,
        countryIndex: c,
        templateId: templates[1].id,
        nameAr: `اللواء المدرع ${i + 1}`,
        generalId: null,
        strength,
        organization: armStats.organization,
        experience: d.aiTier === 1 ? 25 : 12,
        stats: { ...armStats, equipmentCost: { ...armStats.equipmentCost }, terrainBonus: { ...armStats.terrainBonus } },
        createdDay: 0,
        zoneId: `${d.countryId}_capital`,
        targetZoneId: null,
        moveProgress: 0,
        moveSeaZoneId: null,
        supplyStatus: 100,
      });
      manpowerUsed[c] += armStats.manpowerCost;
    }

    // Reserve standing division manpower from initial pool (keeping at least 50% of pool available on Day 0)
    const deducted = Math.min(manpowerUsed[c], Math.floor(manpowerPool[c] * 0.5));
    manpowerPool[c] = Math.max(0, manpowerPool[c] - deducted);
    divisions.push(countryDivs);
  }

  return { divisionTemplates, divisions, divisionTrainingQueue, nextDivisionId };
}

export interface SaveTemplateQuote {
  canSave: boolean;
  stats: DivisionStats | null;
  code?: string;
  reasonAr?: string;
}

/** Validates whether a division template can be saved (6% SF cap, manpower & equipment availability). */
export function getSaveDivisionTemplateQuote(
  w: WorldState,
  c: number,
  raw: DivisionTemplate,
): SaveTemplateQuote {
  if (c < 0 || c >= w.n || !raw || !raw.id || !raw.id.trim()) {
    return { canSave: false, stats: null, code: 'TEMPLATE_INVALID', reasonAr: 'بيانات قالب الفرقة غير صالحة' };
  }
  const battalions = raw.battalions.filter((b) => Boolean(BATTALION_DEFS[b])).slice(0, MAX_BATTALIONS_PER_DIVISION);
  if (battalions.length === 0) {
    return {
      canSave: false,
      stats: null,
      code: 'TEMPLATE_EMPTY',
      reasonAr: 'أضف كتيبة قتالية واحدة على الأقل قبل الحفظ',
    };
  }

  const uniqueSupport: SupportCompanyType[] = [];
  for (const s of raw.supportCompanies ?? []) {
    if (SUPPORT_COMPANY_DEFS[s] && !uniqueSupport.includes(s) && uniqueSupport.length < MAX_SUPPORT_COMPANIES) {
      uniqueSupport.push(s);
    }
  }

  const cleanId = raw.id.trim().slice(0, 48);
  const list = w.divisionTemplates[c] ?? [];
  const before = list.find((t) => t.id === cleanId);
  // A company the template already has stays, researched or not.
  for (const s of uniqueSupport) {
    const locked = before?.supportCompanies.includes(s) ? null : lockedByResearch(w, c, s);
    if (locked) return { canSave: false, stats: null, code: 'TEMPLATE_NOT_RESEARCHED', reasonAr: `${SUPPORT_COMPANY_DEFS[s].nameAr}: ${locked}` };
  }
  const isNew = !before;
  if (isNew && list.length >= 12) {
    return {
      canSave: false,
      stats: null,
      code: 'TEMPLATE_LIMIT_REACHED',
      reasonAr: 'تم بلوغ الحد الأقصى لقوالب الفرق (12 قالباً)',
    };
  }

  const clean: DivisionTemplate = {
    id: cleanId,
    nameAr: (raw.nameAr || 'فرقة مخصصة').trim().slice(0, 64),
    battalions,
    supportCompanies: uniqueSupport,
  };
  const stats = computeDivisionStats(clean, w.customTankStats[c], w.industryLevel[c]);

  if (stats.specialForcesBattalions > 0) {
    const sf = getSpecialForcesStatus(w, c);
    if (sf.used + stats.specialForcesBattalions > sf.cap) {
      return {
        canSave: false,
        stats,
        code: 'TEMPLATE_SF_CAP_EXCEEDED',
        reasonAr: `تجاوز سقف القوات الخاصة (${sf.used + stats.specialForcesBattalions}/${sf.cap} كتيبة — الحد الأقصى 6% من الجيش)`,
      };
    }
  }

  if (w.manpowerPool[c] < stats.manpowerCost) {
    return {
      canSave: false,
      stats,
      code: 'TEMPLATE_INSUFFICIENT_MANPOWER',
      reasonAr: `القوى البشرية غير كافية لحفظ القالب (المطلوب ${stats.manpowerCost.toLocaleString('en-US')})`,
    };
  }

  const eq = stats.equipmentCost;
  if (getEquipmentCount(w, c, 'infantryGear') < eq.infantryGear) {
    return {
      canSave: false,
      stats,
      code: 'TEMPLATE_INSUFFICIENT_EQUIPMENT',
      reasonAr: `نقص في عتاد المشاة لحفظ القالب (المطلوب ${eq.infantryGear})`,
    };
  }
  if (getEquipmentCount(w, c, 'armor') < eq.armor) {
    return {
      canSave: false,
      stats,
      code: 'TEMPLATE_INSUFFICIENT_EQUIPMENT',
      reasonAr: `نقص في الدبابات والمدرعات لحفظ القالب (المطلوب ${eq.armor})`,
    };
  }
  if (getEquipmentCount(w, c, 'artillery') < eq.artillery) {
    return {
      canSave: false,
      stats,
      code: 'TEMPLATE_INSUFFICIENT_EQUIPMENT',
      reasonAr: `نقص في المدفعية لحفظ القالب (المطلوب ${eq.artillery})`,
    };
  }
  if (getEquipmentCount(w, c, 'supportGear') < eq.supportGear) {
    return {
      canSave: false,
      stats,
      code: 'TEMPLATE_INSUFFICIENT_EQUIPMENT',
      reasonAr: `نقص في معدات الإسناد لحفظ القالب (المطلوب ${eq.supportGear})`,
    };
  }

  return { canSave: true, stats };
}

/**
 * Creates or updates a division template (up to 9 battalions, up to 4 unique support companies).
 * Editing a template only affects divisions created afterwards; existing divisions keep their stats.
 * Enforces the 6% Special Forces cap as well as manpower and equipment availability on save.
 */
export function saveDivisionTemplate(w: WorldState, c: number, raw: DivisionTemplate): DivisionTemplate | null {
  if (c < 0 || c >= w.n) return null;
  const quote = getSaveDivisionTemplateQuote(w, c, raw);
  if (!quote.canSave) {
    w.lastCommandError = {
      code: quote.code ?? 'TEMPLATE_SAVE_REJECTED',
      messageAr: quote.reasonAr ?? 'تعذر حفظ قالب الفرقة',
      day: w.day,
      countryIndex: c,
    };
    return null;
  }

  const battalions = raw.battalions.filter((b) => Boolean(BATTALION_DEFS[b])).slice(0, MAX_BATTALIONS_PER_DIVISION);
  const uniqueSupport: SupportCompanyType[] = [];
  for (const s of raw.supportCompanies ?? []) {
    if (SUPPORT_COMPANY_DEFS[s] && !uniqueSupport.includes(s) && uniqueSupport.length < MAX_SUPPORT_COMPANIES) {
      uniqueSupport.push(s);
    }
  }

  const clean: DivisionTemplate = {
    id: raw.id.trim().slice(0, 48),
    nameAr: (raw.nameAr || 'فرقة مخصصة').trim().slice(0, 64),
    battalions,
    supportCompanies: uniqueSupport,
  };

  const list = w.divisionTemplates[c];
  const idx = list.findIndex((t) => t.id === clean.id);
  if (idx >= 0) {
    list[idx] = clean;
  } else {
    list.push(clean);
  }

  return clean;
}

export interface TrainDivisionQuote {
  canTrain: boolean;
  stats: DivisionStats | null;
  reasonAr?: string;
}

export function getTrainDivisionQuote(w: WorldState, c: number, templateId: string): TrainDivisionQuote {
  if (c < 0 || c >= w.n) return { canTrain: false, stats: null, reasonAr: 'دولة غير صالحة' };
  const tpl = w.divisionTemplates[c]?.find((t) => t.id === templateId);
  if (!tpl) return { canTrain: false, stats: null, reasonAr: 'قالب الفرقة غير موجود' };

  const stats = computeDivisionStats(tpl, w.customTankStats[c], w.industryLevel[c]);

  const limit = divisionLimit(w, c);
  if (w.divisions[c].length + w.divisionTrainingQueue[c].length >= limit) {
    return { canTrain: false, stats, reasonAr: `الاحتلال يسمح بقوات أمن فقط (الحد الآن ${limit}). قرارات الأمن ترفع الحد` };
  }

  if ((w.divisionTrainingQueue[c]?.length ?? 0) >= 8) {
    return { canTrain: false, stats, reasonAr: 'طابور التدريب ممتلئ (الحد الأقصى 8 فرق)' };
  }

  // Enforce Special Forces cap strictly
  if (stats.specialForcesBattalions > 0) {
    const sf = getSpecialForcesStatus(w, c);
    if (sf.used + stats.specialForcesBattalions > sf.cap) {
      return {
        canTrain: false,
        stats,
        reasonAr: `تجاوز سقف القوات الخاصة (${sf.used + stats.specialForcesBattalions}/${sf.cap} كتيبة)`,
      };
    }
  }

  if (w.manpowerPool[c] < stats.manpowerCost) {
    return {
      canTrain: false,
      stats,
      reasonAr: `القوى البشرية غير كافية (المطلوب ${stats.manpowerCost.toLocaleString('en-US')})`,
    };
  }

  const eq = stats.equipmentCost;
  if (getEquipmentCount(w, c, 'infantryGear') < eq.infantryGear) {
    return { canTrain: false, stats, reasonAr: `نقص في عتاد المشاة (المطلوب ${eq.infantryGear})` };
  }
  if (getEquipmentCount(w, c, 'armor') < eq.armor) {
    return { canTrain: false, stats, reasonAr: `نقص في الدبابات والمدرعات (المطلوب ${eq.armor})` };
  }
  if (getEquipmentCount(w, c, 'artillery') < eq.artillery) {
    return { canTrain: false, stats, reasonAr: `نقص في المدفعية (المطلوب ${eq.artillery})` };
  }
  if (getEquipmentCount(w, c, 'supportGear') < eq.supportGear) {
    return { canTrain: false, stats, reasonAr: `نقص في معدات الإسناد (المطلوب ${eq.supportGear})` };
  }

  return { canTrain: true, stats };
}

/** Queues a new division for training, consuming manpowerPool and equipmentStockpile immediately. */
export function queueDivisionTraining(
  w: WorldState,
  c: number,
  templateId: string,
  customNameAr?: string,
): DivisionTrainingOrder | null {
  const quote = getTrainDivisionQuote(w, c, templateId);
  if (!quote.canTrain || !quote.stats) {
    if (c >= 0 && c < w.n && quote.reasonAr) {
      w.lastCommandError = {
        code: 'DIVISION_TRAIN_REJECTED',
        messageAr: quote.reasonAr,
        day: w.day,
        countryIndex: c,
      };
    }
    return null;
  }

  const tpl = w.divisionTemplates[c].find((t) => t.id === templateId)!;
  const stats = quote.stats;
  const eq = stats.equipmentCost;

  w.manpowerPool[c] = Math.max(0, w.manpowerPool[c] - stats.manpowerCost);
  w.manpowerUsed[c] += stats.manpowerCost;
  addEquipment(w, c, 'infantryGear', -eq.infantryGear);
  addEquipment(w, c, 'armor', -eq.armor);
  addEquipment(w, c, 'artillery', -eq.artillery);
  addEquipment(w, c, 'supportGear', -eq.supportGear);

  const order: DivisionTrainingOrder = {
    id: w.nextTrainingOrderId++,
    countryIndex: c,
    templateId,
    nameAr: (customNameAr || `${tpl.nameAr} #${w.divisions[c].length + w.divisionTrainingQueue[c].length + 1}`).slice(
      0,
      64,
    ),
    daysDone: 0,
    totalDays: stats.trainingDays,
    manpowerCommitted: stats.manpowerCost,
    equipmentCommitted: { ...eq },
    startedDay: w.day,
    template: structuredClone(tpl),
  };
  w.divisionTrainingQueue[c].push(order);
  return order;
}

/** Cancels a queued training order, refunding manpower and 80% of committed equipment. */
export function cancelDivisionTraining(w: WorldState, c: number, orderId: number): boolean {
  if (c < 0 || c >= w.n) return false;
  const q = w.divisionTrainingQueue[c];
  const idx = q.findIndex((o) => o.id === orderId);
  if (idx < 0) return false;

  const [removed] = q.splice(idx, 1);
  w.manpowerPool[c] += removed.manpowerCommitted;
  w.manpowerUsed[c] = Math.max(0, w.manpowerUsed[c] - removed.manpowerCommitted);
  addEquipment(w, c, 'infantryGear', Math.floor(removed.equipmentCommitted.infantryGear * 0.8));
  addEquipment(w, c, 'armor', Math.floor(removed.equipmentCommitted.armor * 0.8));
  addEquipment(w, c, 'artillery', Math.floor(removed.equipmentCommitted.artillery * 0.8));
  addEquipment(w, c, 'supportGear', Math.floor(removed.equipmentCommitted.supportGear * 0.8));
  return true;
}

/** Disbands an active division, unassigning it from any general and returning partial manpower & equipment. */
export function disbandDivision(w: WorldState, c: number, divisionId: number): boolean {
  if (c < 0 || c >= w.n) return false;
  const list = w.divisions[c];
  const idx = list.findIndex((d) => d.id === divisionId);
  if (idx < 0) return false;

  const [removed] = list.splice(idx, 1);
  if (removed.generalId !== null && w.generals?.[c]) {
    const gen = w.generals[c].find((g) => g.id === removed.generalId);
    if (gen) {
      gen.assignedDivisionIds = gen.assignedDivisionIds.filter((id) => id !== divisionId);
    }
  }

  if (removed.isMercenary) {
    if (removed.mercenaryContractId !== undefined && w.mercenaryContracts) {
      const contract = w.mercenaryContracts.find((mc) => mc.id === removed.mercenaryContractId);
      if (contract) contract.active = false;
    }
    return true;
  }

  const returnManpower = Math.floor(removed.stats.manpowerCost * 0.7);
  w.manpowerPool[c] += returnManpower;
  w.manpowerUsed[c] = Math.max(0, w.manpowerUsed[c] - removed.stats.manpowerCost);
  addEquipment(w, c, 'infantryGear', Math.floor(removed.stats.equipmentCost.infantryGear * 0.5));
  addEquipment(w, c, 'armor', Math.floor(removed.stats.equipmentCost.armor * 0.5));
  addEquipment(w, c, 'artillery', Math.floor(removed.stats.equipmentCost.artillery * 0.5));
  addEquipment(w, c, 'supportGear', Math.floor(removed.stats.equipmentCost.supportGear * 0.5));
  return true;
}

/**
 * True when the ground a division stands on is a pocket: friendly tiles that touch an enemy and hold no
 * supply source (the city of a capital or of a port, its own or an ally's).
 */
export function isDivisionEncircled(w: WorldState, c: number, div: Pick<DivisionUnit, 'zoneId' | 'tileId'>): boolean {
  const start = div.tileId ?? div.zoneId;
  const seen = new Set<string>([start]);
  const open = [start];
  let touchesEnemy = false;
  while (open.length > 0) {
    const tile = getTile(open.pop()!);
    if (!tile) continue;
    const owner = getTileOwner(w, tile.id);
    if (mayCross(w, c, owner) && tile.id === tile.zoneId) {
      if (getStrategicZoneById(tile.zoneId)?.hasPort || getCountryStrategicZones(owner)[0]?.id === tile.zoneId) return false;
    }
    for (const next of tile.neighbors) {
      const nextOwner = getTileOwner(w, next);
      if (mayCross(w, c, nextOwner)) {
        if (!seen.has(next)) {
          seen.add(next);
          open.push(next);
        }
      } else if (nextOwner >= 0 && findWar(w, c, nextOwner)) touchesEnemy = true;
    }
  }
  return touchesEnemy;
}

/** The enemy that closed the pocket: the one holding most of the zones around it. */
function captorOf(w: WorldState, c: number, div: DivisionUnit): number {
  const held = new Map<number, number>();
  for (const n of getTile(divisionTileId(div))?.neighbors ?? []) {
    const owner = getTileOwner(w, n);
    if (owner !== c && findWar(w, c, owner)) held.set(owner, (held.get(owner) ?? 0) + 1);
  }
  return [...held].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? -1;
}

/** Books a lost division in its war and hands part of its equipment to the winner. */
function bookLostDivision(w: WorldState, c: number, div: DivisionUnit, captor: number): void {
  const war = captor >= 0 ? findWar(w, c, captor) : undefined;
  if (!war) return;
  const empty = () => ({ men: 0, infantryGear: 0, armor: 0, artillery: 0, supportGear: 0 });
  war.casualties ??= {};
  const lost = (war.casualties[c] ??= empty());
  const won = (war.casualties[captor] ??= empty());
  lost.divisions = (lost.divisions ?? 0) + 1;
  if (div.isMercenary) return;
  for (const t of GEAR_TYPES) {
    const pieces = Math.round((div.stats.equipmentCost[t] * div.strength) / 100);
    const taken = Math.floor(pieces * CAPTURED_GEAR_SHARE);
    lost[t] += pieces;
    won.captured = (won.captured ?? 0) + taken;
    addEquipment(w, captor, t, taken);
  }
}

/** Removes a lost division: nothing returns to its own nation; a captor takes part of its equipment. */
function destroyDivision(w: WorldState, c: number, index: number, verb = 'تدمير', captor = -1): void {
  const [removed] = w.divisions[c].splice(index, 1);
  bookLostDivision(w, c, removed, captor);
  const general = w.generals?.[c]?.find((g) => g.id === removed.generalId);
  if (general) general.assignedDivisionIds = general.assignedDivisionIds.filter((id) => id !== removed.id);
  if (removed.isMercenary) {
    const contract = w.mercenaryContracts?.find((mc) => mc.id === removed.mercenaryContractId);
    if (contract) contract.active = false;
  } else {
    w.manpowerUsed[c] = Math.max(0, w.manpowerUsed[c] - removed.stats.manpowerCost);
  }
  const id = emitEvent(
    w,
    'battle_resolved',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    0,
    `${verb} ${removed.nameAr}`,
  );
  setCause(w, c, CAUSE_SLOT.war, id);
}

/** An encircled division that can no longer fight surrenders and is lost. */
export function surrenderDivision(w: WorldState, c: number, divisionId: number, captor = -1): void {
  const index = w.divisions[c]?.findIndex((d) => d.id === divisionId) ?? -1;
  if (index >= 0) destroyDivision(w, c, index, 'استسلام', captor);
}

const GEAR_TYPES = ['infantryGear', 'armor', 'artillery', 'supportGear'] as const;

/** Most strength a division at the front gets from the new weapons of a week. */
const NEW_WEAPONS_STRENGTH = 5;

/**
 * The weapons made this week go to the divisions at the front first, weakest first, even while they
 * fight; only what they do not need stays in the stores.
 */
export function reinforceFromProduction(w: WorldState, c: number, divisions: readonly DivisionUnit[]): void {
  const left = GEAR_TYPES.map((t) => w.equipmentWeeklyProd[c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[t]]);
  for (const div of divisions) {
    const share = (full: number, strength: number) => Math.round((full * strength) / 100);
    for (let gain = Math.min(NEW_WEAPONS_STRENGTH, Math.floor(100 - div.strength)); gain >= 1; gain--) {
      const to = r1(div.strength + gain);
      const men = share(div.stats.manpowerCost, to) - share(div.stats.manpowerCost, div.strength);
      const gear = GEAR_TYPES.map((t) => share(div.stats.equipmentCost[t], to) - share(div.stats.equipmentCost[t], div.strength));
      if (gear.some((n, i) => n > left[i] || n > getEquipmentCount(w, c, GEAR_TYPES[i])) || !drawReplacements(w, c, men)) continue;
      gear.forEach((n, i) => {
        left[i] -= n;
        addEquipment(w, c, GEAR_TYPES[i], -n);
      });
      div.strength = to;
      break;
    }
  }
}

/**
 * Restores up to `REINFORCE_STRENGTH_PER_DAY` strength, paid from the manpower pool and the
 * stockpile. Costs are differences of rounded totals, so a rebuild charges whole units exactly.
 */
function reinforceDivision(w: WorldState, c: number, div: DivisionUnit): void {
  const from = div.strength;
  const share = (full: number, strength: number) => Math.round((full * strength) / 100);
  for (let tenths = Math.round(REINFORCE_STRENGTH_PER_DAY * 10); tenths > 0; tenths--) {
    const to = r1(Math.min(100, from + tenths / 10));
    const men = share(div.stats.manpowerCost, to) - share(div.stats.manpowerCost, from);
    const gear = GEAR_TYPES.map((t) => share(div.stats.equipmentCost[t], to) - share(div.stats.equipmentCost[t], from));
    if (GEAR_TYPES.some((t, i) => getEquipmentCount(w, c, t) < gear[i])) continue;
    if (!drawReplacements(w, c, men)) continue;
    GEAR_TYPES.forEach((t, i) => addEquipment(w, c, t, -gear[i]));
    div.strength = to;
    return;
  }
}

/**
 * Daily: updates every division's supply, drains cut-off ones, counts days spent encircled,
 * removes encircled or zero-strength divisions and reinforces damaged ones.
 */
export function dailyDivisionLifecycleTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const list = w.divisions[c];
    if (!list || list.length === 0) continue;
    const atWar = isAtWar(w, c);
    const fighting = new Set<number>();
    for (const b of w.activeBattles) {
      if (b.attackerIndex === c) b.attackerDivisionIds.forEach((id) => fighting.add(id));
      if (b.defenderIndex === c) b.defenderDivisionIds.forEach((id) => fighting.add(id));
    }
    const crowd = new Map<string, number>();
    for (const d of list) crowd.set(d.zoneId, (crowd.get(d.zoneId) ?? 0) + 1);
    for (let i = list.length - 1; i >= 0; i--) {
      const div = list[i];
      const encircled = atWar && isDivisionEncircled(w, c, div);
      div.supplyStatus = encircled ? ENCIRCLED_SUPPLY : computeDivisionSupplyStatus(w, c, div.zoneId, crowd.get(div.zoneId));
      if (div.supplyStatus < OUT_OF_SUPPLY_THRESHOLD) {
        div.organization = r1(Math.max(0, div.organization - OUT_OF_SUPPLY_ORG_LOSS_PER_DAY));
      }
      if (encircled) {
        div.encircledDays = (div.encircledDays ?? 0) + 1;
        div.strength = r1(Math.max(1, div.strength - ENCIRCLED_STRENGTH_LOSS));
      } else if (div.encircledDays) {
        div.encircledDays = 0;
      }
      if (encircled && (div.organization <= 0 || div.encircledDays! >= ENCIRCLEMENT_DESTROY_DAYS)) {
        destroyDivision(w, c, i, 'استسلام', captorOf(w, c, div));
      } else if (div.strength <= 0) {
        destroyDivision(w, c, i);
      } else if (div.strength < 100 && !div.isMercenary && !div.encircledDays && !fighting.has(div.id) && !isPursued(w, div)) {
        reinforceDivision(w, c, div);
      }
    }
  }
}

/** A trained division takes the field: at `zoneId`, or at the capital while it is held. */
export function deployTrainedDivision(
  w: WorldState,
  c: number,
  template: DivisionTemplate | string,
  nameAr: string,
  zoneId?: string,
): DivisionUnit {
  const templateId = typeof template === 'string' ? template : template.id;
  const tpl =
    typeof template === 'string'
      ? (w.divisionTemplates[c].find((t) => t.id === template) ?? createDefaultDivisionTemplates()[0])
      : template;
  const stats = computeDivisionStats(tpl, w.customTankStats[c], w.industryLevel[c]);
  // New units muster at the capital while it is held.
  const capital = getCountryStrategicZones(c)[0];
  const homeZone =
    zoneId ??
    (capital && getZoneOwner(w, capital.id) === c ? capital.id : (w.divisions[c][0]?.zoneId ?? `${w.ids[c]}_capital`));
  const unit: DivisionUnit = {
    id: w.nextDivisionId++,
    countryIndex: c,
    templateId,
    nameAr,
    generalId: null,
    strength: 100,
    organization: stats.organization,
    experience: 10,
    stats,
    createdDay: w.day,
    zoneId: homeZone,
    targetZoneId: null,
    moveProgress: 0,
    moveSeaZoneId: null,
    supplyStatus: 100,
  };
  w.divisions[c].push(unit);
  w.stats.divisionsDeployed++;
  const id = emitEvent(w, 'division_deployed', c, -1, [getCause(w, c, CAUSE_SLOT.war)], stats.totalBattalions, unit.nameAr);
  setCause(w, c, CAUSE_SLOT.war, id);
  return unit;
}

/** Daily deterministic training queue tick (O(n) fast-skip for empty queues). */
export function dailyDivisionTrainingTick(w: WorldState): void {
  dailyDivisionLifecycleTick(w);
  dailyTerrainPrepTick(w);
  if (!w.divisionTrainingQueue) return;

  for (let c = 0; c < w.n; c++) {
    const q = w.divisionTrainingQueue[c];
    if (!q || q.length === 0) continue;

    for (let i = q.length - 1; i >= 0; i--) {
      const order = q[i];
      order.daysDone++;
      if (order.daysDone >= order.totalDays) {
        q.splice(i, 1);
        deployTrainedDivision(w, c, order.template ?? order.templateId, order.nameAr);
      }
    }
  }
}

export interface AirdropConditionReport {
  ok: boolean;
  code:
    | 'OK'
    | 'AIRDROP_NO_PARATROOPERS'
    | 'AIRDROP_NO_TRANSPORT_PLANES'
    | 'AIRDROP_NO_AIR_SUPERIORITY'
    | 'AIRDROP_OUT_OF_RANGE'
    | 'AIRDROP_LOW_ORGANIZATION';
  reasonAr?: string;
  hasParatroopers: boolean;
  transportPlanes: number;
  requiredTransportPlanes: number;
  airSuperiority: number;
  requiredAirSuperiority: number;
  distanceKm: number;
  maxRangeKm: number;
  orgRatio: number;
  requiredOrgRatio: number;
  airSuperiorityMet: boolean;
  rangeMet: boolean;
  organizationMet: boolean;
  transportPlanesMet: boolean;
}

/** Returns true if a division includes paratrooper battalions or airdrop capability. */
export function isParatrooperDivision(
  div: Pick<DivisionUnit, 'templateId' | 'stats'>,
  templates?: readonly DivisionTemplate[],
): boolean {
  const tpl = templates?.find((t) => t.id === div.templateId);
  return (tpl?.battalions.includes('paratrooper') ?? false) || div.stats.terrainBonus.airdrop > 0;
}

/** Deterministic great-circle distance (km) between two strategic zones. */
export function computeZoneDistanceKm(
  from: Pick<StrategicZoneDef, 'lng' | 'lat'>,
  to: Pick<StrategicZoneDef, 'lng' | 'lat'>,
): number {
  const toRad = Math.PI / 180;
  const dLat = (to.lat - from.lat) * toRad;
  const dLng = (to.lng - from.lng) * toRad;
  const lat1 = from.lat * toRad;
  const lat2 = to.lat * toRad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  return Math.round(6371 * c);
}

/**
 * Evaluates all deterministic conditions required to launch a paratrooper airdrop:
 * paratrooper unit, transport planes (>=8), local air superiority (>=50%),
 * airlift range (<=1500 km), and division organization (>=50% of max).
 */
export function evaluateAirdropConditions(params: {
  hasParatroopers: boolean;
  transportPlanes: number;
  airSuperiority: number;
  fromZone: Pick<StrategicZoneDef, 'lng' | 'lat'>;
  toZone: Pick<StrategicZoneDef, 'lng' | 'lat'>;
  organization: number;
  maxOrganization: number;
  /** AIRDROP_MAX_RANGE_KM unless research extends it. */
  maxRangeKm?: number;
}): AirdropConditionReport {
  const transportPlanes = Math.floor(Math.max(0, params.transportPlanes));
  const airSuperiority = clamp(params.airSuperiority, 0, 1);
  const distanceKm = computeZoneDistanceKm(params.fromZone, params.toZone);
  const maxRangeKm = params.maxRangeKm ?? AIRDROP_MAX_RANGE_KM;
  const orgRatio = clamp(params.organization / Math.max(1, params.maxOrganization), 0, 1);

  const transportPlanesMet = transportPlanes >= AIRDROP_MIN_TRANSPORT_PLANES;
  const airSuperiorityMet = airSuperiority >= AIRDROP_MIN_AIR_SUPERIORITY;
  const rangeMet = distanceKm <= maxRangeKm;
  const organizationMet = orgRatio >= AIRDROP_MIN_ORG_RATIO;

  const base = {
    hasParatroopers: params.hasParatroopers,
    transportPlanes,
    requiredTransportPlanes: AIRDROP_MIN_TRANSPORT_PLANES,
    airSuperiority,
    requiredAirSuperiority: AIRDROP_MIN_AIR_SUPERIORITY,
    distanceKm,
    maxRangeKm,
    orgRatio,
    requiredOrgRatio: AIRDROP_MIN_ORG_RATIO,
    airSuperiorityMet,
    rangeMet,
    organizationMet,
    transportPlanesMet,
  };

  if (!params.hasParatroopers) {
    return {
      ...base,
      ok: false,
      code: 'AIRDROP_NO_PARATROOPERS',
      reasonAr: 'الإنزال الجوي يتطلب فرقة تحتوي على كتائب مظليين',
    };
  }
  if (!transportPlanesMet) {
    return {
      ...base,
      ok: false,
      code: 'AIRDROP_NO_TRANSPORT_PLANES',
      reasonAr: `الإنزال الجوي يتطلب ${AIRDROP_MIN_TRANSPORT_PLANES} طائرات نقل جوي على الأقل (المتاح ${transportPlanes})`,
    };
  }
  if (!airSuperiorityMet) {
    return {
      ...base,
      ok: false,
      code: 'AIRDROP_NO_AIR_SUPERIORITY',
      reasonAr: `الإنزال الجوي محظور: يتطلب تفوقاً جوياً محلياً (≥${Math.round(AIRDROP_MIN_AIR_SUPERIORITY * 100)}%) فوق منطقة الإنزال (الحالي ${Math.round(airSuperiority * 100)}%)`,
    };
  }
  if (!rangeMet) {
    return {
      ...base,
      ok: false,
      code: 'AIRDROP_OUT_OF_RANGE',
      reasonAr: `الإنزال الجوي محظور: الهدف خارج مدى طائرات النقل (${distanceKm} كم > ${maxRangeKm} كم)`,
    };
  }
  if (!organizationMet) {
    return {
      ...base,
      ok: false,
      code: 'AIRDROP_LOW_ORGANIZATION',
      reasonAr: `الإنزال الجوي محظور: تنظيم الفرقة منخفض (${Math.round(orgRatio * 100)}% < ${Math.round(AIRDROP_MIN_ORG_RATIO * 100)}%)`,
    };
  }

  return {
    ...base,
    ok: true,
    code: 'OK',
  };
}

/** A train covers this many times the ground a division marches. */
export const RAIL_SPEEDUP = 6;
/** Oil taken from the national stockpile for each division moved by rail. */
export const RAIL_OIL_COST = 2;
/** Share of full organization lost in loading and unloading. */
export const RAIL_ORGANIZATION_COST = 0.3;

/** The rail line between two tiles: unbroken ground held by the nation or its friends. */
export function findRailPath(w: WorldState, c: number, from: string, to: string): string[] | null {
  const friendly = (tileId: string) => isFriendly(w, c, getTileOwner(w, tileId));
  if (from === to || !friendly(to)) return null;
  const came = new Map<string, string>([[from, from]]);
  const open = [from];
  for (let i = 0; i < open.length; i++) {
    for (const next of getTile(open[i])?.neighbors ?? []) {
      if (came.has(next) || !friendly(next)) continue;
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

/** Strategic redeployment: far faster than marching, paid in fuel and organization. */
export function railRedeploy(
  w: WorldState,
  c: number,
  divisionId: number,
  targetZoneId: string,
): { ok: boolean; code: string; reasonAr?: string } {
  const fail = (code: string, reasonAr: string) => ({ ok: false, code, reasonAr });
  const div = w.divisions[c]?.find((d) => d.id === divisionId);
  if (!div) return fail('DIVISION_NOT_FOUND', 'الفرقة غير موجودة');
  const tileId = divisionTileId(div);
  if (w.activeBattles.some((b) => b.attackerDivisionIds.includes(divisionId) || (b.defenderIndex === c && (b.tileId ?? b.zoneId) === tileId))) {
    return fail('IN_BATTLE', 'لا يمكن تحميل فرقة مشتبكة في معركة');
  }
  const path = getTile(targetZoneId) ? findRailPath(w, c, tileId, targetZoneId) : null;
  if (!path) return fail('NO_RAIL_LINE', 'لا يوجد خط حديدي متصل إلى هذه المنطقة');
  const oil = c * STRATEGIC_RESOURCE_COUNT + STRATEGIC_RESOURCE_INDEX.oil;
  if (w.resourceStockpile[oil] < RAIL_OIL_COST) return fail('NO_FUEL', 'مخزون النفط لا يكفي للنقل بالقطار');
  w.resourceStockpile[oil] -= RAIL_OIL_COST;
  div.organization = Math.max(0, Math.round((div.organization - div.stats.organization * RAIL_ORGANIZATION_COST) * 10) / 10);
  div.path = path;
  div.targetZoneId = getTile(targetZoneId)!.zoneId;
  div.moveProgress = 0;
  div.moveSeaZoneId = null;
  div.byRail = true;
  return { ok: true, code: 'RAIL_MOVE_STARTED' };
}
