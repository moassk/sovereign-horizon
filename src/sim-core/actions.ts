/**
 * State-changing geopolitical, economic, focus, and military actions
 * shared by the player and 3-Tier AI. Every major action emits a CausalEvent.
 */
import { FORCE_PACKAGES, FORCE_PACKAGE_COUNT } from '../data/forcePackages';
import { getCountryProfile, getFocusNode } from '../data/profiles';
import { triggerCollectiveDefense } from './blocs';
import { emitEvent, getCause, setCause } from './causality';
import {
  adjustWorldTension,
  isCountryDemilitarized,
  triggerGuaranteesAndCoalitions,
} from './diplomacyWar';
import {
  computeBudget,
  PILLAR_LEVEL_LABELS_AR,
  PP_COSTS,
  spendTreasuryOrDebt,
  syncCashflow,
} from './economy';
import { evaluatePlayerMilitaryDefeat } from './occupation';
import { DEMILITARIZE_MAX_MIL_SPEND } from './peaceConference';
import { triggerWarNewspaper } from './pulse';
import { chance } from './rng';
import { getContentPackDecisionNode, getDecisionCost } from './systems/focus';
import { CAUSE_SLOT, type BudgetPillarLevel, type CasusBelliType, type War, type WorldState } from './types';
import {
  addRelation,
  clamp,
  findWar,
  hasSanctions,
  isAdjacent,
  isAllied,
  leaderBonuses,
  projectionScore,
  rel,
} from './util';

export function setPolicies(
  w: WorldState,
  c: number,
  patch: {
    taxLevel?: number;
    milSpendPct?: number;
    infraInvestment?: number;
    debtRepayment?: number;
    eduBudget?: BudgetPillarLevel;
    secBudget?: BudgetPillarLevel;
    welfareBudget?: BudgetPillarLevel;
  },
  emitLog = true,
): boolean {
  let changed = false;
  const pillarChanges: string[] = [];

  const pillarRequested =
    (patch.eduBudget !== undefined && Math.round(clamp(patch.eduBudget, 0, 2)) !== Math.round(w.eduBudget[c])) ||
    (patch.secBudget !== undefined && Math.round(clamp(patch.secBudget, 0, 2)) !== Math.round(w.secBudget[c])) ||
    (patch.welfareBudget !== undefined && Math.round(clamp(patch.welfareBudget, 0, 2)) !== Math.round(w.welfareBudget[c]));

  const sliderRequested =
    (patch.taxLevel !== undefined && Math.abs(clamp(patch.taxLevel, 10, 38) - w.taxLevel[c]) > 1e-4) ||
    (patch.milSpendPct !== undefined && Math.abs(clamp(patch.milSpendPct, 0.5, 15) - w.milSpendPct[c]) > 1e-4) ||
    (patch.infraInvestment !== undefined && Math.abs(clamp(patch.infraInvestment, 0, 6) - w.infraInvestment[c]) > 1e-4) ||
    (patch.debtRepayment !== undefined && Math.abs(clamp(patch.debtRepayment, 0, 5) - w.debtRepayment[c]) > 1e-4);

  if (!pillarRequested && !sliderRequested) return false;

  const ppCost = pillarRequested ? PP_COSTS.policyPillarShift : PP_COSTS.policySliderShift;
  if (c === w.player && w.politicalPower[c] < ppCost) return false;
  if (patch.taxLevel !== undefined) {
    const v = clamp(patch.taxLevel, 10, 38);
    if (Math.abs(v - w.taxLevel[c]) > 1e-4) {
      w.taxLevel[c] = v;
      changed = true;
    }
  }
  if (patch.milSpendPct !== undefined) {
    const maxMil = isCountryDemilitarized(w, c) ? DEMILITARIZE_MAX_MIL_SPEND : 15;
    const v = clamp(patch.milSpendPct, 0.5, maxMil);
    if (Math.abs(v - w.milSpendPct[c]) > 1e-4) {
      w.milSpendPct[c] = v;
      changed = true;
    }
  }
  if (patch.infraInvestment !== undefined) {
    const v = clamp(patch.infraInvestment, 0, 6);
    if (Math.abs(v - w.infraInvestment[c]) > 1e-4) {
      w.infraInvestment[c] = v;
      changed = true;
    }
  }
  if (patch.debtRepayment !== undefined) {
    const v = clamp(patch.debtRepayment, 0, 5);
    if (Math.abs(v - w.debtRepayment[c]) > 1e-4) {
      w.debtRepayment[c] = v;
      changed = true;
    }
  }
  if (patch.eduBudget !== undefined) {
    const v = Math.round(clamp(patch.eduBudget, 0, 2)) as BudgetPillarLevel;
    if (Math.round(w.eduBudget[c]) !== v) {
      w.eduBudget[c] = v;
      changed = true;
      pillarChanges.push(`التعليم والأبحاث: ${PILLAR_LEVEL_LABELS_AR[v]}`);
    }
  }
  if (patch.secBudget !== undefined) {
    const v = Math.round(clamp(patch.secBudget, 0, 2)) as BudgetPillarLevel;
    const prev = Math.round(w.secBudget[c]);
    if (prev !== v) {
      w.secBudget[c] = v;
      changed = true;
      // Short-term stability/elite friction when escalating anti-corruption while corruption is elevated
      if (v === 2 && prev < 2 && w.corruption[c] >= 45) {
        w.stability[c] = clamp(w.stability[c] - 1.8, 0, 100);
        pillarChanges.push(`الأمن ومكافحة الفساد: ${PILLAR_LEVEL_LABELS_AR[v]} (احتكاك نخبوي مؤقت -1.8 استقرار)`);
      } else {
        pillarChanges.push(`الأمن ومكافحة الفساد: ${PILLAR_LEVEL_LABELS_AR[v]}`);
      }
    }
  }
  if (patch.welfareBudget !== undefined) {
    const v = Math.round(clamp(patch.welfareBudget, 0, 2)) as BudgetPillarLevel;
    if (Math.round(w.welfareBudget[c]) !== v) {
      w.welfareBudget[c] = v;
      changed = true;
      pillarChanges.push(`الرعاية الاجتماعية: ${PILLAR_LEVEL_LABELS_AR[v]}`);
    }
  }
  if (changed) {
    if (c === w.player) {
      w.politicalPower[c] = Math.round(Math.max(0, w.politicalPower[c] - ppCost) * 100) / 100;
    } else {
      w.politicalPower[c] = Math.round(Math.max(0, w.politicalPower[c] - Math.min(w.politicalPower[c], ppCost)) * 100) / 100;
    }
    w.budgetBalance[c] = computeBudget(w, c);
    syncCashflow(w, c);
  }
  if (changed && emitLog) {
    if (pillarChanges.length > 0) {
      const pid = emitEvent(
        w,
        'budget_pillar_shift',
        c,
        -1,
        [getCause(w, c, CAUSE_SLOT.debt), getCause(w, c, CAUSE_SLOT.stability)],
        w.budgetBalance[c],
        pillarChanges.join(' · '),
      );
      setCause(w, c, CAUSE_SLOT.gdp, pid);
      setCause(w, c, CAUSE_SLOT.stability, pid);
    } else {
      const id = emitEvent(
        w,
        'policy_change',
        c,
        -1,
        [getCause(w, c, CAUSE_SLOT.debt), getCause(w, c, CAUSE_SLOT.gdp)],
        w.taxLevel[c],
      );
      setCause(w, c, CAUSE_SLOT.gdp, id);
    }
  }
  return changed;
}

