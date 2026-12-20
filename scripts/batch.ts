/**
 * Headless batch balance runner (Milestone M1):
 *   npm run sim:batch -- [runs=100] [days=730]
 */
import { runHeadless } from '../src/sim-core';

const runs = Number(process.argv[2] ?? 100);
const days = Number(process.argv[3] ?? 730);

const t0 = performance.now();
let invalidRuns = 0;
let wars = 0;
let alliances = 0;
let sanctions = 0;
let focuses = 0;
let gdpSum = 0;
let stabSum = 0;
let oilSum = 0;

for (let i = 0; i < runs; i++) {
  const r = runHeadless(20000000 + i, days, true);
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
}

const elapsedMs = Math.round(performance.now() - t0);
console.log(
  JSON.stringify(
    {
      runs,
      days,
      elapsedMs,
      invalidRuns,
      avgWarsStarted: +(wars / runs).toFixed(2),
      avgAlliancesFormed: +(alliances / runs).toFixed(2),
      avgSanctionsImposed: +(sanctions / runs).toFixed(2),
      avgFocusesCompleted: +(focuses / runs).toFixed(2),
      avgWorldGdpT: +(gdpSum / runs / 1000).toFixed(2),
      avgStability: +(stabSum / runs).toFixed(1),
      avgOilPriceUsd: +(oilSum / runs).toFixed(1),
    },
    null,
    2,
  ),
);
process.exit(invalidRuns > 0 ? 1 : 0);
