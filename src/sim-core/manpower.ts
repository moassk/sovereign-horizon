/**
 * Pure Headless Manpower & Conscription Laws Engine (Phase 3-A).
 * Deterministic population-derived manpower pool with 4 conscription laws,
 * Political Power switching costs, and economic/factory/stability tradeoffs.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { researchMul, researchValue } from './researchValues';
import type { CountryMetadata } from '../data/types';
import { emitEvent, getCause, setCause } from './causality';
import {
  CAUSE_SLOT,
  CONSCRIPTION_LAWS,
  CONSCRIPTION_LAW_INDEX,
  type ConscriptionLawId,
  type DivisionStats,
  type War,
  type WorldState,
} from './types';
import { clamp } from './util';

export interface ConscriptionLawDef {
  id: ConscriptionLawId;
  nameAr: string;
  descAr: string;
  /** Fraction of total population eligible for military service. */
  popRate: number;
  /** Fractional penalty to factory output (0..0.18). */
  factoryOutputPenalty: number;
  /** Fractional penalty to national fiscal income (0..0.08). */
  incomePenalty: number;
  /** Ongoing stability penalty (0 or 5). */
  stabilityPenalty: number;
  /** Political Power cost to enact this law. */
  ppCost: number;
}

export const CONSCRIPTION_LAW_DEFS: Readonly<Record<ConscriptionLawId, ConscriptionLawDef>> = {
  volunteer: {
    id: 'volunteer',
    nameAr: 'تطوعي',
    descAr: '1.5% من السكان دون أي عقوبات اقتصادية أو صناعية',
    popRate: 0.015,
    factoryOutputPenalty: 0,
    incomePenalty: 0,
    stabilityPenalty: 0,
    ppCost: 25,
  },
  limited: {
    id: 'limited',
    nameAr: 'تجنيد محدود',
    descAr: '3% من السكان مع انخفاض 4% في إنتاج المصانع',
    popRate: 0.03,
    factoryOutputPenalty: 0.04,
    incomePenalty: 0,
    stabilityPenalty: 0,
    ppCost: 50,
  },
  extensive: {
    id: 'extensive',
    nameAr: 'تجنيد إلزامي',
    descAr: '6% من السكان مع -10% إنتاج المصانع و-3% دخل الدولة',
    popRate: 0.06,
    factoryOutputPenalty: 0.1,
    incomePenalty: 0.03,
    stabilityPenalty: 0,
    ppCost: 85,
  },
  totalMobilization: {
    id: 'totalMobilization',
    nameAr: 'تعبئة شاملة',
    descAr: '10% من السكان مع -18% إنتاج المصانع و-8% دخل الدولة و-5 استقرار',
    popRate: 0.1,
    factoryOutputPenalty: 0.18,
    incomePenalty: 0.08,
    stabilityPenalty: 5,
    ppCost: 130,
  },
};

export interface ConscriptionModifiers {
  law: ConscriptionLawId;
  popRate: number;
  factoryOutputMul: number;
  incomeMul: number;
  stabilityPenalty: number;
}

export function getConscriptionLaw(w: WorldState, c: number): ConscriptionLawId {
  if (!w.conscriptionLaw || c < 0 || c >= w.n) return 'volunteer';
  return CONSCRIPTION_LAWS[w.conscriptionLaw[c]] ?? 'volunteer';
}

export function getConscriptionModifiers(w: WorldState, c: number): ConscriptionModifiers {
  const law = getConscriptionLaw(w, c);
  const def = CONSCRIPTION_LAW_DEFS[law];
  return {
    law,
    popRate: def.popRate,
    factoryOutputMul: 1 - def.factoryOutputPenalty,
    incomeMul: 1 - def.incomePenalty,
    stabilityPenalty: def.stabilityPenalty,
  };
}

/** Maximum eligible manpower (total personnel) for a country under a given conscription law. */
export function computeMaxManpowerForLaw(populationM: number, law: ConscriptionLawId): number {
  const def = CONSCRIPTION_LAW_DEFS[law];
  return Math.max(5_000, Math.floor(Math.max(0.1, populationM) * 1_000_000 * def.popRate));
}

export function getCountryMaxManpower(w: WorldState, c: number): number {
  if (c < 0 || c >= w.n) return 0;
  return Math.floor(computeMaxManpowerForLaw(w.populationM[c], getConscriptionLaw(w, c)) * researchMul(w, c, 'manpower'));
}

/** Initializes Year-2000 manpower pools and default conscription law (`volunteer`) for all nations. */
export function initializeManpowerForWorld(defs: readonly CountryMetadata[]): {
  conscriptionLaw: Uint8Array;
  manpowerPool: Float64Array;
  manpowerUsed: Float64Array;
} {
  const n = defs.length;
  const conscriptionLaw = new Uint8Array(n); // 0 = volunteer
  const manpowerPool = new Float64Array(n);
  const manpowerUsed = new Float64Array(n);

  for (let c = 0; c < n; c++) {
    manpowerPool[c] = computeMaxManpowerForLaw(defs[c].populationM, 'volunteer');
  }
  return { conscriptionLaw, manpowerPool, manpowerUsed };
}

export interface ConscriptionSwitchQuote {
  canSwitch: boolean;
  currentLaw: ConscriptionLawId;
  targetLaw: ConscriptionLawId;
  ppCost: number;
  targetMaxManpower: number;
  reasonAr?: string;
}