export function canStartFocus(w: WorldState, c: number, focusId: string): boolean {
  if (w.activeFocus[c] !== null) return false;
  const done = w.completedFocuses[c];
  if (done.includes(focusId)) return false;

  const dn = getContentPackDecisionNode(w.ids[c], focusId);
  if (dn) {
    for (const pre of dn.prerequisites) {
      if (!done.includes(pre)) return false;
    }
    if (c === w.player) {
      const costB = Math.round((dn.costMoney / 1000) * 100) / 100;
      if (w.treasury[c] < costB || w.politicalPower[c] < dn.costPoliticalPower) return false;
    }
    return true;
  }

  const node = getFocusNode(w.ids[c], focusId);
  if (!node) return false;
  for (const pre of node.prerequisites) {
    if (!done.includes(pre)) return false;
  }
  if (node.mutuallyExclusive) {
    for (const ex of node.mutuallyExclusive) {
      if (done.includes(ex)) return false;
    }
  }
  if (c === w.player) {
    const cost = getDecisionCost(w, c, focusId);
    if (cost && (w.treasury[c] < cost.treasuryB || w.politicalPower[c] < cost.politicalPower)) {
      return false;
    }
  }
  return true;
}

export function startFocus(w: WorldState, c: number, focusId: string): boolean {
  if (!canStartFocus(w, c, focusId)) return false;
  const cost = getDecisionCost(w, c, focusId);
  if (!cost) return false;

  if (c === w.player) {
    w.treasury[c] = Math.round((w.treasury[c] - cost.treasuryB) * 100) / 100;
    w.politicalPower[c] = Math.round(Math.max(0, w.politicalPower[c] - cost.politicalPower) * 100) / 100;
  } else {
    w.treasury[c] = Math.round(Math.max(0, w.treasury[c] - cost.treasuryB) * 100) / 100;
    w.politicalPower[c] = Math.round(Math.max(0, w.politicalPower[c] - cost.politicalPower) * 100) / 100;
  }

  w.activeFocus[c] = {
    focusId,
    daysDone: 0,
    durationDays: cost.durationDays,
  };
  return true;
}

