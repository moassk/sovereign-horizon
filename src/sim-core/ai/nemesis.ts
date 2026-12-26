/**
 * Pure Headless Nemesis AI Rival Tracking & Adaptive Escalation (Milestone M3-B):
 *  - Dynamically identifies the player's primary rival/nemesis based on active wars,
 *    sanctions, shadow/proxy clashes, bloc rivalry, geopolitical content-pack rivalries,
 *    victory race pressure, and diplomatic hostility.
 *  - Applies targeted counter-moves (diplomatic friction, reciprocal sanctions, covert
 *    cyber harassment, military/munitions buildup, deterrence signaling) and retaliation
 *    modifiers inside Tier-1 / Tier-2 AI evaluation.
 *  - Strictly deterministic (Mulberry32 only), zero React/DOM/MapLibre imports, and inert
 *    when `w.player < 0` so AI-vs-AI batch balance stays unaffected.
 */
import { COUNTRIES } from '../../data/countries';
import * as act from '../actions';
import { emitEvent, getCause, setCause } from '../causality';
import { getNationContentPack } from '../contentPacks';
import { signalDeterrence } from '../deterrence';
import { chance } from '../rng';
import { getShadowThreatBias, launchCyberOperation } from '../shadowWar';
import { CAUSE_SLOT, type NemesisState, type WorldState } from '../types';
import {
  addRelation,
  adjustWorldTension,
  clamp,
  findWar,
  hasSanctions,
  isAdjacent,
  isAllied,
  militaryPower,
  rel,
} from '../util';

export function createInitialNemesisState(): NemesisState {
  return {
    rivalIndex: -1,
    threatScore: 0,
    reasonAr: 'لا يوجد خصم رئيسي نشط حالياً',
    retaliationLevel: 0,
    counterMovesCount: 0,
    lastActionDay: -999,
    lastActionAr: '',
  };
}

interface RivalCandidate {
  index: number;
  score: number;
  reasonAr: string;
}

/**
 * Evaluates and returns the player's current primary Nemesis rival deterministically.
 */
export function evaluateNemesis(w: WorldState): NemesisState {
  const p = w.player;
  if (p < 0 || p >= w.n) {
    return createInitialNemesisState();
  }

  const playerPack = getNationContentPack(w.ids[p]);
  const packRivalries = new Set(playerPack?.geopolitics.rivalries ?? []);
  const playerBloc = w.bloc[p];

  let best: RivalCandidate | null = null;

  for (let c = 0; c < w.n; c++) {
    if (c === p) continue;
    // Formal allies are never flagged as Nemesis
    if (isAllied(w, p, c)) continue;

    const atWar = Boolean(findWar(w, p, c));
    // Restrict scan to Tier 1/2, pack rivals, or any active belligerent
    if (!atWar && w.aiTier[c] > 2 && !packRivalries.has(w.ids[c])) continue;

    let score = 0;
    const reasons: string[] = [];

    if (atWar) {
      score += 56;
      reasons.push('حرب مفتوحة مباشرة');
    }

    const r = rel(w, p, c);
    if (r < 0) {
      score += Math.min(34, -r * 0.42);
      if (r <= -40) reasons.push('توتر دبلوماسي حاد');
    }

    const playerSanctionsC = hasSanctions(w, p, c);
    const cSanctionsPlayer = hasSanctions(w, c, p);
    if (playerSanctionsC || cSanctionsPlayer) {
      score += (playerSanctionsC ? 16 : 0) + (cSanctionsPlayer ? 14 : 0);
      reasons.push('عقوبات اقتصادية متبادلة');
    }

    // Shadow war / proxy friction (either direction)
    const biasOnC = getShadowThreatBias(w, c, p);
    const biasOnP = getShadowThreatBias(w, p, c);
    const activeShadow = w.shadowOps.some(
      (op) =>
        op.active &&
        ((op.actorIndex === p && op.targetIndex === c) ||
          (op.actorIndex === c && op.targetIndex === p) ||
          (op.apparentActorIndex === p && op.targetIndex === c) ||
          (op.apparentActorIndex === c && op.targetIndex === p)),
    );
    if (biasOnC > 0.1 || biasOnP > 0.1 || activeShadow) {
      score += 18 + Math.min(14, (biasOnC + biasOnP) * 10);
      reasons.push('اشتباك حرب الظل والوكلاء');
    }

    // Geopolitical rivalry from unified contentPacks.ts
    if (packRivalries.has(w.ids[c])) {
      score += 16;
      reasons.push('تنافس جيوسياسي تاريخي');
    }

    // Bloc rivalry & regional friction
    if (w.bloc[c] !== playerBloc && isAdjacent(w, p, c) && r < 10) {
      score += 11;
      reasons.push('تنافس تكتلات إقليمي');
    } else if (w.bloc[c] !== playerBloc && w.aiTier[c] === 1 && r < -10) {
      score += 8;
      reasons.push('تنافس أقطاب دولي');
    }

    // Victory race proximity
    if (w.victory.topAiRival && w.victory.topAiRival.countryIndex === c && w.victory.topAiRival.pct >= 45) {
      score += 12;
      reasons.push('تقدم كبير في مؤشر التطور');
    }

    // Slight persistence bonus to prevent erratic flipping between closely tied rivals
    if (w.nemesis.rivalIndex === c) {
      score += 5;
    }

    const clampedScore = Math.round(clamp(score, 0, 100));
    if (clampedScore < 18) continue;

    if (
      !best ||
      clampedScore > best.score ||
      (clampedScore === best.score && militaryPower(w, c) > militaryPower(w, best.index))
    ) {
      best = {
        index: c,
        score: clampedScore,
        reasonAr: reasons.slice(0, 2).join(' · ') || 'تنافس استراتيجي متصاعد',
      };
    }
  }

  if (!best) {
    return createInitialNemesisState();
  }

  const retaliationLevel =
    best.score >= 78 ? 3 : best.score >= 54 ? 2 : best.score >= 30 ? 1 : 0;

  return {
    rivalIndex: best.index,
    threatScore: best.score,
    reasonAr: best.reasonAr,
    retaliationLevel,
    counterMovesCount:
      w.nemesis.rivalIndex === best.index ? w.nemesis.counterMovesCount : 0,
    lastActionDay:
      w.nemesis.rivalIndex === best.index ? w.nemesis.lastActionDay : -999,
    lastActionAr:
      w.nemesis.rivalIndex === best.index ? w.nemesis.lastActionAr : '',
  };
}

