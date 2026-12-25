/**
 * Pure Headless Casus Belli, World Tension, Defensive Guarantees & Coalition Interventions (Phase 4-A).
 * - Global `worldTension` (0..100) driven deterministically by war justifications, declarations,
 *   annexations, looting, and scorched-earth actions, with gradual peacetime decay.
 * - Valid Casus Belli (`borderDispute`, `resourceClaim`, `regimeChange`, `defensiveCoalition`)
 *   justified over deterministic days using Political Power before declaring war.
 * - Surprise wars without a valid Casus Belli incur severe World Tension, Stability & Sanctions penalties.
 * - High World Tension unlocks Defensive Guarantees (>= 35) and Major-Power Coalition Interventions (>= 65).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { aiInsteadOfWar, assessWar } from './ai/warRisk';
import { rivalHeat } from './rivalry';
import { subjectMayFight } from './subjects';
import { canDeclareWar, startWar } from './actions';
import { powerRatio } from './ai/assess';
import { joinWarOrAsk } from './callToWar';
import { emitEvent, getCause, setCause } from './causality';
import { isUnSanctionedPariah } from './unsc';
import {
  CAUSE_SLOT,
  type CasusBelli,
  type CasusBelliType,
  type DefensiveGuarantee,
  type War,
  type WorldState,
} from './types';
import {
  addRelation,
  adjustWorldTension,
  clamp,
  findWar,
  hasSanctions,
  isAdjacent,
  isAllied,
  leaderBonuses,
  rel,
  setWorldTension,
} from './util';

export { adjustWorldTension, setWorldTension } from './util';

/** World tension a surprise attack adds before the great powers decide. */
export const SURPRISE_WAR_TENSION = 18;

export const WORLD_TENSION_THRESHOLDS = {
  /** World Tension at which Tier-1 AI may begin justifying a Casus Belli. */
  aiJustifyMin: 16,
  /** World Tension at which Tier-1 AI may declare war (with a valid ready Casus Belli). */
  aiWarMin: 25,
  /** World Tension at which nations unlock Defensive Guarantees. */
  guaranteeUnlock: 35,
  /** World Tension at which `defensiveCoalition` Casus Belli unlocks. */
  defensiveCoalitionCb: 45,
  /** World Tension at which Major Powers automatically intervene against aggressive wars. */
  coalitionIntervention: 65,
} as const;

export const AI_WAR_MIN_WORLD_TENSION = WORLD_TENSION_THRESHOLDS.aiWarMin;
export const AI_WAR_SANDBOX_MIN_WORLD_TENSION = 15;
export const AI_JUSTIFY_MIN_WORLD_TENSION = WORLD_TENSION_THRESHOLDS.aiJustifyMin;
export const AI_JUSTIFY_SANDBOX_MIN_WORLD_TENSION = 8;

export const GUARANTEE_PP_COST = 25;
export const GUARANTEE_DURATION_DAYS = 1095; // 3 years

export interface CasusBelliDef {
  type: CasusBelliType;
  nameAr: string;
  descAr: string;
  ppCost: number;
  durationDays: number;
  justifyTension: number;
  declareTension: number;
  validDays: number;
  requiresAdjacency: boolean;
  minWorldTension: number;
}

