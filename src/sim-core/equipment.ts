/**
 * Pure Headless Equipment Stockpile & Production Engine (Phase 3-A).
 * Tracks 9 equipment classes per nation:
 *   infantryGear, armor, artillery, supportGear,
 *   transportShips, warships, fighters, casBombers, transportPlanes.
 * Military Factories produce land/air gear (scaled by 5 strategic resources, L0–L3 tech,
 * active TankDesign, power grid, and conscription law); Naval Dockyards produce ships.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { tankProductionMul } from './industry';
import { decisionModifiers } from './decisionModifiers';
import type { CountryMetadata } from '../data/types';
import { emitEvent, getCause, setCause } from './causality';
import { getCompanyBonuses } from './companies';
import { getBuildingCount, getPowerEfficiency, isCoastalCountry } from './construction';
import { spendTreasuryOrDebt } from './economy';
import { getConscriptionModifiers } from './manpower';
import { getResourceDeficitPenalty } from './strategicResources';
import {
  CAUSE_SLOT,
  EQUIPMENT_INDEX,
  EQUIPMENT_TYPES,
  EQUIPMENT_TYPE_COUNT,
  STRATEGIC_RESOURCE_COUNT,
  type EquipmentType,
  type WorldState,
} from './types';
import { clamp } from './util';

export interface EquipmentDef {
  type: EquipmentType;
  nameAr: string;
  /** Treasury purchase cost in USD Billions per batch unit. */
  unitTreasuryCostB: number;
  /** Maximum batch size per purchase order. */
  maxOrderBatch: number;
  /** Whether produced by Naval Dockyards instead of Military Factories. */
  isNaval: boolean;
}

export const EQUIPMENT_DEFS: Readonly<Record<EquipmentType, EquipmentDef>> = {
  infantryGear: {
    type: 'infantryGear',
    nameAr: 'عتاد مشاة وأسلحة خفيفة',
    unitTreasuryCostB: 0.0012,
    maxOrderBatch: 2000,
    isNaval: false,
  },
  armor: {
    type: 'armor',
    nameAr: 'دبابات ومدرعات',
    unitTreasuryCostB: 0.008,
    maxOrderBatch: 300,
    isNaval: false,
  },
  artillery: {
    type: 'artillery',
    nameAr: 'مدفعية ميدانية وصاروخية',
    unitTreasuryCostB: 0.006,
    maxOrderBatch: 300,
    isNaval: false,
  },
  supportGear: {
    type: 'supportGear',
    nameAr: 'معدات إسناد ولوجستيات',
    unitTreasuryCostB: 0.006,
    maxOrderBatch: 500,
    isNaval: false,
  },
  transportShips: {
    type: 'transportShips',
    nameAr: 'سفن نقل وإمداد بحري',
    unitTreasuryCostB: 0.14,
    maxOrderBatch: 30,
    isNaval: true,
  },
  warships: {
    type: 'warships',
    nameAr: 'سفن حربية ومدمرات',
    unitTreasuryCostB: 0.6,
    maxOrderBatch: 15,
    isNaval: true,
  },
  fighters: {
    type: 'fighters',
    nameAr: 'مقاتلات سيادة جوية',
    unitTreasuryCostB: 0.085,
    maxOrderBatch: 60,
    isNaval: false,
  },
  casBombers: {
    type: 'casBombers',
    nameAr: 'قاذفات وإسناد جوي قريب',
    unitTreasuryCostB: 0.075,
    maxOrderBatch: 60,
    isNaval: false,
  },
  transportPlanes: {
    type: 'transportPlanes',
    nameAr: 'طائرات نقل وإنزال جوي',
    unitTreasuryCostB: 0.09,
    maxOrderBatch: 40,
    isNaval: false,
  },
};

/**
 * Ready-for-service Year-2000 stockpiles. The nine nations follow Table A of docs/data/FORCES_2000.md;
 * FRA, GBR, DEU, IND and ISR are scaled by 0.8 to stay on the same scale.
 */