export interface NemesisAiModifiers {
  isNemesis: boolean;
  /** Extra score bonus for sanctioning the player. */
  sanctionBias: number;
  /** Extra score bonus for defense spending / rearmament. */
  defenseBias: number;
  /** Extra score modifier for hostile war readiness (kept bounded). */
  warBias: number;
  /** Retaliation intensity 0..3. */
  retaliationLevel: number;
}

export function getNemesisAiModifiers(
  w: WorldState,
  actor: number,
  target = -1,
): NemesisAiModifiers {
  if (w.player < 0 || w.nemesis.rivalIndex !== actor) {
    return { isNemesis: false, sanctionBias: 0, defenseBias: 0, warBias: 0, retaliationLevel: 0 };
  }
  const lvl = w.nemesis.retaliationLevel;
  const targetsPlayer = target === w.player;
  return {
    isNemesis: true,
    sanctionBias: targetsPlayer ? 0.14 + lvl * 0.08 : 0,
    defenseBias: 0.12 + lvl * 0.07,
    warBias: targetsPlayer ? 0.06 + lvl * 0.05 : 0,
    retaliationLevel: lvl,
  };
}

/**
 * Executes a deterministic targeted Nemesis counter-move against the player when
 * threat score and cooldown conditions are met.
 */
export function executeNemesisCounterMove(w: WorldState, force = false): boolean {
  const p = w.player;
  const rival = w.nemesis.rivalIndex;
  if (p < 0 || rival < 0 || rival >= w.n || rival === p) return false;
  if (isAllied(w, rival, p)) return false;
  if (!force && w.nemesis.threatScore < 30) return false;
  if (!force && w.day - w.nemesis.lastActionDay < 60) return false;

  const atWar = Boolean(findWar(w, rival, p));
  const playerSanctionsRival = hasSanctions(w, p, rival);
  const rivalSanctionsPlayer = hasSanctions(w, rival, p);
  const lvl = w.nemesis.retaliationLevel;

  let actionAr = '';

  // 1. Active war high-escalation counter: deterrence signal or strategic munitions surge
  if (atWar && (w.warWeariness[rival] >= 35 || lvl >= 3)) {
    if (w.deterrenceDoctrine[rival] >= 1 && w.escalationLevel[rival] < 3 && (force || chance(w.rng, 0.55))) {
      signalDeterrence(w, rival, p);
      actionAr = 'تصعيد ردعي وإشارة استنفار استراتيجي ضدك';
    } else {
      w.strategicMunitions[rival] = clamp(w.strategicMunitions[rival] + 8, 0, 100);
      w.missiles[rival] += 14;
      w.interceptors[rival] += 12;
      actionAr = 'تعبئة طارئة للذخائر الاستراتيجية والدفاع الصاروخي';
    }
  }
  // 2. Reciprocal sanctions retaliation
  else if ((playerSanctionsRival || lvl >= 2) && !rivalSanctionsPlayer && (force || chance(w.rng, 0.6))) {
    act.imposeSanctions(w, rival, p);
    actionAr = 'فرض عقوبات اقتصادية مضادة وحصار تجاري';
  }
  // 3. Covert shadow-war counter-strike
  else if (
    (getShadowThreatBias(w, rival, p) > 0.1 || lvl >= 2) &&
    w.debtToGdp[rival] < 210 &&
    (force || chance(w.rng, 0.45))
  ) {
    const opType = lvl >= 3 ? 'GRID_DISRUPTION' : 'DISINFO_CAMPAIGN';
    const op = launchCyberOperation(w, rival, p, opType, -1);
    if (op) {
      actionAr =
        opType === 'GRID_DISRUPTION'
          ? 'هجوم سيبراني مضاد على شبكات الطاقة والبنية التحتية'
          : 'حملة تضليل سيبرانية وزعزعة استقرار موجهة';
    }
  }

  // 4. Fallback counter-move: diplomatic pressure + rearmament buildup
  if (!actionAr) {
    addRelation(w, rival, p, -(4 + lvl * 2));
    act.setPolicies(w, rival, { milSpendPct: Math.min(11, w.milSpendPct[rival] + 0.35) }, false);
    w.strategicMunitions[rival] = clamp(w.strategicMunitions[rival] + 4 + lvl, 0, 100);
    adjustWorldTension(w, 2, 'nemesis_pressure', { actor: rival, target: p });
    actionAr = 'ضغط دبلوماسي مضاد وتسريع التسلح الإقليمي';
  }

  w.nemesis.counterMovesCount++;
  w.nemesis.lastActionDay = w.day;
  w.nemesis.lastActionAr = actionAr;
  w.stats.nemesisCounterMoves++;

  const evId = emitEvent(
    w,
    'nemesis_counter_move',
    rival,
    p,
    [getCause(w, rival, CAUSE_SLOT.diplomacy), getCause(w, rival, CAUSE_SLOT.war)],
    w.nemesis.threatScore,
    actionAr,
  );
  setCause(w, p, CAUSE_SLOT.diplomacy, evId);
  setCause(w, rival, CAUSE_SLOT.diplomacy, evId);
  return true;
}

/**
 * Monthly Nemesis AI update: refreshes primary rival selection and executes adaptive
 * counter-moves when hostility escalates.
 */
export function monthlyNemesisTick(w: WorldState): void {
  if (w.player < 0 || w.player >= w.n) return;

  const prevRival = w.nemesis.rivalIndex;
  const next = evaluateNemesis(w);
  w.nemesis = next;

  if (next.rivalIndex >= 0 && next.rivalIndex !== prevRival && next.threatScore >= 28) {
    const evId = emitEvent(
      w,
      'nemesis_identified',
      next.rivalIndex,
      w.player,
      [getCause(w, w.player, CAUSE_SLOT.diplomacy)],
      next.threatScore,
      `${COUNTRIES[next.rivalIndex].nameAr} — ${next.reasonAr}`,
    );
    setCause(w, w.player, CAUSE_SLOT.diplomacy, evId);
  }

  if (next.rivalIndex >= 0 && next.threatScore >= 32) {
    const prob = next.retaliationLevel >= 3 ? 0.65 : next.retaliationLevel === 2 ? 0.42 : 0.25;
    if (w.day - next.lastActionDay >= 60 && chance(w.rng, prob)) {
      executeNemesisCounterMove(w, false);
    }
  }
}
