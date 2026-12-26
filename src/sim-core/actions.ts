/**
 * State-changing geopolitical, economic, focus, and military actions
 * shared by the player and 3-Tier AI. Every major action emits a CausalEvent.
 */
import { recordWarEnd } from './warSummary';
import { blocWarTooYoung, worldWarDefenders } from './worldWar';
import { accessUntil, endAccess } from './access';
import { treeNames } from './systems/treeValues';
import { decisionBlock, nationTree, treeDecision } from './systems/treeRules';
import { getFocusNode } from '../data/profiles';
import { COUNTRIES } from '../data/countries';
import { recordTruce } from './ai/warSense';
import { settleLiberationWar } from './palestine';
import { occupationBinds } from './palestineState';
import { areBound, overlordOf, settleIndependenceWar, subjectMayFight, subjectsOf } from './subjects';
import { SUBJECT } from './subjectRules';
import { cooldownDaysLeft, startCooldown } from './cooldowns';
import { triggerCollectiveDefense } from './blocs';
import { joinWarOrAsk } from './callToWar';
import { emitEvent, getCause, setCause } from './causality';
import { demobilize } from './homecoming';
import {
  adjustWorldTension,
  CASUS_BELLI_DEFS,
  isCountryDemilitarized,
  triggerGuaranteesAndCoalitions,
} from './diplomacyWar';
import {
  computeBudget,
  PILLAR_LEVEL_LABELS_AR,
  PP_COSTS,
  spendTreasuryOrDebt,
  creditBlockReason,
  syncCashflow,
} from './economy';
import { DEMILITARIZE_MAX_MIL_SPEND } from './peaceConference';
import { offerPeaceToPlayer, withdrawPeaceOffer } from './peaceOffers';
import { triggerWarEndedNewspaper, triggerWarNewspaper } from './pulse';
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
  warTensionDelta,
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
    const maxMil = isCountryDemilitarized(w, c) ? DEMILITARIZE_MAX_MIL_SPEND : overlordOf(w, c) !== null ? SUBJECT.maxMilSpendPct : 15;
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

  // A nation with a tree file follows it alone; the satellite programmes stay open to everyone.
  if (nationTree(w, c) && !focusId.startsWith('sat_')) {
    const node = treeDecision(w, c, focusId);
    return node !== undefined && decisionBlock(w, c, node).kind === 'open';
  }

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

export function stockpileAmmo(
  w: WorldState,
  c: number,
  kind: 'missiles' | 'drones' | 'interceptors',
): boolean {
  const leader = leaderBonuses(w, c);
  const debtHit = 1.2 * (1 - leader.defenseEfficiency);
  const costBillions = Math.round(clamp((debtHit / 100) * w.gdpBillions[c] * 0.45, 0.15, 20) * 100) / 100;
  if (w.treasury[c] < costBillions && w.debtToGdp[c] + debtHit > 290) return false;
  if (creditBlockReason(w, c, costBillions)) return false;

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
  if (cooldownDaysLeft(w, 'relations', a, b) > 0) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.improveRelations) return false;
  startCooldown(w, 'relations', a, b);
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

/** A subject makes no friends of its overlord's enemies. */
function allianceSuitsOverlord(w: WorldState, subject: number, other: number): boolean {
  const overlord = overlordOf(w, subject);
  return overlord === null || overlord === other || rel(w, overlord, other) >= 0;
}

