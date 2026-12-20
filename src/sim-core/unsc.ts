/**
 * Pure Headless UN Security Council (P5 Veto, Sanctions, No-Fly Zone, Intervention, Ceasefire)
 * & Arms Supplier Leverage Engine.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { getCountryProfile } from '../data/profiles';
import { endWar } from './actions';
import { emitEvent, getCause, setCause } from './causality';
import { triggerUnscSanctionNewspaper } from './pulse';
import {
  CAUSE_SLOT,
  FLAG,
  type ArmsLeverageReport,
  type ArmsSupplierShare,
  type P5Vote,
  type UnscResolution,
  type UnscResolutionType,
  type WorldState,
} from './types';
import { addRelation, clamp, isAllied, isAtWar, leaderBonuses, rel } from './util';

export const P5_IDS = ['USA', 'RUS', 'CHN', 'GBR', 'FRA'] as const;

export const UNSC_RESOLUTION_LABELS_AR: Record<UnscResolutionType, string> = {
  ARMS_EMBARGO_SANCTIONS: 'حظر تسليح وعقوبات دولية',
  NO_FLY_ZONE: 'فرض منطقة حظر طيران',
  INTERVENTION_MANDATE: 'تفويض تدخل دولي',
  CEASEFIRE_PEACEKEEPERS: 'وقف إطلاق نار وقوات حفظ سلام',
};

export function hasActiveUnscMeasure(
  w: WorldState,
  target: number,
  type?: UnscResolutionType,
): boolean {
  return w.unscActiveMeasures.some(
    (m) => m.targetIndex === target && m.expiresDay > w.day && (!type || m.type === type),
  );
}

/** True if country is under active UNSC sanctions/embargo OR bilateral sanctions from any Tier-1 major power. */
export function isUnderAnySanctions(w: WorldState, c: number): boolean {
  if (hasActiveUnscMeasure(w, c, 'ARMS_EMBARGO_SANCTIONS')) return true;
  for (let actor = 0; actor < w.n; actor++) {
    if (actor !== c && w.sanctions[actor * w.n + c] === 1 && w.aiTier[actor] === 1) {
      return true;
    }
  }
  return false;
}

/** Deterministic P5 stance evaluation for any proposed resolution against `target`. */
export function evaluateP5Vote(
  w: WorldState,
  p5Index: number,
  proposer: number,
  target: number,
  type: UnscResolutionType,
): P5Vote {
  // A P5 power always vetoes punitive resolutions against itself
  if (p5Index === target && type !== 'CEASEFIRE_PEACEKEEPERS') {
    return 'VETO';
  }

  // Active Veto Protection earned via lobbying blocks punitive resolutions
  const shield = w.vetoProtection[target];
  if (shield && shield.p5Index === p5Index && shield.expiresDay > w.day && type !== 'CEASEFIRE_PEACEKEEPERS') {
    return 'VETO';
  }

  const rTarget = rel(w, p5Index, target);
  const rProp = p5Index === proposer ? 60 : rel(w, p5Index, proposer);
  const alliedToTarget = isAllied(w, p5Index, target);
  const targetIsAttacker = w.wars.some((war) => war.attacker === target);
  const targetInWar = isAtWar(w, target);
  const p5EnergyImporter = w.energyBalance[p5Index] < -10;
  const targetEnergyGiant = w.energyBalance[target] > 55;
  const oilTieBrake = p5EnergyImporter && targetEnergyGiant && rTarget > -35 ? -18 : 0;

  if (type === 'CEASEFIRE_PEACEKEEPERS') {
    if (!targetInWar) return 'ABSTAIN';
    // P5 supports ceasefires when tension is high or friendly to defender
    const score = 15 + (w.tension - 30) * 0.6 + rProp * 0.25 - (alliedToTarget && targetIsAttacker ? 35 : 0);
    if (score < -25) return 'VETO';
    return score >= 5 ? 'YES' : 'ABSTAIN';
  }

  // Punitive resolutions: Sanctions, No-Fly Zone, Intervention Mandate
  const severityPenalty =
    type === 'INTERVENTION_MANDATE' ? -22 : type === 'NO_FLY_ZONE' ? -10 : 0;

  if (alliedToTarget && rTarget >= 20) {
    return 'VETO';
  }
  if (rTarget >= 32 && !targetIsAttacker) {
    return 'VETO';
  }

  const proposerBonus = leaderBonuses(w, proposer).diplomacyBonus * 35;
  const infOverP5 =
    w.influence[proposer * w.n + p5Index] * 0.45 - w.influence[target * w.n + p5Index] * 0.45;
  const score =
    -rTarget * 0.85 +
    rProp * 0.25 +
    (targetIsAttacker ? 28 : 0) +
    (w.tension - 30) * 0.35 +
    proposerBonus +
    infOverP5 +
    oilTieBrake +
    severityPenalty;

  if (score <= -38) return 'VETO';
  if (score <= -15) return 'NO';
  if (score >= 12) return 'YES';
  return 'ABSTAIN';
}