export const CASUS_BELLI_DEFS: Readonly<Record<CasusBelliType, CasusBelliDef>> = {
  borderDispute: {
    type: 'borderDispute',
    nameAr: 'نزاع حدودي',
    descAr: 'تبرير حرب إقليمي على دولة مجاورة مع أثر محدود على التوتر العالمي',
    ppCost: 35,
    durationDays: 90,
    justifyTension: 3,
    declareTension: 5,
    validDays: 365,
    requiresAdjacency: true,
    minWorldTension: 0,
  },
  resourceClaim: {
    type: 'resourceClaim',
    nameAr: 'مطالبة بموارد استراتيجية',
    descAr: 'ذريعة للسيطرة على موارد الطاقة والمعادن الاستراتيجية',
    ppCost: 45,
    durationDays: 120,
    justifyTension: 4,
    declareTension: 7,
    validDays: 365,
    requiresAdjacency: false,
    minWorldTension: 0,
  },
  regimeChange: {
    type: 'regimeChange',
    nameAr: 'تغيير النظام',
    descAr: 'ذريعة حرب شاملة لإسقاط نظام معادٍ وفرض تسوية سياسية',
    ppCost: 60,
    durationDays: 150,
    justifyTension: 6,
    declareTension: 9,
    validDays: 365,
    requiresAdjacency: false,
    minWorldTension: 0,
  },
  defensiveCoalition: {
    type: 'defensiveCoalition',
    nameAr: 'تحالف دفاعي وردع عدوان',
    descAr: 'تُفتح عند ارتفاع التوتر العالمي (≥45) أو ضد دولة معتدية في حرب نشطة',
    ppCost: 25,
    durationDays: 60,
    justifyTension: 2,
    declareTension: 4,
    validDays: 365,
    requiresAdjacency: false,
    minWorldTension: WORLD_TENSION_THRESHOLDS.defensiveCoalitionCb,
  },
  unPariah: {
    type: 'unPariah',
    nameAr: 'دولة منبوذة تحت عقوبات أممية',
    descAr: 'الهدف خاضع لعقوبات أو تدابير فعّالة من مجلس الأمن الدولي',
    ppCost: 25,
    durationDays: 60,
    justifyTension: 1.5,
    declareTension: 3,
    validDays: 365,
    requiresAdjacency: false,
    minWorldTension: 0,
  },
  unpaidLoans: {
    type: 'unpaidLoans',
    nameAr: 'قروض ومستحقات غير مدفوعة',
    descAr: 'الهدف متعثر مالياً عن سداد التزاماته أو تعويضاته المستحقة لدولتك',
    ppCost: 30,
    durationDays: 90,
    justifyTension: 2.5,
    declareTension: 5,
    validDays: 365,
    requiresAdjacency: false,
    minWorldTension: 0,
  },
  breachedInvestments: {
    type: 'breachedInvestments',
    nameAr: 'خرق أو تجميد استثمارات',
    descAr: 'الهدف فرض عقوبات أو اتخذ موقفاً عدائياً يهدد استثمارات دولتك النشطة لديه',
    ppCost: 30,
    durationDays: 90,
    justifyTension: 2.5,
    declareTension: 5,
    validDays: 365,
    requiresAdjacency: false,
    minWorldTension: 0,
  },
};

export const UNPAID_LOANS_DEBT_THRESHOLD = 140;
export const BREACHED_INVESTMENT_REL_THRESHOLD = -40;

/** True if `target` owes active financial obligations to `attacker` and is in fiscal default. */
export function hasUnpaidLoansClaim(w: WorldState, attacker: number, target: number): boolean {
  const hasReparation = (w.warReparations ?? []).some(
    (r) => r.active && r.payerIndex === target && r.receiverIndex === attacker && r.expiresDay > w.day,
  );
  const hasInvestment = (w.foreignInvestments ?? []).some(
    (inv) => inv.investorIndex === attacker && inv.targetIndex === target,
  );
  if (!hasReparation && !hasInvestment) return false;
  return w.debtToGdp[target] >= UNPAID_LOANS_DEBT_THRESHOLD || w.treasury[target] < 0;
}