export const CORE_EQUIPMENT_2000: Readonly<Record<string, Record<EquipmentType, number>>> = {
  USA: {
    infantryGear: 24000,
    armor: 6800,
    artillery: 5200,
    supportGear: 5000,
    transportShips: 160,
    warships: 165,
    fighters: 1600,
    casBombers: 440,
    transportPlanes: 580,
  },
  RUS: {
    infantryGear: 28000,
    armor: 8700,
    artillery: 8000,
    supportGear: 3800,
    transportShips: 95,
    warships: 60,
    fighters: 660,
    casBombers: 440,
    transportPlanes: 190,
  },
  CHN: {
    infantryGear: 36000,
    armor: 5300,
    artillery: 11800,
    supportGear: 3600,
    transportShips: 110,
    warships: 110,
    fighters: 800,
    casBombers: 350,
    transportPlanes: 100,
  },
  SAU: {
    infantryGear: 4800,
    armor: 680,
    artillery: 370,
    supportGear: 650,
    transportShips: 18,
    warships: 10,
    fighters: 220,
    casBombers: 76,
    transportPlanes: 32,
  },
  ARE: {
    infantryGear: 2400,
    armor: 200,
    artillery: 220,
    supportGear: 420,
    transportShips: 14,
    warships: 7,
    fighters: 31,
    casBombers: 26,
    transportPlanes: 28,
  },
  EGY: {
    infantryGear: 11000,
    armor: 2900,
    artillery: 920,
    supportGear: 1200,
    transportShips: 24,
    warships: 15,
    fighters: 315,
    casBombers: 90,
    transportPlanes: 50,
  },
  TUR: {
    infantryGear: 12500,
    armor: 2900,
    artillery: 2950,
    supportGear: 1400,
    transportShips: 30,
    warships: 36,
    fighters: 255,
    casBombers: 95,
    transportPlanes: 60,
  },
  IRN: {
    infantryGear: 10500,
    armor: 965,
    artillery: 2380,
    supportGear: 900,
    transportShips: 20,
    warships: 13,
    fighters: 94,
    casBombers: 67,
    transportPlanes: 48,
  },
  IRQ: {
    infantryGear: 8500,
    armor: 1100,
    artillery: 1050,
    supportGear: 500,
    transportShips: 0,
    warships: 0,
    fighters: 90,
    casBombers: 68,
    transportPlanes: 6,
  },
  FRA: {
    infantryGear: 9200,
    armor: 1440,
    artillery: 760,
    supportGear: 1900,
    transportShips: 48,
    warships: 74,
    fighters: 368,
    casBombers: 112,
    transportPlanes: 88,
  },
  GBR: {
    infantryGear: 8500,
    armor: 1160,
    artillery: 656,
    supportGear: 1850,
    transportShips: 55,
    warships: 84,
    fighters: 336,
    casBombers: 104,
    transportPlanes: 84,
  },
  DEU: {
    infantryGear: 10200,
    armor: 2080,
    artillery: 920,
    supportGear: 2100,
    transportShips: 32,
    warships: 50,
    fighters: 304,
    casBombers: 92,
    transportPlanes: 72,
  },
  IND: {
    infantryGear: 22000,
    armor: 3120,
    artillery: 2560,
    supportGear: 2100,
    transportShips: 45,
    warships: 62,
    fighters: 496,
    casBombers: 152,
    transportPlanes: 104,
  },
  ISR: {
    infantryGear: 7500,
    armor: 2720,
    artillery: 1080,
    supportGear: 1500,
    transportShips: 12,
    warships: 19,
    fighters: 384,
    casBombers: 112,
    transportPlanes: 44,
  },
};

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Initializes Year-2000 equipment stockpiles for all nations deterministically. */
export function initializeEquipmentForWorld(
  defs: readonly CountryMetadata[],
  industryLevel: Uint8Array,
): { equipmentStockpile: Float64Array; equipmentWeeklyProd: Float64Array } {
  const n = defs.length;
  const equipmentStockpile = new Float64Array(n * EQUIPMENT_TYPE_COUNT);
  const equipmentWeeklyProd = new Float64Array(n * EQUIPMENT_TYPE_COUNT);

  defs.forEach((d, c) => {
    const off = c * EQUIPMENT_TYPE_COUNT;
    const core = CORE_EQUIPMENT_2000[d.countryId];
    if (core) {
      for (let i = 0; i < EQUIPMENT_TYPE_COUNT; i++) {
        equipmentStockpile[off + i] = core[EQUIPMENT_TYPES[i]];
      }
      return;
    }

    const coastal = isCoastalCountry(d.countryId);
    const ind = industryLevel[c] ?? 0;
    const milScale = Math.pow(Math.max(0.2, (d.gdpBillions * d.milSpendPct) / 100), 0.62);
    const tierMul = d.aiTier === 1 ? 1.45 : d.aiTier === 2 ? 1.0 : 0.65;
    const s = milScale * tierMul;

    equipmentStockpile[off + EQUIPMENT_INDEX.infantryGear] = Math.round(clamp(900 + s * 650, 600, 18000));
    equipmentStockpile[off + EQUIPMENT_INDEX.armor] = Math.round(clamp(80 + s * 140 * (1 + ind * 0.2), 40, 4500));
    equipmentStockpile[off + EQUIPMENT_INDEX.artillery] = Math.round(clamp(60 + s * 95, 30, 2600));
    equipmentStockpile[off + EQUIPMENT_INDEX.supportGear] = Math.round(clamp(120 + s * 110, 80, 2200));
    equipmentStockpile[off + EQUIPMENT_INDEX.transportShips] = coastal ? Math.round(clamp(3 + s * 2.5, 2, 60)) : 0;
    equipmentStockpile[off + EQUIPMENT_INDEX.warships] = coastal ? Math.round(clamp(2 + s * 3.2, 2, 85)) : 0;
    equipmentStockpile[off + EQUIPMENT_INDEX.fighters] = Math.round(clamp(12 + s * 24, 6, 480));
    equipmentStockpile[off + EQUIPMENT_INDEX.casBombers] = Math.round(clamp(6 + s * 9, 2, 160));
    equipmentStockpile[off + EQUIPMENT_INDEX.transportPlanes] = Math.round(clamp(4 + s * 6, 2, 100));
  });

  return { equipmentStockpile, equipmentWeeklyProd };
}

