/**
 * Pure Headless Shadow War, Attribution Fog, False Flag & Cyber Operations Engine (Milestone M3-A).
 *
 * ZERO React/DOM/MapLibre imports, ZERO Math.random() (uses deterministic Mulberry32 PRNG).
 */
import { changeCorruption } from './corruption';
import { COUNTRIES } from '../data/countries';
import { emitEvent, getCause, setCause } from './causality';
import { getCompanyBonuses } from './companies';
import { getBuildingCombatBonuses } from './construction';
import { triggerShadowWarNewspaper } from './pulse';
import { nextFloat } from './rng';
import {
  CAUSE_SLOT,
  SAT_BIT,
  type CyberOpDef,
  type CyberOpType,
  type ShadowWarOperation,
  type WorldState,
} from './types';
import { addRelation, adjustWorldTension, clamp, isAllied, leaderBonuses, rel } from './util';

export const CYBER_OP_DEFS: readonly CyberOpDef[] = [
  {
    type: 'INTEL_LEAK',
    nameAr: 'اختراق وتسريب استخباراتي',
    shortDescAr: 'كشف استخباراتي، إرباك علاقات الهدف واستنزاف استقراره (+6% تفوق استطلاعي)',
    durationDays: 60,
    costDebtPct: 0.9,
    falseFlagExtraDebtPct: 0.8,
    baseExposureRisk: 34,
  },
  {
    type: 'GRID_DISRUPTION',
    nameAr: 'تعطيل الشبكات والكهرباء',
    shortDescAr: 'ضربة لشبكة الطاقة والنمو الأسبوعي (-1.4% نمو) وإضعاف الدفاع الجوي (-10%)',
    durationDays: 75,
    costDebtPct: 1.5,
    falseFlagExtraDebtPct: 1.1,
    baseExposureRisk: 48,
  },
  {
    type: 'LOGISTICS_FREEZE',
    nameAr: 'تجميد الإمدادات والموانئ',
    shortDescAr: 'شلّ البنوك والموانئ: ضغط تضخمي (+1.2%) وعجز مالي (-1.2%) وخفض إمداد الذخائر (-25%)',
    durationDays: 90,
    costDebtPct: 1.8,
    falseFlagExtraDebtPct: 1.2,
    baseExposureRisk: 52,
  },
  {
    type: 'DISINFO_CAMPAIGN',
    nameAr: 'حملة تضليل وزعزعة استقرار',
    shortDescAr: 'استنزاف شهري للاستقرار الداخلي (-2.8/شهر) وتصعيد إرهاق الحرب للهدف',
    durationDays: 90,
    costDebtPct: 1.1,
    falseFlagExtraDebtPct: 0.9,
    baseExposureRisk: 38,
  },
];

export const CYBER_OP_BY_TYPE: Readonly<Record<CyberOpType, CyberOpDef>> = {
  INTEL_LEAK: CYBER_OP_DEFS[0],
  GRID_DISRUPTION: CYBER_OP_DEFS[1],
  LOGISTICS_FREEZE: CYBER_OP_DEFS[2],
  DISINFO_CAMPAIGN: CYBER_OP_DEFS[3],
};

export interface CyberOpQuote {
  canLaunch: boolean;
  totalCostDebtPct: number;
  estimatedAttributionConfidence: number;
  estimatedExposureRisk: number;
  reasonAr?: string;
}

function hasSigint(w: WorldState, c: number): boolean {
  return (w.satellites[c] & SAT_BIT.sigint) !== 0;
}

/** Deterministic estimate of target's attribution confidence and actor's exposure risk (0..100). */
export function estimateCyberAttribution(
  w: WorldState,
  actor: number,
  target: number,
  opType: CyberOpType,
  falseFlagTarget = -1,
): { attributionConfidence: number; exposureRisk: number } {
  const def = CYBER_OP_BY_TYPE[opType];
  const actorIntel = leaderBonuses(w, actor).intelBonus * 100; // typically 0..18
  const targetIntel = leaderBonuses(w, target).intelBonus * 100;
  const targetSec = Math.round(clamp(w.secBudget[target], 0, 2));
  const actorSigint = hasSigint(w, actor) ? 20 : 0;
  const targetSigint = hasSigint(w, target) ? 24 : 0;
  const actorInd = w.industryLevel[actor] * 4;
  const targetInd = w.industryLevel[target] * 4;
  const targetRadarIntel =
    getBuildingCombatBonuses(w, target).radarIntelBonus + getCompanyBonuses(w, target).radarIntelBonus;

  // Higher target SIGINT / Security / Intel / Radar clears attribution fog; higher actor SIGINT / Intel hides tracks.
  const rawExposure =
    def.baseExposureRisk +
    (targetSec - 1) * 10 +
    targetSigint +
    targetIntel * 0.6 +
    targetInd +
    targetRadarIntel * 0.45 -
    actorSigint -
    actorIntel * 0.7 -
    actorInd;

  const falseFlagExtra = falseFlagTarget >= 0 ? 10 : 0;
  const exposureRisk = Math.round(clamp(rawExposure + falseFlagExtra, 8, 94));
  const attributionConfidence = Math.round(
    clamp(30 + (targetSec - 1) * 12 + targetSigint + targetIntel * 0.5 + targetRadarIntel * 0.5 - actorSigint * 0.6, 12, 96),
  );
  return { attributionConfidence, exposureRisk };
}

