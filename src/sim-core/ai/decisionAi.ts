/** The decision an idle AI nation takes up next: every major power, and every other nation that has a tree. */
import { getCountryProfile } from '../../data/profiles';
import { canStartFocus, startFocus } from '../actions';
import { chance, nextGaussian } from '../rng';
import { aiChoices, nationTree } from '../systems/treeRules';
import type { WorldState } from '../types';

export function aiPickDecision(w: WorldState, c: number): void {
  if (w.activeFocus[c] !== null || (w.aiTier[c] !== 1 && !nationTree(w, c)) || !chance(w.rng, 0.55)) return;
  const profile = getCountryProfile(w.ids[c]);
  const ids = nationTree(w, c)
    ? [...aiChoices(w, c), ...profile.focusTree.map((f) => f.id).filter((id) => id.startsWith('sat_'))]
    : profile.focusTree.map((f) => f.id);
  const available = ids.filter((id) => canStartFocus(w, c, id));
  if (available.length > 0) {
    const idx = Math.floor(Math.abs(nextGaussian(w.rng)) * available.length) % available.length;
    startFocus(w, c, available[idx]);
  }
}
