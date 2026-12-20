/**
 * WEEKLY TICK — Defense industry: force regeneration toward budget-implied order of battle,
 * plus missile, drone, and interceptor production.
 */
import { FORCE_PACKAGES, FORCE_PACKAGE_COUNT, FP_INDEX } from '../../data/forcePackages';
import { getDefenseBlocAirUpkeepDiscount } from '../blocs';
import { getCompanyBonuses } from '../companies';
import {
  getBuildingCombatBonuses,
  getBuildingCount,
  getPowerEfficiency,
  getSupplyThroughput,
} from '../construction';
import { getCyberEconomicModifiers } from '../shadowWar';
import { getConscriptionModifiers } from '../manpower';
import { getResourceDeficitPenalty } from '../strategicResources';
import { DOCTRINES, type WorldState } from '../types';
import { clamp, leaderBonuses } from '../util';

export function effectiveMilBudget(w: WorldState, c: number): number {
  const leader = leaderBonuses(w, c);
  const effBonus = 1 + clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount + leader.domesticIndustryBonus * 0.5, 0, 0.4);
  return ((w.gdpBillions[c] * w.milSpendPct[c]) / 100) * w.ppp[c] * effBonus;
}

export function targetUnits(w: WorldState, c: number): number {
  const mob = 1 + leaderBonuses(w, c).mobilizationBonus * 0.5;
  return 3.2 * Math.pow(Math.max(effectiveMilBudget(w, c), 0.05), 0.72) * mob;
}

export function militaryProductionTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const doc = DOCTRINES[w.doctrine[c]];
    const leader = leaderBonuses(w, c);
    const eff = effectiveMilBudget(w, c);
    const units = targetUnits(w, c);
    const regenRate = 0.022 * (1 + leader.mobilizationBonus) * getSupplyThroughput(w, c);
    const comp = getCompanyBonuses(w, c);
    const pwr = getPowerEfficiency(w, c);
    const milFacBoost = 1 + clamp(getBuildingCount(w, c, 'militaryFactory') * 0.03, 0, 0.75);
    const dockBoost = 1 + clamp(getBuildingCount(w, c, 'navalDockyard') * 0.06, 0, 0.65);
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

    let mixSum = 0;
    for (const p of FORCE_PACKAGES) mixSum += p.doctrineMix[doc];

    for (let k = 0; k < FORCE_PACKAGE_COUNT; k++) {
      const i = c * FORCE_PACKAGE_COUNT + k;
      const tgt = (units * FORCE_PACKAGES[k].doctrineMix[doc]) / mixSum;
      const f = w.forces[i];
      const pkgRegen = k === FP_INDEX.naval ? regenRate * dockBoost : regenRate;
      w.forces[i] = f < tgt ? f + (tgt - f) * pkgRegen * deficitMul : f - (f - tgt) * 0.004;
    }

    const asym = doc === 'a' ? 3.2 : 1;
    const droneMul = doc === 'a' ? 2.5 : 1;
    const ad = w.forces[c * FORCE_PACKAGE_COUNT + FP_INDEX.ad];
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
      w.interceptors[c] + ad * 1.4 * indBoost * airLinkBoost * cyberAmmoMul,
      Math.max(w.interceptors[c], ad * 45 * airLinkBoost * siloMul),
    );
  }
}
