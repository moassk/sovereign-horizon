/**
 * Pure Headless Advanced Munitions Economy & Nuclear Deterrence Engine (Milestone M3-B):
 *  1) Strategic munitions reserves (`strategicMunitions: Float64Array`, 0..100)
 *  2) Deterrence doctrine posture (`CONVENTIONAL_ONLY`, `THRESHOLD_AMBIGUITY`, `SECOND_STRIKE_DOCTRINE`)
 *  3) Escalation ladder & crisis brinkmanship (`0..4`: conventional attrition -> nuclear alert -> deterrence standoff / diplomatic de-escalation)
 *  4) Arabic CausalEvent emissions & breaking Newspaper alerts on extreme escalation
 *
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { COUNTRIES } from '../data/countries';
import { emitEvent, getCause, setCause } from './causality';
import { countOccupiedZonesByCountry, getExpansionOverextensionMultiplier } from './occupation';
import { triggerDeterrenceNewspaper } from './pulse';
import { getCountryStrategicZones, getStrategicZoneById, getZoneSovereign } from './theater';
import {
  CAUSE_SLOT,
  DETERRENCE_DOCTRINES,
  type DeterrenceDoctrine,
  type EscalationLevel,
  type WorldState,
} from './types';
import { addRelation, adjustWorldTension, clamp, findWar, isAllied, isAtWar, rel } from './util';

export const DETERRENCE_DOCTRINE_LABELS_AR: Record<DeterrenceDoctrine, string> = {
  CONVENTIONAL_ONLY: 'ردع تقليدي فقط',
  THRESHOLD_AMBIGUITY: 'غموض العتبة الردعية',
  SECOND_STRIKE_DOCTRINE: 'عقيدة الضربة الثانية',
};

export const DETERRENCE_DOCTRINE_DESC_AR: Record<DeterrenceDoctrine, string> = {
  CONVENTIONAL_ONLY: 'اعتماد كامل على الذخائر التقليدية والدفاع الجوي دون توتر نووي أو كلفة صيانة إضافية.',
  THRESHOLD_AMBIGUITY: 'قدرة كامنة وغموض استراتيجي يردع الخصوم الإقليميين مع كلفة دبلوماسية ومالية متوسطة.',
  SECOND_STRIKE_DOCTRINE: 'ردع نووي استراتيجي موثوق بقدرة ضربة ثانية يمنع الاجتياح الشامل مقابل صيانة مرتفعة وتوتر دولي.',
};

export const ESCALATION_STAGE_LABELS_AR: Record<EscalationLevel, string> = {
  0: 'استقرار تقليدي',
  1: 'استنزاف تقليدي',
  2: 'استنفار ردعي',
  3: 'مواجهة ردع نووي',
  4: 'حافة الهاوية الاستراتيجية',
};

const SECOND_STRIKE_YEAR_2000 = new Set(['USA', 'RUS', 'CHN', 'GBR', 'FRA']);
const THRESHOLD_YEAR_2000 = new Set(['IND', 'PAK', 'ISR', 'PRK', 'IRN']);

export function doctrineIndex(doc: DeterrenceDoctrine): number {
  const idx = DETERRENCE_DOCTRINES.indexOf(doc);
  return idx >= 0 ? idx : 0;
}

export function getDeterrenceDoctrine(w: WorldState, c: number): DeterrenceDoctrine {
  const raw = w.deterrenceDoctrine[c] ?? 0;
  return DETERRENCE_DOCTRINES[clamp(raw, 0, 2)] ?? 'CONVENTIONAL_ONLY';
}

export function getEscalationLevel(w: WorldState, c: number): EscalationLevel {
  return clamp(Math.round(w.escalationLevel[c] ?? 0), 0, 4) as EscalationLevel;
}

export function initialDoctrineForCountry(countryId: string): number {
  if (SECOND_STRIKE_YEAR_2000.has(countryId)) return 2;
  if (THRESHOLD_YEAR_2000.has(countryId)) return 1;
  return 0;
}

export function initialStrategicMunitionsForCountry(
  countryId: string,
  aiTier: number,
  industryLevel: number,
): number {
  if (countryId === 'USA' || countryId === 'RUS') return 92;
  if (countryId === 'CHN') return 78;
  if (SECOND_STRIKE_YEAR_2000.has(countryId)) return 72;
  if (THRESHOLD_YEAR_2000.has(countryId)) return 46;
  if (aiTier === 1) return clamp(34 + industryLevel * 8, 25, 68);
  if (aiTier === 2) return clamp(18 + industryLevel * 6, 12, 46);
  return clamp(8 + industryLevel * 4, 6, 24);
}

export interface DoctrineChangeQuote {
  doctrine: DeterrenceDoctrine;
  allowed: boolean;
  debtCostPct: number;
  tensionDelta: number;
  reasonAr?: string;
}

export function quoteDoctrineChange(
  w: WorldState,
  c: number,
  targetDoc: DeterrenceDoctrine,
): DoctrineChangeQuote {
  const current = getDeterrenceDoctrine(w, c);
  if (current === targetDoc) {
    return {
      doctrine: targetDoc,
      allowed: false,
      debtCostPct: 0,
      tensionDelta: 0,
      reasonAr: 'هذه العقيدة مفعّلة حالياً.',
    };
  }
  if (targetDoc === 'CONVENTIONAL_ONLY') {
    return {
      doctrine: targetDoc,
      allowed: true,
      debtCostPct: 0,
      tensionDelta: -6,
    };
  }
  if (targetDoc === 'THRESHOLD_AMBIGUITY') {
    const hasCap = w.industryLevel[c] >= 1 || w.aiTier[c] <= 2 || w.deterrenceDoctrine[c] >= 1;
    return {
      doctrine: targetDoc,
      allowed: hasCap,
      debtCostPct: 2.2,
      tensionDelta: 6,
      reasonAr: hasCap ? undefined : 'يتطلب صناعة دفاعية المستوى 1 على الأقل لتفعيل غموض العتبة.',
    };
  }
  // SECOND_STRIKE_DOCTRINE
  const hasInd = w.industryLevel[c] >= 2 || w.deterrenceDoctrine[c] === 2;
  const hasRes = w.strategicMunitions[c] >= 40 || w.deterrenceDoctrine[c] === 2;
  const allowed = hasInd && hasRes;
  let reasonAr: string | undefined;
  if (!hasInd) reasonAr = 'يتطلب صناعة دفاعية المستوى 2 على الأقل.';
  else if (!hasRes) reasonAr = 'يتطلب احتياطي ذخائر استراتيجية ≥ 40%.';
  return {
    doctrine: targetDoc,
    allowed,
    debtCostPct: 3.5,
    tensionDelta: 10,
    reasonAr,
  };
}

export function setDeterrenceDoctrine(
  w: WorldState,
  c: number,
  targetDoc: DeterrenceDoctrine,
): boolean {
  if (c < 0 || c >= w.n) return false;
  const quote = quoteDoctrineChange(w, c, targetDoc);
  if (!quote.allowed) return false;

  const nextIdx = doctrineIndex(targetDoc);
  const prevIdx = w.deterrenceDoctrine[c];
  w.deterrenceDoctrine[c] = nextIdx;
  if (quote.debtCostPct > 0) {
    w.debtToGdp[c] = clamp(w.debtToGdp[c] + quote.debtCostPct, 0, 300);
  }
  adjustWorldTension(w, quote.tensionDelta, 'deterrence_doctrine_change', { actor: c });

  if (nextIdx > prevIdx) {
    // Escalating doctrine creates friction with non-allied major powers
    for (let o = 0; o < w.n; o++) {
      if (o !== c && w.aiTier[o] === 1 && !isAllied(w, c, o)) {
        addRelation(w, c, o, nextIdx === 2 ? -7 : -4);
      }
    }
    w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + 6, 0, 100);
  } else {
    // Stepping down doctrine cools escalation & improves diplomatic goodwill
    if (w.escalationLevel[c] > 1) w.escalationLevel[c] = 1;
    for (let o = 0; o < w.n; o++) {
      if (o !== c && w.aiTier[o] === 1) {
        addRelation(w, c, o, 4);
      }
    }
  }

  const evId = emitEvent(
    w,
    'deterrence_doctrine_changed',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war), getCause(w, c, CAUSE_SLOT.diplomacy)],
    nextIdx,
    DETERRENCE_DOCTRINE_LABELS_AR[targetDoc],
  );
  setCause(w, c, CAUSE_SLOT.war, evId);
  return true;
}

export function stockpileStrategicMunitions(w: WorldState, c: number): boolean {
  if (c < 0 || c >= w.n) return false;
  if (w.debtToGdp[c] >= 260) return false;

  const indBonus = 1 + w.industryLevel[c] * 0.15;
  const gain = Math.round(12 * indBonus * 10) / 10;
  w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + gain, 0, 100);
  w.missiles[c] += 18 * indBonus;
  w.interceptors[c] += 14 * indBonus;
  w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.4, 0, 300);

  const evId = emitEvent(
    w,
    'strategic_munitions_produced',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    Math.round(w.strategicMunitions[c]),
    `احتياطي الذخائر ${Math.round(w.strategicMunitions[c])}%`,
  );
  setCause(w, c, CAUSE_SLOT.war, evId);
  return true;
}

/**
 * Crisis brinkmanship: signal deterrence / elevate readiness against a hostile rival.
 * Raises escalation ladder and puts pressure on the rival, risking nuclear standoff.
 */
