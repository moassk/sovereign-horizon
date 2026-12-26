/**
 * World tension: why it moved, how much one kind of event may add, and how it cools. Every change goes
 * through adjustWorldTension (util.ts), which writes it down here for the player.
 */
import type { TensionCause, WorldState } from './types';

export const TENSION = {
  /** In peace the world calms down to this level, never lower by itself. */
  peaceFloor: 10,
  /** Share of the tension above the floor that a month of peace takes away, and the least it takes. */
  peaceCooling: 0.15,
  peaceCoolingMin: 2,
  /** Most that everyday friction (AI decisions, incidents, occupation) adds in one month, together. */
  routinePerMonthPeace: 1.5,
  routinePerMonthWar: 6,
  /** Changes kept for the player. */
  logLength: 40,
} as const;

/**
 * `event`: counts in full (a war, a dated event). `order`: in full when the player ordered it, as the
 * screen promised; everyday friction when an AI nation did. `routine`: always everyday friction.
 */
type Kind = 'event' | 'order' | 'routine';

const REASONS: Record<string, readonly [Kind, string]> = {
  war_declared: ['event', 'إعلان حرب'],
  tree_event: ['event', 'حدث تاريخي'],
  world_war_ended: ['event', 'انتهاء الحرب العالمية'],
  peace_cooling: ['event', 'شهر من الهدوء بلا حروب'],
  war_drift: ['event', 'أثر الحروب الجارية هذا الشهر'],
  ceasefire_refused: ['event', 'رفض وقف إطلاق النار'],
  peace_terms: ['event', 'شروط معاهدة السلام'],
  newspaper_dilemma_geo_diplomacy: ['event', 'مبادرة دبلوماسية'],
  newspaper_dilemma_geo_deterrence: ['event', 'تعزيز الردع العسكري'],
  newspaper_ack_diplomatic_note: ['event', 'رسالة تهدئة'],
  deterrence_deescalate: ['event', 'تهدئة نووية'],
  deterrence_backchannel_deescalate: ['event', 'قناة تهدئة سرية'],
  deterrence_hold_firm: ['event', 'التمسك بخط الردع'],
  dev: ['event', 'وضع المطور'],
  casus_belli_justification: ['order', 'تبرير حرب'],
  mercenaries_hired: ['order', 'التعاقد مع مرتزقة'],
  zone_looted: ['order', 'نهب منطقة محتلة'],
  scorched_earth: ['order', 'الأرض المحروقة'],
  deterrence_doctrine_change: ['order', 'تغيير عقيدة الردع'],
  deterrence_signal: ['order', 'إشارة ردع'],
  opec_oil_cut: ['order', 'أوبك+ تخفض الإنتاج'],
  opec_oil_boost: ['order', 'أوبك+ ترفع الإنتاج'],
  shadow_false_flag_exposed: ['order', 'انكشاف عملية راية كاذبة'],
  shadow_false_flag_misattributed: ['order', 'اتهام بهجوم إلكتروني'],
  shadow_cyber_op_detected: ['order', 'اكتشاف هجوم إلكتروني'],
  unsc_arms_embargo_sanctions: ['order', 'مجلس الأمن يفرض عقوبات وحظر سلاح'],
  unsc_no_fly_zone: ['order', 'مجلس الأمن يفرض حظر طيران'],
  unsc_intervention_mandate: ['order', 'مجلس الأمن يسمح بالتدخل'],
  unsc_ceasefire_peacekeepers: ['order', 'مجلس الأمن يرسل قوات سلام'],
  crisis_border: ['order', 'توتر على الحدود'],
  crisis_border_month: ['routine', 'توتر مستمر على الحدود'],
  border_incident: ['routine', 'حادث حدودي بين خصمين قديمين'],
  mercenaries_upkeep: ['routine', 'اعتماد كبير على المرتزقة'],
  occupation: ['routine', 'احتلال أراضٍ أجنبية'],
  expansion_deterrence: ['routine', 'قلق دولي من التوسع'],
  deterrence_escalation_tick: ['routine', 'تصعيد في سلم الردع'],
  deterrence_standoff_drag: ['routine', 'مواجهة ردع مستمرة'],
  nemesis_pressure: ['routine', 'ضغط وتسلح من خصمك'],
};

/** Who caused a change, for the list the player reads. */
export interface TensionSource {
  actor?: number;
  target?: number;
  /** A decision of a government: from an AI nation it is everyday friction, unlike a dated event. */
  decision?: boolean;
  /** Replaces the usual words of the reason, for example the name of a historical event. */
  textAr?: string;
}

/** Set while a dated event or a decision takes effect, so that its own name is written down. */
let currentSource: TensionSource | null = null;

export function withTensionSource<T>(source: TensionSource, run: () => T): T {
  const before = currentSource;
  currentSource = source;
  try {
    return run();
  } finally {
    currentSource = before;
  }
}

/** Is there a war that sets the world on edge? A short one of limited aim does not. */
export const worldAtWar = (w: WorldState): boolean => w.wars.some((x) => x.limitedUntilDay === undefined);

/** How much of `delta` still counts: everyday friction has one small monthly allowance for the whole world. */
export function allowedTension(w: WorldState, delta: number, reason: string, source: TensionSource): number {
  const kind = REASONS[reason]?.[0] ?? 'event';
  const decidedByAi = reason === 'tree_event' && currentSource?.decision === true && currentSource.actor !== w.player;
  const everyday = kind === 'routine' || decidedByAi || (kind === 'order' && (w.player < 0 || source.actor !== w.player));
  if (delta <= 0 || !everyday) return delta;
  const most = worldAtWar(w) ? TENSION.routinePerMonthWar : TENSION.routinePerMonthPeace;
  const allowed = Math.max(0, Math.min(delta, most - w.tensionRoutine));
  w.tensionRoutine = Math.round((w.tensionRoutine + allowed) * 100) / 100;
  return allowed;
}

/** Writes a change down. The same cause within one month is one line. */
export function noteTension(w: WorldState, amount: number, reason: string, given: TensionSource): void {
  if (Math.abs(amount) < 0.01) return;
  const source = reason === 'tree_event' && currentSource ? { ...currentSource, ...given } : given;
  const textAr = source.textAr ?? REASONS[reason]?.[1] ?? 'أحداث أخرى';
  const [actor, target] = [source.actor ?? -1, source.target ?? -1];
  const log = w.tensionLog;
  const same = [...log].reverse().find((e) => e.reason === reason && e.textAr === textAr && e.actor === actor && e.target === target);
  if (same && w.day - same.day < 30 && Math.sign(same.amount) === Math.sign(amount) && reason !== 'peace_cooling' && reason !== 'war_drift') {
    same.amount = Math.round((same.amount + amount) * 100) / 100;
    return;
  }
  log.push({ day: w.day, amount: Math.round(amount * 100) / 100, reason, textAr, actor, target });
  if (log.length > TENSION.logLength) log.splice(0, log.length - TENSION.logLength);
}

/** Tension after one month without any war: it always falls, down to the floor. */
export function peaceTension(tension: number, floor: number): number {
  if (tension <= floor) return tension;
  return Math.max(floor, tension - Math.max(TENSION.peaceCoolingMin, (tension - floor) * TENSION.peaceCooling));
}

/** The latest causes for the player, newest first. */
export const tensionCausesView = (w: WorldState, most = 12): TensionCause[] =>
  w.tensionLog.slice(-most).reverse().map((e) => ({ ...e }));
