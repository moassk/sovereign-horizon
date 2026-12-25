/**
 * The steps of a bankruptcy: a warning, dearer credit, then lower readiness and stability. The same
 * for every nation; it ends as soon as the treasury recovers.
 */
import { emitEvent, getCause, setCause } from './causality';
import { enqueueNotice } from './pulse';
import { CAUSE_SLOT, type MoneyTroubleView, type WorldState } from './types';

export type MoneyLevel = 0 | 1 | 2 | 3;

/** Overdraft, as a share of yearly GDP, at which each step begins. */
export const DEAR_CREDIT_AT = 0.03;
export const DISTRESS_AT = 0.08;
/** Points of interest added to the whole debt at each step. */
const INTEREST_POINTS = [0, 0, 1.5, 3] as const;
/** Fighting power and the point stability is drawn to, in distress. */
const DISTRESS_READINESS = 0.85;
const DISTRESS_STABILITY = 8;

export function moneyLevel(w: WorldState, c: number): MoneyLevel {
  if (w.treasury[c] > 0) return 0;
  const overdraft = -w.treasury[c] / Math.max(0.1, w.gdpBillions[c]);
  return overdraft >= DISTRESS_AT ? 3 : overdraft >= DEAR_CREDIT_AT ? 2 : 1;
}

export const moneyInterestPoints = (w: WorldState, c: number): number => INTEREST_POINTS[moneyLevel(w, c)];
export const moneyReadiness = (w: WorldState, c: number): number => (moneyLevel(w, c) === 3 ? DISTRESS_READINESS : 1);
export const moneyStabilityPenalty = (w: WorldState, c: number): number => (moneyLevel(w, c) === 3 ? DISTRESS_STABILITY : 0);

const TITLE_AR = ['', 'الخزينة فارغة', 'الأسواق ترفع الفائدة عليك', 'ضائقة مالية'] as const;
const EFFECT_AR = [
  '',
  'الدولة تقترض كل شهر لتغطية العجز، فيرتفع الدين وفوائده. إذا رفضت الأسواق الإقراض تتراكم المتأخرات.',
  `الفائدة على الدين كله زادت ${INTEREST_POINTS[2]} نقطة.`,
  `الفائدة زادت ${INTEREST_POINTS[3]} نقاط، وقوة الجيش القتالية -${Math.round((1 - DISTRESS_READINESS) * 100)}%، والاستقرار يهبط تدريجيًا حتى -${DISTRESS_STABILITY}.`,
] as const;
const HELP_AR = 'ارفع الضرائب أو خفض الإنفاق، أو سرّح جزءًا من الجيش، أو خذ قرضًا.';

export function buildMoneyTrouble(w: WorldState, c: number): MoneyTroubleView {
  const level = moneyLevel(w, c);
  return {
    level,
    overdraftB: Math.round(Math.max(0, -w.treasury[c]) * 100) / 100,
    ...(level > 0 ? { titleAr: TITLE_AR[level], effectAr: EFFECT_AR[level], helpAr: HELP_AR } : {}),
  };
}

/** Tells the player once at each new step. */
export function dailyMoneyWarningTick(w: WorldState): void {
  const p = w.player;
  if (p < 0) return;
  const level = moneyLevel(w, p);
  // A treasury that is empty one month and not the next is still the same trouble.
  if (level === 0 && w.treasury[p] > w.gdpBillions[p] * 0.005) w.moneyWarned = 0;
  if (level <= w.moneyWarned) return;
  w.moneyWarned = level;
  const id = emitEvent(w, 'debt_stress', p, -1, [getCause(w, p, CAUSE_SLOT.debt)], w.treasury[p]);
  setCause(w, p, CAUSE_SLOT.debt, id);
  enqueueNotice(w, {
    key: `money_${level}_${w.day}`,
    category: 'crisis',
    headlineAr: `تحذير مالي: ${TITLE_AR[level]}`,
    subheadlineAr: EFFECT_AR[level],
    bodyAr: `${EFFECT_AR[level]} ${HELP_AR}`,
    countryIndex: p,
    triggerEventId: id,
  });
}