export function getEquipmentCount(w: WorldState, c: number, type: EquipmentType): number {
  if (!w.equipmentStockpile || c < 0 || c >= w.n) return 0;
  return w.equipmentStockpile[c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[type]];
}

export function addEquipment(w: WorldState, c: number, type: EquipmentType, amount: number): void {
  if (!w.equipmentStockpile || c < 0 || c >= w.n || amount === 0) return;
  const idx = c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[type];
  w.equipmentStockpile[idx] = Math.max(0, r1(w.equipmentStockpile[idx] + amount));
}

export function getCountryEquipmentRecord(w: WorldState, c: number): Record<EquipmentType, number> {
  const out = {} as Record<EquipmentType, number>;
  const off = c * EQUIPMENT_TYPE_COUNT;
  for (let i = 0; i < EQUIPMENT_TYPE_COUNT; i++) {
    out[EQUIPMENT_TYPES[i]] = w.equipmentStockpile ? Math.floor(w.equipmentStockpile[off + i]) : 0;
  }
  return out;
}

export function getCountryEquipmentWeeklyProdRecord(w: WorldState, c: number): Record<EquipmentType, number> {
  const out = {} as Record<EquipmentType, number>;
  const off = c * EQUIPMENT_TYPE_COUNT;
  for (let i = 0; i < EQUIPMENT_TYPE_COUNT; i++) {
    out[EQUIPMENT_TYPES[i]] = w.equipmentWeeklyProd ? r1(w.equipmentWeeklyProd[off + i]) : 0;
  }
  return out;
}

/**
 * Weekly deterministic equipment production tick.
 * Military Factories produce land & air equipment (scaled by 5 strategic resources, L0–L3 tech,
 * active TankDesign, power grid, defense company, and conscription factory output penalty).
 * Naval Dockyards produce transportShips & warships.
 */
