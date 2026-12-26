/**
 * World-state fields that are plain JSON: one list drives saving, loading and hashing, so a new
 * field of this kind needs only its type, its starting value and its name here.
 */
import type { WorldState } from './types';

export const PLAIN_STATE_KEYS = ['actionCooldowns', 'lastOilShockPrice', 'stabilityWarned', 'victoryStart', 'victoryEnabled', 'scriptedTension', 'worldWar', 'victoryHold', 'frontPlans', 'nextFrontPlanId', 'devMode', 'devUsed', 'devReveal', 'devJob', 'devScenario', 'govDecisions', 'govReadyDay', 'govUses', 'loans', 'research', 'aiPlans', 'upkeepWage', 'cashAccrual', 'moneyWarned', 'palestine', 'tensionLog', 'tensionRoutine', 'peaceOffers', 'devIgnoreTreeDates', 'powerShortDays', 'powerPriority', 'plants', 'gasStopPct', 'builtSince2000', 'warRuins', 'datedCrises', 'warSummaries'] as const;

export type PlainState = Pick<WorldState, (typeof PLAIN_STATE_KEYS)[number]>;

export function exportPlainState(w: WorldState): PlainState {
  return Object.fromEntries(PLAIN_STATE_KEYS.map((k) => [k, structuredClone(w[k])])) as unknown as PlainState;
}

/** Older saves lack some fields: those keep the starting value of the fresh world. */
export function importPlainState(w: WorldState, data: Partial<PlainState>): void {
  for (const k of PLAIN_STATE_KEYS) {
    if (data[k] !== undefined) Object.assign(w, { [k]: structuredClone(data[k]) });
  }
}

/** The same text whatever order the keys were written in. */
export function plainStateText(w: WorldState): string {
  return JSON.stringify(PLAIN_STATE_KEYS.map((k) => w[k]), (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
}