export function signalDeterrence(w: WorldState, c: number, target: number): boolean {
  if (c < 0 || c >= w.n || target < 0 || target >= w.n || c === target) return false;
  if (isAllied(w, c, target)) return false;

  const docIdx = w.deterrenceDoctrine[c];
  const atWarWithTarget = Boolean(findWar(w, c, target));
  const hostile = rel(w, c, target) < -20 || atWarWithTarget || w.tension >= 45;
  if (!hostile) return false;

  const maxStage: EscalationLevel = docIdx === 2 ? 4 : docIdx === 1 ? 3 : 2;
  const nextStage = clamp(w.escalationLevel[c] + 1, 1, maxStage) as EscalationLevel;
  const targetNext = clamp(
    Math.max(w.escalationLevel[target], nextStage - (w.deterrenceDoctrine[target] > 0 ? 0 : 1)),
    1,
    4,
  ) as EscalationLevel;

  w.escalationLevel[c] = nextStage;
  w.escalationLevel[target] = targetNext;
  adjustWorldTension(w, nextStage >= 3 ? 11 : 7, 'deterrence_signal', { actor: c, target });
  addRelation(w, c, target, -10);

  // Brinkmanship imposes war weariness / stability pressure on the rival proportional to doctrine & munitions
  const leverage = (0.6 + docIdx * 0.45) * (0.5 + w.strategicMunitions[c] / 120);
  w.warWeariness[target] = clamp(w.warWeariness[target] + 5.5 * leverage, 0, 100);
  w.stability[target] = clamp(w.stability[target] - 2.2 * leverage, 0, 100);
  // Own domestic cost at extreme brinkmanship
  if (nextStage >= 3) {
    w.stability[c] = clamp(w.stability[c] - 1.5, 0, 100);
  }

  w.stats.deterrenceAlerts++;
  const isStandoff = nextStage >= 3;
  const evId = emitEvent(
    w,
    isStandoff ? 'deterrence_standoff' : 'escalation_alert',
    c,
    target,
    [getCause(w, c, CAUSE_SLOT.war), getCause(w, c, CAUSE_SLOT.diplomacy)],
    nextStage,
    ESCALATION_STAGE_LABELS_AR[nextStage],
  );
  setCause(w, c, CAUSE_SLOT.war, evId);
  setCause(w, target, CAUSE_SLOT.war, evId);

  if (nextStage >= 2 && (c === w.player || target === w.player || w.aiTier[c] === 1)) {
    maybeEmitDeterrenceNewspaper(w, c, target, nextStage, evId);
  }
  return true;
}

