/** The wait between two approaches of the same kind to the same country: peace offers and friendly visits. */
import { COUNTRIES } from '../data/countries';
import type { WorldState } from './types';

export const APPROACH_COOLDOWN_DAYS = 30;
export type ApproachKind = 'peace' | 'relations';

const keyOf = (kind: ApproachKind, from: number, to: number) => `${kind}:${from}:${to}`;

/** Days `from` must still wait before it may approach `to` again; 0 when it may. */
export function approachDaysLeft(w: WorldState, kind: ApproachKind, from: number, to: number): number {
  const last = w.approaches[keyOf(kind, from, to)];
  return last === undefined ? 0 : Math.max(0, last + APPROACH_COOLDOWN_DAYS - w.day);
}

/** Notes the approach and forgets those whose wait is over. */
export function recordApproach(w: WorldState, kind: ApproachKind, from: number, to: number): void {
  for (const [key, day] of Object.entries(w.approaches)) {
    if (w.day - day >= APPROACH_COOLDOWN_DAYS) delete w.approaches[key];
  }
  w.approaches[keyOf(kind, from, to)] = w.day;
}

/** Why the approach must wait, or null. */
export function approachProblem(w: WorldState, kind: ApproachKind, from: number, to: number): string | null {
  const days = approachDaysLeft(w, kind, from, to);
  if (days === 0) return null;
  const nameAr = COUNTRIES[to].nameAr;
  return kind === 'peace'
    ? `قدّمت عرض سلام إلى ${nameAr} قبل أقل من ${APPROACH_COOLDOWN_DAYS} يومًا. انتظر ${days} يومًا.`
    : `حسّنت علاقتك مع ${nameAr} قبل أقل من ${APPROACH_COOLDOWN_DAYS} يومًا. انتظر ${days} يومًا.`;
}
