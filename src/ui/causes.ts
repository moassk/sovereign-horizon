import type { CausalEvent, CausalLink } from '../sim-core';

/** Everyday steps of other nations: true, but they explain nothing and bury the rest. */
const ROUTINE_ABROAD = new Set(['resource_trade_created', 'policy_change', 'building_completed', 'relations_improved']);

export interface Explained {
  event: CausalEvent;
  /** The nearest cause first, then the cause of that cause, at most three steps back. */
  causes: CausalEvent[];
  /** What it led to next, at most three. */
  effects: CausalEvent[];
}

/**
 * The newest events that have a known cause or effect, each with its short chain. `nation` keeps only
 * what that nation did or suffered; null shows the rest of the world too.
 */
export function explain(
  events: readonly CausalEvent[],
  links: readonly CausalLink[],
  nation: number | null,
  limit: number,
): Explained[] {
  const byId = new Map(events.map((e) => [e.id, e]));
  const causesOf = new Map<number, number[]>();
  const effectsOf = new Map<number, number[]>();
  const connect = (cause: number, effect: number) => {
    if (cause === effect || causesOf.get(effect)?.includes(cause)) return;
    causesOf.set(effect, [...(causesOf.get(effect) ?? []), cause]);
    effectsOf.set(cause, [...(effectsOf.get(cause) ?? []), effect]);
  };
  for (const l of links) connect(l.causeId, l.effectId);
  for (const e of events) for (const c of e.causes) connect(c, e.id);

  const out: Explained[] = [];
  const told = new Set<number>();
  for (let i = events.length - 1; i >= 0 && out.length < limit; i--) {
    const event = events[i];
    if (told.has(event.id)) continue;
    if (nation === null && ROUTINE_ABROAD.has(event.kind)) continue;
    if (nation !== null && event.countryIndex !== nation && event.targetIndex !== nation) continue;
    const causes: CausalEvent[] = [];
    let at = event.id;
    while (causes.length < 3) {
      const next = (causesOf.get(at) ?? []).map((id) => byId.get(id)).find((e) => e && !causes.includes(e) && e.id !== event.id);
      if (!next) break;
      causes.push(next);
      at = next.id;
    }
    const effects = (effectsOf.get(event.id) ?? [])
      .map((id) => byId.get(id))
      .filter((e): e is CausalEvent => e !== undefined)
      .slice(-3);
    if (causes.length === 0 && effects.length === 0) continue;
    // An event already told as the cause of a newer one needs no card of its own.
    told.add(event.id);
    for (const c of causes) told.add(c.id);
    out.push({ event, causes, effects: effects.filter((e) => !told.has(e.id)) });
  }
  return out;
}
