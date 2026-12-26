/**
 * Which enemies an AI may think of attacking at all. A war has to make sense for the era: a fresh
 * peace holds, frozen conflicts stay cold, and the war on Iraq waits for its own story.
 */
import { FROZEN_CONFLICTS } from '../../data/frozenConflicts';
import { SCENARIO_2000 } from '../../data/scenario2000';
import { COALITION } from '../systems/iraq';
import { asHistory, rivalTension } from '../rivalry';
import { conditionHolds } from '../systems/treeRules';
import { cooldownDaysLeft, startCooldown } from '../cooldowns';
import { emitEvent, getCause, setCause } from '../causality';
import { CAUSE_SLOT, type WorldState } from '../types';
import { addRelation, adjustWorldTension, findWar, isAllied, rel } from '../util';

/** An AI does not attack the same nation again for this long after a peace. */
export const AI_TRUCE_DAYS = 3 * 365;

export function hasTruce(w: WorldState, a: number, b: number): boolean {
  return w.truces.some((t) => t.untilDay > w.day && ((t.a === a && t.b === b) || (t.a === b && t.b === a)));
}

export function recordTruce(w: WorldState, a: number, b: number): void {
  w.truces = w.truces.filter((t) => t.untilDay > w.day && !(Math.min(a, b) === t.a && Math.max(a, b) === t.b));
  w.truces.push({ a: Math.min(a, b), b: Math.max(a, b), untilDay: w.day + AI_TRUCE_DAYS });
}

export function aiWarMakesSense(w: WorldState, c: number, target: number): boolean {
  if (hasTruce(w, c, target)) return false;
  const [me, them] = [w.ids[c], w.ids[target]];
  const frozen = FROZEN_CONFLICTS.find(({ pair }) => pair.includes(me) && pair.includes(them));
  if (frozen && rivalTension(w) < frozen.minTension) return false;
  // The crisis decides whether this war comes, and when.
  return !(them === 'IRQ' && COALITION.includes(me) && conditionHolds(w, target, 'iraq_crisis_active'));
}

/** Relations as bad as this in 2000 are a quarrel that a ceasefire does not settle. */
const OLD_QUARREL = -60;
const QUARREL_RETURN_PER_MONTH = 1;
/** Falling through this, the two sides clash on the border and the world takes notice. */
const INCIDENT_RELATION = -64;
const INCIDENT_TENSION = 2;
/** The same two neighbours make the news once in this long: relations that hover around the line are no new crisis. */
const INCIDENT_PAUSE_DAYS = 3 * 365;

/** Monthly: once a truce has lapsed, old enemies slide back to the hostility they started with. */
export function monthlyOldQuarrelsTick(w: WorldState): void {
  if (w.campaignMode === 'sandbox') return;
  for (const [idA, idB, start] of SCENARIO_2000.relationOverrides) {
    const [a, b] = [w.index[idA], w.index[idB]];
    if (start > OLD_QUARREL || a === undefined || b === undefined || a === w.player || b === w.player) continue;
    if (rel(w, a, b) <= start || rel(w, a, b) > -40 || hasTruce(w, a, b) || findWar(w, a, b) || isAllied(w, a, b)) continue;
    const before = rel(w, a, b);
    addRelation(w, a, b, -QUARREL_RETURN_PER_MONTH);
    if (before <= INCIDENT_RELATION || rel(w, a, b) > INCIDENT_RELATION) continue;
    // The standing quarrels of the era are its background, not a new crisis.
    if (cooldownDaysLeft(w, 'incident', a, b) > 0) continue;
    startCooldown(w, 'incident', a, b, INCIDENT_PAUSE_DAYS);
    asHistory(w, () => adjustWorldTension(w, INCIDENT_TENSION, 'border_incident', { actor: a, target: b }));
    const id = emitEvent(w, 'border_incident', a, b, [getCause(w, a, CAUSE_SLOT.war)], INCIDENT_TENSION);
    setCause(w, a, CAUSE_SLOT.diplomacy, id);
    setCause(w, b, CAUSE_SLOT.diplomacy, id);
  }
}