/**
 * Diplomatic backchannel de-escalation: steps down the escalation ladder and lowers tension.
 */
export function deescalateCrisis(w: WorldState, c: number, target: number): boolean {
  if (c < 0 || c >= w.n) return false;
  const validTarget = target >= 0 && target < w.n && target !== c;
  const curSelf = w.escalationLevel[c];
  const curTarget = validTarget ? w.escalationLevel[target] : 0;
  if (curSelf === 0 && curTarget === 0) return false;

  w.escalationLevel[c] = Math.max(0, curSelf - 2);
  if (validTarget) {
    w.escalationLevel[target] = Math.max(0, curTarget - 1);
    addRelation(w, c, target, 8);
  }
  adjustWorldTension(w, -7, 'deterrence_deescalate');
  w.stability[c] = clamp(w.stability[c] + 1.8, 0, 100);

  const evId = emitEvent(
    w,
    'crisis_deescalated',
    c,
    validTarget ? target : -1,
    [getCause(w, c, CAUSE_SLOT.war)],
    w.escalationLevel[c],
    ESCALATION_STAGE_LABELS_AR[getEscalationLevel(w, c)],
  );
  setCause(w, c, CAUSE_SLOT.diplomacy, evId);
  return true;
}

/**
 * Deterrence penalty from territorial overextension: occupying larger targets or
 * expanding while already holding occupied territory raises deterrence aversion.
 */
