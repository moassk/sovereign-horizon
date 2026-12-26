import { COUNTRIES } from '../data';
import { blocRuleProblem } from '../sim-core/blocRules';
import { createWorld } from '../sim-core';
import type { BlocState, WorldState } from '../sim-core';

/** The relation the engine asks for before a nation may be invited. */
const MIN_RELATION = 10;

let startWorld: WorldState | null = null;

/**
 * Nations worth offering in an invitation: the bloc's own rule (`blocRuleProblem`) accepts them and
 * they like the player enough. The UI has no live world, so the oil balance that OPEC+ looks at is the
 * one of January 2000; the engine checks again and answers with its reason.
 */
export function inviteCandidates(bloc: BlocState, playerRelations: readonly number[]): number[] {
  startWorld ??= createWorld(20000101);
  const world = startWorld;
  return COUNTRIES.map((_, i) => i)
    .filter(
      (i) =>
        !bloc.members.includes(i) &&
        !bloc.associateMembers.includes(i) &&
        (playerRelations[i] ?? 0) >= MIN_RELATION &&
        blocRuleProblem(world, bloc.id, i) === null,
    )
    .sort((a, b) => (playerRelations[b] ?? 0) - (playerRelations[a] ?? 0));
}
