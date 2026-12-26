/**
 * DAILY TICK — Focus Tree progression & completion effects + CausalEvent emission.
 */
import { changeCorruption } from '../corruption';
import { withTensionSource } from '../worldTension';
import { asHistory } from '../rivalry';
import { dayToDate } from '../calendar';
import { applyTreeEffects, treeModsDailyTick } from './treeEffects';
import { treeValue } from './treeValues';
import type { TreeDecision } from '../../data/trees';
import { dueDefaults, treeDecision } from './treeRules';
import { COUNTRIES } from '../../data/countries';
import { getFocusNode, type DefenseIndustryLevel } from '../../data/profiles';
import type { ForcePackageId } from '../../data/types';
import { emitEvent, setCause } from '../causality';
import { getCompanyBonuses } from '../companies';
import { getNationContentPack, type DecisionNode } from '../contentPacks';
import { educationResearchSpeedMul } from '../economy';
import { addEquipment } from '../equipment';
import { triggerDecisionDoneNewspaper } from '../pulse';
import { promoteIndustryLevel, unlockSatellite } from '../industry';
import { CAUSE_SLOT, type WorldState } from '../types';
import { addRelation, clamp, treasuryFloor } from '../util';

export interface DecisionCostInfo {
  treasuryB: number;
  politicalPower: number;
  durationDays: number;
}

export function getContentPackDecisionNode(nationId: string, focusId: string): DecisionNode | undefined {
  return getNationContentPack(nationId)?.decisionTree.find((n) => n.id === focusId);
}

export function getDecisionCost(w: WorldState, c: number, focusId: string): DecisionCostInfo | null {
  // Tree-file decisions cost time only.
  const fromFile = treeDecision(w, c, focusId);
  if (fromFile) return { treasuryB: 0, politicalPower: 0, durationDays: fromFile.days };
  const dn = getContentPackDecisionNode(w.ids[c], focusId);
  if (dn) {
    return {
      treasuryB: Math.round((dn.costMoney / 1000) * 100) / 100,
      politicalPower: dn.costPoliticalPower,
      durationDays: dn.costDays,
    };
  }
  const fn = getFocusNode(w.ids[c], focusId);
  if (fn) {
    return {
      treasuryB: Math.round(clamp(w.gdpBillions[c] * 0.003 * fn.tier, 0.1, 15) * 100) / 100,
      politicalPower: 15 + fn.tier * 10,
      durationDays: fn.durationDays,
    };
  }
  return null;
}

function completeTreeDecision(w: WorldState, c: number, node: TreeDecision): void {
  if (w.ids[c] === 'PSE') w.palestine.log[node.id] = w.day;
  const id = emitEvent(w, 'focus_completed', c, -1, [], w.completedFocuses[c].length, node.name);
  setCause(w, c, CAUSE_SLOT.focus, id);
  triggerDecisionDoneNewspaper(w, c, node.id, node.name, node.gives, id);
  // What the leaders of other nations decide in their trees is the story of the era; the player's choice is not.
  withTensionSource({ actor: c, textAr: node.name, decision: true }, () => {
    if (c === w.player) applyTreeEffects(w, c, node.effects);
    else asHistory(w, () => applyTreeEffects(w, c, node.effects));
  });
}

/** Returns the tension added by choices that lapsed to their default today: part of today's story, not a second one. */
export function dailyFocusTick(w: WorldState): number {
  let defaultTension = 0;
  treeModsDailyTick(w, dayToDate(w.day).day === 1);
  for (let c = 0; c < w.n; c++) {
    for (const node of dueDefaults(w, c)) {
      w.completedFocuses[c].push(node.id);
      completeTreeDecision(w, c, node);
      const tension = node.effects.worldTension;
      if (typeof tension === 'number') defaultTension = Math.max(defaultTension, tension);
    }
  }
  for (let c = 0; c < w.n; c++) {
    const active = w.activeFocus[c];
    if (!active) continue;
    const branch = treeDecision(w, c, active.focusId)?.branch;
    const domestic = branch === 'economy' || branch === 'society' ? treeValue(w, c, 'domesticDecisionSpeed') : 0;
    active.daysDone +=
      educationResearchSpeedMul(w, c) *
      getCompanyBonuses(w, c).researchSpeedMul *
      (1 + (treeValue(w, c, 'researchSpeed') + domestic) / 100);
    if (active.daysDone >= active.durationDays) completeActiveDecision(w, c);
  }
  return defaultTension;
}