/** True if `attacker` holds active investments in `target` and `target` breached them via sanctions or hostility. */
export function hasBreachedInvestmentsClaim(w: WorldState, attacker: number, target: number): boolean {
  const hasInvestment = (w.foreignInvestments ?? []).some(
    (inv) => inv.investorIndex === attacker && inv.targetIndex === target,
  );
  if (!hasInvestment) return false;
  return hasSanctions(w, target, attacker) || rel(w, attacker, target) <= BREACHED_INVESTMENT_REL_THRESHOLD;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

function setCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

/** Returns true if country `c` is currently restricted by an active demilitarization treaty. */
export function isCountryDemilitarized(w: WorldState, c: number): boolean {
  if (!w.demilitarized || w.demilitarized.length === 0) return false;
  return w.demilitarized.some((t) => t.active && t.targetIndex === c && t.expiresDay > w.day);
}

/** Returns the first ready, unexpired Casus Belli from `attacker` against `target`. */
export function getReadyCasusBelli(
  w: WorldState,
  attacker: number,
  target: number,
  casusBelliId?: number,
): CasusBelli | undefined {
  if (!w.casusBellis || w.casusBellis.length === 0) return undefined;
  return w.casusBellis.find(
    (cb) =>
      cb.attackerIndex === attacker &&
      cb.targetIndex === target &&
      cb.status === 'ready' &&
      (cb.expiresDay === null || cb.expiresDay >= w.day) &&
      (casusBelliId === undefined || cb.id === casusBelliId),
  );
}

export interface CasusBelliQuote {
  canStart: boolean;
  ppCost: number;
  durationDays: number;
  reasonAr?: string;
}

export function getCasusBelliQuote(
  w: WorldState,
  attacker: number,
  target: number,
  type: CasusBelliType,
): CasusBelliQuote {
  const def = CASUS_BELLI_DEFS[type];
  if (!def || attacker < 0 || attacker >= w.n || target < 0 || target >= w.n || attacker === target) {
    return { canStart: false, ppCost: 0, durationDays: 0, reasonAr: 'هدف غير صالح لذريعة الحرب' };
  }
  if (findWar(w, attacker, target)) {
    return { canStart: false, ppCost: def.ppCost, durationDays: def.durationDays, reasonAr: 'الحرب قائمة بالفعل ضد هذه الدولة' };
  }
  if (isAllied(w, attacker, target)) {
    return { canStart: false, ppCost: def.ppCost, durationDays: def.durationDays, reasonAr: 'لا يمكن تبرير حرب ضد دولة حليفة' };
  }
  if (isCountryDemilitarized(w, attacker)) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: 'الدولة خاضعة لمعاهدة نزع سلاح ولا يمكنها تبرير حرب',
    };
  }
  if (def.requiresAdjacency && !isAdjacent(w, attacker, target)) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: 'ذريعة النزاع الحدودي تتطلب حدوداً برية مشتركة',
    };
  }
  if (type === 'unPariah' && !isUnSanctionedPariah(w, target)) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: 'الهدف ليس دولة منبوذة خاضعة لعقوبات أو تدابير فعّالة من مجلس الأمن',
    };
  }
  if (type === 'unpaidLoans' && !hasUnpaidLoansClaim(w, attacker, target)) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: 'لا توجد قروض أو تعويضات مستحقة متعثرة من هذه الدولة (يتطلب دين ≥140% أو خزينة سالبة)',
    };
  }
  if (type === 'breachedInvestments' && !hasBreachedInvestmentsClaim(w, attacker, target)) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: 'لا يوجد خرق أو تجميد لاستثماراتك النشطة لدى هذه الدولة',
    };
  }
  const targetIsAggressor = w.wars.some((war) => war.attacker === target);
  if (def.minWorldTension > 0 && w.worldTension < def.minWorldTension && !targetIsAggressor) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: `تتطلب توتراً عالمياً ≥${def.minWorldTension} أو عدواناً نشطاً من الهدف`,
    };
  }
  const existing = w.casusBellis.find(
    (cb) =>
      cb.attackerIndex === attacker &&
      cb.targetIndex === target &&
      (cb.status === 'justifying' || cb.status === 'ready'),
  );
  if (existing) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: 'توجد ذريعة حرب قيد التبرير أو جاهزة بالفعل ضد هذا الهدف',
    };
  }
  if (w.politicalPower[attacker] < def.ppCost) {
    return {
      canStart: false,
      ppCost: def.ppCost,
      durationDays: def.durationDays,
      reasonAr: `القوة السياسية غير كافية (المطلوب ${def.ppCost})`,
    };
  }
  return { canStart: true, ppCost: def.ppCost, durationDays: def.durationDays };
}