export interface CyberPreview {
  /** Expected confidence of the target's attribution (%). */
  confidence: number;
  /** Chance the target names the true actor (%), and the same under a false flag. */
  exposure: number;
  falseFlagExposure: number;
}

/** What a launch would really risk, using the same rules as `launchCyberOperation`. */
export function previewCyberOp(w: WorldState, actor: number, target: number, opType: CyberOpType): CyberPreview {
  const plain = estimateCyberAttribution(w, actor, target, opType);
  const flagged = estimateCyberAttribution(w, actor, target, opType, 0);
  // An attack is named only when confidence, after noise of up to 12 either way, reaches 45.
  const named = clamp((plain.attributionConfidence + 12 - 44.5) / 24, 0, 1);
  return {
    confidence: plain.attributionConfidence,
    exposure: Math.round(named * Math.min(100, plain.exposureRisk + 12)),
    falseFlagExposure: flagged.exposureRisk,
  };
}

export function getCyberOpQuote(
  w: WorldState,
  actor: number,
  target: number,
  opType: CyberOpType,
  falseFlagTarget = -1,
): CyberOpQuote {
  const def = CYBER_OP_BY_TYPE[opType];
  const useFalseFlag = falseFlagTarget >= 0;
  // Industry L2+ reduces covert op cost by 15%
  const indDiscount = w.industryLevel[actor] >= 2 ? 0.85 : 1.0;
  const totalCostDebtPct =
    Math.round((def.costDebtPct + (useFalseFlag ? def.falseFlagExtraDebtPct : 0)) * indDiscount * 10) / 10;
  const est = estimateCyberAttribution(w, actor, target, opType, falseFlagTarget);

  if (actor === target || actor < 0 || target < 0 || actor >= w.n || target >= w.n) {
    return {
      canLaunch: false,
      totalCostDebtPct,
      estimatedAttributionConfidence: est.attributionConfidence,
      estimatedExposureRisk: est.exposureRisk,
      reasonAr: 'هدف غير صالح للعملية السيبرانية',
    };
  }
  if (useFalseFlag && (falseFlagTarget === actor || falseFlagTarget === target || falseFlagTarget >= w.n)) {
    return {
      canLaunch: false,
      totalCostDebtPct,
      estimatedAttributionConfidence: est.attributionConfidence,
      estimatedExposureRisk: est.exposureRisk,
      reasonAr: 'يجب اختيار دولة ثالثة مختلفة للراية الكاذبة',
    };
  }
  const duplicate = w.shadowOps.some(
    (op) => op.active && op.actorIndex === actor && op.targetIndex === target && op.type === opType,
  );
  if (duplicate) {
    return {
      canLaunch: false,
      totalCostDebtPct,
      estimatedAttributionConfidence: est.attributionConfidence,
      estimatedExposureRisk: est.exposureRisk,
      reasonAr: 'هذه العملية نشطة بالفعل ضد نفس الهدف',
    };
  }
  const actorActiveCount = w.shadowOps.filter((op) => op.active && op.actorIndex === actor).length;
  if (actorActiveCount >= 4) {
    return {
      canLaunch: false,
      totalCostDebtPct,
      estimatedAttributionConfidence: est.attributionConfidence,
      estimatedExposureRisk: est.exposureRisk,
      reasonAr: 'الحد الأقصى للعمليات السيبرانية المتزامنة (4 عمليات)',
    };
  }
  if (w.debtToGdp[actor] + totalCostDebtPct > 292) {
    return {
      canLaunch: false,
      totalCostDebtPct,
      estimatedAttributionConfidence: est.attributionConfidence,
      estimatedExposureRisk: est.exposureRisk,
      reasonAr: 'سقف الدين السيادي يمنع تمويل العملية حالياً',
    };
  }

  return {
    canLaunch: true,
    totalCostDebtPct,
    estimatedAttributionConfidence: est.attributionConfidence,
    estimatedExposureRisk: est.exposureRisk,
  };
}

