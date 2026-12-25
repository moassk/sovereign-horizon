import { defenseBlocDeterrence } from '../blocs';
import { nuclearDeterrenceScore } from '../deterrence';
import { getShadowThreatBias } from '../shadowWar';
import { influenceDeterrenceAgainstAttack } from '../tradeInfluence';
import { estimate } from '../fogOfWar';
import type { WorldState } from '../types';
import { isAllied, militaryPower, projectionScore, rel } from '../util';

/** No new building or contract above this debt. */
export const MAX_DEBT_PCT = 90;

export function enemiesAtWar(w: WorldState, c: number): number[] {
  const out: number[] = [];
  for (const war of w.wars) {
    if (war.attacker === c) out.push(war.defender);
    else if (war.defender === c) out.push(war.attacker);
  }
  return out;
}

/** Did `c` choose its war with `enemy` itself? The dated wars of the decision trees are not its choice. */
export function startedBy(w: WorldState, c: number, enemy: number): boolean {
  return w.wars.some((war) => war.attacker === c && war.defender === enemy && war.aiRisk !== undefined);
}

export function myFront(w: WorldState, c: number, enemy: number): number {
  for (const war of w.wars) {
    if (war.attacker === c && war.defender === enemy) return war.front;
    if (war.defender === c && war.attacker === enemy) return -war.front;
  }
  return 0;
}

/** Power of `a` over `b` as `viewer` judges it: the other side's strength is only an estimate. */
export function powerRatio(w: WorldState, a: number, b: number, viewer = a): number {
  const seen = (c: number) => (c === viewer ? militaryPower(w, c) : estimate(w, viewer, c, militaryPower(w, c)).guess);
  return (seen(a) + 1) / (seen(b) + 1);
}

/** Deterrence score from target's alliances, Defense Blocs (collective defense), and Investor Influence. */
export function deterrence(w: WorldState, attacker: number, target: number): number {
  let det = 0;
  for (let o = 0; o < w.n; o++) {
    if (o !== attacker && o !== target && isAllied(w, o, target)) {
      det += w.aiTier[o] === 1 ? 1.2 : 0.45;
    }
  }
  det += defenseBlocDeterrence(w, attacker, target);
  det += influenceDeterrenceAgainstAttack(w, attacker, target);
  det += nuclearDeterrenceScore(w, attacker, target);
  return det;
}

/** Perceived neighbor/major-power threat score (0..2), including Shadow War / False Flag perception shifts. */
export function threat(w: WorldState, c: number): number {
  let th = 0;
  for (const nb of w.adjacency[c]) {
    const r = rel(w, c, nb);
    if (r < -25) {
      th += ((-r - 25) / 75) * Math.min(1.5, powerRatio(w, nb, c, c) * 0.5);
    }
    th += getShadowThreatBias(w, c, nb) * 0.65;
  }
  // Include non-adjacent shadow-war perceived threats (e.g., false-flag misattribution against major powers)
  for (let o = 0; o < w.n; o++) {
    if (o !== c && w.aiTier[o] <= 2) {
      const bias = getShadowThreatBias(w, c, o);
      if (bias > 0) th += bias * 0.35;
    }
  }
  return Math.min(2, th);
}

export function warTargets(w: WorldState, c: number, relThreshold: number): number[] {
  const candidates = new Set<number>(w.adjacency[c]);
  if (projectionScore(w, c) > 0.45) {
    for (let o = 0; o < w.n; o++) {
      if (o !== c && w.aiTier[o] <= 2 && rel(w, c, o) < relThreshold - 10) {
        candidates.add(o);
      }
    }
  }
  const out: number[] = [];
  for (const t of candidates) {
    if (t !== c && rel(w, c, t) < relThreshold && !isAllied(w, c, t)) out.push(t);
  }
  return out;
}