/** Starts deterministic Casus Belli justification consuming Political Power and raising World Tension. */
export function startCasusBelliJustification(
  w: WorldState,
  attacker: number,
  target: number,
  type: CasusBelliType,
): CasusBelli | null {
  const quote = getCasusBelliQuote(w, attacker, target, type);
  if (!quote.canStart) {
    if (quote.reasonAr) setCommandError(w, attacker, 'CASUS_BELLI_REJECTED', quote.reasonAr);
    return null;
  }

  const def = CASUS_BELLI_DEFS[type];
  w.politicalPower[attacker] = r2(Math.max(0, w.politicalPower[attacker] - def.ppCost));
  const tensionCool = 1 - clamp(leaderBonuses(w, attacker).tensionReduction, 0, 0.3);
  const tensionAdded = r2(def.justifyTension * tensionCool);
  adjustWorldTension(w, tensionAdded, 'casus_belli_justification');
  addRelation(w, attacker, target, -14);

  const cb: CasusBelli = {
    id: w.nextCasusBelliId++,
    type,
    attackerIndex: attacker,
    targetIndex: target,
    startedDay: w.day,
    daysDone: 0,
    durationDays: def.durationDays,
    ppCost: def.ppCost,
    status: 'justifying',
    readyDay: null,
    expiresDay: null,
    tensionGenerated: tensionAdded,
  };
  w.casusBellis.push(cb);

  const evId = emitEvent(
    w,
    'casus_belli_started',
    attacker,
    target,
    [getCause(w, attacker, CAUSE_SLOT.diplomacy)],
    def.durationDays,
    def.nameAr,
  );
  setCause(w, attacker, CAUSE_SLOT.diplomacy, evId);
  setCause(w, target, CAUSE_SLOT.diplomacy, evId);
  return cb;
}

export function cancelCasusBelli(w: WorldState, attacker: number, cbId: number): boolean {
  const idx = w.casusBellis.findIndex(
    (cb) => cb.id === cbId && cb.attackerIndex === attacker && cb.status === 'justifying',
  );
  if (idx < 0) return false;
  w.casusBellis.splice(idx, 1);
  return true;
}

/** Returns minimum world tension required for AI war declarations in current campaign mode. */
export function getAiWarMinWorldTension(w: WorldState): number {
  return w.campaignMode === 'sandbox' ? AI_WAR_SANDBOX_MIN_WORLD_TENSION : AI_WAR_MIN_WORLD_TENSION;
}

/** Returns minimum world tension required for AI to begin justifying a Casus Belli. */
export function getAiJustifyMinWorldTension(w: WorldState): number {
  return w.campaignMode === 'sandbox' ? AI_JUSTIFY_SANDBOX_MIN_WORLD_TENSION : AI_JUSTIFY_MIN_WORLD_TENSION;
}

/** True when global world tension is high enough for the AI to declare war. */
export function hasEnoughWorldTensionForAiWar(w: WorldState): boolean {
  return w.worldTension >= getAiWarMinWorldTension(w);
}

/** Picks the best valid Casus Belli type the AI can currently start justifying against `target`. */
export function pickBestCasusBelliTypeForAi(
  w: WorldState,
  attacker: number,
  target: number,
): CasusBelliType | null {
  // Whoever came to a victim's help, or enforces a UN verdict, is on the attacking side but no aggressor.
  const targetIsAggressor = w.wars.some(
    (war) => war.attacker === target && war.casusBelliType !== 'defensiveCoalition' && war.casusBelliType !== 'unPariah',
  );
  const preferred: CasusBelliType[] = [];
  if (isUnSanctionedPariah(w, target)) {
    preferred.push('unPariah');
  }
  if (hasBreachedInvestmentsClaim(w, attacker, target)) {
    preferred.push('breachedInvestments');
  }
  if (hasUnpaidLoansClaim(w, attacker, target)) {
    preferred.push('unpaidLoans');
  }
  // "Deterring aggression" needs an aggressor, not merely a tense world.
  if (targetIsAggressor) {
    preferred.push('defensiveCoalition');
  }
  if (isAdjacent(w, attacker, target)) {
    preferred.push('borderDispute');
  }
  // Old rivals need no common border to bring up their history.
  if (rivalHeat(w, attacker, target) > 0) preferred.push('regimeChange');
  // Far from home a claim on resources or a regime convinces nobody outside a sandbox.
  if (isAdjacent(w, attacker, target) || w.campaignMode === 'sandbox') preferred.push('resourceClaim', 'regimeChange');

  for (const type of preferred) {
    if (getCasusBelliQuote(w, attacker, target, type).canStart) {
      return type;
    }
  }
  return null;
}

/**
 * P2.9: AI may declare war ONLY when global world tension meets the threshold
 * AND the attacker holds a valid, ready Casus Belli against the target.
 */
export function canAiDeclareWar(w: WorldState, attacker: number, target: number): boolean {
  if (!canDeclareWar(w, attacker, target)) return false;
  if (isCountryDemilitarized(w, attacker)) return false;
  if (!hasEnoughWorldTensionForAiWar(w)) return false;
  return getReadyCasusBelli(w, attacker, target) !== undefined;
}