export function previewUnscVotes(
  w: WorldState,
  proposer: number,
  target: number,
  type: UnscResolutionType,
): Record<string, P5Vote> {
  const votes: Record<string, P5Vote> = {};
  for (const p5Id of P5_IDS) {
    const idx = w.index[p5Id];
    if (idx === undefined) continue;
    votes[p5Id] = evaluateP5Vote(w, idx, proposer, target, type);
  }
  return votes;
}

export function proposeUnscResolution(
  w: WorldState,
  proposer: number,
  target: number,
  type: UnscResolutionType,
): UnscResolution | null {
  if (proposer < 0 || target < 0 || proposer === target || proposer >= w.n || target >= w.n) {
    return null;
  }

  const votes = previewUnscVotes(w, proposer, target, type);
  let vetoedById: string | null = null;
  let yesCount = 0;

  for (const p5Id of P5_IDS) {
    const v = votes[p5Id];
    if (v === 'VETO' && vetoedById === null) vetoedById = p5Id;
    if (v === 'YES') yesCount++;
  }

  const resId = w.nextResolutionId++;
  let status: 'passed' | 'vetoed' | 'failed';
  let eventId: number;

  if (vetoedById !== null) {
    status = 'vetoed';
    w.stats.unscVetoed++;
    const vetoIdx = w.index[vetoedById] ?? -1;
    eventId = emitEvent(
      w,
      'unsc_resolution_vetoed',
      vetoIdx,
      target,
      [getCause(w, proposer, CAUSE_SLOT.diplomacy), getCause(w, target, CAUSE_SLOT.war)],
      resId,
      `${UNSC_RESOLUTION_LABELS_AR[type]} (فيتو ${vetoedById})`,
    );
    setCause(w, target, CAUSE_SLOT.diplomacy, eventId);
    addRelation(w, proposer, vetoIdx, -8);
  } else if (yesCount >= 2) {
    // Requires at least 2 P5 YES votes and 0 VETOes (plus non-permanent council backing)
    status = 'passed';
    w.stats.unscPassed++;
    eventId = emitEvent(
      w,
      'unsc_resolution_passed',
      proposer,
      target,
      [getCause(w, target, CAUSE_SLOT.war), getCause(w, proposer, CAUSE_SLOT.diplomacy)],
      resId,
      UNSC_RESOLUTION_LABELS_AR[type],
    );
    setCause(w, target, CAUSE_SLOT.diplomacy, eventId);
    setCause(w, target, CAUSE_SLOT.gdp, eventId);

    const duration = type === 'CEASEFIRE_PEACEKEEPERS' ? 365 : 1095;
    // Remove duplicate measure of same type on same target
    w.unscActiveMeasures = w.unscActiveMeasures.filter(
      (m) => !(m.targetIndex === target && m.type === type),
    );
    w.unscActiveMeasures.push({
      resolutionId: resId,
      targetIndex: target,
      type,
      startedDay: w.day,
      expiresDay: w.day + duration,
    });

    if (type === 'ARMS_EMBARGO_SANCTIONS') {
      w.inflation[target] = clamp(w.inflation[target] + 2.2, -2, 120);
      w.stability[target] = clamp(w.stability[target] - 3.5, 0, 100);
      w.tension = clamp(w.tension + 4, 0, 100);
      triggerUnscSanctionNewspaper(w, target, UNSC_RESOLUTION_LABELS_AR[type], eventId);
    } else if (type === 'NO_FLY_ZONE') {
      w.stability[target] = clamp(w.stability[target] - 4, 0, 100);
      w.tension = clamp(w.tension + 5, 0, 100);
    } else if (type === 'INTERVENTION_MANDATE') {
      w.stability[target] = clamp(w.stability[target] - 6, 0, 100);
      w.tension = clamp(w.tension + 7, 0, 100);
      triggerUnscSanctionNewspaper(w, target, UNSC_RESOLUTION_LABELS_AR[type], eventId);
    } else if (type === 'CEASEFIRE_PEACEKEEPERS') {
      const targetWars = w.wars.filter((war) => war.attacker === target || war.defender === target);
      for (const war of targetWars) {
        endWar(w, war, 'peace', [eventId]);
      }
      w.tension = clamp(w.tension - 8, 5, 100);
    }
  } else {
    status = 'failed';
    eventId = emitEvent(
      w,
      'unsc_resolution_vetoed',
      proposer,
      target,
      [],
      resId,
      `فشل تمرير ${UNSC_RESOLUTION_LABELS_AR[type]} لعدم اكتمال الأغلبية`,
    );
  }

  const resolution: UnscResolution = {
    id: resId,
    day: w.day,
    proposerIndex: proposer,
    targetIndex: target,
    type,
    status,
    vetoedById,
    votes,
    yesCount,
    eventId,
  };
  w.unscResolutions.push(resolution);
  if (w.unscResolutions.length > 40) {
    w.unscResolutions.splice(0, w.unscResolutions.length - 40);
  }
  return resolution;
}