export function getExpansionDeterrenceScore(w: WorldState, attacker: number, target: number): number {
  const occCount = countOccupiedZonesByCountry(w, attacker);
  const overextMul = getExpansionOverextensionMultiplier(occCount);
  const targetZones = getCountryStrategicZones(target).length;
  let score = 0;
  if (occCount > 0) {
    score += Math.max(0.15, (overextMul - 0.85) * 0.45);
  }
  if (targetZones > 1) {
    score += (targetZones - 1) * 0.08 * overextMul;
  }
  return Math.round(score * 100) / 100;
}

/**
 * Nuclear/threshold deterrence score added into AI war-aversion calculation (`ai/assess.ts`).
 */
export function nuclearDeterrenceScore(w: WorldState, attacker: number, target: number): number {
  const doc = w.deterrenceDoctrine[target];
  const mun = w.strategicMunitions[target];
  let score = 0;
  if (doc === 2 && mun >= 30) {
    score += 1.65;
  } else if (doc === 1 && mun >= 20) {
    score += 0.72;
  }
  if (w.escalationLevel[target] >= 2) {
    score += 0.45;
  }
  // Second-strike attacker is slightly less intimidated by a threshold power
  if (w.deterrenceDoctrine[attacker] === 2 && doc < 2) {
    score *= 0.7;
  }
  score += getExpansionDeterrenceScore(w, attacker, target);
  return score;
}

export interface DeterrenceCombatModifiers {
  /** Multiplier on offensive/defensive combat effectiveness from strategic munitions readiness. */
  munitionsCombatMul: number;
  /** Defensive hold bonus when a second-strike/threshold power is facing existential threat. */
  homelandDefenseBonus: number;
  /** Weekly fiscal upkeep drag (% of GDP) from maintaining strategic deterrence forces. */
  fiscalUpkeepPct: number;
}

export function getDeterrenceCombatModifiers(w: WorldState, c: number): DeterrenceCombatModifiers {
  const mun = w.strategicMunitions[c];
  const doc = w.deterrenceDoctrine[c];
  // Low strategic munitions (< 20%) weakens sustained high-intensity operations; high reserve boosts tempo
  const munitionsCombatMul = mun < 15 ? 0.88 : mun < 30 ? 0.95 : 1 + clamp((mun - 45) / 450, 0, 0.12);
  const homelandDefenseBonus = doc === 2 ? 0.12 : doc === 1 ? 0.05 : 0;
  const fiscalUpkeepPct = doc === 2 ? 0.42 : doc === 1 ? 0.18 : 0;
  return { munitionsCombatMul, homelandDefenseBonus, fiscalUpkeepPct };
}

