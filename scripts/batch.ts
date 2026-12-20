/**
 * Headless batch balance runner (2-year and 10-year modes):
 *   npm run sim:batch                    # default 2-year (100 runs, 730 days)
 *   npm run sim:batch -- --10y           # 10-year balance batch (20 runs, 3650 days)
 *   npm run sim:batch -- --2y            # 2-year balance batch (100 runs, 730 days)
 *   npm run sim:batch -- [runs] [days]   # custom runs & days
 *   npm run sim:batch -- --10y --runs=50
 */
import { runHeadless, type VictoryPath } from '../src/sim-core';

const argv = process.argv.slice(2);
let mode: '2y' | '10y' | 'custom' = '2y';
let runs: number | undefined;
let days: number | undefined;

const positional: string[] = [];
for (const arg of argv) {
  if (arg === '--10y' || arg === '--10-year') {
    mode = '10y';
    days = 3650;
  } else if (arg === '--2y' || arg === '--2-year') {
    mode = '2y';
    days = 730;
  } else if (arg.startsWith('--runs=')) {
    runs = Number(arg.slice('--runs='.length));
  } else if (arg.startsWith('--days=')) {
    days = Number(arg.slice('--days='.length));
    mode = days === 3650 ? '10y' : days === 730 ? '2y' : 'custom';
  } else if (!arg.startsWith('--')) {
    positional.push(arg);
  }
}

if (positional[0] !== undefined && runs === undefined) {
  runs = Number(positional[0]);
}
if (positional[1] !== undefined && days === undefined) {
  days = Number(positional[1]);
  mode = days === 3650 ? '10y' : days === 730 ? '2y' : 'custom';
}

const finalDays = Number.isFinite(days) && (days ?? 0) > 0 ? Math.floor(days!) : 730;
const defaultRuns = finalDays >= 3650 ? 20 : 100;
const finalRuns = Number.isFinite(runs) && (runs ?? 0) > 0 ? Math.floor(runs!) : defaultRuns;

const t0 = performance.now();
let invalidRuns = 0;
let wars = 0;
let alliances = 0;
let sanctions = 0;
let focuses = 0;
let gdpSum = 0;
let stabSum = 0;
let oilSum = 0;
let maxInfSum = 0;

let runsWithCollapse = 0;
let totalCollapseEvents = 0;
const collapseCountPerNation: Record<string, number> = {};

const firstWinPathCounts: Record<VictoryPath, number> = {
  economic: 0,
  bloc: 0,
  military: 0,
  none: 0,
};
const anyAchievedPathCounts: Record<Exclude<VictoryPath, 'none'>, number> = {
  economic: 0,
  bloc: 0,
  military: 0,
};
const winnerNationCounts: Record<string, number> = {};
const firstWinDays: number[] = [];
const peakPctSum = { economic: 0, bloc: 0, military: 0 };

let startedHighInflationCount = 0;
let runsWithNewInflationOnset = 0;
let totalNationsCrossing12 = 0;
const firstOnsetDays: number[] = [];
const nationOnsetAgg: Record<string, { count: number; daySum: number }> = {};

for (let i = 0; i < finalRuns; i++) {
  const r = runHeadless(20000000 + i, finalDays, true);
  if (r.invalid.length > 0) {
    invalidRuns++;
    console.error(`Seed ${r.seed} invalid:`, r.invalid);
  }
  wars += r.warsStarted;
  alliances += r.alliancesFormed;
  sanctions += r.sanctionsImposed;
  focuses += r.focusesCompleted;
  gdpSum += r.worldGdpB;
  stabSum += r.avgStability;
  oilSum += r.oilPrice;
  maxInfSum += r.maxInflation;

  if (r.collapsedNations.length > 0) {
    runsWithCollapse++;
    totalCollapseEvents += r.collapsedNations.length;
    for (const cid of r.collapsedNations) {
      collapseCountPerNation[cid] = (collapseCountPerNation[cid] ?? 0) + 1;
    }
  }

  firstWinPathCounts[r.firstWinnerPath]++;
  if (r.firstWinnerId) {
    winnerNationCounts[r.firstWinnerId] = (winnerNationCounts[r.firstWinnerId] ?? 0) + 1;
  }
  if (r.firstWinnerDay !== null) firstWinDays.push(r.firstWinnerDay);
  if (r.achievedWinPaths.economic) anyAchievedPathCounts.economic++;
  if (r.achievedWinPaths.bloc) anyAchievedPathCounts.bloc++;
  if (r.achievedWinPaths.military) anyAchievedPathCounts.military++;
  peakPctSum.economic += r.peakWinPathPct.economic;
  peakPctSum.bloc += r.peakWinPathPct.bloc;
  peakPctSum.military += r.peakWinPathPct.military;

  startedHighInflationCount = r.startedHighInflationCount;
  const onsetEntries = Object.entries(r.inflationOnsetByNation);
  if (onsetEntries.length > 0) {
    runsWithNewInflationOnset++;
    totalNationsCrossing12 += onsetEntries.length;
    if (r.firstInflationOnsetDay !== null) firstOnsetDays.push(r.firstInflationOnsetDay);
    for (const [cid, onsetDay] of onsetEntries) {
      const cur = nationOnsetAgg[cid] ?? { count: 0, daySum: 0 };
      cur.count++;
      cur.daySum += onsetDay;
      nationOnsetAgg[cid] = cur;
    }
  }
}

