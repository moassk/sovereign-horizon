/**
 * How world tension wakes up the old hostilities of src/data/rivalries.ts. Tension that a dated
 * historical event brought (Iraq in 2003) is part of the story and wakes up nobody.
 */
import { RIVALRIES } from '../data/rivalries';
import { crisisAwake } from './datedCrises';
import type { WorldState } from './types';
import { adjustWorldTension, clamp } from './util';

/** Rivals start to move at the first and are fully awake at the second. */
export const RIVALRY_TENSION = { wakes: 35, full: 75 } as const;
/** Historical tension up to this level is the normal background of the era. */
const BACKGROUND_TENSION = 20;

const depths = new Map<string, number>();
for (const r of RIVALRIES) {
  for (const a of r.a) {
    for (const b of r.b) {
      for (const key of [`${a}|${b}`, `${b}|${a}`]) depths.set(key, Math.max(depths.get(key) ?? 0, r.depth));
    }
  }
}

export const rivalryDepth = (w: WorldState, a: number, b: number): number => depths.get(`${w.ids[a]}|${w.ids[b]}`) ?? 0;

/** Every rival of a nation that is in the game. */
export function historicalRivals(w: WorldState, c: number): number[] {
  const out: number[] = [];
  for (let o = 0; o < w.n; o++) if (rivalryDepth(w, c, o) > 0) out.push(o);
  return out;
}

/** World tension without what dated historical events added to it. */
export const freshTension = (w: WorldState): number => Math.max(0, w.worldTension - w.scriptedTension);

/** The tension rivals feel: the fresh part on the normal background of the era. */
export const rivalTension = (w: WorldState): number => freshTension(w) + Math.min(BACKGROUND_TENSION, w.scriptedTension);

/** 0..1: how awake the hostility between two nations is today. Friends do not fight over history. */
export function rivalHeat(w: WorldState, a: number, b: number): number {
  const depth = rivalryDepth(w, a, b);
  if (depth === 0) return 0;
  const awake = clamp((rivalTension(w) - RIVALRY_TENSION.wakes) / (RIVALRY_TENSION.full - RIVALRY_TENSION.wakes), 0, 1);
  // A crisis between the two wakes them up whatever the rest of the world does.
  const roused = Math.max(awake, crisisAwake(w, a, b));
  const cold = clamp((40 - w.relations[a * w.n + b]) / 50, 0, 1);
  return depth * roused * cold;
}

/** Runs a dated historical event: the tension it brings is written down as part of the story. */
export function asHistory<T>(w: WorldState, run: () => T): T {
  const before = w.worldTension;
  const result = run();
  if (w.worldTension > before) w.scriptedTension = Math.min(w.worldTension, w.scriptedTension + w.worldTension - before);
  return result;
}

/** The monthly pull of tension towards the level of the era and of the wars under way. */
export function driftWorldTension(w: WorldState, next: number, reason: 'peace_cooling' | 'war_drift'): void {
  const rise = next - w.worldTension;
  if (rise > 0) {
    const historical = w.wars.filter((x) => x.isHistorical).length;
    w.scriptedTension += rise * ((20 + historical * 7) / (20 + w.wars.length * 7));
  }
  adjustWorldTension(w, rise, reason);
}
