/**
 * Old rivals in a tense world: once a month each pair may move towards war. The way is the same as
 * for every AI war: the war is weighed (warRisk.ts), justified, and weighed again on the day itself.
 */
import { canDeclareWar } from '../actions';
import { canAiDeclareWar, executeAiWarStep } from '../diplomacyWar';
import { chance } from '../rng';
import { historicalRivals, rivalHeat } from '../rivalry';
import type { WorldState } from '../types';
import { enemiesAtWar } from './assess';
import { aiWarMakesSense } from './warSense';

/** Chance a month that a fully awake rival starts to prepare. */
const MOVE_CHANCE = 0.06;
/** Below this the old hostility is only cold. */
const MIN_HEAT = 0.05;

export function aiRivalWars(w: WorldState, c: number): void {
  if (enemiesAtWar(w, c).length > 0) return;
  for (const o of historicalRivals(w, c)) {
    const heat = rivalHeat(w, c, o);
    if (heat < MIN_HEAT || !canDeclareWar(w, c, o) || !aiWarMakesSense(w, c, o)) continue;
    if (!canAiDeclareWar(w, c, o) && !chance(w.rng, heat * MOVE_CHANCE)) continue;
    const step = executeAiWarStep(w, c, o);
    if (step !== 'blocked') return;
  }
}