export function canFormAlliance(w: WorldState, a: number, b: number): boolean {
  if (a === b || a < 0 || b < 0) return false;
  if (isAllied(w, a, b) || findWar(w, a, b)) return false;
  if (hasSanctions(w, a, b) || hasSanctions(w, b, a)) return false;
  if (!allianceSuitsOverlord(w, a, b) || !allianceSuitsOverlord(w, b, a)) return false;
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

/** A keepAlly decision holds an alliance together whatever happens to relations. */
export function boundToStayAllied(w: WorldState, a: number, b: number): boolean {
  if (areBound(w, a, b)) return true;
  return isAllied(w, a, b) && (treeNames(w, a, 'keepAlly', w.ids[b]) || treeNames(w, b, 'keepAlly', w.ids[a]));
}

export function breakAlliance(w: WorldState, a: number, b: number): boolean {
  if (!isAllied(w, a, b) || boundToStayAllied(w, a, b)) return false;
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
  if (a === b || a < 0 || b < 0 || hasSanctions(w, a, b) || boundToStayAllied(w, a, b)) return false;
  if (a === w.player && w.politicalPower[a] < PP_COSTS.imposeSanctions) return false;
  w.politicalPower[a] = Math.round(Math.max(0, w.politicalPower[a] - PP_COSTS.imposeSanctions) * 100) / 100;
  if (isAllied(w, a, b)) {
    w.alliances[a * w.n + b] = 0;
    w.alliances[b * w.n + a] = 0;
  }
  w.sanctions[a * w.n + b] = 1;
  endAccess(w, a, b);
  endAccess(w, b, a);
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
  if (!subjectMayFight(w, a, d)) return false;
  if (occupationBinds(w, a, d)) return false;
  // An army let in as a guest may not turn on its host: it gives up the permission first.
  if (accessUntil(w, a, d) !== null) return false;
  return isAdjacent(w, a, d) || projectionScore(w, a) > 0.3;
}

/** Why the attacker says it fights, in one short Arabic phrase. */
function warReasonAr(meta?: { casusBelliType?: CasusBelliType | 'surprise'; onBehalfOf?: number; reasonAr?: string }): string {
  if (meta?.onBehalfOf !== undefined) return `نصرة ${COUNTRIES[meta.onBehalfOf].nameAr} (${meta.reasonAr ?? 'نداء حليف'})`;
  if (meta?.reasonAr) return meta.reasonAr;
  if (meta?.casusBelliType && meta.casusBelliType !== 'surprise') return CASUS_BELLI_DEFS[meta.casusBelliType].nameAr;
  return 'هجوم مفاجئ بلا ذريعة';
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
    /** The nation this one enters the war for. */
    onBehalfOf?: number;
    reasonAr?: string;
    /** A subject rises against its overlord (subjects.ts checked the conditions). */
    isIndependenceWar?: boolean;
  },
): War | null {
  if (meta?.isIndependenceWar ? findWar(w, a, d) : !canDeclareWar(w, a, d)) return null;
  const expeditionary = !isAdjacent(w, a, d);
  const eventId = emitEvent(
    w,
    'war_declared',
    a,
    d,
    [...causes, getCause(w, a, CAUSE_SLOT.diplomacy), getCause(w, d, CAUSE_SLOT.diplomacy)],
    intensity,
    warReasonAr(meta),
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
    ...(meta?.isIndependenceWar ? { isIndependenceWar: true } : {}),
    contributions: {
      [a]: { battlesWon: 0, casualtiesInflicted: 0 },
      [d]: { battlesWon: 0, casualtiesInflicted: 0 },
    },
  };
  w.wars.push(war);
  endAccess(w, a, d);
  endAccess(w, d, a);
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
  adjustWorldTension(w, warTensionDelta(w, a, d, meta?.tensionOverrideDelta ?? 8), 'war_declared', { actor: a, target: d });
  w.stats.warsStarted++;
  triggerWarNewspaper(w, a, d, warReasonAr(meta), eventId, meta?.onBehalfOf);

  if (!skipCollectiveDefense) {
    triggerCollectiveDefense(w, a, d, eventId, (member, enemy, causeId) => {
      joinWarOrAsk(w, { member, caller: d, enemy, reason: 'bloc', intensity: 0.65, causeId });
    });
    triggerGuaranteesAndCoalitions(w, a, d, eventId, Boolean(meta?.isSurpriseWar));
    for (const member of worldWarDefenders(w, a, d)) {
      joinWarOrAsk(w, { member, caller: d, enemy: a, reason: 'bloc', intensity: 0.65, causeId: eventId });
    }
    for (const subject of subjectsOf(w, d)) {
      joinWarOrAsk(w, { member: subject, caller: d, enemy: a, reason: 'overlord', intensity: 0.65, causeId: eventId });
    }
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
  withdrawPeaceOffer(w, war.id);
  const { attacker: a, defender: d } = war;
  demobilize(w, a);
  demobilize(w, d);
  w.warExposure[a] = Math.max(0, w.warExposure[a] - war.intensity);
  w.warExposure[d] = Math.max(0, w.warExposure[d] - war.intensity);
  const outcomeCode = outcome === 'attacker' ? 1 : outcome === 'defender' ? -1 : 0;
  const eventId = emitEvent(w, 'war_ended', a, d, [war.eventId, ...causes], outcomeCode);

  const winner = outcome === 'attacker' ? a : outcome === 'defender' ? d : -1;
  recordWarEnd(w, war, winner);
  const loser = outcome === 'attacker' ? d : outcome === 'defender' ? a : -1;
  if (winner >= 0) {
    w.warsWon[winner] = Math.min(60000, w.warsWon[winner] + 1);
    w.stability[winner] = clamp(w.stability[winner] + 5, 0, 100);
    w.stability[loser] = clamp(w.stability[loser] - 11, 0, 100);
    w.warDamage[loser] = clamp(w.warDamage[loser] + 0.03, 0, 0.45);
    setCause(w, loser, CAUSE_SLOT.stability, eventId);
  }
  setCause(w, a, CAUSE_SLOT.war, eventId);
  setCause(w, d, CAUSE_SLOT.war, eventId);
  w.relations[a * w.n + d] = -55;
  w.relations[d * w.n + a] = -55;
  w.stats.warsEnded++;
  recordTruce(w, a, d);
  settleIndependenceWar(w, war, outcome);
  settleLiberationWar(w, war, outcome);
  triggerWarEndedNewspaper(w, war, outcomeCode, eventId);
  return eventId;
}

/** A war of independence is not talked away before its year is over. */
export function independenceTooYoung(w: WorldState, war: War): boolean {
  return Boolean(war.isIndependenceWar) && w.day - war.startDay < SUBJECT.independenceWarDays;
}

/**
 * Peace negotiation: an AI opponent agrees if it is exhausted, losing or offered favorable terms. The
 * player is only asked: the war goes on until the answer (peaceOffers.ts).
 */
export function proposePeace(
  w: WorldState,
  from: number,
  to: number,
  causes: Array<number | null> = [],
): boolean {
  const war = findWar(w, from, to);
  if (!war || independenceTooYoung(w, war) || blocWarTooYoung(w, war) || cooldownDaysLeft(w, 'peace', from, to) > 0) return false;
  startCooldown(w, 'peace', from, to);
  // The player decides about the player's own wars.
  if (to === w.player) {
    offerPeaceToPlayer(w, war);
    return false;
  }
  const other = war.attacker === from ? war.defender : war.attacker;
  const fromFront = war.attacker === from ? war.front : -war.front;
  const otherWinning = -fromFront > 25;
  const durationBonus = Math.min(0.25, (w.day - war.startDay) / 600);
  const p = clamp(0.28 + w.warWeariness[other] / 75 + durationBonus + (fromFront > 10 ? 0.35 : 0) - (otherWinning ? 0.35 : 0), 0.08, 0.95);
  if (!chance(w.rng, p)) return false;
  endWar(w, war, 'peace', causes);
  return true;
}