/** An AI that no longer wants the war lets its justification lapse. */
function dropCasusBellis(w: WorldState, attacker: number, target: number): void {
  for (const cb of w.casusBellis) {
    if (cb.attackerIndex !== attacker || cb.targetIndex !== target) continue;
    if (cb.status === 'justifying' || cb.status === 'ready') cb.status = 'expired';
  }
}

/** The monthly second look at a war being justified. */
export function reviewAiJustifications(w: WorldState, attacker: number): void {
  for (const cb of w.casusBellis) {
    if (cb.attackerIndex !== attacker || cb.status !== 'justifying') continue;
    if (!assessWar(w, attacker, cb.targetIndex).go) dropCasusBellis(w, attacker, cb.targetIndex);
  }
}

/**
 * Executes a gated AI war step:
 * - Declares war (without surprise) if tension >= threshold AND a ready Casus Belli exists.
 * - Otherwise starts justifying a valid Casus Belli if tension >= justify threshold.
 * - Otherwise returns 'blocked'.
 */
export function executeAiWarStep(
  w: WorldState,
  attacker: number,
  target: number,
  intensity = 0.8,
): 'declared' | 'justifying' | 'blocked' {
  // The war is weighed before the justification and again on the day itself (E11).
  const risk = assessWar(w, attacker, target);
  if (!risk.go) {
    dropCasusBellis(w, attacker, target);
    if (risk.blocker) aiInsteadOfWar(w, attacker, target, risk.blocker);
    return 'blocked';
  }
  if (canAiDeclareWar(w, attacker, target)) {
    const res = declareWarWithCasusBelli(w, attacker, target, {
      allowSurprise: false,
      intensity,
    });
    if (res.war) res.war.aiRisk = { net: risk.net, winChance: risk.winChance };
    return res.ok ? 'declared' : 'blocked';
  }
  if (w.worldTension < getAiJustifyMinWorldTension(w)) return 'blocked';
  if (!canDeclareWar(w, attacker, target) || isCountryDemilitarized(w, attacker)) return 'blocked';
  const alreadyJustifying = w.casusBellis.some(
    (cb) => cb.attackerIndex === attacker && cb.status === 'justifying',
  );
  if (alreadyJustifying) return 'blocked';
  const cbType = pickBestCasusBelliTypeForAi(w, attacker, target);
  if (!cbType) return 'blocked';
  return startCasusBelliJustification(w, attacker, target, cbType) ? 'justifying' : 'blocked';
}

/** Issues a Defensive Guarantee when World Tension >= 35. */
export function issueDefensiveGuarantee(
  w: WorldState,
  guarantor: number,
  target: number,
): DefensiveGuarantee | null {
  if (guarantor < 0 || guarantor >= w.n || target < 0 || target >= w.n || guarantor === target) return null;
  if (w.worldTension < WORLD_TENSION_THRESHOLDS.guaranteeUnlock) {
    setCommandError(
      w,
      guarantor,
      'TENSION_TOO_LOW_FOR_GUARANTEE',
      `الضمانات الدفاعية تُفتح عند ارتفاع التوتر العالمي إلى ${WORLD_TENSION_THRESHOLDS.guaranteeUnlock} على الأقل`,
    );
    return null;
  }
  if (findWar(w, guarantor, target)) return null;
  if (rel(w, guarantor, target) < -15) {
    setCommandError(w, guarantor, 'GUARANTEE_LOW_RELATIONS', 'العلاقات متوترة جداً لمنح ضمان دفاعي');
    return null;
  }
  if (
    w.defensiveGuarantees.some(
      (g) => g.active && g.guarantorIndex === guarantor && g.targetIndex === target && g.expiresDay > w.day,
    )
  ) {
    return null;
  }
  if (guarantor === w.player && w.politicalPower[guarantor] < GUARANTEE_PP_COST) {
    setCommandError(w, guarantor, 'INSUFFICIENT_PP', `يتطلب ${GUARANTEE_PP_COST} قوة سياسية لمنح ضمان دفاعي`);
    return null;
  }

  w.politicalPower[guarantor] = r2(Math.max(0, w.politicalPower[guarantor] - GUARANTEE_PP_COST));
  const guarantee: DefensiveGuarantee = {
    id: w.nextGuaranteeId++,
    guarantorIndex: guarantor,
    targetIndex: target,
    startedDay: w.day,
    expiresDay: w.day + GUARANTEE_DURATION_DAYS,
    active: true,
  };
  w.defensiveGuarantees.push(guarantee);
  addRelation(w, guarantor, target, 12);

  const evId = emitEvent(
    w,
    'guarantee_issued',
    guarantor,
    target,
    [getCause(w, guarantor, CAUSE_SLOT.diplomacy)],
    w.worldTension,
    'ضمان دفاعي سيادي',
  );
  setCause(w, guarantor, CAUSE_SLOT.diplomacy, evId);
  setCause(w, target, CAUSE_SLOT.diplomacy, evId);
  return guarantee;
}

