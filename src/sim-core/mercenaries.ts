/**
 * Pure Headless Balanced Mercenaries / PMC Contracts Engine (Phase 4-A).
 * - Pool of 4 specialized PMC contracts:
 *     1. `armoredAssaultWing` (جناح الاقتحام المدرع)
 *     2. `mountainRangers` (قوات الجبال المرتزقة)
 *     3. `airGroundContractors` (متعاقدو الإسناد الجوي-البري)
 *     4. `maritimeRaiders` (مجموعة الإنزال البحري الخاصة)
 * - Strict balance rules:
 *     • Upfront Treasury cost + high monthly Treasury upkeep.
 *     • Capped active contracts per nation (MAX_ACTIVE_MERCENARY_CONTRACTS = 2).
 *     • ZERO drain on national `manpowerPool` / `manpowerUsed` (and excluded from Special Forces cap).
 *     • Immediate disband/withdrawal if Treasury runs dry!
 *     • Mild World Tension + diplomatic penalty on hiring & heavy use (2 active contracts).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { emitEvent, getCause, setCause } from './causality';
import { adjustWorldTension } from './diplomacyWar';
import { computeDivisionStats } from './divisions';
import { getCountryStrategicZones } from './theater';
import {
  CAUSE_SLOT,
  GOV,
  type BattalionType,
  type DivisionUnit,
  type MercenaryContract,
  type MercenaryContractType,
  type SupportCompanyType,
  type WorldState,
} from './types';
import { addRelation, clamp } from './util';

export const MAX_ACTIVE_MERCENARY_CONTRACTS = 2;
export const MERCENARY_GRACE_DAYS = 30;
const MERCENARY_GDP_REF_B = 500;

export interface MercenaryContractDef {
  type: MercenaryContractType;
  nameAr: string;
  descAr: string;
  upfrontCostB: number;
  monthlyUpkeepB: number;
  tensionDelta: number;
  experience: number;
  battalions: BattalionType[];
  supportCompanies: SupportCompanyType[];
}

export const MERCENARY_POOL: Readonly<Record<MercenaryContractType, MercenaryContractDef>> = {
  armoredAssaultWing: {
    type: 'armoredAssaultWing',
    nameAr: 'جناح الاقتحام المدرع',
    descAr: 'تشكيل مدرع محترف للاختراق السريع دون استنزاف القوى البشرية الوطنية',
    upfrontCostB: 6.5,
    monthlyUpkeepB: 1.8,
    tensionDelta: 2.0,
    experience: 45,
    battalions: ['armor', 'armor', 'armor', 'infantry', 'artillery'],
    supportCompanies: ['radio', 'logistics'],
  },
  mountainRangers: {
    type: 'mountainRangers',
    nameAr: 'قوات الجبال المرتزقة',
    descAr: 'خبراء حرب الجبال والتضاريس الوعرة بكفاءة دفاعية وهجومية عالية',
    upfrontCostB: 5.0,
    monthlyUpkeepB: 1.3,
    tensionDelta: 1.5,
    experience: 50,
    battalions: ['mountaineer', 'mountaineer', 'infantry', 'infantry'],
    supportCompanies: ['radio', 'medical'],
  },
  airGroundContractors: {
    type: 'airGroundContractors',
    nameAr: 'متعاقدو الإسناد الجوي-البري',
    descAr: 'وحدة عمليات خاصة وإسناد ناري دقيق عالية الجاهزية والإنزال الجوي',
    upfrontCostB: 7.5,
    monthlyUpkeepB: 2.1,
    tensionDelta: 2.5,
    experience: 48,
    battalions: ['paratrooper', 'infantry', 'infantry', 'artillery', 'artillery'],
    supportCompanies: ['radio', 'engineer'],
  },
  maritimeRaiders: {
    type: 'maritimeRaiders',
    nameAr: 'مجموعة الإنزال البحري الخاصة',
    descAr: 'متعاقدو عمليات برمائية وساحلية دون استهلاك القوى البشرية الوطنية',
    upfrontCostB: 5.8,
    monthlyUpkeepB: 1.5,
    tensionDelta: 2.0,
    experience: 45,
    battalions: ['marine', 'marine', 'infantry', 'artillery'],
    supportCompanies: ['engineer', 'logistics'],
  },
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Computes GDP-scaled monthly cash upkeep (USD Billions) for a mercenary contract.
 * Keeps contracts cash-upkeep while scaling smoothly with national economic size.
 */