/** Lobby a P5 permanent member for 2-year Veto Protection. */
export function lobbyP5Veto(w: WorldState, actor: number, p5Index: number): boolean {
  if (actor < 0 || p5Index < 0 || actor === p5Index) return false;
  const p5Id = w.ids[p5Index];
  if (!P5_IDS.includes(p5Id as (typeof P5_IDS)[number])) return false;

  const leader = leaderBonuses(w, actor);
  const effectiveRel = rel(w, actor, p5Index) + leader.diplomacyBonus * 45;
  if (effectiveRel < -15) return false;
  if (w.debtToGdp[actor] + 1.0 > 295) return false;

  w.debtToGdp[actor] = clamp(w.debtToGdp[actor] + 1.0, 0, 300);
  addRelation(w, actor, p5Index, Math.round(6 * (1 + Math.max(0, leader.diplomacyBonus))));
  w.vetoProtection[actor] = {
    p5Index,
    p5Id,
    expiresDay: w.day + 730,
  };

  const id = emitEvent(
    w,
    'unsc_lobby_success',
    actor,
    p5Index,
    [getCause(w, actor, CAUSE_SLOT.diplomacy)],
    730,
    `حماية فيتو من ${p5Id}`,
  );
  setCause(w, actor, CAUSE_SLOT.diplomacy, id);
  return true;
}

/**
 * Computes Arms Supplier Leverage for country `c`.
 * If >40% of active arsenal originates from a single foreign supplier, that supplier gains leverage
 * and can cut spare parts (-25% unit reliability in war) when relations sour or sanctions/hostility occur.
 */
