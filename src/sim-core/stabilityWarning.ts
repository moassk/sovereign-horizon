/** One clear warning when the player's nation comes close to an internal collapse. */
import { emitEvent, getCause } from './causality';
import { debtBurden } from './economy';
import { getConscriptionModifiers } from './manpower';
import { moneyStabilityPenalty } from './moneyTrouble';
import { enqueueNotice } from './pulse';
import { CAUSE_SLOT, type WorldState } from './types';
import { sanctionsWeightOn } from './util';

export const STABILITY_WARNING_AT = 20;
/** Stability has to climb above this before a second warning can come. */
export const STABILITY_WARNING_REARM = 25;

/** What pulls stability down today, the heaviest first (the weights of the monthly politics tick). */
export function stabilityDrags(w: WorldState, c: number): { labelAr: string; points: number }[] {
  return [
    { labelAr: 'الحرب وإنهاكها', points: w.warWeariness[c] * 0.35 + w.warExposure[c] * 4 },
    { labelAr: 'العقوبات', points: sanctionsWeightOn(w, c) * 2.5 },
    { labelAr: 'التضخم', points: Math.max(0, w.inflation[c] - 4.5) * 0.8 },
    { labelAr: 'الدين العام', points: Math.max(0, debtBurden(w, c) - 105) * 0.13 },
    { labelAr: 'الضائقة المالية', points: moneyStabilityPenalty(w, c) },
    { labelAr: 'الضرائب المرتفعة', points: Math.max(0, w.taxLevel[c] - 26) * 0.9 },
    { labelAr: 'ضعف النمو', points: Math.max(0, 1.5 - w.gdpTrendPct[c]) * 2.2 },
    { labelAr: 'التجنيد', points: getConscriptionModifiers(w, c).stabilityPenalty },
    { labelAr: 'ضعف الإنفاق الاجتماعي', points: Math.round(w.welfareBudget[c]) === 0 ? 2.5 : 0 },
    { labelAr: 'ضعف الأمن ومكافحة الفساد', points: Math.round(w.secBudget[c]) === 0 ? 1.5 : 0 },
  ]
    .filter((d) => d.points >= 0.5)
    .sort((a, b) => b.points - a.points);
}

export function dailyStabilityWarningTick(w: WorldState): void {
  const p = w.player;
  if (p < 0) return;
  if (w.stability[p] > STABILITY_WARNING_REARM) w.stabilityWarned = false;
  if (w.stabilityWarned || w.stability[p] > STABILITY_WARNING_AT) return;
  w.stabilityWarned = true;
  const drags = stabilityDrags(w, p).slice(0, 3).map((d) => d.labelAr);
  const why = drags.length > 0 ? `أكثر ما يضغط عليه: ${drags.join('، ')}.` : 'لا يوجد سبب واحد واضح.';
  const id = emitEvent(w, 'stability_drop', p, -1, [getCause(w, p, CAUSE_SLOT.stability)], w.stability[p]);
  enqueueNotice(w, {
    key: `stability_warning_${w.day}`,
    category: 'crisis',
    headlineAr: `تحذير: الاستقرار في دولتك هبط إلى ${Math.round(w.stability[p])}%`,
    subheadlineAr: why,
    bodyAr: `${why} إذا بقي الاستقرار تحت 10% لمدة 180 يومًا متتاليًا تنهار الدولة وتنتهي الحملة.`,
    countryIndex: p,
    triggerEventId: id,
  });
}