function maybeEmitDeterrenceNewspaper(
  w: WorldState,
  actor: number,
  target: number,
  stage: EscalationLevel,
  triggerEventId?: number,
): void {
  if (w.player < 0) return;
  if (w.day - w.lastDeterrenceNewsDay < 120) return;
  const shown = triggerDeterrenceNewspaper(
    w,
    actor,
    target,
    stage,
    ESCALATION_STAGE_LABELS_AR[stage],
    triggerEventId,
  );
  if (shown) {
    w.lastDeterrenceNewsDay = w.day;
  }
}

/**
 * Weekly munitions economy update:
 * - Defense industry & milSpendPct replenish strategic munitions reserves.
 * - Active wars consume strategic munitions steadily.
 */
export function weeklyDeterrenceTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const indBoost = 0.25 + w.industryLevel[c] * 0.22;
    const spendBoost = clamp(w.milSpendPct[c] / 12, 0.08, 1.2);
    const regen = indBoost * spendBoost;
    const drain = w.warExposure[c] > 0 ? w.warExposure[c] * 1.35 : 0;
    w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + regen - drain, 0, 100);
  }
}

/**
 * Monthly escalation ladder progression & natural peacetime cooling.
 */
export function monthlyDeterrenceTick(w: WorldState): void {
  // Precompute occupied foreign zone counts once in O(k)
  let occupiedCounts: Map<number, number> | null = null;
  if (w.zoneControl) {
    for (const zoneId in w.zoneControl) {
      const owner = w.zoneControl[zoneId];
      const zone = getStrategicZoneById(zoneId);
      if (zone && getZoneSovereign(w, zoneId) !== owner) {
        if (!occupiedCounts) occupiedCounts = new Map();
        occupiedCounts.set(owner, (occupiedCounts.get(owner) ?? 0) + 1);
      }
    }
  }

  for (let c = 0; c < w.n; c++) {
    const cur = w.escalationLevel[c];
    const doc = w.deterrenceDoctrine[c];
    const atWar = isAtWar(w, c);
    const occCount = occupiedCounts ? (occupiedCounts.get(c) ?? 0) : 0;

    // International deterrence pushback & world tension scale superlinearly with occupied territory
    if (occCount > 0) {
      const overextMul = getExpansionOverextensionMultiplier(occCount);
      const monthlyExpansionTension = Math.round(occCount * 0.16 * overextMul * 100) / 100;
      adjustWorldTension(w, monthlyExpansionTension, 'expansion_deterrence', { actor: c });
      if (occCount >= 3) {
        const relHit = -clamp((overextMul - 1) * 1.8, 0.5, 4);
        for (let o = 0; o < w.n; o++) {
          if (o !== c && w.aiTier[o] === 1 && !isAllied(w, c, o)) {
            addRelation(w, c, o, relHit);
          }
        }
      }
    }

    if (!atWar) {
      // Peacetime cooling down the ladder (overextended occupiers stay at alert level >= 1)
      const minStage = occCount >= 3 ? 1 : 0;
      if (cur > minStage) {
        w.escalationLevel[c] = Math.max(minStage, cur - 1);
      } else if (cur < minStage) {
        w.escalationLevel[c] = minStage;
      }
      continue;
    }

    // Find primary active opponent and worst front
    let worstFront = 0;
    let primaryOpponent = -1;
    for (const war of w.wars) {
      if (war.attacker === c) {
        if (primaryOpponent < 0 || war.front < worstFront) {
          worstFront = war.front;
          primaryOpponent = war.defender;
        }
      } else if (war.defender === c) {
        const defFront = -war.front;
        if (primaryOpponent < 0 || defFront < worstFront) {
          worstFront = defFront;
          primaryOpponent = war.attacker;
        }
      }
    }

    // Escalation step 0 -> 1: conventional attrition during active war
    let next = cur;
    if (cur === 0) {
      next = 1;
    } else if (
      doc >= 1 &&
      (w.warWeariness[c] >= 42 || worstFront <= -30 || w.strategicMunitions[c] <= 22)
    ) {
      const cap = doc === 2 ? 3 : 2;
      if (cur < cap) {
        next = cur + 1;
      }
    }

    if (next !== cur) {
      w.escalationLevel[c] = next;
      const stage = next as EscalationLevel;
      if (stage >= 2) {
        w.stats.deterrenceAlerts++;
        adjustWorldTension(w, stage >= 3 ? 9 : 5, 'deterrence_escalation_tick', { actor: c, target: primaryOpponent });
        const evId = emitEvent(
          w,
          stage >= 3 ? 'deterrence_standoff' : 'escalation_alert',
          c,
          primaryOpponent,
          [getCause(w, c, CAUSE_SLOT.war)],
          stage,
          ESCALATION_STAGE_LABELS_AR[stage],
        );
        setCause(w, c, CAUSE_SLOT.war, evId);
        if (primaryOpponent >= 0) {
          setCause(w, primaryOpponent, CAUSE_SLOT.war, evId);
        }
        if (c === w.player || primaryOpponent === w.player || w.aiTier[c] === 1) {
          maybeEmitDeterrenceNewspaper(w, c, primaryOpponent, stage, evId);
        }
      }
    }

    // Standoff stability drag when stuck at stage >= 3
    if (w.escalationLevel[c] >= 3) {
      w.stability[c] = clamp(w.stability[c] - 1.2, 0, 100);
      adjustWorldTension(w, 1.5, 'deterrence_standoff_drag', { actor: c });
    }
  }
}