export function revokeDefensiveGuarantee(w: WorldState, guarantor: number, target: number): boolean {
  const g = w.defensiveGuarantees.find(
    (item) => item.active && item.guarantorIndex === guarantor && item.targetIndex === target,
  );
  if (!g) return false;
  g.active = false;
  addRelation(w, guarantor, target, -10);
  return true;
}

export interface DeclareWarResult {
  ok: boolean;
  war: War | null;
  isSurprise: boolean;
  code: string;
  reasonAr?: string;
}

/**
 * Declares war using a ready Casus Belli, or executes a Surprise War with severe
 * World Tension, Stability, and automatic international Sanctions penalties.
 */
export function declareWarWithCasusBelli(
  w: WorldState,
  attacker: number,
  target: number,
  options: { allowSurprise?: boolean; casusBelliId?: number; intensity?: number } = {},
): DeclareWarResult {
  if (isCountryDemilitarized(w, attacker)) {
    const reasonAr = 'إعلان الحرب محظور بموجب معاهدة نزع السلاح النشطة';
    setCommandError(w, attacker, 'DEMILITARIZED_BLOCK', reasonAr);
    return { ok: false, war: null, isSurprise: false, code: 'DEMILITARIZED_BLOCK', reasonAr };
  }
  if (!subjectMayFight(w, attacker, target)) {
    const reasonAr = 'دولتك تابعة لدولة أخرى، ولا تعلن حربًا وحدها. اطلب الحكم الذاتي أو أعلن الاستقلال أولًا.';
    setCommandError(w, attacker, 'SUBJECT_BLOCK', reasonAr);
    return { ok: false, war: null, isSurprise: false, code: 'SUBJECT_BLOCK', reasonAr };
  }
  if (!canDeclareWar(w, attacker, target)) {
    const reasonAr = 'لا يمكن إعلان الحرب على هذه الدولة حالياً (تحالف أو إذن مرور أو بعد جغرافي أو حرب قائمة)';
    setCommandError(w, attacker, 'CANNOT_DECLARE_WAR', reasonAr);
    return { ok: false, war: null, isSurprise: false, code: 'CANNOT_DECLARE_WAR', reasonAr };
  }

  const intensity = options.intensity ?? 0.8;
  const readyCb = getReadyCasusBelli(w, attacker, target, options.casusBelliId);

  if (readyCb) {
    readyCb.status = 'used';
    const def = CASUS_BELLI_DEFS[readyCb.type];
    const war = startWar(w, attacker, target, [], intensity, false, {
      casusBelliType: readyCb.type,
      isSurpriseWar: false,
      tensionOverrideDelta: def.declareTension,
    });
    if (!war) {
      return { ok: false, war: null, isSurprise: false, code: 'WAR_FAILED' };
    }
    return { ok: true, war, isSurprise: false, code: 'WAR_DECLARED_JUSTIFIED' };
  }

  if (options.allowSurprise === false) {
    const reasonAr = 'يتطلب إعلان الحرب ذريعة حرب مكتملة أو اختيار حرب مفاجئة بعقوبات شديدة';
    setCommandError(w, attacker, 'NO_CASUS_BELLI', reasonAr);
    return { ok: false, war: null, isSurprise: false, code: 'NO_CASUS_BELLI', reasonAr };
  }

  // Surprise War: severe World Tension (+18), Stability (-15) & Major-Power Sanctions penalties
  const war = startWar(w, attacker, target, [], intensity, false, {
    casusBelliType: 'surprise',
    isSurpriseWar: true,
    tensionOverrideDelta: SURPRISE_WAR_TENSION,
  });
  if (!war) {
    return { ok: false, war: null, isSurprise: true, code: 'WAR_FAILED' };
  }

  w.stats.surpriseWarsDeclared++;
  w.stability[attacker] = clamp(w.stability[attacker] - 15, 0, 100);

  // Automatic sanctions from up to 3 unallied Tier-1 major powers / defender's allies
  let sanctionsCount = 0;
  for (let c = 0; c < w.n && sanctionsCount < 3; c++) {
    if (c === attacker || c === target) continue;
    const isMajorOrAlly = w.aiTier[c] === 1 || isAllied(w, c, target);
    if (!isMajorOrAlly || isAllied(w, c, attacker)) continue;
    addRelation(w, c, attacker, -20);
    if (!hasSanctions(w, c, attacker)) {
      w.sanctions[c * w.n + attacker] = 1;
      w.stats.sanctionsImposed++;
      sanctionsCount++;
    }
  }

  const penEv = emitEvent(
    w,
    'surprise_war_penalty',
    attacker,
    target,
    [war.eventId],
    sanctionsCount,
    `حرب مفاجئة بدون ذريعة (+18 توتر · -15 استقرار · ${sanctionsCount} عقوبات دولية)`,
  );
  setCause(w, attacker, CAUSE_SLOT.stability, penEv);
  setCause(w, attacker, CAUSE_SLOT.diplomacy, penEv);

  return { ok: true, war, isSurprise: true, code: 'SURPRISE_WAR_DECLARED' };
}

