/**
 * TIER 3 AI — the smaller nations. Their budget follows the same plans as everyone's (plan.ts); they
 * keep out of trouble abroad.
 */
import * as act from '../actions';
import { chance } from '../rng';
import type { WorldState } from '../types';
import { enemiesAtWar } from './assess';

export function tier3Decide(w: WorldState, c: number): void {
  // Seek peace quickly if pulled into a war
  for (const e of enemiesAtWar(w, c)) {
    if (w.warWeariness[c] > 28 && chance(w.rng, 0.3)) act.proposePeace(w, c, e);
  }
}