export function assignCommander(w: WorldState, c: number, commanderId: string): boolean {
  const profile = getCountryProfile(w.ids[c]);
  if (!profile.militaryCommanders.some((cmd) => cmd.id === commanderId)) return false;
  w.activeCommander[c] = commanderId;
  return true;
}

export function recruitForcePackage(
  w: WorldState,
  c: number,
  packageIndex: number,
  amount = 1,
): boolean {
  if (packageIndex < 0 || packageIndex >= FORCE_PACKAGE_COUNT || amount <= 0) return false;
  const pkg = FORCE_PACKAGES[packageIndex];
  const leader = leaderBonuses(w, c);
  const discount = clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount, 0, 0.35);
  const costBillions = pkg.recruitCostB * amount * (1 - discount);
  const costRatio = costBillions / Math.max(10, w.gdpBillions[c]);
  const debtHit = clamp(costRatio * 100, 0.2, 6.5);
  if (w.treasury[c] < costBillions && w.debtToGdp[c] + debtHit > 290) return false;

  w.forces[c * FORCE_PACKAGE_COUNT + packageIndex] += amount;
  spendTreasuryOrDebt(w, c, costBillions, debtHit);
  const id = emitEvent(
    w,
    'force_recruited',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    amount,
    pkg.nameAr,
  );
  setCause(w, c, CAUSE_SLOT.debt, id);
  return true;
}

export function stockpileAmmo(
  w: WorldState,
  c: number,
  kind: 'missiles' | 'drones' | 'interceptors',
): boolean {
  const leader = leaderBonuses(w, c);
  const debtHit = 1.2 * (1 - leader.defenseEfficiency);
  const costBillions = Math.round(clamp((debtHit / 100) * w.gdpBillions[c] * 0.45, 0.15, 20) * 100) / 100;
  if (w.treasury[c] < costBillions && w.debtToGdp[c] + debtHit > 290) return false;

  const scale = clamp(Math.pow(w.gdpBillions[c] / 120, 0.45), 0.7, 3.0);
  let added = 0;
  let label = '';
  if (kind === 'missiles') {
    added = Math.round(35 * scale);
    w.missiles[c] += added;
    label = 'صواريخ دقيقة';
  } else if (kind === 'drones') {
    added = Math.round(70 * scale);
    w.drones[c] += added;
    label = 'طائرات مسيّرة';
  } else {
    added = Math.round(65 * scale);
    w.interceptors[c] += added;
    label = 'صواريخ اعتراضية';
  }
  spendTreasuryOrDebt(w, c, costBillions, debtHit);
  emitEvent(w, 'ammo_stockpiled', c, -1, [getCause(w, c, CAUSE_SLOT.war)], added, label);
  return true;
}

export function improveRelations(w: WorldState, a: number, b: number, causes: Array<number | null> = []): boolean {
  if (a === b || a < 0 || b < 0 || findWar(w, a, b)) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.improveRelations) return false;
  w.politicalPower[a] = Math.round(Math.max(0, w.politicalPower[a] - PP_COSTS.improveRelations) * 100) / 100;
  const dipMod = leaderBonuses(w, a).diplomacyBonus;
  const bonus = clamp(1 + dipMod, 0.5, 1.8);
  const gain = Math.round(10 * bonus);
  addRelation(w, a, b, gain);
  const id = emitEvent(
    w,
    'relations_improved',
    a,
    b,
    causes,
    w.relations[a * w.n + b],
    Math.abs(dipMod) >= 0.08
      ? dipMod > 0
        ? `تأثير القيادة الدبلوماسية (+${Math.round(dipMod * 100)}%)`
        : `عبء السمات الدبلوماسية (${Math.round(dipMod * 100)}%)`
      : undefined,
  );
  setCause(w, b, CAUSE_SLOT.diplomacy, id);
  setCause(w, a, CAUSE_SLOT.diplomacy, id);
  return true;
}

export function canFormAlliance(w: WorldState, a: number, b: number): boolean {
  if (a === b || a < 0 || b < 0) return false;
  if (isAllied(w, a, b) || findWar(w, a, b)) return false;
  if (hasSanctions(w, a, b) || hasSanctions(w, b, a)) return false;
  return rel(w, a, b) >= 35;
}

