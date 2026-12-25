/**
 * When an AI nation signs an alliance, and when it leaves one. Friendship alone is not enough: it takes
 * a common danger, no quarrel with the friends of the other side, and a place among a few close allies.
 */
import * as act from '../actions';
import { rivalryDepth } from '../rivalry';
import type { WorldState } from '../types';
import { countAlliances, isAllied, rel } from '../util';

/** Alliances between two states an AI nation keeps at most, by tier. */
export const MAX_AI_ALLIANCES = [0, 4, 2, 1] as const;
/** Relations at or below this make a third country a danger both can agree on. */
const DANGER_RELATIONS = -35;
/** An old quarrel this deep with a friend of the other side rules an alliance out. */
const QUARREL_DEPTH = 0.45;
/** Below these relations an alliance is dead paper. */
const DEAD_ALLIANCE_RELATIONS = 15;

const feels = (w: WorldState, c: number, o: number): boolean => rivalryDepth(w, c, o) > 0 || rel(w, c, o) <= DANGER_RELATIONS;

/** A third country both of them have reason to fear or resent. */
export function commonDanger(w: WorldState, a: number, b: number): number | null {
  for (let o = 0; o < w.n; o++) {
    if (o !== a && o !== b && feels(w, a, o) && feels(w, b, o)) return o;
  }
  return null;
}

const quarrelsWithFriendOf = (w: WorldState, c: number, other: number): boolean =>
  w.ids.some((_, o) => o !== c && o !== other && isAllied(w, other, o) && rivalryDepth(w, c, o) >= QUARREL_DEPTH);

const full = (w: WorldState, c: number): boolean => c !== w.player && countAlliances(w, c) >= MAX_AI_ALLIANCES[w.aiTier[c]];

export function aiWantsAlliance(w: WorldState, c: number, o: number): boolean {
  if (rivalryDepth(w, c, o) > 0 || full(w, c) || full(w, o)) return false;
  if (!act.canFormAlliance(w, c, o)) return false;
  if (quarrelsWithFriendOf(w, c, o) || quarrelsWithFriendOf(w, o, c)) return false;
  return commonDanger(w, c, o) !== null;
}

/** Once a month: an alliance whose friendship is gone is ended, and sanctions without a quarrel are lifted. */
export function aiReviewTies(w: WorldState, c: number): void {
  for (let o = 0; o < w.n; o++) {
    if (o === c) continue;
    if (isAllied(w, c, o) && rel(w, c, o) < DEAD_ALLIANCE_RELATIONS && act.breakAlliance(w, c, o)) return;
    // The old base relations tell a passing punishment from a lasting enmity.
    if (w.sanctions[c * w.n + o] === 1 && rel(w, c, o) > -30 && w.baseRelations[c * w.n + o] > -40 && act.liftSanctions(w, c, o)) return;
  }
}