/** Applies choice outcomes from Deterrence breaking newspaper alerts. */
export function applyDeterrenceNewspaperChoice(
  w: WorldState,
  c: number,
  target: number,
  choiceId: string,
): boolean {
  switch (choiceId) {
    case 'deterrence_backchannel_deescalate': {
      w.escalationLevel[c] = Math.max(0, w.escalationLevel[c] - 2);
      if (target >= 0 && target < w.n && target !== c) {
        w.escalationLevel[target] = Math.max(0, w.escalationLevel[target] - 1);
        addRelation(w, c, target, 10);
      }
      adjustWorldTension(w, -8, 'deterrence_backchannel_deescalate');
      w.stability[c] = clamp(w.stability[c] + 2.5, 0, 100);
      const deescId = emitEvent(
        w,
        'crisis_deescalated',
        c,
        target,
        [getCause(w, c, CAUSE_SLOT.war)],
        w.escalationLevel[c],
        'قناة تهدئة دبلوماسية عاجلة',
      );
      setCause(w, c, CAUSE_SLOT.diplomacy, deescId);
      return true;
    }
    case 'deterrence_hold_firm': {
      w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + 8, 0, 100);
      w.interceptors[c] += 20;
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.2, 0, 300);
      adjustWorldTension(w, 4, 'deterrence_hold_firm');
      if (target >= 0 && target < w.n && target !== c) {
        w.warWeariness[target] = clamp(w.warWeariness[target] + 6, 0, 100);
      }
      return true;
    }
    default:
      return false;
  }
}

export function getDeterrenceCountrySummary(w: WorldState, c: number) {
  const doctrine = getDeterrenceDoctrine(w, c);
  const escalation = getEscalationLevel(w, c);
  return {
    doctrine,
    doctrineLabelAr: DETERRENCE_DOCTRINE_LABELS_AR[doctrine],
    strategicMunitions: Math.round(w.strategicMunitions[c] * 10) / 10,
    escalationLevel: escalation,
    escalationLabelAr: ESCALATION_STAGE_LABELS_AR[escalation],
    canThreshold: quoteDoctrineChange(w, c, 'THRESHOLD_AMBIGUITY').allowed,
    canSecondStrike: quoteDoctrineChange(w, c, 'SECOND_STRIKE_DOCTRINE').allowed,
    secondStrikeReasonAr: quoteDoctrineChange(w, c, 'SECOND_STRIKE_DOCTRINE').reasonAr,
  };
}

export function getDeterrenceActorNameAr(c: number): string {
  return c >= 0 && c < COUNTRIES.length ? COUNTRIES[c].nameAr : 'قوة دولية';
}
