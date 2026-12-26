/** A nation may repeat some diplomatic steps toward the same nation only after a pause. */
import type { WorldState } from './types';

export const DIPLOMACY_COOLDOWN_DAYS = 30;

export type CooldownKind = 'peace' | 'relations' | 'autonomy' | 'incident';

const keyOf = (kind: CooldownKind, from: number, to: number) => `${kind}:${from}:${to}`;

export function cooldownDaysLeft(w: WorldState, kind: CooldownKind, from: number, to: number): number {
  return Math.max(0, (w.actionCooldowns[keyOf(kind, from, to)] ?? 0) - w.day);
}

export function startCooldown(w: WorldState, kind: CooldownKind, from: number, to: number, days = DIPLOMACY_COOLDOWN_DAYS): void {
  for (const [key, until] of Object.entries(w.actionCooldowns)) if (until <= w.day) delete w.actionCooldowns[key];
  w.actionCooldowns[keyOf(kind, from, to)] = w.day + days;
}

export function cooldownReasonAr(w: WorldState, kind: CooldownKind, from: number, to: number): string | undefined {
  const days = cooldownDaysLeft(w, kind, from, to);
  if (days === 0) return undefined;
  const what = kind === 'peace' ? 'عرضت السلام على هذه الدولة قبل فترة قصيرة' : 'حسّنت العلاقات مع هذه الدولة قبل فترة قصيرة';
  return `${what}. حاول بعد ${days} يومًا.`;
}

/** The pauses one nation is waiting on, for the screen. */
export function listCooldowns(w: WorldState, from: number): { kind: CooldownKind; target: number; daysLeft: number }[] {
  return Object.keys(w.actionCooldowns).flatMap((key) => {
    const [kind, a, b] = key.split(':');
    const daysLeft = cooldownDaysLeft(w, kind as CooldownKind, Number(a), Number(b));
    return Number(a) === from && daysLeft > 0 ? [{ kind: kind as CooldownKind, target: Number(b), daysLeft }] : [];
  });
}
