/** Small helpers for the scripts that play a nation with simple rules. */
import type { WorldState } from '../src/sim-core';
import { decisionBlock, nationTree } from '../src/sim-core/systems/treeRules';

/** The first decision of the tree that can start now, or null while one is under way. */
export function treeDecisionsReady(w: WorldState, c: number): string | null {
  if (w.activeFocus[c] !== null) return null;
  return nationTree(w, c)?.decisions.find((d) => !w.completedFocuses[c].includes(d.id) && decisionBlock(w, c, d).kind === 'open')?.id ?? null;
}
