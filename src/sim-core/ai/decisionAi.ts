/** The decision an idle AI nation takes up next: every major power, and every other nation that has a tree. */
import { getCountryProfile } from '../../data/profiles';
import { canStartFocus, startFocus } from '../actions';
import { chance, nextGaussian } from '../rng';
import { aiChoices, nationTree, treeDecision } from '../systems/treeRules';
import type { WorldState } from '../types';
import { planKind, TROUBLE } from './plan';

export function aiPickDecision(w: WorldState, c: number): void {
  if (w.activeFocus[c] !== null || (w.aiTier[c] !== 1 && !nationTree(w, c)) || !chance(w.rng, 0.55)) return;
  const profile = getCountryProfile(w.ids[c]);
  const ids = nationTree(w, c)
    ? [...aiChoices(w, c), ...profile.focusTree.map((f) => f.id).filter((id) => id.startsWith('sat_'))]
    : profile.focusTree.map((f) => f.id);
  // A nation that recovers from its debts takes up nothing that adds to them.
  const recovering = planKind(w, c) === 'recover' && w.debtToGdp[c] > TROUBLE.debt * 0.85;
  const addsDebt = (id: string) =>
    ((treeDecision(w, c, id)?.effects.debt as number | undefined) ?? profile.focusTree.find((f) => f.id === id)?.effects.debtDelta ?? 0) > 0;
  const available = ids.filter((id) => canStartFocus(w, c, id) && !(recovering && addsDebt(id)));
  if (available.length > 0) {
    const idx = Math.floor(Math.abs(nextGaussian(w.rng)) * available.length) % available.length;
    startFocus(w, c, available[idx]);
  }
}
