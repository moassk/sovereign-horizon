import { FORCE_PACKAGES, FORCE_PACKAGE_COUNT, FP_INDEX } from '../data/forcePackages';
import { getCommander, getCountryProfile } from '../data/profiles';
import { getDefenseBlocReadinessBonus } from './blocs';
import { getCompanyBonuses } from './companies';
import { getBuildingCombatBonuses } from './construction';
import { getDeterrenceCombatModifiers } from './deterrence';
import { getSatelliteBonuses, tankArmorCombatMultiplier } from './industry';
import { getSuccessionTraitDeltas } from './succession';
import type { War, WorldState } from './types';
import { computeArmsLeverage, hasActiveUnscMeasure } from './unsc';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Keeps `w.worldTension` and legacy `w.tension` strictly synchronized in [0, 100]. */
export function setWorldTension(w: WorldState, value: number): number {
  const next = round2(clamp(value, 0, 100));
  w.worldTension = next;
  w.tension = next;
  return next;
}

/**
 * Single deterministic World Tension adjuster (0..100).
 * Keeps `w.worldTension` and legacy `w.tension` synchronized immediately.
 */
export function adjustWorldTension(w: WorldState, delta: number, _reason?: string): number {
  const current = Number.isFinite(w.worldTension) ? w.worldTension : w.tension;
  return setWorldTension(w, current + delta);
}

export function rel(w: WorldState, a: number, b: number): number {
  return w.relations[a * w.n + b];
}

export function addRelation(w: WorldState, a: number, b: number, delta: number): void {
  if (a === b || a < 0 || b < 0) return;
  const v = clamp(w.relations[a * w.n + b] + delta, -100, 100);
  w.relations[a * w.n + b] = v;
  w.relations[b * w.n + a] = v;
}

export function isAllied(w: WorldState, a: number, b: number): boolean {
  if (a < 0 || b < 0 || a === b) return false;
  return w.alliances[a * w.n + b] === 1;
}

export function hasSanctions(w: WorldState, actor: number, target: number): boolean {
  if (actor < 0 || target < 0 || actor === target) return false;
  return w.sanctions[actor * w.n + target] === 1;
}

export function countAlliances(w: WorldState, c: number): number {
  let count = 0;
  const row = c * w.n;
  for (let o = 0; o < w.n; o++) {
    if (o !== c && w.alliances[row + o] === 1) count++;
  }
  return count;
}

export function sanctionsWeightOn(w: WorldState, target: number): number {
  let weight = 0;
  for (let actor = 0; actor < w.n; actor++) {
    if (actor !== target && w.sanctions[actor * w.n + target] === 1) {
      weight += w.aiTier[actor] === 1 ? 1.0 : w.aiTier[actor] === 2 ? 0.45 : 0.15;
    }
  }
  // UN Security Council embargo adds heavy multilateral economic pressure
  if (hasActiveUnscMeasure(w, target, 'ARMS_EMBARGO_SANCTIONS')) {
    weight += 1.4;
  }
  return Math.min(4.0, weight);
}

export function isAdjacent(w: WorldState, a: number, b: number): boolean {
  return w.adjacency[a].includes(b);
}

export function findWar(w: WorldState, a: number, b: number): War | undefined {
  return w.wars.find(
    (war) => (war.attacker === a && war.defender === b) || (war.attacker === b && war.defender === a),
  );
}

export function isAtWar(w: WorldState, c: number): boolean {
  return w.wars.some((war) => war.attacker === c || war.defender === c);
}

export function totalForces(w: WorldState, c: number): number {
  let s = 0;
  const base = c * FORCE_PACKAGE_COUNT;
  for (let k = 0; k < FORCE_PACKAGE_COUNT; k++) s += w.forces[base + k];
  return s;
}

export function commanderBonuses(w: WorldState, c: number): {
  combat: number;
  supply: number;
  airDefense: number;
  airPower: number;
  techTransfer: number;
} {
  const cmd = getCommander(w.ids[c], w.activeCommander[c]);
  if (!cmd) return { combat: 0, supply: 0, airDefense: 0, airPower: 0, techTransfer: 0 };
  return {
    combat: cmd.combatBonus,
    supply: cmd.supplyBonus,
    airDefense: cmd.airDefenseBonus ?? 0,
    airPower: cmd.airPowerBonus ?? 0,
    techTransfer: cmd.techTransferBonus ?? 0,
  };
}