/** The decision under way is finished and takes effect. False when there is none. */
export function completeActiveDecision(w: WorldState, c: number): boolean {
  const active = w.activeFocus[c];
  if (!active) return false;
  w.activeFocus[c] = null;
  if (!w.completedFocuses[c].includes(active.focusId)) {
    w.completedFocuses[c].push(active.focusId);
  }
  w.stats.focusesCompleted++;

  const fromFile = treeDecision(w, c, active.focusId);
  if (fromFile) {
    completeTreeDecision(w, c, fromFile);
    return true;
  }

  const decisionNode = getContentPackDecisionNode(w.ids[c], active.focusId);
  if (decisionNode) {
    const fx = decisionNode.effects;
    if (fx.nationalCohesion) w.stability[c] = clamp(w.stability[c] + fx.nationalCohesion * 45, 0, 100);
    if (fx.stability) w.stability[c] = clamp(w.stability[c] + fx.stability * 45, 0, 100);
    if (fx.unrestRate) w.stability[c] = clamp(w.stability[c] - fx.unrestRate * 35, 0, 100);
    if (fx.taxRevenue) {
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + fx.taxRevenue * 3.0, -4, 10);
      w.treasury[c] = Math.round(clamp(w.treasury[c] + w.gdpBillions[c] * fx.taxRevenue * 0.12, treasuryFloor(w, c), 100_000) * 100) / 100;
    }
    if (fx.investmentRate) w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + fx.investmentRate * 3.8, -4, 10);
    if (fx.industrialCapacity) {
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + fx.industrialCapacity * 3.2, -4, 10);
      w.domesticEquipmentShare[c] = clamp(w.domesticEquipmentShare[c] + fx.industrialCapacity * 0.55, 0, 0.98);
    }
    if (fx.techLocalization) {
      w.domesticEquipmentShare[c] = clamp(w.domesticEquipmentShare[c] + fx.techLocalization * 0.85, 0, 0.98);
    }
    if (fx.oilProduction || fx.oilRevenueMultiplier) {
      const energyBoost = (fx.oilProduction ?? 0) * 35 + (fx.oilRevenueMultiplier ?? 0) * 25;
      w.baseEnergyBalance[c] = clamp(w.baseEnergyBalance[c] + energyBoost, -100, 100);
      w.energyBalance[c] = clamp(w.energyBalance[c] + energyBoost, -100, 100);
    }
    if (fx.groundCombat || fx.militaryTraining) {
      const addArmor = Math.round(Math.max(15, ((fx.groundCombat ?? 0) + (fx.militaryTraining ?? 0)) * 450));
      addEquipment(w, c, 'armor', addArmor);
    }
    if (fx.airSuperiority) {
      addEquipment(w, c, 'fighters', Math.round(Math.max(6, fx.airSuperiority * 180)));
      w.missiles[c] += Math.round(fx.airSuperiority * 180);
    }
    if (fx.airDefense) {
      addEquipment(w, c, 'supportGear', Math.round(Math.max(10, fx.airDefense * 250)));
      w.interceptors[c] += Math.round(fx.airDefense * 240);
    }
    if (fx.navalPower) {
      addEquipment(w, c, 'warships', Math.round(Math.max(1, fx.navalPower * 40)));
    }
    if (fx.strategicDeterrence) {
      w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + fx.strategicDeterrence * 65, 0, 100);
      w.drones[c] += Math.round(fx.strategicDeterrence * 160);
    }
    if (fx.internalSecurity || fx.bureaucraticEfficiency) {
      const corrCut = ((fx.internalSecurity ?? 0) + (fx.bureaucraticEfficiency ?? 0)) * 28;
      changeCorruption(w, c, -corrCut);
    }
    if (fx.politicalPowerChange) {
      w.politicalPower[c] = Math.round(clamp(w.politicalPower[c] + fx.politicalPowerChange * 120, 0, 2000) * 100) / 100;
    }
    if (fx.diplomaticInfluence || fx.internationalOpinionChange || fx.internationalStanding) {
      const relDelta = Math.round(
        ((fx.diplomaticInfluence ?? 0) + (fx.internationalOpinionChange ?? 0) + (fx.internationalStanding ?? 0)) * 45,
      );
      if (relDelta !== 0) {
        for (const nb of w.adjacency[c]) addRelation(w, c, nb, relDelta);
        for (let o = 0; o < w.n; o++) {
          if (o !== c && COUNTRIES[o].aiTier === 1) addRelation(w, c, o, Math.round(relDelta * 0.6));
        }
      }
    }

    const id = emitEvent(w, 'focus_completed', c, -1, [], w.completedFocuses[c].length, decisionNode.name);
    setCause(w, c, CAUSE_SLOT.focus, id);
    if (decisionNode.unlockSatellite) unlockSatellite(w, c, decisionNode.unlockSatellite, [id]);
    if (fx.investmentRate || fx.industrialCapacity || fx.taxRevenue) setCause(w, c, CAUSE_SLOT.gdp, id);
    if (fx.stability || fx.unrestRate) setCause(w, c, CAUSE_SLOT.stability, id);
    if ((fx.techLocalization ?? 0) >= 0.08 && w.industryLevel[c] < 3) {
      promoteIndustryLevel(w, c, (w.industryLevel[c] + 1) as DefenseIndustryLevel, [id]);
    }
    return true;
  }

  const node = getFocusNode(w.ids[c], active.focusId);
  if (!node) return true;

  const fx = node.effects;
  if (fx.baseGrowthDelta) w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + fx.baseGrowthDelta, -4, 10);
  if (fx.gdpPctBoost) w.gdpBillions[c] = clamp(w.gdpBillions[c] * (1 + fx.gdpPctBoost), 0.2, 250_000);
  if (fx.debtDelta) w.debtToGdp[c] = clamp(w.debtToGdp[c] + fx.debtDelta, 0, 300);
  if (fx.inflationDelta) w.inflation[c] = clamp(w.inflation[c] + fx.inflationDelta, -2, 120);
  if (fx.stabilityDelta) w.stability[c] = clamp(w.stability[c] + fx.stabilityDelta, 0, 100);
  if (fx.energyDelta) {
    w.baseEnergyBalance[c] = clamp(w.baseEnergyBalance[c] + fx.energyDelta, -100, 100);
    w.energyBalance[c] = clamp(w.energyBalance[c] + fx.energyDelta, -100, 100);
  }
  if (fx.milSpendDelta) w.milSpendPct[c] = clamp(w.milSpendPct[c] + fx.milSpendDelta, 0.5, 15);
  if (fx.missilesAdd) w.missiles[c] += fx.missilesAdd;
  if (fx.dronesAdd) w.drones[c] += fx.dronesAdd;
  if (fx.interceptorsAdd) w.interceptors[c] += fx.interceptorsAdd;

  if (fx.forceAdds) {
    for (const [pkgId, add] of Object.entries(fx.forceAdds) as Array<[ForcePackageId, number]>) {
      if (!add || add <= 0) continue;
      if (pkgId === 'armor') addEquipment(w, c, 'armor', Math.round(add * 35));
      else if (pkgId === 'air') addEquipment(w, c, 'fighters', Math.round(add * 14));
      else if (pkgId === 'ad') addEquipment(w, c, 'supportGear', Math.round(add * 25));
      else if (pkgId === 'naval') addEquipment(w, c, 'warships', Math.max(1, Math.round(add * 2)));
      else addEquipment(w, c, 'infantryGear', Math.round(add * 250));
    }
  }

  if (fx.relationsScope && fx.relationsDelta) {
    const delta = fx.relationsDelta;
    if (fx.relationsScope === 'neighbors') {
      for (const nb of w.adjacency[c]) addRelation(w, c, nb, delta);
    } else {
      for (let o = 0; o < w.n; o++) {
        if (o === c) continue;
        const other = COUNTRIES[o];
        if (fx.relationsScope === 'gcc' && other.bloc === 'gcc') addRelation(w, c, o, delta);
        else if (fx.relationsScope === 'west' && other.bloc === 'west') addRelation(w, c, o, delta);
        else if (fx.relationsScope === 'major' && other.aiTier === 1) addRelation(w, c, o, delta);
      }
    }
  }

  const id = emitEvent(w, 'focus_completed', c, -1, [], w.completedFocuses[c].length, node.nameAr);
  setCause(w, c, CAUSE_SLOT.focus, id);
  if (fx.baseGrowthDelta || fx.gdpPctBoost) setCause(w, c, CAUSE_SLOT.gdp, id);
  if (fx.stabilityDelta) setCause(w, c, CAUSE_SLOT.stability, id);

  // Defense Industry upgrades from Focus Tree
  if (fx.unlockIndustryLevel !== undefined && w.industryLevel[c] < fx.unlockIndustryLevel) {
    promoteIndustryLevel(w, c, fx.unlockIndustryLevel, [id]);
  } else if (fx.industryLevelUp && w.industryLevel[c] < 3) {
    promoteIndustryLevel(w, c, (w.industryLevel[c] + 1) as DefenseIndustryLevel, [id]);
  }

  // Tech-Tree Orbital Satellite unlocks (M3-A)
  if (fx.unlockSatellite) {
    unlockSatellite(w, c, fx.unlockSatellite, [id]);
  }
  return true;
}
