import { crewSpeed } from '../data/buildRules';
import type { ConstructionView } from '../sim-core';

/** Days a job takes with this many factories: the engine's own rule, so the figure moves with the click. */
export function daysWith(factories: number, pointsLeft: number, pointsPerFactory: number): number | null {
  const pace = crewSpeed(factories) * pointsPerFactory;
  return pace > 0 ? Math.max(1, Math.ceil(pointsLeft / pace)) : null;
}

/**
 * Factories a new project at the end of the queue would get. `chosen` is what the player asked for,
 * null an even share of those not promised to other projects. 0: it waits for its turn.
 */
export function crewOfNew(view: Pick<ConstructionView, 'projects' | 'projectLimit' | 'factories' | 'maxFactoriesPerProject'>, chosen: number | null): number {
  const running = view.projects.slice(0, view.projectLimit);
  if (view.projects.length >= view.projectLimit) return 0;
  const promised = running.filter((p) => !p.auto).reduce((s, p) => s + p.factories, 0);
  const free = Math.max(0, view.factories - promised);
  if (chosen !== null) return Math.min(chosen, free);
  // The engine hands out the larger shares first, so the last project gets the smallest.
  const sharing = running.filter((p) => p.auto).length + 1;
  return Math.min(view.maxFactoriesPerProject, Math.floor(free / sharing));
}
