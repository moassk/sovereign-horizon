/**
 * When an AI nation signs an alliance, and when it leaves one. Friendship alone is not enough: it takes
 * a common danger, no quarrel with the friends of the other side, and a place among a few close allies.
 */
import * as act from '../actions';
import { rivalryDepth } from '../rivalry';
import type { WorldState } from '../types';
import { countAlliances, findWar, isAdjacent, isAllied, militaryPower, projectionScore, rel } from '../util';

/** Alliances between two states an AI nation keeps at most, by tier. */
export const MAX_AI_ALLIANCES = [0, 4, 2, 1] as const;
/** Relations at or below these make a third country a danger: in a calm world it takes open hostility. */
const DANGER_RELATIONS = { calm: -50, tense: -35 } as const;
const TENSE_WORLD = 40;
/** A danger has at least this share of the army of the nation it frightens, and can reach it. */
const DANGER_POWER = 0.4;
/** One that is no neighbour must be stronger to frighten: Iran is no danger to Norway or Japan. */
const FAR_DANGER_POWER = 1.5;
/** An old quarrel this deep with a friend of the other side rules an alliance out. */
const QUARREL_DEPTH = 0.45;
/** Below these relations an alliance is dead paper. */
const DEAD_ALLIANCE_RELATIONS = 15;

/** Does `o` threaten `c` today? An old quarrel that has cooled down does not count. */
function threatens(w: WorldState, o: number, c: number): boolean {
  if (findWar(w, c, o)) return true;
  if (rel(w, c, o) > (w.worldTension >= TENSE_WORLD ? DANGER_RELATIONS.tense : DANGER_RELATIONS.calm)) return false;
  const near = isAdjacent(w, o, c);
  if (!near && projectionScore(w, o) <= 0.3) return false;
  return militaryPower(w, o) >= militaryPower(w, c) * (near ? DANGER_POWER : FAR_DANGER_POWER);
}

/** A third country that threatens both of them now. */
export function commonDanger(w: WorldState, a: number, b: number): number | null {
  for (let o = 0; o < w.n; o++) {
    if (o !== a && o !== b && threatens(w, o, a) && threatens(w, o, b)) return o;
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

/** From these relations up a nation says yes to the player without a common danger. */
export const CLOSE_FRIEND_RELATIONS = 60;

/** Why `other` refuses the alliance the player asks for, in Arabic; null when it would sign. Political power is not part of it. */
export function allianceProblem(w: WorldState, player: number, other: number): string | null {
  if (!act.canFormAlliance(w, player, other)) return 'لا يمكن التحالف: يتطلب علاقات +35 على الأقل دون حرب أو عقوبات أو تحالف قائم.';
  const now = Math.floor(rel(w, player, other));
  if (now >= CLOSE_FRIEND_RELATIONS || commonDanger(w, player, other) !== null) return null;
  return `ترفض التحالف: لا يوجد خطر مشترك يهددكما اليوم، وعلاقتكما ${now}. تقبل إذا ظهر خطر مشترك أو وصلت العلاقة إلى ${CLOSE_FRIEND_RELATIONS}.`;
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