export function computeMercenaryMonthlyUpkeepB(
  gdpBillions: number,
  contractType: MercenaryContractType,
): number {
  const def = MERCENARY_POOL[contractType];
  if (!def) return 0;
  const gdpFactor = clamp(Math.pow(Math.max(10, gdpBillions) / MERCENARY_GDP_REF_B, 0.72), 0.12, 4.0);
  return r2(Math.max(0.15, def.monthlyUpkeepB * gdpFactor));
}

function setCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

/** Returns all currently active mercenary contracts for `countryIndex`. */
export function getActiveMercenaryContracts(w: WorldState, countryIndex: number): MercenaryContract[] {
  if (!w.mercenaryContracts || w.mercenaryContracts.length === 0) return [];
  return w.mercenaryContracts.filter((mc) => mc.active && mc.countryIndex === countryIndex);
}

/** Total monthly Treasury upkeep (USD Billions) across active mercenary contracts for `countryIndex`. */
export function getMercenaryMonthlyUpkeepB(w: WorldState, countryIndex: number): number {
  const active = getActiveMercenaryContracts(w, countryIndex);
  let sum = 0;
  for (const mc of active) sum += mc.monthlyUpkeepB;
  return r2(sum);
}

export interface HireMercenaryQuote {
  canHire: boolean;
  upfrontCostB: number;
  monthlyUpkeepB: number;
  activeCount: number;
  maxContracts: number;
  reasonAr?: string;
}

export function getHireMercenaryQuote(
  w: WorldState,
  c: number,
  contractType: MercenaryContractType,
): HireMercenaryQuote {
  const def = MERCENARY_POOL[contractType];
  if (!def || c < 0 || c >= w.n) {
    return {
      canHire: false,
      upfrontCostB: 0,
      monthlyUpkeepB: 0,
      activeCount: 0,
      maxContracts: MAX_ACTIVE_MERCENARY_CONTRACTS,
      reasonAr: 'عقد مرتزقة غير صالح',
    };
  }
  const monthlyUpkeepB = computeMercenaryMonthlyUpkeepB(w.gdpBillions[c], contractType);
  const active = getActiveMercenaryContracts(w, c);
  if (active.length >= MAX_ACTIVE_MERCENARY_CONTRACTS) {
    return {
      canHire: false,
      upfrontCostB: def.upfrontCostB,
      monthlyUpkeepB,
      activeCount: active.length,
      maxContracts: MAX_ACTIVE_MERCENARY_CONTRACTS,
      reasonAr: `تم بلوغ الحد الأقصى لعقود المرتزقة النشطة (${MAX_ACTIVE_MERCENARY_CONTRACTS})`,
    };
  }
  if (active.some((mc) => mc.type === contractType)) {
    return {
      canHire: false,
      upfrontCostB: def.upfrontCostB,
      monthlyUpkeepB,
      activeCount: active.length,
      maxContracts: MAX_ACTIVE_MERCENARY_CONTRACTS,
      reasonAr: 'هذا العقد العسكري الخاص نشط بالفعل لدى دولتك',
    };
  }
  if (w.treasury[c] < def.upfrontCostB) {
    return {
      canHire: false,
      upfrontCostB: def.upfrontCostB,
      monthlyUpkeepB,
      activeCount: active.length,
      maxContracts: MAX_ACTIVE_MERCENARY_CONTRACTS,
      reasonAr: `الرصيد النقدي في الخزينة غير كافٍ (المطلوب ${def.upfrontCostB} مليار $ مقدماً)`,
    };
  }
  return {
    canHire: true,
    upfrontCostB: def.upfrontCostB,
    monthlyUpkeepB,
    activeCount: active.length,
    maxContracts: MAX_ACTIVE_MERCENARY_CONTRACTS,
  };
}

/**
 * Hires a specialized PMC / Mercenary contract:
 * - Pays upfront Treasury cost immediately.
 * - Spawns an experienced mercenary DivisionUnit with ZERO drain on national `manpowerPool`.
 * - Adds mild World Tension & diplomatic penalty (escalated on heavy use at max cap = 2).
 */