/**
 * Launches a covert cyber operation with deterministic Attribution Fog and optional False Flag signature.
 */
export function launchCyberOperation(
  w: WorldState,
  actor: number,
  target: number,
  opType: CyberOpType,
  falseFlagTarget = -1,
): ShadowWarOperation | null {
  const quote = getCyberOpQuote(w, actor, target, opType, falseFlagTarget);
  if (!quote.canLaunch) return null;

  const def = CYBER_OP_BY_TYPE[opType];
  const useFalseFlag = falseFlagTarget >= 0;

  // Deduct covert funding cost
  w.debtToGdp[actor] = clamp(w.debtToGdp[actor] + quote.totalCostDebtPct, 0, 300);

  // Deterministic Attribution Fog & False Flag resolution via Mulberry32 PRNG
  const noise = Math.round((nextFloat(w.rng) - 0.5) * 24);
  const exposureRoll = nextFloat(w.rng) * 100;

  let attributionConfidence = clamp(quote.estimatedAttributionConfidence + noise, 10, 99);
  let apparentActorIndex = -1;
  let falseFlagExposed = false;

  if (useFalseFlag) {
    if (exposureRoll < quote.estimatedExposureRisk) {
      // False flag blown! True actor exposed with high confidence -> diplomatic blowback
      falseFlagExposed = true;
      apparentActorIndex = actor;
      attributionConfidence = Math.round(clamp(Math.max(attributionConfidence, 78) + 8, 78, 99));
      w.stats.falseFlagsExposed++;
    } else {
      // False flag holds! Target & global intel misattribute attack to framed third nation
      apparentActorIndex = falseFlagTarget;
      attributionConfidence = Math.round(clamp(55 + nextFloat(w.rng) * 32, 50, 92));
    }
  } else {
    if (exposureRoll < quote.estimatedExposureRisk && attributionConfidence >= 45) {
      apparentActorIndex = actor;
    } else if (attributionConfidence < 45) {
      // Heavy attribution fog: culprit remains ambiguous/unknown
      apparentActorIndex = -1;
    } else {
      // Partial fog: low-confidence attribution
      apparentActorIndex = exposureRoll < quote.estimatedExposureRisk + 12 ? actor : -1;
    }
  }

  const op: ShadowWarOperation = {
    id: w.nextShadowOpId++,
    type: opType,
    actorIndex: actor,
    targetIndex: target,
    framedIndex: useFalseFlag ? falseFlagTarget : -1,
    apparentActorIndex,
    attributionConfidence: Math.round(attributionConfidence),
    falseFlagUsed: useFalseFlag,
    falseFlagExposed,
    startedDay: w.day,
    expiresDay: w.day + def.durationDays,
    active: true,
  };

  w.shadowOps.push(op);
  if (w.shadowOps.length > 60) {
    // Prune oldest inactive ops first
    const inactiveIdx = w.shadowOps.findIndex((o) => !o.active);
    if (inactiveIdx >= 0) w.shadowOps.splice(inactiveIdx, 1);
    else w.shadowOps.shift();
  }
  w.stats.cyberOpsLaunched++;

  // Immediate operation-specific impact on target
  switch (opType) {
    case 'INTEL_LEAK': {
      w.stability[target] = clamp(w.stability[target] - 2.5, 0, 100);
      changeCorruption(w, target, 2.0);
      for (const nb of w.adjacency[target]) {
        if (nb !== actor) addRelation(w, target, nb, -6);
      }
      break;
    }
    case 'GRID_DISRUPTION': {
      w.energyBalance[target] = clamp(w.energyBalance[target] - 10, -100, 100);
      w.stability[target] = clamp(w.stability[target] - 2.0, 0, 100);
      break;
    }
    case 'LOGISTICS_FREEZE': {
      w.inflation[target] = clamp(w.inflation[target] + 1.1, -2, 120);
      break;
    }
    case 'DISINFO_CAMPAIGN': {
      w.stability[target] = clamp(w.stability[target] - 2.2, 0, 100);
      break;
    }
  }

  // The log shows the player only what they can know: their own operations, else the apparent actor.
  const hidden = actor !== w.player && apparentActorIndex !== actor;
  const launchEventId = emitEvent(
    w,
    'cyber_op_launched',
    hidden ? apparentActorIndex : actor,
    target,
    hidden ? [] : [getCause(w, actor, CAUSE_SLOT.diplomacy)],
    op.attributionConfidence,
    def.nameAr,
  );

  // Attribution & False-Flag diplomatic/threat consequences
  if (useFalseFlag && falseFlagExposed) {
    // Blowback against true actor from both target and framed nation
    addRelation(w, target, actor, -28);
    addRelation(w, falseFlagTarget, actor, -24);
    w.stability[actor] = clamp(w.stability[actor] - 3.0, 0, 100);
    adjustWorldTension(w, 5, 'shadow_false_flag_exposed', { actor, target });
    w.shadowThreatBias[target * w.n + actor] = clamp(w.shadowThreatBias[target * w.n + actor] + 45, 0, 100);
    w.shadowThreatBias[falseFlagTarget * w.n + actor] = clamp(
      w.shadowThreatBias[falseFlagTarget * w.n + actor] + 35,
      0,
      100,
    );

    const blowId = emitEvent(
      w,
      'shadow_false_flag_exposed',
      actor,
      target,
      [launchEventId],
      op.attributionConfidence,
      `${def.nameAr} (فشل تلفيق التهمة ضد ${COUNTRIES[falseFlagTarget]?.nameAr ?? ''})`,
    );
    setCause(w, actor, CAUSE_SLOT.diplomacy, blowId);
    setCause(w, target, CAUSE_SLOT.diplomacy, blowId);

    if (actor === w.player || target === w.player || falseFlagTarget === w.player) {
      triggerShadowWarNewspaper(w, 'false_flag_exposed', actor, target, falseFlagTarget, def.nameAr, blowId);
    }
  } else if (useFalseFlag && apparentActorIndex === falseFlagTarget) {
    // Successful false flag: shift target's diplomatic hostility & AI threat perception toward framed nation!
    addRelation(w, target, falseFlagTarget, -18);
    adjustWorldTension(w, 3, 'shadow_false_flag_misattributed', { actor: falseFlagTarget, target });
    w.shadowThreatBias[target * w.n + falseFlagTarget] = clamp(
      w.shadowThreatBias[target * w.n + falseFlagTarget] + 40,
      0,
      100,
    );

    const misId = emitEvent(
      w,
      'shadow_false_flag_misattributed',
      falseFlagTarget,
      target,
      [launchEventId],
      op.attributionConfidence,
      `${def.nameAr} (إسناد مضلل بنسبة ${op.attributionConfidence}%)`,
    );
    setCause(w, target, CAUSE_SLOT.diplomacy, misId);
    setCause(w, falseFlagTarget, CAUSE_SLOT.diplomacy, misId);
  } else if (apparentActorIndex === actor) {
    // Standard detection of true perpetrator
    const relHit = op.attributionConfidence >= 75 ? -16 : -9;
    addRelation(w, target, actor, relHit);
    adjustWorldTension(w, 2, 'shadow_cyber_op_detected', { actor, target });
    w.shadowThreatBias[target * w.n + actor] = clamp(
      w.shadowThreatBias[target * w.n + actor] + (op.attributionConfidence >= 75 ? 30 : 16),
      0,
      100,
    );

    const detId = emitEvent(
      w,
      'cyber_op_detected',
      actor,
      target,
      [launchEventId],
      op.attributionConfidence,
      `${def.nameAr} (ثقة الإسناد ${op.attributionConfidence}%)`,
    );
    setCause(w, target, CAUSE_SLOT.diplomacy, detId);

    if (target === w.player && (opType === 'GRID_DISRUPTION' || opType === 'LOGISTICS_FREEZE')) {
      triggerShadowWarNewspaper(w, 'cyber_attack_on_player', actor, target, -1, def.nameAr, detId);
    }
  } else {
    // Ambiguous / unattributed attack (Attribution Fog!)
    const fogId = emitEvent(
      w,
      'cyber_op_detected',
      -1,
      target,
      [launchEventId],
      op.attributionConfidence,
      `${def.nameAr} (فاعل مجهول — ضباب إسناد ${op.attributionConfidence}%)`,
    );
    setCause(w, target, CAUSE_SLOT.stability, fogId);
  }

  return op;
}