const pct = (n: number) => +((n / finalRuns) * 100).toFixed(1);
const sortedCollapses = Object.fromEntries(
  Object.entries(collapseCountPerNation).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
);
const sortedWinners = Object.fromEntries(
  Object.entries(winnerNationCounts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
);
firstOnsetDays.sort((a, b) => a - b);
const topInflationOnsetNations = Object.fromEntries(
  Object.entries(nationOnsetAgg)
    .sort((a, b) => b[1].count - a[1].count || a[1].daySum / a[1].count - b[1].daySum / b[1].count)
    .slice(0, 12)
    .map(([cid, agg]) => [
      cid,
      {
        runs: agg.count,
        ratePct: pct(agg.count),
        avgOnsetDay: Math.round(agg.daySum / agg.count),
      },
    ]),
);

const elapsedMs = Math.round(performance.now() - t0);
console.log(
  JSON.stringify(
    {
      mode,
      runs: finalRuns,
      days: finalDays,
      years: +(finalDays / 365).toFixed(2),
      elapsedMs,
      invalidRuns,
      avgWarsStarted: +(wars / finalRuns).toFixed(2),
      avgAlliancesFormed: +(alliances / finalRuns).toFixed(2),
      avgSanctionsImposed: +(sanctions / finalRuns).toFixed(2),
      avgFocusesCompleted: +(focuses / finalRuns).toFixed(2),
      avgWorldGdpT: +(gdpSum / finalRuns / 1000).toFixed(2),
      avgStability: +(stabSum / finalRuns).toFixed(1),
      avgOilPriceUsd: +(oilSum / finalRuns).toFixed(1),
      avgMaxInflationPct: +(maxInfSum / finalRuns).toFixed(1),
      collapses: {
        rule: 'stability < 10 for 180 consecutive days',
        totalCollapseEvents,
        runsWithCollapse,
        collapseRunRatePct: pct(runsWithCollapse),
        collapseCountPerNation: sortedCollapses,
      },
      winPathRates: {
        firstWinnerRatePct: {
          economic: pct(firstWinPathCounts.economic),
          bloc: pct(firstWinPathCounts.bloc),
          military: pct(firstWinPathCounts.military),
          none: pct(firstWinPathCounts.none),
        },
        anyAchievedRatePct: {
          economic: pct(anyAchievedPathCounts.economic),
          bloc: pct(anyAchievedPathCounts.bloc),
          military: pct(anyAchievedPathCounts.military),
        },
        avgFirstWinDay:
          firstWinDays.length > 0
            ? Math.round(firstWinDays.reduce((s, d) => s + d, 0) / firstWinDays.length)
            : null,
        winnersByNation: sortedWinners,
        avgPeakProgressPct: {
          economic: +(peakPctSum.economic / finalRuns).toFixed(1),
          bloc: +(peakPctSum.bloc / finalRuns).toFixed(1),
          military: +(peakPctSum.military / finalRuns).toFixed(1),
        },
      },
      inflationOnset: {
        thresholdPct: 12,
        startedAboveThresholdAtDay0: startedHighInflationCount,
        runsWithNewOnset: runsWithNewInflationOnset,
        newOnsetRunRatePct: pct(runsWithNewInflationOnset),
        avgNationsCrossingPerRun: +(totalNationsCrossing12 / finalRuns).toFixed(2),
        earliestFirstOnsetDay: firstOnsetDays.length > 0 ? firstOnsetDays[0] : null,
        medianFirstOnsetDay:
          firstOnsetDays.length > 0 ? firstOnsetDays[Math.floor(firstOnsetDays.length / 2)] : null,
        avgFirstOnsetDay:
          firstOnsetDays.length > 0
            ? Math.round(firstOnsetDays.reduce((s, d) => s + d, 0) / firstOnsetDays.length)
            : null,
        topOnsetNations: topInflationOnsetNations,
      },
    },
    null,
    2,
  ),
);
process.exit(invalidRuns > 0 ? 1 : 0);
