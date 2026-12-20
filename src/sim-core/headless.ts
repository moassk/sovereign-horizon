/** Headless AI-vs-AI batch runner for balance & stability testing (Node / Vitest / CLI). */
import { isMonthBoundary } from './calendar';
import { isCampaignOver, stepDay } from './engine';
import { hashWorld } from './hash';
import type { CausalEventKind, VictoryPath, WorldState } from './types';
import { evaluateTier1VictoryRace, INTERNAL_COLLAPSE_DAYS } from './victory';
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
  /** Nations that experienced internal collapse (stability < 10 for 180 consecutive days). */
  collapsedNations: string[];
  /** First Tier-1 victory path achieved during the run ('none' if unresolved). */
  firstWinnerPath: VictoryPath;
  firstWinnerId: string | null;
  firstWinnerDay: number | null;
  achievedWinPaths: Record<Exclude<VictoryPath, 'none'>, boolean>;
  peakWinPathPct: Record<Exclude<VictoryPath, 'none'>, number>;
  /** Inflation onset timing (first day crossing >= 12% for nations starting below 12%). */
  startedHighInflationCount: number;
  firstInflationOnsetDay: number | null;
  medianInflationOnsetDay: number | null;
  inflationOnsetByNation: Record<string, number>;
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
  if (!Number.isFinite(w.worldTension) || w.worldTension < 0 || w.worldTension > 100) {
    bad.push(`worldTension=${w.worldTension}`);
  }
  for (const [zId, occ] of Object.entries(w.zoneOccupation ?? {})) {
    if (!Number.isFinite(occ.resistance) || occ.resistance < 0 || occ.resistance > 100) {
      bad.push(`zoneOccupation[${zId}].resistance=${occ.resistance}`);
    }
    if (!Number.isFinite(occ.compliance) || occ.compliance < 0 || occ.compliance > 100) {
      bad.push(`zoneOccupation[${zId}].compliance=${occ.compliance}`);
    }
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

  const n = w.n;
  const lowStabStreak = new Uint16Array(n);
  const collapsedFlag = new Uint8Array(n);
  const collapsedNations: string[] = [];

  const startedHighInf = new Uint8Array(n);
  const infOnsetDay = new Int32Array(n).fill(-1);
  let startedHighInflationCount = 0;
  for (let i = 0; i < n; i++) {
    if (w.inflation[i] >= 12) {
      startedHighInf[i] = 1;
      startedHighInflationCount++;
    }
  }

  let firstWinnerPath: VictoryPath = 'none';
  let firstWinnerId: string | null = null;
  let firstWinnerDay: number | null = null;
  const achievedWinPaths: Record<Exclude<VictoryPath, 'none'>, boolean> = {
    economic: false,
    bloc: false,
    military: false,
  };
  const peakWinPathPct: Record<Exclude<VictoryPath, 'none'>, number> = {
    economic: 0,
    bloc: 0,
    military: 0,
  };

  for (let d = 0; d < days && !isCampaignOver(w); d++) {
    stepDay(w);

    for (let i = 0; i < n; i++) {
      if (w.stability[i] < 10) {
        lowStabStreak[i] = Math.min(60000, lowStabStreak[i] + 1);
        if (lowStabStreak[i] >= INTERNAL_COLLAPSE_DAYS && collapsedFlag[i] === 0) {
          collapsedFlag[i] = 1;
          collapsedNations.push(w.ids[i]);
        }
      } else {
        lowStabStreak[i] = 0;
      }

      if (startedHighInf[i] === 0 && infOnsetDay[i] === -1 && w.inflation[i] >= 12) {
        infOnsetDay[i] = w.day;
      }
    }

    if (isMonthBoundary(w.day - 1) || d === days - 1) {
      const race = evaluateTier1VictoryRace(w);
      if (race.peakPct.economic > peakWinPathPct.economic) peakWinPathPct.economic = race.peakPct.economic;
      if (race.peakPct.bloc > peakWinPathPct.bloc) peakWinPathPct.bloc = race.peakPct.bloc;
      if (race.peakPct.military > peakWinPathPct.military) peakWinPathPct.military = race.peakPct.military;
      if (race.achievedPaths.economic) achievedWinPaths.economic = true;
      if (race.achievedPaths.bloc) achievedWinPaths.bloc = true;
      if (race.achievedPaths.military) achievedWinPaths.military = true;
      if (firstWinnerPath === 'none' && race.firstWinnerPath !== 'none' && race.firstWinnerIndex >= 0) {
        firstWinnerPath = race.firstWinnerPath;
        firstWinnerId = w.ids[race.firstWinnerIndex];
        firstWinnerDay = w.day;
      }
    }
  }

  const eventCounts: Partial<Record<CausalEventKind, number>> = {};
  for (const e of w.events) eventCounts[e.kind] = (eventCounts[e.kind] ?? 0) + 1;

  let gdp = 0;
  let stab = 0;
  let maxInf = 0;
  const inflationOnsetByNation: Record<string, number> = {};
  const onsetDays: number[] = [];
  for (let c = 0; c < w.n; c++) {
    gdp += w.gdpBillions[c];
    stab += w.stability[c];
    maxInf = Math.max(maxInf, w.inflation[c]);
    if (infOnsetDay[c] >= 0) {
      inflationOnsetByNation[w.ids[c]] = infOnsetDay[c];
      onsetDays.push(infOnsetDay[c]);
    }
  }
  onsetDays.sort((a, b) => a - b);
  const firstInflationOnsetDay = onsetDays.length > 0 ? onsetDays[0] : null;
  const medianInflationOnsetDay =
    onsetDays.length > 0 ? onsetDays[Math.floor(onsetDays.length / 2)] : null;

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
    collapsedNations,
    firstWinnerPath,
    firstWinnerId,
    firstWinnerDay,
    achievedWinPaths,
    peakWinPathPct,
    startedHighInflationCount,
    firstInflationOnsetDay,
    medianInflationOnsetDay,
    inflationOnsetByNation,
    eventCounts,
    invalid: validateWorld(w),
  };
}
