import {
  CAUSE_SLOT_COUNT,
  type CausalEvent,
  type CausalEventKind,
  type CausalLink,
  type WorldState,
} from './types';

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
    if (typeof c === 'number' && c > 0 && c < id && !clean.includes(c)) clean.push(c);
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
  for (const cid of clean) {
    w.causalLinks.push({
      causeId: cid,
      effectId: id,
      day: w.day,
      countryIndex,
      kind,
    });
  }
  if (w.events.length > MAX_CAUSAL_LOG + 500) {
    w.events.splice(0, w.events.length - MAX_CAUSAL_LOG);
    const minEventId = w.events[0]?.id ?? 0;
    let keepFrom = 0;
    while (keepFrom < w.causalLinks.length && w.causalLinks[keepFrom].effectId < minEventId) {
      keepFrom++;
    }
    if (keepFrom > 0) {
      w.causalLinks.splice(0, keepFrom);
    }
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

/** Rebuilds explicit directed `causeId -> effectId` ledger edges deterministically from events. */
export function rebuildCausalLinks(events: readonly CausalEvent[]): CausalLink[] {
  const links: CausalLink[] = [];
  for (const ev of events) {
    for (const cid of ev.causes) {
      if (cid > 0 && cid < ev.id) {
        links.push({
          causeId: cid,
          effectId: ev.id,
          day: ev.day,
          countryIndex: ev.countryIndex,
          kind: ev.kind,
        });
      }
    }
  }
  return links;
}

/** Walks the structured cause graph backwards (`effectId -> causeId`) for the Causality Lens. */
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

/** Walks the structured cause graph forwards (`causeId -> effectId`) to find downstream consequences. */
export function causalEffects(
  events: readonly CausalEvent[],
  causeId: number,
  maxDepth = 4,
  links?: readonly CausalLink[],
): CausalEvent[] {
  const byId = new Map<number, CausalEvent>();
  for (const e of events) byId.set(e.id, e);
  const edgeSource = links && links.length > 0 ? links : rebuildCausalLinks(events);
  const outgoing = new Map<number, number[]>();
  for (const edge of edgeSource) {
    let list = outgoing.get(edge.causeId);
    if (!list) {
      list = [];
      outgoing.set(edge.causeId, list);
    }
    if (!list.includes(edge.effectId)) list.push(edge.effectId);
  }

  const out: CausalEvent[] = [];
  const seen = new Set<number>([causeId]);
  let frontier = outgoing.get(causeId) ?? [];
  for (let depth = 1; depth <= maxDepth && frontier.length > 0; depth++) {
    const next: number[] = [];
    for (const effId of frontier) {
      if (seen.has(effId)) continue;
      seen.add(effId);
      const ev = byId.get(effId);
      if (!ev) continue;
      out.push(ev);
      const children = outgoing.get(effId);
      if (children) {
        for (const ch of children) {
          if (!seen.has(ch)) next.push(ch);
        }
      }
    }
    frontier = next;
  }
  return out;
}

export interface CausalTraceGraph {
  focus: CausalEvent | null;
  /** Upstream causes (excluding focus, ordered nearest-first). */
  ancestors: CausalEvent[];
  /** Downstream effects caused by focus (ordered nearest-first). */
  descendants: CausalEvent[];
  /** Directed `causeId -> effectId` edges touching nodes in this trace. */
  links: CausalLink[];
}

/** Full bidirectional `causeId -> effectId` trace graph around a selected event. */
export function causalTrace(
  events: readonly CausalEvent[],
  eventId: number,
  maxDepth = 5,
  links?: readonly CausalLink[],
): CausalTraceGraph {
  const backward = causalChain(events, eventId, maxDepth);
  if (backward.length === 0) {
    return { focus: null, ancestors: [], descendants: [], links: [] };
  }
  const focus = backward[0];
  const ancestors = backward.slice(1);
  const edgeSource = links && links.length > 0 ? links : rebuildCausalLinks(events);
  const descendants = causalEffects(events, eventId, Math.max(2, maxDepth - 1), edgeSource);

  const nodeIds = new Set<number>([focus.id]);
  for (const a of ancestors) nodeIds.add(a.id);
  for (const d of descendants) nodeIds.add(d.id);

  const traceLinks: CausalLink[] = [];
  const seenEdge = new Set<string>();
  for (const edge of edgeSource) {
    if (nodeIds.has(edge.causeId) && nodeIds.has(edge.effectId)) {
      const k = `${edge.causeId}->${edge.effectId}`;
      if (!seenEdge.has(k)) {
        seenEdge.add(k);
        traceLinks.push(edge);
      }
    }
  }
  return { focus, ancestors, descendants, links: traceLinks };
}

/**
 * Is the everyday business of a nation (a finished research, a government decision, a new plan)
 * worth a line in the log? Small nations far from the player would crowd out what matters.
 */
export const isWorthLogging = (w: WorldState, c: number): boolean =>
  c === w.player || w.aiTier[c] <= 2 || (w.player >= 0 && w.adjacency[c].includes(w.player));