export interface AggregatedLeaderBonuses {
  stabilityMonthly: number;
  gdpGrowthPct: number;
  investmentBonus: number;
  taxIncomeBonus: number;
  energyIncomeBonus: number;
  energyBonus: number;
  tradeIncomeBonus: number;
  adminEfficiency: number;
  researchBonus: number;
  domesticIndustryBonus: number;
  diplomacyBonus: number;
  tensionReduction: number;
  defenseEfficiency: number;
  armyUpkeepDiscount: number;
  mobilizationBonus: number;
  intelBonus: number;
}

export function leaderBonuses(w: WorldState, c: number): AggregatedLeaderBonuses {
  const profile = getCountryProfile(w.ids[c]);
  const out: AggregatedLeaderBonuses = {
    stabilityMonthly: 0,
    gdpGrowthPct: 0,
    investmentBonus: 0,
    taxIncomeBonus: 0,
    energyIncomeBonus: 0,
    energyBonus: 0,
    tradeIncomeBonus: 0,
    adminEfficiency: 0,
    researchBonus: 0,
    domesticIndustryBonus: 0,
    diplomacyBonus: 0,
    tensionReduction: 0,
    defenseEfficiency: 0,
    armyUpkeepDiscount: 0,
    mobilizationBonus: 0,
    intelBonus: 0,
  };
  for (const leader of profile.politicalLeaders) {
    const b = leader.bonuses;
    out.stabilityMonthly += b.stabilityMonthly ?? 0;
    out.gdpGrowthPct += b.gdpGrowthPct ?? 0;
    out.investmentBonus += b.investmentBonus ?? 0;
    out.taxIncomeBonus += b.taxIncomeBonus ?? 0;
    out.energyIncomeBonus += b.energyIncomeBonus ?? 0;
    out.energyBonus += b.energyBonus ?? 0;
    out.tradeIncomeBonus += b.tradeIncomeBonus ?? 0;
    out.adminEfficiency += b.adminEfficiency ?? 0;
    out.researchBonus += b.researchBonus ?? 0;
    out.domesticIndustryBonus += b.domesticIndustryBonus ?? 0;
    out.diplomacyBonus += b.diplomacyBonus ?? 0;
    out.tensionReduction += b.tensionReduction ?? 0;
    out.defenseEfficiency += b.defenseEfficiency ?? 0;
    out.armyUpkeepDiscount += b.armyUpkeepDiscount ?? 0;
    out.mobilizationBonus += b.mobilizationBonus ?? 0;
    out.intelBonus += b.intelBonus ?? 0;
  }
  if (w.activeLeaderIds && w.activeLeaderIds.length > c) {
    const succ = getSuccessionTraitDeltas(w, c);
    out.stabilityMonthly += succ.stabilityMonthly;
    out.gdpGrowthPct += succ.gdpGrowthPct;
    out.diplomacyBonus += succ.diplomacyBonus;
    out.defenseEfficiency += succ.defenseEfficiency;
    out.domesticIndustryBonus += succ.domesticIndustryBonus;
    out.intelBonus += succ.intelBonus;
  }
  return out;
}

export function groundAttack(w: WorldState, c: number): number {
  let s = 0;
  const base = c * FORCE_PACKAGE_COUNT;
  const cmd = commanderBonuses(w, c);
  const tankMul = tankArmorCombatMultiplier(w, c);
  const bld = getBuildingCombatBonuses(w, c);
  const comp = getCompanyBonuses(w, c);
  const noFlyMul = hasActiveUnscMeasure(w, c, 'NO_FLY_ZONE') ? 0.7 : 1.0;

  for (let k = 0; k < FORCE_PACKAGE_COUNT; k++) {
    let pkgPow = w.forces[base + k] * FORCE_PACKAGES[k].groundAttack;
    if (k === FP_INDEX.armor) pkgPow *= tankMul;
    if (k === FP_INDEX.air) pkgPow *= (1 + cmd.airPower + bld.airbaseBonus) * noFlyMul;
    s += pkgPow;
  }

  const leverage = computeArmsLeverage(w, c);
  const reliabilityMul = 1 - leverage.reliabilityPenalty;
  const blocReadiness = 1 + getDefenseBlocReadinessBonus(w, c);
  const sat = getSatelliteBonuses(w, c);
  const satMul = 1 + sat.reconAttackBonus + sat.commsTempoBonus;
  const detMul = w.strategicMunitions ? getDeterrenceCombatModifiers(w, c).munitionsCombatMul : 1;
  return s * (1 + cmd.combat) * reliabilityMul * blocReadiness * satMul * detMul * comp.equipmentQualityMul;
}