export function formAlliance(w: WorldState, a: number, b: number, causes: Array<number | null> = []): boolean {
  if (!canFormAlliance(w, a, b)) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.formAlliance) return false;
  w.politicalPower[a] = Math.round(Math.max(0, w.politicalPower[a] - PP_COSTS.formAlliance) * 100) / 100;
  w.alliances[a * w.n + b] = 1;
  w.alliances[b * w.n + a] = 1;
  addRelation(w, a, b, 15);
  w.stats.alliancesFormed++;
  const id = emitEvent(
    w,
    'alliance_formed',
    a,
    b,
    [...causes, getCause(w, a, CAUSE_SLOT.diplomacy)],
    w.relations[a * w.n + b],
  );
  setCause(w, a, CAUSE_SLOT.diplomacy, id);
  setCause(w, b, CAUSE_SLOT.diplomacy, id);
  return true;
}

export function breakAlliance(w: WorldState, a: number, b: number): boolean {
  if (!isAllied(w, a, b)) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.breakAlliance) return false;
  w.politicalPower[a] = Math.round(Math.max(0, w.politicalPower[a] - PP_COSTS.breakAlliance) * 100) / 100;
  w.alliances[a * w.n + b] = 0;
  w.alliances[b * w.n + a] = 0;
  addRelation(w, a, b, -22);
  const id = emitEvent(w, 'alliance_broken', a, b, [], w.relations[a * w.n + b]);
  setCause(w, a, CAUSE_SLOT.diplomacy, id);
  setCause(w, b, CAUSE_SLOT.diplomacy, id);
  return true;
}

export function imposeSanctions(w: WorldState, a: number, b: number, causes: Array<number | null> = []): boolean {
  if (a === b || a < 0 || b < 0 || hasSanctions(w, a, b)) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.imposeSanctions) return false;
  w.politicalPower[a] = Math.round(Math.max(0, w.politicalPower[a] - PP_COSTS.imposeSanctions) * 100) / 100;
  if (isAllied(w, a, b)) {
    w.alliances[a * w.n + b] = 0;
    w.alliances[b * w.n + a] = 0;
  }
  w.sanctions[a * w.n + b] = 1;
  addRelation(w, a, b, -24);
  w.stats.sanctionsImposed++;
  const id = emitEvent(
    w,
    'sanctions_imposed',
    a,
    b,
    [...causes, getCause(w, a, CAUSE_SLOT.diplomacy), getCause(w, b, CAUSE_SLOT.war)],
    w.relations[a * w.n + b],
  );
  setCause(w, b, CAUSE_SLOT.gdp, id);
  setCause(w, b, CAUSE_SLOT.diplomacy, id);
  return true;
}

export function liftSanctions(w: WorldState, a: number, b: number): boolean {
  if (!hasSanctions(w, a, b)) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.liftSanctions) return false;
  w.politicalPower[a] = Math.round(Math.max(0, w.politicalPower[a] - PP_COSTS.liftSanctions) * 100) / 100;
  w.sanctions[a * w.n + b] = 0;
  addRelation(w, a, b, 12);
  const id = emitEvent(w, 'sanctions_lifted', a, b, [], w.relations[a * w.n + b]);
  setCause(w, b, CAUSE_SLOT.diplomacy, id);
  return true;
}

export function canDeclareWar(w: WorldState, a: number, d: number): boolean {
  if (a === d || a < 0 || d < 0) return false;
  if (findWar(w, a, d)) return false;
  if (isAllied(w, a, d)) return false;
  return isAdjacent(w, a, d) || projectionScore(w, a) > 0.3;
}