/** Active cyber-warfare modifiers applied to economy.ts (weekly growth, budget, inflation). */
export function getCyberEconomicModifiers(
  w: WorldState,
  c: number,
): { growthDrag: number; budgetDrag: number; inflationPush: number; ammoProdMul: number } {
  let growthDrag = 0;
  let budgetDrag = 0;
  let inflationPush = 0;
  let ammoProdMul = 1.0;

  const resilienceMul = 1 - getCompanyBonuses(w, c).cyberResilience;
  for (const op of w.shadowOps) {
    if (!op.active || op.targetIndex !== c) continue;
    if (op.type === 'GRID_DISRUPTION') {
      growthDrag += 1.4 * resilienceMul;
    } else if (op.type === 'LOGISTICS_FREEZE') {
      budgetDrag += 1.2 * resilienceMul;
      inflationPush += 1.2 * resilienceMul;
      ammoProdMul *= 1 - 0.25 * resilienceMul;
    }
  }
  return {
    growthDrag: Math.min(3.5, growthDrag),
    budgetDrag: Math.min(3.0, budgetDrag),
    inflationPush: Math.min(3.0, inflationPush),
    ammoProdMul: clamp(ammoProdMul, 0.5, 1.0),
  };
}

/** Active disinformation monthly stability & war-weariness penalties for politics.ts. */
export function getCyberPoliticsModifiers(
  w: WorldState,
  c: number,
): { monthlyStabilityDrag: number; monthlyWearinessPush: number } {
  let monthlyStabilityDrag = 0;
  let monthlyWearinessPush = 0;
  for (const op of w.shadowOps) {
    if (!op.active || op.targetIndex !== c) continue;
    if (op.type === 'DISINFO_CAMPAIGN') {
      monthlyStabilityDrag += 2.8;
      monthlyWearinessPush += 3.5;
    }
  }
  return {
    monthlyStabilityDrag: Math.min(6.0, monthlyStabilityDrag),
    monthlyWearinessPush: Math.min(8.0, monthlyWearinessPush),
  };
}

