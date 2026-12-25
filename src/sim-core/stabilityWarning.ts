/** The one clear warning before the internal collapse that ends the campaign. */
import { emitEvent, getCause } from './causality';
import { triggerStabilityWarningNewspaper } from './pulse';
import { stabilityFactors } from './systems/politics';
import { CAUSE_SLOT, type WorldState } from './types';
import { INTERNAL_COLLAPSE_DAYS } from './victory';

export const STABILITY_WARNING_AT = 20;
/** Stability must rise above this before the warning can come again. */
export const STABILITY_WARNING_REARM_AT = 25;

/** What takes most from stability now, worst first, in plain words. */
export function stabilityDraggers(w: WorldState, c: number, max = 3): string[] {
  const f = stabilityFactors(w, c);
  const costs: [string, number][] = [
    ['الحرب والإرهاق والعقوبات', f.war],
    [`التضخم (${Math.round(w.inflation[c])}%)`, f.inflation],
    [`الدين (${Math.round(w.debtToGdp[c])}% من الناتج)`, f.debt],
    [`الضرائب العالية (${Math.round(w.taxLevel[c])}%)`, f.taxes],
    ['التجنيد الواسع', f.conscription],
    ['ضعف النمو', -f.growth],
    ['نقص الطاقة', -f.energy],
    ['ضعف الإنفاق على الرعاية', -f.welfare],
    ['ضعف الإنفاق على الأمن', -f.security],
  ];
  const worst = costs.filter(([, v]) => v > 0.5).sort((a, b) => b[1] - a[1]).slice(0, max);
  return worst.length > 0 ? worst.map(([label]) => label) : ['صدمات الأشهر الماضية'];
}

export function stabilityWarningTick(w: WorldState): void {
  const p = w.player;
  if (w.stability[p] > STABILITY_WARNING_REARM_AT) w.stabilityWarned = false;
  if (w.stabilityWarned || w.stability[p] > STABILITY_WARNING_AT) return;
  w.stabilityWarned = true;
  const draggers = stabilityDraggers(w, p);
  const id = emitEvent(w, 'stability_drop', p, -1, [getCause(w, p, CAUSE_SLOT.stability)], w.stability[p], draggers.join('، '));
  triggerStabilityWarningNewspaper(w, draggers, INTERNAL_COLLAPSE_DAYS, id);
}