export function startWar(
  w: WorldState,
  a: number,
  d: number,
  causes: Array<number | null> = [],
  intensity = 0.8,
  skipCollectiveDefense = false,
  meta?: {
    casusBelliType?: CasusBelliType | 'surprise';
    isSurpriseWar?: boolean;
    tensionOverrideDelta?: number;
  },
): War | null {
  if (!canDeclareWar(w, a, d)) return null;
  const expeditionary = !isAdjacent(w, a, d);
  const eventId = emitEvent(
    w,
    'war_declared',
    a,
    d,
    [...causes, getCause(w, a, CAUSE_SLOT.diplomacy), getCause(w, d, CAUSE_SLOT.diplomacy)],
    intensity,
  );
  const war: War = {
    id: w.nextWarId++,
    attacker: a,
    defender: d,
    startDay: w.day,
    front: 0,
    intensity: clamp(intensity, 0.25, 1),
    expeditionary,
    lastMilestone: 0,
    attackerLosses: 0,
    defenderLosses: 0,
    eventId,
    casusBelliType: meta?.casusBelliType,
    isSurpriseWar: meta?.isSurpriseWar ?? false,
    contributions: {
      [a]: { battlesWon: 0, casualtiesInflicted: 0 },
      [d]: { battlesWon: 0, casualtiesInflicted: 0 },
    },
  };
  w.wars.push(war);
  w.warExposure[a] += war.intensity;
  w.warExposure[d] += war.intensity;
  setCause(w, a, CAUSE_SLOT.war, eventId);
  setCause(w, d, CAUSE_SLOT.war, eventId);
  w.relations[a * w.n + d] = -100;
  w.relations[d * w.n + a] = -100;

  // Allies of defender sour sharply on the attacker
  for (let c = 0; c < w.n; c++) {
    if (c !== a && c !== d && isAllied(w, c, d)) {
      addRelation(w, c, a, -28);
    }
  }
  const tensionCool = 1 - clamp(leaderBonuses(w, a).tensionReduction + leaderBonuses(w, d).tensionReduction, 0, 0.35);
  const baseTensionDelta = meta?.tensionOverrideDelta ?? 8;
  adjustWorldTension(w, baseTensionDelta * tensionCool);
  w.stats.warsStarted++;
  triggerWarNewspaper(w, a, d, eventId);

  if (!skipCollectiveDefense) {
    triggerCollectiveDefense(w, a, d, eventId, (member, targetAttacker, causeId) => {
      if (canDeclareWar(w, member, targetAttacker)) {
        startWar(w, member, targetAttacker, [causeId], 0.65, true, {
          casusBelliType: 'defensiveCoalition',
          isSurpriseWar: false,
          tensionOverrideDelta: 2,
        });
      }
    });
    triggerGuaranteesAndCoalitions(w, a, d, eventId, Boolean(meta?.isSurpriseWar));
  }
  return war;
}

export type WarOutcome = 'attacker' | 'defender' | 'peace';

export function endWar(
  w: WorldState,
  war: War,
  outcome: WarOutcome,
  causes: Array<number | null> = [],
): number {
  const idx = w.wars.indexOf(war);
  if (idx >= 0) w.wars.splice(idx, 1);
  const { attacker: a, defender: d } = war;
  w.warExposure[a] = Math.max(0, w.warExposure[a] - war.intensity);
  w.warExposure[d] = Math.max(0, w.warExposure[d] - war.intensity);
  const outcomeCode = outcome === 'attacker' ? 1 : outcome === 'defender' ? -1 : 0;
  const eventId = emitEvent(w, 'war_ended', a, d, [war.eventId, ...causes], outcomeCode);

  const winner = outcome === 'attacker' ? a : outcome === 'defender' ? d : -1;
  const loser = outcome === 'attacker' ? d : outcome === 'defender' ? a : -1;
  if (winner >= 0) {
    w.warsWon[winner] = Math.min(60000, w.warsWon[winner] + 1);
    w.stability[winner] = clamp(w.stability[winner] + 5, 0, 100);
    w.stability[loser] = clamp(w.stability[loser] - 11, 0, 100);
    w.warDamage[loser] = clamp(w.warDamage[loser] + 0.03, 0, 0.45);
    setCause(w, loser, CAUSE_SLOT.stability, eventId);
    if (loser === w.player && evaluatePlayerMilitaryDefeat(w, loser)) {
      w.playerMilitaryDefeat = true;
    }
  }
  setCause(w, a, CAUSE_SLOT.war, eventId);
  setCause(w, d, CAUSE_SLOT.war, eventId);
  w.relations[a * w.n + d] = -55;
  w.relations[d * w.n + a] = -55;
  w.stats.warsEnded++;
  return eventId;
}

/** Peace negotiation: succeeds if opponent is exhausted, losing, or player offers favorable terms. */
export function proposePeace(
  w: WorldState,
  from: number,
  to: number,
  causes: Array<number | null> = [],
): boolean {
  const war = findWar(w, from, to);
  if (!war) return false;
  const other = war.attacker === from ? war.defender : war.attacker;
  const fromFront = war.attacker === from ? war.front : -war.front;
  const otherWinning = -fromFront > 25;
  const durationBonus = Math.min(0.25, (w.day - war.startDay) / 600);
  const p = clamp(0.28 + w.warWeariness[other] / 75 + durationBonus + (fromFront > 10 ? 0.35 : 0) - (otherWinning ? 0.35 : 0), 0.08, 0.95);
  if (!chance(w.rng, p)) return false;
  endWar(w, war, 'peace', causes);
  return true;
}