export function computeArmsLeverage(w: WorldState, c: number): ArmsLeverageReport {
  const cid = w.ids[c];
  const profile = getCountryProfile(cid);
  const domesticBoost = clamp(w.domesticEquipmentShare[c], 0, 0.95);

  const rawBySupplier = new Map<string, number>();
  let totalRaw = 0;
  for (const item of profile.arsenal) {
    rawBySupplier.set(item.originCountryId, (rawBySupplier.get(item.originCountryId) ?? 0) + item.arsenalShare);
    totalRaw += item.arsenalShare;
  }
  if (totalRaw <= 0) totalRaw = 1;

  // Blend dynamic Global Arms Market purchases & L3 Custom Tank imports (M2.5-B)
  const dynamicWeights = w.armsOriginWeights[c];
  let addedForeignWeight = 0;
  if (dynamicWeights) {
    for (const [supId, weight] of Object.entries(dynamicWeights)) {
      if (weight <= 0) continue;
      rawBySupplier.set(supId, (rawBySupplier.get(supId) ?? 0) + weight);
      totalRaw += weight;
      if (supId !== cid) addedForeignWeight += weight;
    }
  }

  // Normalize baseline shares and blend with current domestic manufacturing share
  const adjusted = new Map<string, number>();
  const baseDomestic = (rawBySupplier.get(cid) ?? 0) / totalRaw;
  const adjustedDomesticBoost =
    addedForeignWeight > 0 ? domesticBoost / (1 + addedForeignWeight * 0.45) : domesticBoost;
  const finalDomestic = clamp(Math.max(baseDomestic, adjustedDomesticBoost), 0, 0.98);
  const foreignPool = Math.max(0, 1 - finalDomestic);
  const rawForeignSum = Math.max(1e-6, 1 - baseDomestic);

  if (finalDomestic > 0) {
    adjusted.set(cid, finalDomestic);
  }
  for (const [sup, amt] of rawBySupplier.entries()) {
    if (sup === cid) continue;
    const share = ((amt / totalRaw) / rawForeignSum) * foreignPool;
    if (share > 0.005) adjusted.set(sup, share);
  }

  const shares: ArmsSupplierShare[] = Array.from(adjusted.entries())
    .map(([supplierId, share]) => ({ supplierId, share: Math.round(share * 1000) / 1000 }))
    .sort((a, b) => b.share - a.share);

  const topForeign = shares.find((s) => s.supplierId !== cid) ?? null;
  const dominantSupplierId = topForeign?.supplierId ?? null;
  const dominantShare = topForeign?.share ?? 0;
  const isVulnerable = dominantSupplierId !== null && dominantShare > 0.4;

  let sparePartsCutoffActive = false;
  if (isVulnerable && dominantSupplierId) {
    const supIdx = w.index[dominantSupplierId];
    if (supIdx !== undefined) {
      const supSanctions = w.sanctions[supIdx * w.n + c] === 1;
      const unscEmbargo = hasActiveUnscMeasure(w, c, 'ARMS_EMBARGO_SANCTIONS');
      const hostileSupplier = rel(w, supIdx, c) < -20;
      const fightingSupplierOrAlly = w.wars.some((war) => {
        const opponent = war.attacker === c ? war.defender : war.defender === c ? war.attacker : -1;
        if (opponent < 0) return false;
        return opponent === supIdx || isAllied(w, supIdx, opponent);
      });
      if (supSanctions || unscEmbargo || hostileSupplier || fightingSupplierOrAlly) {
        sparePartsCutoffActive = true;
      }
    }
  }

  return {
    shares,
    dominantSupplierId,
    dominantShare,
    domesticShare: Math.round(finalDomestic * 1000) / 1000,
    isVulnerable,
    sparePartsCutoffActive,
    reliabilityPenalty: sparePartsCutoffActive ? 0.25 : 0,
  };
}

/** Monthly maintenance tick for expiring UNSC measures, veto shields, and logging Arms Leverage cutoffs. */
export function monthlyUnscTick(w: WorldState): void {
  w.unscActiveMeasures = w.unscActiveMeasures.filter((m) => m.expiresDay > w.day);

  for (let c = 0; c < w.n; c++) {
    const shield = w.vetoProtection[c];
    if (shield && shield.expiresDay <= w.day) {
      w.vetoProtection[c] = null;
    }

    const leverage = computeArmsLeverage(w, c);
    const wasCutoff = (w.flags[c] & FLAG.armsCutoff) !== 0;
    if (leverage.sparePartsCutoffActive && !wasCutoff) {
      w.flags[c] |= FLAG.armsCutoff;
      const supIdx = leverage.dominantSupplierId ? (w.index[leverage.dominantSupplierId] ?? -1) : -1;
      const id = emitEvent(
        w,
        'arms_leverage_cutoff',
        supIdx,
        c,
        [getCause(w, c, CAUSE_SLOT.war), getCause(w, c, CAUSE_SLOT.diplomacy)],
        Math.round(leverage.dominantShare * 100),
        leverage.dominantSupplierId ?? undefined,
      );
      setCause(w, c, CAUSE_SLOT.war, id);
    } else if (!leverage.sparePartsCutoffActive && wasCutoff) {
      w.flags[c] &= ~FLAG.armsCutoff;
    }
  }
}