export function weeklyEquipmentProductionTick(w: WorldState): void {
  if (!w.equipmentStockpile || !w.equipmentWeeklyProd) return;

  for (let c = 0; c < w.n; c++) {
    const off = c * EQUIPMENT_TYPE_COUNT;
    const milFac = getBuildingCount(w, c, 'militaryFactory');
    const dock = getBuildingCount(w, c, 'navalDockyard');
    const ind = w.industryLevel[c] ?? 0;
    const pwr = getPowerEfficiency(w, c);
    const compMul = getCompanyBonuses(w, c).equipmentQualityMul;
    const conscriptionMul = getConscriptionModifiers(w, c).factoryOutputMul;
    const deficitMul = 1 - getResourceDeficitPenalty(w, c);
    const warMul = 1 - clamp(w.warDamage[c], 0, 0.45) * 0.4;

    // Resource-specific availability multipliers (steel for armor/ships, aluminum/rareEarths for aircraft)
    let steelMul = 1.0;
    let airResMul = 1.0;
    if (w.resourceDeficit && w.resourceCons) {
      const rOff = c * STRATEGIC_RESOURCE_COUNT;
      const steelDef = w.resourceDeficit[rOff + 1];
      const steelCons = Math.max(1, w.resourceCons[rOff + 1]);
      steelMul = 1 - clamp((steelDef / steelCons) * 0.4, 0, 0.35);

      const alumDef = w.resourceDeficit[rOff + 2];
      const rareDef = w.resourceDeficit[rOff + 4];
      const airCons = Math.max(1, w.resourceCons[rOff + 2] + w.resourceCons[rOff + 4]);
      airResMul = 1 - clamp(((alumDef + rareDef) / airCons) * 0.4, 0, 0.38);
    }

    const techMul = 1 + ind * 0.16;
    const tankDesignBonus = w.customTankStats?.[c]
      ? 1 + clamp((w.customTankStats[c]!.reliability - 65) / 250, -0.05, 0.18)
      : 1.0;
    const landEff = milFac * techMul * pwr * compMul * conscriptionMul * deficitMul * warMul;

    const infProd = r1(landEff * 18);
    const armorProd = r1(landEff * 2.4 * steelMul * tankDesignBonus * tankProductionMul(w.customTankStats?.[c]));
    const artProd = r1(landEff * 1.9 * steelMul);
    const supProd = r1(landEff * 3.2);
    const airTechScale = ind >= 2 ? 1.25 : ind === 1 ? 0.85 : 0.45;
    const fighterProd = r1(landEff * 0.48 * airResMul * airTechScale);
    const casProd = r1(landEff * 0.24 * airResMul * airTechScale);
    const tPlaneProd = r1(landEff * 0.14 * airResMul * airTechScale);

    const navalEff = dock * (1 + ind * 0.12) * pwr * compMul * conscriptionMul * deficitMul * steelMul * warMul;
    const tShipProd = r1(navalEff * 0.35);
    const warshipProd = r1(navalEff * 0.22);

    const prod = [
      infProd,
      armorProd,
      artProd,
      supProd,
      tShipProd,
      warshipProd,
      fighterProd,
      casProd,
      tPlaneProd,
    ];
    for (let i = 0; i < EQUIPMENT_TYPE_COUNT; i++) {
      w.equipmentWeeklyProd[off + i] = prod[i];
      w.equipmentStockpile[off + i] = r1(w.equipmentStockpile[off + i] + prod[i]);
    }
  }
}

/** Price of a purchase in billions of dollars. */
export function getPurchaseCostB(equipmentType: EquipmentType, amount: number, priceMul = 1): number {
  return Math.round(amount * EQUIPMENT_DEFS[equipmentType].unitTreasuryCostB * priceMul * 100) / 100;
}

/** Direct Treasury arms purchase that adds equipment to the nation's stockpile. */
export function purchaseEquipmentFromTreasury(
  w: WorldState,
  c: number,
  equipmentType: EquipmentType,
  amount: number,
): boolean {
  const def = EQUIPMENT_DEFS[equipmentType];
  if (!def || c < 0 || c >= w.n) return false;
  if (def.isNaval && !isCoastalCountry(w.ids[c])) return false;

  const cleanAmount = Math.round(clamp(amount, 1, def.maxOrderBatch));
  const priceMul = decisionModifiers(w.ids[c], w.completedFocuses[c]).procurementMul;
  const costB = getPurchaseCostB(equipmentType, cleanAmount, priceMul);
  if (costB <= 0) return false;

  const fallbackDebtPct = clamp((costB / Math.max(10, w.gdpBillions[c])) * 100, 0.1, 8);
  if (w.treasury[c] < costB && w.debtToGdp[c] + fallbackDebtPct > 285) return false;

  spendTreasuryOrDebt(w, c, costB, fallbackDebtPct);
  addEquipment(w, c, equipmentType, cleanAmount);

  const id = emitEvent(
    w,
    'equipment_purchased',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    cleanAmount,
    `${def.nameAr} (+${cleanAmount})`,
  );
  setCause(w, c, CAUSE_SLOT.war, id);
  return true;
}
