import { FACTORIES_PER_PROJECT } from '../sim-core';

export interface BuildJob {
  cost: number;
  progress: number;
}

/**
 * Days until each project of the queue is done, in queue order, at today's pace. Like the engine: a
 * project takes at most `perProject` factories, the next one gets the factories left, and a finished
 * project hands its factories to those behind it. Null: no factory reaches it.
 */
export function queueDays(
  queue: readonly BuildJob[],
  factories: number,
  pointsPerFactory: number,
  perProject: number = FACTORIES_PER_PROJECT,
): (number | null)[] {
  const done: (number | null)[] = queue.map(() => null);
  const left = queue.map((q) => Math.max(0, q.cost - q.progress));
  if (factories <= 0 || pointsPerFactory <= 0) return done;
  let day = 0;
  for (;;) {
    let free = factories;
    let next = Infinity;
    const crews = left.map((points, i) => {
      if (done[i] !== null) return 0;
      const crew = Math.min(free, perProject);
      free -= crew;
      if (crew > 0) next = Math.min(next, Math.max(1, Math.ceil(points / (crew * pointsPerFactory))));
      return crew;
    });
    if (!Number.isFinite(next)) return done;
    day += next;
    crews.forEach((crew, i) => {
      if (crew === 0) return;
      left[i] -= crew * pointsPerFactory * next;
      if (left[i] <= 1e-6) done[i] = day;
    });
  }
}

/** Factories working on each project of the queue today. */
export function crewsOf(projects: number, factories: number, perProject: number = FACTORIES_PER_PROJECT): number[] {
  let free = Math.max(0, factories);
  return Array.from({ length: projects }, () => {
    const crew = Math.min(free, perProject);
    free -= crew;
    return crew;
  });
}