export function hireMercenaryContract(
  w: WorldState,
  c: number,
  contractType: MercenaryContractType,
): MercenaryContract | null {
  const quote = getHireMercenaryQuote(w, c, contractType);
  if (!quote.canHire) {
    if (quote.reasonAr) setCommandError(w, c, 'MERCENARY_HIRE_REJECTED', quote.reasonAr);
    return null;
  }

  const def = MERCENARY_POOL[contractType];
  w.treasury[c] = r2(w.treasury[c] - def.upfrontCostB);

  const stats = computeDivisionStats(
    {
      id: `pmc_${contractType}`,
      nameAr: def.nameAr,
      battalions: def.battalions,
      supportCompanies: def.supportCompanies,
    },
    null,
    Math.max(2, w.industryLevel[c]),
  );
  // Zero drain on national manpowerPool or national equipment stockpile
  stats.manpowerCost = 0;
  stats.equipmentCost = { infantryGear: 0, armor: 0, artillery: 0, supportGear: 0 };

  const zones = getCountryStrategicZones(c);
  const homeZone = zones[0]?.id ?? `${w.ids[c]}_capital`;
  const contractId = w.nextMercenaryContractId++;
  const divisionId = w.nextDivisionId++;

  const mercDivision: DivisionUnit = {
    id: divisionId,
    countryIndex: c,
    templateId: `pmc_${contractType}`,
    nameAr: def.nameAr,
    generalId: null,
    strength: 100,
    organization: stats.organization,
    experience: def.experience,
    stats,
    createdDay: w.day,
    zoneId: homeZone,
    targetZoneId: null,
    moveProgress: 0,
    moveSeaZoneId: null,
    supplyStatus: 100,
    isMercenary: true,
    mercenaryContractId: contractId,
  };
  w.divisions[c].push(mercDivision);

  const contract: MercenaryContract = {
    id: contractId,
    type: contractType,
    countryIndex: c,
    nameAr: def.nameAr,
    divisionId,
    upfrontCostB: def.upfrontCostB,
    monthlyUpkeepB: quote.monthlyUpkeepB,
    hiredDay: w.day,
    active: true,
    unpaidDays: 0,
  };
  w.mercenaryContracts.push(contract);

  // Mild World Tension & diplomatic penalty (heavier when operating 2 active PMC contracts)
  const heavyUse = quote.activeCount + 1 >= MAX_ACTIVE_MERCENARY_CONTRACTS;
  adjustWorldTension(w, def.tensionDelta + (heavyUse ? 2.5 : 0), 'mercenaries_hired', { actor: c });
  const dipPenalty = heavyUse ? -7 : -3;
  for (let o = 0; o < w.n; o++) {
    if (o !== c && w.aiTier[o] === 1 && w.gov[o] === GOV.dem) {
      addRelation(w, o, c, dipPenalty);
    }
  }

  w.stats.mercenariesHired++;
  const evId = emitEvent(
    w,
    'mercenary_hired',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    quote.monthlyUpkeepB,
    `${def.nameAr} (صيانة ${quote.monthlyUpkeepB} مليار $/شهر)`,
  );
  setCause(w, c, CAUSE_SLOT.war, evId);
  return contract;
}

/** Removes a mercenary division cleanly from divisions, generals, and active battles. */
function removeMercenaryDivision(w: WorldState, contract: MercenaryContract): void {
  const c = contract.countryIndex;
  const divs = w.divisions[c];
  if (divs) {
    const idx = divs.findIndex((d) => d.id === contract.divisionId);
    if (idx >= 0) {
      const [removed] = divs.splice(idx, 1);
      if (removed.generalId !== null && w.generals?.[c]) {
        const gen = w.generals[c].find((g) => g.id === removed.generalId);
        if (gen) {
          gen.assignedDivisionIds = gen.assignedDivisionIds.filter((id) => id !== removed.id);
        }
      }
    }
  }
  for (const battle of w.activeBattles) {
    if (battle.attackerIndex === c) {
      battle.attackerDivisionIds = battle.attackerDivisionIds.filter((id) => id !== contract.divisionId);
    }
    if (battle.defenderIndex === c) {
      battle.defenderDivisionIds = battle.defenderDivisionIds.filter((id) => id !== contract.divisionId);
    }
  }
}

