import { CAUSE_SLOT_COUNT, type CausalEvent, type CausalEventKind, type WorldState } from './types';

export const MAX_CAUSAL_LOG = 5000;

export function emitEvent(
  w: WorldState,
  kind: CausalEventKind,
  countryIndex: number,
  targetIndex: number,
  causes: Array<number | null | undefined>,
  value: number,
  label?: string,
): number {
  const id = w.nextEventId++;
  const clean: number[] = [];
  for (const c of causes) {
    if (typeof c === 'number' && c > 0 && !clean.includes(c)) clean.push(c);
  }
  const ev: CausalEvent = {
    id,
    day: w.day,
    countryIndex,
    targetIndex,
    kind,
    causeId: clean.length > 0 ? clean[0] : null,
    causes: clean,
    value: Math.round(value * 100) / 100,
    ...(label ? { label } : {}),
  };
  w.events.push(ev);
  if (w.events.length > MAX_CAUSAL_LOG + 500) {
    w.events.splice(0, w.events.length - MAX_CAUSAL_LOG);
  }
  return id;
}

export function getCause(w: WorldState, c: number, slot: number): number | null {
  if (c < 0 || c >= w.n) return null;
  const id = w.lastCause[c * CAUSE_SLOT_COUNT + slot];
  return id > 0 ? id : null;
}

export function setCause(w: WorldState, c: number, slot: number, id: number): void {
  if (c >= 0 && c < w.n) {
    w.lastCause[c * CAUSE_SLOT_COUNT + slot] = id;
  }
}

/** Walks the structured cause graph backwards from an event for the Causality Lens. */
export function causalChain(events: readonly CausalEvent[], eventId: number, maxDepth = 6): CausalEvent[] {
  const byId = new Map<number, CausalEvent>();
  for (const e of events) byId.set(e.id, e);
  const out: CausalEvent[] = [];
  const seen = new Set<number>();
  let frontier = [eventId];
  for (let depth = 0; depth <= maxDepth && frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const id of frontier) {
      if (seen.has(id)) continue;
      seen.add(id);
      const ev = byId.get(id);
      if (!ev) continue;
      out.push(ev);
      for (const cid of ev.causes) next.push(cid);
    }
    frontier = next;
  }
  return out;
}
