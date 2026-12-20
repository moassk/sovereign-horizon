/** Headless AI-vs-AI batch runner for balance & stability testing (Node / Vitest / CLI). */
import { runDays } from './engine';
import { hashWorld } from './hash';
import type { CausalEventKind, WorldState } from './types';
import { createWorld } from './world';

export interface RunSummary {
  seed: number;
  days: number;
  hash: string;
  warsStarted: number;
  warsActive: number;
  alliancesFormed: number;
  sanctionsImposed: number;
  focusesCompleted: number;
  worldGdpB: number;
  avgStability: number;
  maxInflation: number;
  oilPrice: number;
  eventCounts: Partial<Record<CausalEventKind, number>>;
  invalid: string[];
}

export function validateWorld(w: WorldState): string[] {
  const bad: string[] = [];
  const check = (name: string, arr: ArrayLike<number>, lo = -Infinity, hi = Infinity) => {
    for (let i = 0; i < arr.length; i++) {
      const v = arr[i];
      if (!Number.isFinite(v) || v < lo || v > hi) {
        bad.push(`${name}[${i}]=${v}`);
        return;
      }
    }
  };
  check('gdpBillions', w.gdpBillions, 0.1, 250_000);
  check('gdpTrendPct', w.gdpTrendPct, -20, 20);
  check('inflation', w.inflation, -5, 120);
  check('debtToGdp', w.debtToGdp, 0, 300);
  check('stability', w.stability, 0, 100);
  check('corruption', w.corruption, 0, 100);
  check('eduBudget', w.eduBudget, 0, 2);
  check('secBudget', w.secBudget, 0, 2);
  check('welfareBudget', w.welfareBudget, 0, 2);
  check('energyBalance', w.energyBalance, -100, 100);
  check('forces', w.forces, 0);
  check('missiles', w.missiles, 0);
  check('drones', w.drones, 0);
  check('interceptors', w.interceptors, 0);
  check('relations', w.relations, -100, 100);
  check('influence', w.influence, 0, 100);
  check('investmentIncomePct', w.investmentIncomePct, 0, 10);
  check('industryLevel', w.industryLevel, 0, 3);
  check('domesticEquipmentShare', w.domesticEquipmentShare, 0, 1);
  check('strategicMunitions', w.strategicMunitions, 0, 100);
  check('deterrenceDoctrine', w.deterrenceDoctrine, 0, 2);
  check('escalationLevel', w.escalationLevel, 0, 4);
  check('marketPrice', w.market.price, 0);
  if (!Number.isFinite(w.oilPrice) || w.oilPrice < 5 || w.oilPrice > 200) {
    bad.push(`oilPrice=${w.oilPrice}`);
  }
  for (const war of w.wars) {
    if (!Number.isFinite(war.front) || war.front < -100 || war.front > 100) {
      bad.push(`war${war.id}.front=${war.front}`);
    }
  }
  return bad;
}

export function runHeadless(seed: number, days: number, aiOnly = true): RunSummary {
  const w = createWorld(seed);
  if (aiOnly) w.player = -1;
  runDays(w, days);

  const eventCounts: Partial<Record<CausalEventKind, number>> = {};
  for (const e of w.events) eventCounts[e.kind] = (eventCounts[e.kind] ?? 0) + 1;

  let gdp = 0;
  let stab = 0;
  let maxInf = 0;
  for (let c = 0; c < w.n; c++) {
    gdp += w.gdpBillions[c];
    stab += w.stability[c];
    maxInf = Math.max(maxInf, w.inflation[c]);
  }

  return {
    seed,
    days: w.day,
    hash: hashWorld(w),
    warsStarted: w.stats.warsStarted,
    warsActive: w.wars.length,
    alliancesFormed: w.stats.alliancesFormed,
    sanctionsImposed: w.stats.sanctionsImposed,
    focusesCompleted: w.stats.focusesCompleted,
    worldGdpB: gdp,
    avgStability: stab / w.n,
    maxInflation: maxInf,
    oilPrice: w.oilPrice,
    eventCounts,
    invalid: validateWorld(w),
  };
}
