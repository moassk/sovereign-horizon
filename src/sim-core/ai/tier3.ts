/**
 * TIER 3 AI — Statistical monthly actors for remaining countries.
 */
import * as act from '../actions';
import { chance, nextGaussian } from '../rng';
import type { WorldState } from '../types';
import { clamp } from '../util';
import { enemiesAtWar } from './assess';

export function tier3Decide(w: WorldState, c: number): void {
  // Statistical stability drift
  w.stability[c] = clamp(w.stability[c] + nextGaussian(w.rng) * 0.45, 0, 100);

  // Seek peace quickly if pulled into a war
  for (const e of enemiesAtWar(w, c)) {
    if (w.warWeariness[c] > 28 && chance(w.rng, 0.3)) {
      act.proposePeace(w, c, e);
    }
  }

  // Mild automatic debt clamp
  if (w.debtToGdp[c] > 140 && chance(w.rng, 0.25)) {
    w.debtRepayment[c] = clamp(w.debtRepayment[c] + 0.3, 0, 3);
  }
}