/**
 * Triggers active Defensive Guarantees and (at World Tension >= 65) Major-Power Coalition Interventions
 * whenever a war is declared against `defender`.
 */
export function triggerGuaranteesAndCoalitions(
  w: WorldState,
  attacker: number,
  defender: number,
  warEventId: number,
  isSurpriseWar = false,
): number[] {
  const interveners: number[] = [];

  // 1. Defensive Guarantees always fire for the protected target
  for (const g of w.defensiveGuarantees) {
    if (!g.active || g.targetIndex !== defender || g.expiresDay <= w.day) continue;
    const guarantor = g.guarantorIndex;
    if (guarantor === attacker || findWar(w, guarantor, attacker) || isAllied(w, guarantor, attacker)) continue;
    if (canDeclareWar(w, guarantor, attacker)) {
      if (guarantor === w.player) {
        joinWarOrAsk(w, { member: guarantor, caller: defender, enemy: attacker, reason: 'guarantee', intensity: 0.72, causeId: warEventId });
        continue;
      }
      const evId = emitEvent(
        w,
        'coalition_intervention',
        guarantor,
        attacker,
        [warEventId],
        w.worldTension,
        'تفعيل الضمان الدفاعي السيادي',
      );
      setCause(w, guarantor, CAUSE_SLOT.war, evId);
      joinWarOrAsk(w, { member: guarantor, caller: defender, enemy: attacker, reason: 'guarantee', intensity: 0.72, causeId: evId });
      interveners.push(guarantor);
    }
  }

  // 2. High World Tension (>= 65) unlocks Major-Power Coalition Intervention
  if (w.worldTension >= WORLD_TENSION_THRESHOLDS.coalitionIntervention) {
    let coalitionAdded = 0;
    const maxCoalition = isSurpriseWar ? 2 : 1;
    for (let c = 0; c < w.n && coalitionAdded < maxCoalition; c++) {
      if (c === attacker || c === defender || w.aiTier[c] !== 1) continue;
      if (interveners.includes(c) || isAllied(w, c, attacker) || findWar(w, c, attacker)) continue;
      if (isCountryDemilitarized(w, c)) continue;
      // Major power intervenes if sympathetic to defender or alarmed by attacker
      const friendlyToDef = rel(w, c, defender) >= 10 || isAllied(w, c, defender);
      const hostileToAtt = rel(w, c, attacker) <= 5 || isSurpriseWar;
      if (!friendlyToDef || !hostileToAtt) continue;
      if (!canDeclareWar(w, c, attacker)) continue;
      // A power weaker than the attacker does not volunteer.
      if (c !== w.player && powerRatio(w, c, attacker) < 1) continue;
      // The player is invited, never enlisted; a power that joins at once is still looked for.
      if (c === w.player) {
        joinWarOrAsk(w, { member: c, caller: defender, enemy: attacker, reason: 'coalition', intensity: 0.7, causeId: warEventId });
        continue;
      }

      const evId = emitEvent(
        w,
        'coalition_intervention',
        c,
        attacker,
        [warEventId],
        w.worldTension,
        `تدخل ائتلاف دفاعي لقوة عظمى (التوتر العالمي ${Math.round(w.worldTension)})`,
      );
      setCause(w, c, CAUSE_SLOT.war, evId);
      joinWarOrAsk(w, { member: c, caller: defender, enemy: attacker, reason: 'coalition', intensity: 0.7, causeId: evId });
      interveners.push(c);
      coalitionAdded++;
    }
  }

  return interveners;
}