/** Voluntarily dismisses or forcefully disbands an active mercenary contract. */
export function dismissMercenaryContract(
  w: WorldState,
  c: number,
  contractId: number,
  reason: 'dismissed' | 'bankruptcy' = 'dismissed',
): boolean {
  const contract = w.mercenaryContracts.find(
    (mc) => mc.id === contractId && mc.countryIndex === c && mc.active,
  );
  if (!contract) return false;

  contract.active = false;
  removeMercenaryDivision(w, contract);
  w.stats.mercenariesDisbanded++;

  emitEvent(
    w,
    'mercenary_disbanded',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.debt)],
    reason === 'bankruptcy' ? 1 : 0,
    reason === 'bankruptcy'
      ? `انسحاب «${contract.nameAr}» بعد انقضاء مهلة السماح (${MERCENARY_GRACE_DAYS} يوماً) دون سداد`
      : `إنهاء عقد «${contract.nameAr}» طوعياً`,
  );
  return true;
}

/**
 * Fast O(k) daily check: tracks consecutive days at zero Treasury.
 * Active Mercenary contracts receive a 30-day grace period (`MERCENARY_GRACE_DAYS`)
 * before disbanding so hiring at low treasury never disbands them the next day.
 */
export function dailyMercenaryBankruptcyCheck(w: WorldState): void {
  if (!w.mercenaryContracts || w.mercenaryContracts.length === 0) return;
  for (const contract of w.mercenaryContracts) {
    if (!contract.active) continue;
    const c = contract.countryIndex;
    if (w.treasury[c] <= 0) {
      if (w.day <= contract.hiredDay) continue;
      const nextUnpaid = (contract.unpaidDays ?? 0) + 1;
      contract.unpaidDays = nextUnpaid;
      if (nextUnpaid >= MERCENARY_GRACE_DAYS) {
        dismissMercenaryContract(w, c, contract.id, 'bankruptcy');
      }
    } else if ((contract.unpaidDays ?? 0) > 0) {
      contract.unpaidDays = 0;
    }
  }
}

/**
 * 30-day deterministic cash-upkeep settlement for active Mercenary contracts:
 * - Scales monthly cash upkeep to current national GDP.
 * - Deducts upkeep from liquid Treasury and resets the grace counter when paid.
 * - If Treasury is insufficient, drains remaining cash to zero and relies on the 30-day grace period.
 */
export function settleMonthlyMercenaryTick(w: WorldState): void {
  if (!w.mercenaryContracts || w.mercenaryContracts.length === 0) return;

  for (const contract of w.mercenaryContracts) {
    if (!contract.active) continue;
    const c = contract.countryIndex;
    contract.monthlyUpkeepB = computeMercenaryMonthlyUpkeepB(w.gdpBillions[c], contract.type);

    if (w.treasury[c] >= contract.monthlyUpkeepB) {
      w.treasury[c] = r2(w.treasury[c] - contract.monthlyUpkeepB);
      contract.unpaidDays = 0;
    } else {
      if (w.treasury[c] > 0) {
        w.treasury[c] = 0;
      }
      if ((contract.unpaidDays ?? 0) >= MERCENARY_GRACE_DAYS) {
        dismissMercenaryContract(w, c, contract.id, 'bankruptcy');
      }
    }
  }
}

/** Monthly diplomatic penalty tick for nations heavily relying on mercenaries (2 active contracts). */
export function monthlyMercenaryDiplomacyTick(w: WorldState): void {
  if (!w.mercenaryContracts || w.mercenaryContracts.length === 0) return;
  const countByCountry = new Map<number, number>();
  for (const mc of w.mercenaryContracts) {
    if (!mc.active) continue;
    countByCountry.set(mc.countryIndex, (countByCountry.get(mc.countryIndex) ?? 0) + 1);
  }
  for (const [c, count] of countByCountry.entries()) {
    if (count >= MAX_ACTIVE_MERCENARY_CONTRACTS) {
      adjustWorldTension(w, 0.4, 'mercenaries_upkeep', { actor: c });
      for (let o = 0; o < w.n; o++) {
        if (o !== c && w.aiTier[o] === 1 && w.gov[o] === GOV.dem) {
          addRelation(w, o, c, -0.5);
        }
      }
    }
  }
}
