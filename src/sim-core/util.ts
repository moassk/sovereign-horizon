import { getCountryProfile } from '../data/profiles';
import { treeValue } from './systems/treeValues';
import { getDefenseBlocReadinessBonus } from './blocs';
import { getCompanyBonuses } from './companies';
import { getBuildingCombatBonuses } from './construction';
import { getDeterrenceCombatModifiers } from './deterrence';
import { getEquipmentCount } from './equipment';
import { getSatelliteBonuses, tankArmorCombatMultiplier } from './industry';
import { decisionModifiers } from './decisionModifiers';
import { armyStats } from './researchValues';
import { getSuccessionTraitDeltas, hasNewHeadOfState } from './succession';
import type { War, WorldState } from './types';
import { computeArmsLeverage, hasActiveUnscMeasure } from './unsc';
import { allowedTension, noteTension, type TensionSource } from './worldTension';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Keeps `w.worldTension` and legacy `w.tension` strictly synchronized in [0, 100]. */
export function setWorldTension(w: WorldState, value: number): number {
  const next = round2(clamp(value, 0, 100));
  // Both parts of the tension cool together (rivalry.ts).
  if (next < w.worldTension) w.scriptedTension = round2((w.scriptedTension * next) / w.worldTension);
  w.worldTension = next;
  w.tension = next;
  return next;
}

/**
 * Single deterministic World Tension adjuster (0..100).
 * Keeps `w.worldTension` and legacy `w.tension` synchronized immediately. The reason decides how much
 * of it counts and is written down for the player (worldTension.ts).
 */
export function adjustWorldTension(w: WorldState, delta: number, reason = 'other', source: TensionSource = {}): number {
  const current = Number.isFinite(w.worldTension) ? w.worldTension : w.tension;
  const next = setWorldTension(w, current + allowedTension(w, delta, reason, source));
  noteTension(w, next - current, reason, source);
  return next;
}

/** A treasury may be overdrawn by at most a year of GDP; the steps of moneyTrouble.ts come long before. */
export const treasuryFloor = (w: WorldState, c: number): number => -Math.max(1, w.gdpBillions[c]);