export function groundDefense(w: WorldState, c: number): number {
  let s = 0;
  const base = c * FORCE_PACKAGE_COUNT;
  const cmd = commanderBonuses(w, c);
  const tankMul = tankArmorCombatMultiplier(w, c);
  const bld = getBuildingCombatBonuses(w, c);
  const comp = getCompanyBonuses(w, c);
  const noFlyMul = hasActiveUnscMeasure(w, c, 'NO_FLY_ZONE') ? 0.7 : 1.0;

  for (let k = 0; k < FORCE_PACKAGE_COUNT; k++) {
    let pkgPow = w.forces[base + k] * FORCE_PACKAGES[k].groundDefense;
    if (k === FP_INDEX.armor) pkgPow *= tankMul;
    if (k === FP_INDEX.air) pkgPow *= (1 + cmd.airPower * 0.7 + bld.airbaseBonus * 0.7) * noFlyMul;
    s += pkgPow;
  }

  const leverage = computeArmsLeverage(w, c);
  const reliabilityMul = 1 - leverage.reliabilityPenalty;
  const blocReadiness = 1 + getDefenseBlocReadinessBonus(w, c);
  const sat = getSatelliteBonuses(w, c);
  const satMul = 1 + sat.commsTempoBonus;
  const detMod = w.strategicMunitions
    ? getDeterrenceCombatModifiers(w, c)
    : { munitionsCombatMul: 1, homelandDefenseBonus: 0 };
  const detDefMul = detMod.munitionsCombatMul * (1 + detMod.homelandDefenseBonus + bld.landFortDefenseBonus);
  return s * (1 + cmd.combat * 0.85) * reliabilityMul * blocReadiness * satMul * detDefMul * comp.equipmentQualityMul;
}

export function interceptPower(w: WorldState, c: number): number {
  let s = 0;
  const base = c * FORCE_PACKAGE_COUNT;
  for (let k = 0; k < FORCE_PACKAGE_COUNT; k++) {
    s += w.forces[base + k] * FORCE_PACKAGES[k].interceptBonus;
  }
  const cmd = commanderBonuses(w, c);
  const leverage = computeArmsLeverage(w, c);
  const sat = getSatelliteBonuses(w, c);
  const bld = getBuildingCombatBonuses(w, c);
  return (
    s *
    (1 + cmd.airDefense + bld.antiAirInterceptBonus) *
    (1 - leverage.reliabilityPenalty * 0.6) *
    sat.earlyWarningInterceptMul
  );
}

/** Expeditionary power-projection capability (0..1) based on Air + Naval packages & Naval Bases. */
export function projectionScore(w: WorldState, c: number): number {
  const base = c * FORCE_PACKAGE_COUNT;
  const navBonus = 1 + getBuildingCombatBonuses(w, c).navalBaseProjectionBonus;
  const p =
    w.forces[base + FP_INDEX.naval] * 1.6 * navBonus +
    w.forces[base + FP_INDEX.air] * 1.05 +
    w.forces[base + FP_INDEX.sof] * 0.4;
  return clamp(p / (p + 28), 0, 1);
}

/** Aggregate composite military power score for UI ranking & AI threat estimation. */
export function militaryPower(w: WorldState, c: number): number {
  const ammoFactor = 1 + clamp((w.missiles[c] + w.drones[c] * 0.35 + w.interceptors[c] * 0.5) / 800, 0, 0.55);
  return (groundAttack(w, c) * 0.55 + groundDefense(w, c) * 0.45 + interceptPower(w, c) * 0.35) * ammoFactor;
}