/** Active cyber combat modifiers for war.ts / util.ts. */
export function getCyberCombatModifiers(
  w: WorldState,
  actor: number,
  target: number,
): { reconAttackBonus: number; targetAirDefPenalty: number } {
  let reconAttackBonus = 0;
  let targetAirDefPenalty = 0;
  for (const op of w.shadowOps) {
    if (!op.active) continue;
    if (op.actorIndex === actor && op.targetIndex === target && op.type === 'INTEL_LEAK') {
      reconAttackBonus += 0.06;
    }
    if (op.targetIndex === target && op.type === 'GRID_DISRUPTION') {
      targetAirDefPenalty += 0.1;
    }
  }
  return {
    reconAttackBonus: Math.min(0.12, reconAttackBonus),
    targetAirDefPenalty: Math.min(0.2, targetAirDefPenalty),
  };
}

/** Perceived shadow-war threat bias from `c` toward `perceivedActor` (0..1.0 scale for AI assess.ts). */
export function getShadowThreatBias(w: WorldState, c: number, perceivedActor: number): number {
  if (c < 0 || perceivedActor < 0 || c >= w.n || perceivedActor >= w.n) return 0;
  return w.shadowThreatBias[c * w.n + perceivedActor] / 100;
}

/** Daily tick: expires completed cyber operations cleanly. */
export function dailyShadowWarTick(w: WorldState): void {
  for (const op of w.shadowOps) {
    if (op.active && w.day >= op.expiresDay) {
      op.active = false;
    }
  }
}

/** Monthly tick: decays shadow threat bias and allows occasional Tier-1 AI covert ops against hostile rivals. */
export function monthlyShadowWarTick(w: WorldState): void {
  // Decay shadow threat bias gently
  const len = w.shadowThreatBias.length;
  for (let i = 0; i < len; i++) {
    if (w.shadowThreatBias[i] > 0.1) {
      w.shadowThreatBias[i] *= 0.92;
    } else if (w.shadowThreatBias[i] > 0) {
      w.shadowThreatBias[i] = 0;
    }
  }

  // Low-frequency AI Shadow War activity (only Tier-1 powers against deeply hostile rivals)
  for (let c = 0; c < w.n; c++) {
    if (c === w.player || w.aiTier[c] !== 1) continue;
    if (w.debtToGdp[c] > 140) continue;
    if (nextFloat(w.rng) > 0.025) continue;

    // Pick a hostile Tier-1 or Tier-2 rival
    let bestTarget = -1;
    let worstRel = -35;
    for (let o = 0; o < w.n; o++) {
      if (o === c || w.aiTier[o] > 2 || isAllied(w, c, o)) continue;
      const r = rel(w, c, o);
      if (r < worstRel) {
        worstRel = r;
        bestTarget = o;
      }
    }
    if (bestTarget < 0) continue;

    const opTypes: CyberOpType[] = ['INTEL_LEAK', 'GRID_DISRUPTION', 'LOGISTICS_FREEZE', 'DISINFO_CAMPAIGN'];
    const chosen = opTypes[Math.floor(nextFloat(w.rng) * opTypes.length)];
    launchCyberOperation(w, c, bestTarget, chosen, -1);
  }
}