/** What a declaration of war really adds to world tension: leaders who calm the world soften it. */
export function warTensionDelta(w: WorldState, attacker: number, target: number, base: number): number {
  return base * (1 - clamp(leaderBonuses(w, attacker).tensionReduction + leaderBonuses(w, target).tensionReduction, 0, 0.35));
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

/** Sanctions hurt in full from an economy at least this share of the target's; less from a smaller one. */
const FULL_SANCTIONS_GDP_SHARE = 0.4;

export function sanctionsWeightOn(w: WorldState, target: number): number {
  let weight = 0;
  for (let actor = 0; actor < w.n; actor++) {
    if (actor !== target && w.sanctions[actor * w.n + target] === 1) {
      const tier = w.aiTier[actor] === 1 ? 1.0 : w.aiTier[actor] === 2 ? 0.45 : 0.15;
      weight += tier * Math.min(1, w.gdpBillions[actor] / Math.max(0.1, w.gdpBillions[target] * FULL_SANCTIONS_GDP_SHARE));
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
  const divs = w.divisions[c];
  if (!divs || divs.length === 0) return 0;
  let s = 0;
  for (let i = 0; i < divs.length; i++) {
    const d = divs[i];
    if (d.strength <= 0) continue;
    s += (d.strength / 100) * Math.max(1, d.stats.totalBattalions);
  }
  return s;
}

export function commanderBonuses(w: WorldState, c: number): {
  combat: number;
  supply: number;
  airDefense: number;
  airPower: number;
  techTransfer: number;
} {
  const fm = w.fieldMarshals[c];
  const gens = w.generals[c] ?? [];
  let atk = fm ? fm.attack * 0.5 : 0;
  let def = fm ? fm.defense * 0.5 : 0;
  let log = fm ? fm.logistics * 0.5 : 0;
  let plan = fm ? fm.planning * 0.5 : 0;
  if (gens.length > 0) {
    let gAtk = 0;
    let gDef = 0;
    let gLog = 0;
    let gPlan = 0;
    for (let i = 0; i < gens.length; i++) {
      gAtk += gens[i].attack;
      gDef += gens[i].defense;
      gLog += gens[i].logistics;
      gPlan += gens[i].planning;
    }
    const inv = 1 / gens.length;
    atk += gAtk * inv;
    def += gDef * inv;
    log += gLog * inv;
    plan += gPlan * inv;
  }
  // Normalized command bonuses from Field Marshal + Generals (capped for balance)
  const combat = clamp(((atk + def) * 0.5 - 3) * 0.025, 0, 0.28);
  const supply = clamp((log - 1.5) * 0.03, 0, 0.28);
  const airDefense = clamp((def - 1.5) * 0.02, 0, 0.22);
  const airPower = clamp((plan - 1.5) * 0.025, 0, 0.25);
  const techTransfer = clamp((plan - 2) * 0.015, 0, 0.15);
  return { combat, supply, airDefense, airPower, techTransfer };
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
  /** Ground attack and defence, from command decisions. */
  commandBonus: number;
}

const profileSums = new Map<string, Readonly<AggregatedLeaderBonuses>>();

/** The leaders of a profile never change, so their sum is made once, with and without the head of state of 2000. */
function sumProfileLeaders(id: string, replaced: boolean): Readonly<AggregatedLeaderBonuses> {
  const key = replaced ? `${id}+` : id;
  const known = profileSums.get(key);
  if (known) return known;
  const profile = getCountryProfile(id);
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
    commandBonus: 0,
  };
  for (const leader of replaced ? profile.politicalLeaders.slice(1) : profile.politicalLeaders) {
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
  profileSums.set(key, out);
  return out;
}

export function leaderBonuses(w: WorldState, c: number): AggregatedLeaderBonuses {
  // The first entry is the year-2000 head of state: a successor's traits replace theirs, never add to them.
  const replaced = w.activeLeaderIds?.length > c && hasNewHeadOfState(w, c);
  const out = { ...sumProfileLeaders(w.ids[c], replaced) };
  if (w.activeLeaderIds && w.activeLeaderIds.length > c) {
    const succ = getSuccessionTraitDeltas(w, c);
    out.stabilityMonthly += succ.stabilityMonthly;
    out.gdpGrowthPct += succ.gdpGrowthPct;
    out.diplomacyBonus += succ.diplomacyBonus;
    out.defenseEfficiency += succ.defenseEfficiency;
    out.domesticIndustryBonus += succ.domesticIndustryBonus;
    out.intelBonus += succ.intelBonus;
    out.armyUpkeepDiscount += succ.upkeepDiscount;
  }
  const decided = decisionModifiers(w.ids[c], w.completedFocuses?.[c] ?? []);
  out.armyUpkeepDiscount += decided.upkeepDiscount;
  out.intelBonus += decided.intelBonus;
  out.commandBonus = decided.commandBonus + (treeValue(w, c, 'divisionOrg') + treeValue(w, c, 'coalitionAttack')) / 100;
  return out;
}

/** What the three parts of the military power have in common. */
interface PowerInputs {
  cmd: ReturnType<typeof commanderBonuses>;
  bld: ReturnType<typeof getBuildingCombatBonuses>;
  leverage: ReturnType<typeof computeArmsLeverage>;
  commandBonus: number;
}

const powerInputs = (w: WorldState, c: number): PowerInputs => ({
  cmd: commanderBonuses(w, c),
  bld: getBuildingCombatBonuses(w, c),
  leverage: computeArmsLeverage(w, c),
  commandBonus: leaderBonuses(w, c).commandBonus,
});

export function groundAttack(w: WorldState, c: number, shared: PowerInputs = powerInputs(w, c)): number {
  const tankMul = tankArmorCombatMultiplier(w, c);
  const { cmd, bld, leverage } = shared;
  const comp = getCompanyBonuses(w, c);
  const noFlyMul = hasActiveUnscMeasure(w, c, 'NO_FLY_ZONE') ? 0.7 : 1.0;

  let s = 0;
  const divs = w.divisions[c];
  if (divs && divs.length > 0) {
    const equipped = armyStats(w, c);
    for (let i = 0; i < divs.length; i++) {
      const d = divs[i];
      if (d.strength <= 0) continue;
      const strMul = d.strength / 100;
      const stats = equipped(d.stats);
      const softPart = stats.softAttack * strMul * 0.1;
      const hardPart = stats.hardAttack * strMul * 0.08 * tankMul;
      s += softPart + hardPart;
    }
  } else {
    s += getEquipmentCount(w, c, 'infantryGear') * 0.005 + getEquipmentCount(w, c, 'armor') * 0.1 * tankMul;
  }

  const airPow =
    (getEquipmentCount(w, c, 'fighters') * 0.14 + getEquipmentCount(w, c, 'casBombers') * 0.25) *
    (1 + cmd.airPower + bld.airbaseBonus) *
    noFlyMul;
  s += airPow;

  const reliabilityMul = 1 - leverage.reliabilityPenalty;
  const blocReadiness = 1 + getDefenseBlocReadinessBonus(w, c);
  const sat = getSatelliteBonuses(w, c);
  const satMul = 1 + sat.reconAttackBonus + sat.commsTempoBonus;
  const detMul = w.strategicMunitions ? getDeterrenceCombatModifiers(w, c).munitionsCombatMul : 1;
  const command = 1 + shared.commandBonus;
  return s * (1 + cmd.combat) * reliabilityMul * blocReadiness * satMul * detMul * comp.equipmentQualityMul * command;
}

export function groundDefense(w: WorldState, c: number, shared: PowerInputs = powerInputs(w, c)): number {
  const tankMul = tankArmorCombatMultiplier(w, c);
  const { cmd, bld, leverage } = shared;
  const comp = getCompanyBonuses(w, c);
  const noFlyMul = hasActiveUnscMeasure(w, c, 'NO_FLY_ZONE') ? 0.7 : 1.0;

  let s = 0;
  const divs = w.divisions[c];
  if (divs && divs.length > 0) {
    const equipped = armyStats(w, c);
    for (let i = 0; i < divs.length; i++) {
      const d = divs[i];
      if (d.strength <= 0) continue;
      const strMul = d.strength / 100;
      const armorBonus = d.stats.hardAttack > 0 ? 1 + (tankMul - 1) * 0.25 : 1;
      s += equipped(d.stats).defense * strMul * 0.13 * armorBonus;
    }
  } else {
    s += getEquipmentCount(w, c, 'infantryGear') * 0.006 + getEquipmentCount(w, c, 'artillery') * 0.05;
  }

  const airDef =
    (getEquipmentCount(w, c, 'fighters') * 0.12 + getEquipmentCount(w, c, 'supportGear') * 0.012) *
    (1 + cmd.airPower * 0.7 + bld.airbaseBonus * 0.7) *
    noFlyMul;
  s += airDef;

  const reliabilityMul = 1 - leverage.reliabilityPenalty;
  const blocReadiness = 1 + getDefenseBlocReadinessBonus(w, c);
  const sat = getSatelliteBonuses(w, c);
  const satMul = 1 + sat.commsTempoBonus;
  const detMod = w.strategicMunitions
    ? getDeterrenceCombatModifiers(w, c)
    : { munitionsCombatMul: 1, homelandDefenseBonus: 0 };
  const detDefMul = detMod.munitionsCombatMul * (1 + detMod.homelandDefenseBonus + bld.landFortDefenseBonus);
  return (s * (1 + cmd.combat * 0.85) * reliabilityMul * blocReadiness * satMul * detDefMul * comp.equipmentQualityMul) * (1 + shared.commandBonus);
}

export function interceptPower(w: WorldState, c: number, shared: PowerInputs = powerInputs(w, c)): number {
  const s =
    w.interceptors[c] * 0.08 +
    getEquipmentCount(w, c, 'fighters') * 0.14 +
    getEquipmentCount(w, c, 'supportGear') * 0.01;
  const sat = getSatelliteBonuses(w, c);
  const { cmd, bld, leverage } = shared;
  return (
    s *
    (1 + cmd.airDefense + bld.antiAirInterceptBonus) *
    (1 + (treeValue(w, c, 'airDefense') + treeValue(w, c, 'missileDefense')) / 100) *
    (1 - leverage.reliabilityPenalty * 0.6) *
    sat.earlyWarningInterceptMul
  );
}

/** Expeditionary power-projection capability (0..1) based on fleets, aircraft & Naval Bases. */
export function projectionScore(w: WorldState, c: number): number {
  const navBonus = 1 + getBuildingCombatBonuses(w, c).navalBaseProjectionBonus;
  const p =
    getEquipmentCount(w, c, 'warships') * 0.9 * navBonus +
    getEquipmentCount(w, c, 'transportShips') * 0.65 * navBonus +
    getEquipmentCount(w, c, 'fighters') * 0.12 +
    getEquipmentCount(w, c, 'casBombers') * 0.2 +
    getEquipmentCount(w, c, 'transportPlanes') * 0.35;
  return clamp(p / (p + 28), 0, 1);
}

/** Aggregate composite military power score for UI ranking & AI threat estimation. */
export function militaryPower(w: WorldState, c: number): number {
  const ammoFactor = 1 + clamp((w.missiles[c] + w.drones[c] * 0.35 + w.interceptors[c] * 0.5) / 800, 0, 0.55);
  const shared = powerInputs(w, c);
  return (groundAttack(w, c, shared) * 0.55 + groundDefense(w, c, shared) * 0.45 + interceptPower(w, c, shared) * 0.35) * ammoFactor;
}

/** The military power of every nation today, for callers that need them all at once. */
export function allMilitaryPowers(w: WorldState): Float64Array {
  const out = new Float64Array(w.n);
  for (let c = 0; c < w.n; c++) out[c] = militaryPower(w, c);
  return out;
}