export function getConscriptionLawQuote(
  w: WorldState,
  c: number,
  targetLaw: ConscriptionLawId,
): ConscriptionSwitchQuote {
  const currentLaw = getConscriptionLaw(w, c);
  const def = CONSCRIPTION_LAW_DEFS[targetLaw];
  if (!def || c < 0 || c >= w.n) {
    return {
      canSwitch: false,
      currentLaw,
      targetLaw,
      ppCost: 0,
      targetMaxManpower: 0,
      reasonAr: 'قانون تجنيد غير صالح',
    };
  }
  const targetMaxManpower = computeMaxManpowerForLaw(w.populationM[c], targetLaw);
  if (currentLaw === targetLaw) {
    return {
      canSwitch: false,
      currentLaw,
      targetLaw,
      ppCost: def.ppCost,
      targetMaxManpower,
      reasonAr: 'هذا القانون مُفعّل بالفعل',
    };
  }
  if (w.politicalPower[c] < def.ppCost) {
    return {
      canSwitch: false,
      currentLaw,
      targetLaw,
      ppCost: def.ppCost,
      targetMaxManpower,
      reasonAr: `القوة السياسية غير كافية (المطلوب ${def.ppCost} نقطة)`,
    };
  }
  return {
    canSwitch: true,
    currentLaw,
    targetLaw,
    ppCost: def.ppCost,
    targetMaxManpower,
  };
}

/** Switches a country's active conscription law deterministically, deducting Political Power. */
export function setConscriptionLaw(w: WorldState, c: number, targetLaw: ConscriptionLawId): boolean {
  const quote = getConscriptionLawQuote(w, c, targetLaw);
  if (!quote.canSwitch) return false;

  const prevLaw = quote.currentLaw;
  const prevDef = CONSCRIPTION_LAW_DEFS[prevLaw];
  const nextDef = CONSCRIPTION_LAW_DEFS[targetLaw];

  w.politicalPower[c] = Math.round((w.politicalPower[c] - quote.ppCost) * 100) / 100;
  w.conscriptionLaw[c] = CONSCRIPTION_LAW_INDEX[targetLaw];

  // Recalculate available manpower pool deterministically relative to deployed/training manpower
  const availableTarget = Math.max(0, quote.targetMaxManpower - (w.manpowerUsed?.[c] ?? 0));
  w.manpowerPool[c] = availableTarget;

  // Immediate stability shock when enacting or lifting Total Mobilization
  const stabDelta = prevDef.stabilityPenalty - nextDef.stabilityPenalty;
  if (stabDelta !== 0) {
    w.stability[c] = clamp(w.stability[c] + stabDelta, 0, 100);
  }

  w.stats.conscriptionChanges++;
  const id = emitEvent(
    w,
    'conscription_law_changed',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    Math.round(nextDef.popRate * 1000) / 10,
    nextDef.nameAr,
  );
  setCause(w, c, CAUSE_SLOT.war, id);
  return true;
}

/**
 * Takes replacement soldiers for an existing unit out of the reserve pool.
 * `manpowerUsed` counts the unit at full establishment, so it does not change.
 */
export function drawReplacements(w: WorldState, c: number, men: number): boolean {
  if (men < 0 || w.manpowerPool[c] < men) return false;
  w.manpowerPool[c] -= men;
  return true;
}

/**
 * Adds one division's battle losses to its nation's tally for this war. The pools are charged
 * when the division is reinforced, with the same rounding, so the totals match exactly.
 * Losses of a destroyed division are never replaced, so nothing more leaves the pools for it.
 */
/** Share of a day's casualties who are wounded and return to the manpower pool. */
export const WOUNDED_RETURN_SHARE = 0.3;

export function recordBattleCasualties(
  w: WorldState,
  war: War,
  c: number,
  stats: DivisionStats,
  strengthBefore: number,
  strengthAfter: number,
): number {
  const lost = (full: number) => Math.round((full * strengthBefore) / 100) - Math.round((full * strengthAfter) / 100);
  war.casualties ??= {};
  const tally = (war.casualties[c] ??= { men: 0, infantryGear: 0, armor: 0, artillery: 0, supportGear: 0 });
  const men = lost(stats.manpowerCost);
  tally.men += men;
  const back = Math.round(men * (WOUNDED_RETURN_SHARE + researchValue(w, c, 'menSaved') / 100));
  tally.recovered = (tally.recovered ?? 0) + back;
  w.manpowerPool[c] += back;
  tally.infantryGear += lost(stats.equipmentCost.infantryGear);
  tally.armor += lost(stats.equipmentCost.armor);
  tally.artillery += lost(stats.equipmentCost.artillery);
  tally.supportGear += lost(stats.equipmentCost.supportGear);
  return men;
}

/**
 * Weekly deterministic manpower replenishment tick (O(n), lightweight).
 * Gently refills manpower pool toward `(maxManpower - manpowerUsed)` without exceeding cap.
 */
export function weeklyManpowerTick(w: WorldState): void {
  if (!w.manpowerPool || !w.conscriptionLaw) return;
  for (let c = 0; c < w.n; c++) {
    const maxPool = Math.max(0, getCountryMaxManpower(w, c) - w.manpowerUsed[c]);
    const cur = w.manpowerPool[c];
    if (cur < maxPool) {
      const gain = Math.max(100, Math.floor((maxPool - cur) * 0.025));
      w.manpowerPool[c] = Math.min(maxPool, cur + gain);
    } else if (cur > maxPool) {
      w.manpowerPool[c] = maxPool;
    }
  }
}