/** Fast O(k) daily tick advancing Casus Belli justifications (skips immediately when empty). */
export function dailyCasusBelliTick(w: WorldState): void {
  if (!w.casusBellis || w.casusBellis.length === 0) return;

  for (let i = w.casusBellis.length - 1; i >= 0; i--) {
    const cb = w.casusBellis[i];
    if (cb.status === 'justifying') {
      if (findWar(w, cb.attackerIndex, cb.targetIndex) || isAllied(w, cb.attackerIndex, cb.targetIndex)) {
        cb.status = 'expired';
        continue;
      }
      cb.daysDone++;
      if (cb.daysDone >= cb.durationDays) {
        const def = CASUS_BELLI_DEFS[cb.type];
        cb.status = 'ready';
        cb.readyDay = w.day;
        cb.expiresDay = w.day + def.validDays;
        w.stats.casusBellisJustified++;
        const evId = emitEvent(
          w,
          'casus_belli_ready',
          cb.attackerIndex,
          cb.targetIndex,
          [getCause(w, cb.attackerIndex, CAUSE_SLOT.diplomacy)],
          def.validDays,
          def.nameAr,
        );
        setCause(w, cb.attackerIndex, CAUSE_SLOT.diplomacy, evId);
      }
    } else if (cb.status === 'ready' && cb.expiresDay !== null && w.day > cb.expiresDay) {
      cb.status = 'expired';
    }
  }

  // Prune old expired/used CBs beyond recent history
  if (w.casusBellis.length > 40) {
    w.casusBellis = w.casusBellis.filter(
      (cb) => cb.status === 'justifying' || cb.status === 'ready' || w.day - (cb.readyDay ?? cb.startedDay) < 180,
    );
  }
}

/** Monthly maintenance: expires guarantees/treaties and applies deterministic peacetime World Tension decay. */
export function monthlyDiplomacyWarTick(w: WorldState): void {
  // Expire outdated defensive guarantees
  if (w.defensiveGuarantees && w.defensiveGuarantees.length > 0) {
    for (const g of w.defensiveGuarantees) {
      if (g.active && w.day >= g.expiresDay) g.active = false;
    }
    w.defensiveGuarantees = w.defensiveGuarantees.filter((g) => g.active);
  }

  // Expire outdated demilitarization treaties & enforce military spend cap
  if (w.demilitarized && w.demilitarized.length > 0) {
    for (const dm of w.demilitarized) {
      if (!dm.active) continue;
      if (w.day >= dm.expiresDay) {
        dm.active = false;
      } else if (w.milSpendPct[dm.targetIndex] > dm.maxMilSpendPct) {
        w.milSpendPct[dm.targetIndex] = dm.maxMilSpendPct;
      }
    }
  }

  // Expire outdated war reparations
  if (w.warReparations && w.warReparations.length > 0) {
    for (const rep of w.warReparations) {
      if (rep.active && w.day >= rep.expiresDay) rep.active = false;
    }
  }

  // Gradual peacetime World Tension decay (and lockstep sync with w.tension)
  const baseTension = Number.isFinite(w.worldTension) ? w.worldTension : w.tension;
  if (w.wars.length === 0) {
    const activeJustifications = w.casusBellis.filter((cb) => cb.status === 'justifying').length;
    const decay = Math.max(0.4, 1.4 - activeJustifications * 0.35);
    const targetFloor = 12;
    const next = baseTension > targetFloor ? Math.max(targetFloor, baseTension - decay) : baseTension;
    setWorldTension(w, next);
  } else {
    setWorldTension(w, baseTension);
  }
}
