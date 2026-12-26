/**
 * WEEKLY TICK — Defense industry: missile, drone, and interceptor production.
 */
import { buildingPower } from '../power';
import { getDefenseBlocAirUpkeepDiscount } from '../blocs';
import { getCompanyBonuses } from '../companies';
import {
  getBuildingCombatBonuses,
  getBuildingCount,
} from '../construction';
import { getCyberEconomicModifiers } from '../shadowWar';
import { STANDING_DIVISIONS_2000 } from '../divisions';
import { isCreditRefused } from '../economy';
import { getEquipmentCount } from '../equipment';
import { getConscriptionModifiers } from '../manpower';
import { getResourceDeficitPenalty } from '../strategicResources';
import { DOCTRINES, type DivisionStats, type WorldState } from '../types';
import { clamp, leaderBonuses } from '../util';

export function effectiveMilBudget(w: WorldState, c: number): number {
  const leader = leaderBonuses(w, c);
  const effBonus = 1 + clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount + leader.domesticIndustryBonus * 0.5, -0.2, 0.4);
  return ((w.gdpBillions[c] * w.milSpendPct[c]) / 100) * w.ppp[c] * effBonus;
}

export function targetUnits(w: WorldState, c: number): number {
  const mob = 1 + leaderBonuses(w, c).mobilizationBonus * 0.5;
  return 3.2 * Math.pow(Math.max(effectiveMilBudget(w, c), 0.05), 0.72) * mob;
}

const BATTALIONS_PER_STANDING_DIVISION = 6;

/** Battalions a nation fielded on 1 January 2000 (its army was already funded then). */
export function startingArmyBattalions(w: WorldState, c: number): number {
  const table = STANDING_DIVISIONS_2000[w.ids[c]];
  const divisions = table
    ? table.infantry + table.armoured
    : w.aiTier[c] === 1
      ? 6
      : w.aiTier[c] === 2
        ? 3
        : 1;
  return divisions * BATTALIONS_PER_STANDING_DIVISION;
}

/** Battalions on the rolls or in training, mercenaries excluded. */
export function armyBattalions(w: WorldState, c: number): number {
  let total = 0;
  for (const d of w.divisions[c] ?? []) if (!d.isMercenary) total += d.stats.totalBattalions;
  for (const order of w.divisionTrainingQueue[c] ?? []) {
    total += w.divisionTemplates[c]?.find((t) => t.id === order.templateId)?.battalions.length ?? 0;
  }
  return total;
}

/** Most battalions the military budget can keep up; never below the year-2000 army. */
export function armyUpkeepCeiling(w: WorldState, c: number): number {
  return Math.max(startingArmyBattalions(w, c), Math.floor(targetUnits(w, c)));
}

/** True when an AI nation may train one more division: upkeep, treasury, manpower and equipment all allow it. */
export function canAiRaiseDivision(w: WorldState, c: number, stats: DivisionStats): boolean {
  if (w.treasury[c] <= 0 || isCreditRefused(w, c)) return false;
  if (armyBattalions(w, c) + stats.totalBattalions > armyUpkeepCeiling(w, c)) return false;
  if (w.manpowerPool[c] < stats.manpowerCost) return false;
  const gear = ['infantryGear', 'armor', 'artillery', 'supportGear'] as const;
  return gear.every((type) => getEquipmentCount(w, c, type) >= stats.equipmentCost[type]);
}

export function militaryProductionTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const doc = DOCTRINES[w.doctrine[c]];
    const leader = leaderBonuses(w, c);
    const eff = effectiveMilBudget(w, c);
    const units = targetUnits(w, c);
    const comp = getCompanyBonuses(w, c);
    const pwr = buildingPower(w, c, 'militaryFactory');
    const milFacBoost = 1 + clamp(getBuildingCount(w, c, 'militaryFactory') * 0.03, 0, 0.75);
    const deficitMul = 1 - getResourceDeficitPenalty(w, c);
    const siloMul = getBuildingCombatBonuses(w, c).siloStorageMul;
    const conscriptionMul = getConscriptionModifiers(w, c).factoryOutputMul;
    const indBoost =
      (1 + w.industryLevel[c] * 0.08 + leader.domesticIndustryBonus) *
      milFacBoost *
      comp.equipmentQualityMul *
      pwr *
      deficitMul *
      conscriptionMul;

    const asym = doc === 'a' ? 3.2 : 1;
    const droneMul = doc === 'a' ? 2.5 : 1;
    const adScale = units * (doc === 'a' ? 0.28 : 0.2);
    const cyberAmmoMul = getCyberEconomicModifiers(w, c).ammoProdMul;

    w.missiles[c] = Math.min(
      w.missiles[c] + eff * 0.16 * asym * indBoost * cyberAmmoMul,
      Math.max(w.missiles[c], eff * 12 * asym * siloMul),
    );
    w.drones[c] = Math.min(
      w.drones[c] + eff * 0.55 * droneMul * indBoost * cyberAmmoMul,
      Math.max(w.drones[c], eff * 28 * droneMul * siloMul),
    );
    const airLinkBoost = 1 + getDefenseBlocAirUpkeepDiscount(w, c);
    w.interceptors[c] = Math.min(
      w.interceptors[c] + adScale * 1.4 * indBoost * airLinkBoost * cyberAmmoMul,
      Math.max(w.interceptors[c], adScale * 45 * airLinkBoost * siloMul),
    );
  }
}
