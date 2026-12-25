/**
 * Headless batch balance runner (2-year and 10-year modes):
 *   npm run sim:batch                    # default 2-year (100 runs, 730 days)
 *   npm run sim:batch -- --10y           # 10-year balance batch (20 runs, 3650 days), writes scripts/baseline-10y.json
 *   npm run sim:batch -- --2y            # 2-year balance batch (100 runs, 730 days)
 *   npm run sim:batch -- --10y --compare # compare against scripts/baseline-10y.json (does not overwrite)
 *   npm run sim:batch -- --10y --compare=path/to/baseline.json
 *   npm run sim:batch -- --10y --out=path/to/snapshot.json
 *   npm run sim:batch -- [runs] [days]   # custom runs & days
 *   npm run sim:batch -- --10y --runs=50
 * Runs are shared among the processor's cores (--jobs=1 for one process); results are added up in
 * seed order, so the numbers do not depend on the number of jobs.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { getTile } from '../src/data/tiles';
import { divisionTileId } from '../src/sim-core/theater';
import { EQUIPMENT_TYPES } from '../src/sim-core/types';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  assignFrontline,
  createWorld,
  getBuildingCount,
  getStrategicZoneById,
  getZoneOwner,
  moveDivision,
  startWar,
  type WorldState,
  evaluateTier1VictoryRace,
  INTERNAL_COLLAPSE_DAYS,
  isCampaignOver,
  isMonthBoundary,
  stepDay,
  totalForces,
  validateWorld,
  type VictoryPath,
} from '../src/sim-core';

const DEFAULT_BASELINE_PATH = resolve(process.cwd(), 'scripts/baseline-10y.json');

interface NationSnapshot {
  gdpB: number;
  inflationPct: number;
  debtToGdpPct: number;
  stability: number;
  armySize: number;
  factories?: number;
}

interface BatchSnapshot {
  mode: '2y' | '10y' | 'custom';
  runs: number;
  days: number;
  years: number;
  elapsedMs: number;
  invalidRuns: number;
  avgWarsStarted: number;
  avgWarsActive: number;
  worldTensionPerYear: number[];
  avgAlliancesFormed: number;
  avgSanctionsImposed: number;
  avgFocusesCompleted: number;
  avgWorldGdpT: number;
  avgStability: number;
  avgOilPriceUsd: number;
  avgMaxInflationPct: number;
  collapses: {
    rule: string;
    totalCollapseEvents: number;
    runsWithCollapse: number;
    collapseRunRatePct: number;
    collapseCountPerNation: Record<string, number>;
  };
  winPathRates: {
    firstWinnerRatePct: Record<VictoryPath, number>;
    anyAchievedRatePct: Record<Exclude<VictoryPath, 'none'>, number>;
    avgFirstWinDay: number | null;
    winnersByNation: Record<string, number>;
    avgPeakProgressPct: Record<Exclude<VictoryPath, 'none'>, number>;
  };
  inflationOnset: {
    thresholdPct: number;
    startedAboveThresholdAtDay0: number;
    runsWithNewOnset: number;
    newOnsetRunRatePct: number;
    avgNationsCrossingPerRun: number;
    earliestFirstOnsetDay: number | null;
    medianFirstOnsetDay: number | null;
    avgFirstOnsetDay: number | null;
    topOnsetNations: Record<string, { runs: number; ratePct: number; avgOnsetDay: number }>;
  };
  nations: Record<string, NationSnapshot>;
}

const argv = process.argv.slice(2);
let mode: '2y' | '10y' | 'custom' = '2y';
let runs: number | undefined;
let days: number | undefined;
let compareMode = false;
let comparePath = DEFAULT_BASELINE_PATH;
let outPath: string | null = null;
let noWrite = false;
let jobs = Math.min(4, availableParallelism());
/** `i/n` when this process is one of the helpers. */
let shard: string | null = null;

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
  } else if (arg === '--compare') {
    compareMode = true;
  } else if (arg.startsWith('--compare=')) {
    compareMode = true;
    comparePath = resolve(process.cwd(), arg.slice('--compare='.length));
  } else if (arg.startsWith('--out=')) {
    outPath = resolve(process.cwd(), arg.slice('--out='.length));
  } else if (arg.startsWith('--jobs=')) {
    jobs = Math.max(1, Number(arg.slice('--jobs='.length)));
  } else if (arg.startsWith('--shard=')) {
    shard = arg.slice('--shard='.length);
  } else if (arg === '--no-write') {
    noWrite = true;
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
const numYears = Math.max(1, Math.ceil(finalDays / 365));

const t0 = performance.now();
let invalidRuns = 0;
let wars = 0;
let warsActive = 0;
let alliances = 0;
let sanctions = 0;
let focuses = 0;
let gdpSum = 0;
let stabSum = 0;
let oilSum = 0;
let maxInfSum = 0;
const tensionYearSum = new Float64Array(numYears);
const tensionYearCount = new Uint32Array(numYears);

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

let nationIds: string[] = [];
let nationGdpSum: Float64Array | null = null;
let nationInfSum: Float64Array | null = null;
let nationDebtSum: Float64Array | null = null;
let nationStabSum: Float64Array | null = null;
let nationArmySum: Float64Array | null = null;
let nationFactorySum: Float64Array | null = null;

interface LandBattles {
  started: number;
  resolved: number;
  attackerWins: number;
}

/** Adds the attacker victories among the events newer than `lastId`; returns the newest event id. */
function countAttackerWins(w: WorldState, lastId: number, out: LandBattles): number {
  for (let e = w.events.length - 1; e >= 0 && w.events[e].id > lastId; e--) {
    if (w.events[e].kind === 'battle_resolved' && w.events[e].value === 100) out.attackerWins++;
  }
  return w.events.length ? w.events[w.events.length - 1].id : lastId;
}

function describeLandBattles(label: string, b: LandBattles): string {
  const rate = b.resolved ? Math.round((b.attackerWins / b.resolved) * 1000) / 10 : 0;
  return `${label}: ${b.started} land battles, ${b.resolved} resolved, attacker win rate ${rate}%`;
}

/** Seeded scripted wars, so battle balance is measured even when the AI never fights on land. */
const WAR_LAB: Array<[string, string]> = [
  ['IRQ', 'IRN'],
  ['IRN', 'IRQ'],
  ['IRQ', 'SAU'],
  ['SAU', 'IRQ'],
  ['TUR', 'IRQ'],
  ['IRN', 'TUR'],
  ['EGY', 'SAU'],
  ['SAU', 'ARE'],
  ['RUS', 'CHN'],
  ['CHN', 'RUS'],
];

/** Attacks on mountain tiles and across rivers, each battle counted once. */
const hardBattles = { mountain: 0, river: 0 };
const seenBattles = new WeakSet<object>();

function countHardBattles(w: WorldState): void {
  for (const b of w.activeBattles) {
    if (seenBattles.has(b)) continue;
    seenBattles.add(b);
    const tile = getTile(b.tileId ?? b.zoneId);
    if (!tile) continue;
    if (tile.terrain === 'mountain') hardBattles.mountain++;
    const crossesRiver = b.attackerDivisionIds.some((id) => {
      const d = w.divisions[b.attackerIndex].find((x) => x.id === id);
      return d && tile.riverNeighbors.includes(divisionTileId(d));
    });
    if (crossesRiver) hardBattles.river++;
  }
}

function runWarLab(i: number): LandBattles {
  const total: LandBattles = { started: 0, resolved: 0, attackerWins: 0 };
  const [attackerId, defenderId] = WAR_LAB[i];
  const w = createWorld(20000000 + i);
  w.player = -1;
  const a = w.ids.indexOf(attackerId);
  const d = w.ids.indexOf(defenderId);
  startWar(w, a, d, [], 0.8);
  assignFrontline(w, a, d);
  let lastId = w.events.length ? w.events[w.events.length - 1].id : 0;
  for (let day = 0; day < 365; day++) {
    for (const div of w.divisions[a]) {
      if (div.targetZoneId || div.organization < div.stats.organization * 0.8) continue;
      const next = getStrategicZoneById(div.zoneId)?.landNeighbors.find((z) => getZoneOwner(w, z) === d);
      if (next) moveDivision(w, a, div.id, next, false);
    }
    stepDay(w);
    countHardBattles(w);
    lastId = countAttackerWins(w, lastId, total);
  }
  total.started += w.stats.battlesStarted;
  total.resolved += w.stats.battlesResolved;
  return total;
}

let freeWars = 0;
const seenWars = new WeakSet<object>();
const aiUse = { buildings: 0, airAssignments: 0, fleets: 0, mercenaries: 0, resourceTrades: 0, movedLines: 0, terrainReady: 0, subjectsMade: 0, subjectsFreed: 0 };
/** Every war an AI chose: what it expected and how it ended. */
const aiWars: { line: string; net: number; lost: boolean }[] = [];
const aiBattles: LandBattles = { started: 0, resolved: 0, attackerWins: 0 };

function runSeed(i: number): void {
  const seed = 20000000 + i;
  const w = createWorld(seed);
  const firstBuildItemId = w.nextBuildItemId;
  const firstFleetId = w.nextFleetId;
  w.player = -1;

  const n = w.n;
  if (!nationGdpSum) {
    nationIds = w.ids.slice();
    nationGdpSum = new Float64Array(n);
    nationInfSum = new Float64Array(n);
    nationDebtSum = new Float64Array(n);
    nationStabSum = new Float64Array(n);
    nationArmySum = new Float64Array(n);
    nationFactorySum = new Float64Array(n);
  }

  const lowStabStreak = new Uint16Array(n);
  const collapsedFlag = new Uint8Array(n);
  const collapsedNations: string[] = [];

  const startedHighInf = new Uint8Array(n);
  const infOnsetDay = new Int32Array(n).fill(-1);
  let runStartedHighInf = 0;
  for (let c = 0; c < n; c++) {
    if (w.inflation[c] >= 12) {
      startedHighInf[c] = 1;
      runStartedHighInf++;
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

  const openWars: { id: number; war: (typeof w.wars)[number]; day: number }[] = [];
  let lastEventId = 0;
  let lastYearRecorded = -1;
  for (let d = 0; d < finalDays && !isCampaignOver(w); d++) {
    stepDay(w);
    for (const war of w.wars) {
      if (seenWars.has(war)) continue;
      seenWars.add(war);
      if (war.aiRisk) openWars.push({ id: war.eventId, war, day: w.day });
      if (!war.casusBelliType) freeWars++;
    }
    for (let k = openWars.length - 1; k >= 0; k--) {
      const { id, war, day } = openWars[k];
      if (w.wars.includes(war)) continue;
      openWars.splice(k, 1);
      const end = w.events.findLast((e) => e.kind === 'war_ended' && e.causes.includes(id));
      const result = end === undefined || end.value === 0 ? 'peace' : end.value > 0 ? 'attacker won' : 'attacker lost';
      aiWars.push({
        line: `seed ${seed} day ${day}: ${w.ids[war.attacker]} -> ${w.ids[war.defender]}, expected net ${war.aiRisk!.net}, win ${Math.round(war.aiRisk!.winChance * 100)}%: ${result} after ${w.day - day} days`,
        net: war.aiRisk!.net,
        lost: result === 'attacker lost',
      });
    }
    countHardBattles(w);
    lastEventId = countAttackerWins(w, lastEventId, aiBattles);

    for (let c = 0; c < n; c++) {
      if (w.stability[c] < 10) {
        lowStabStreak[c] = Math.min(60000, lowStabStreak[c] + 1);
        if (lowStabStreak[c] >= INTERNAL_COLLAPSE_DAYS && collapsedFlag[c] === 0) {
          collapsedFlag[c] = 1;
          collapsedNations.push(w.ids[c]);
        }
      } else {
        lowStabStreak[c] = 0;
      }

      if (startedHighInf[c] === 0 && infOnsetDay[c] === -1 && w.inflation[c] >= 12) {
        infOnsetDay[c] = w.day;
      }
    }

    if (w.day % 365 === 0) {
      const yrIdx = Math.floor(w.day / 365) - 1;
      if (yrIdx >= 0 && yrIdx < numYears) {
        tensionYearSum[yrIdx] += w.worldTension;
        tensionYearCount[yrIdx]++;
        lastYearRecorded = yrIdx;
      }
    }

    if (isMonthBoundary(w.day - 1) || d === finalDays - 1) {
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

  if (lastYearRecorded < numYears - 1) {
    tensionYearSum[numYears - 1] += w.worldTension;
    tensionYearCount[numYears - 1]++;
  }

  const invalid = validateWorld(w);
  if (invalid.length > 0) {
    invalidRuns++;
    console.error(`Seed ${seed} invalid:`, invalid);
  }

  aiBattles.started += w.stats.battlesStarted;
  aiUse.buildings += w.nextBuildItemId - firstBuildItemId;
  aiUse.airAssignments += w.nextAirAssignmentId - 1;
  aiUse.fleets += w.nextFleetId - firstFleetId;
  aiUse.mercenaries += w.stats.mercenariesHired;
  aiUse.resourceTrades += w.stats.resourceTradesCreated;
  aiUse.movedLines += w.factoryLines.flat().filter((l, i) => l.item !== EQUIPMENT_TYPES[i % EQUIPMENT_TYPES.length]).length;
  aiUse.terrainReady += w.divisions.flat().filter((d) => d.terrainTraining || d.terrainKit).length;
  aiBattles.resolved += w.stats.battlesResolved;
  wars += w.stats.warsStarted;
  warsActive += w.wars.length;
  alliances += w.stats.alliancesFormed;
  sanctions += w.stats.sanctionsImposed;
  focuses += w.stats.focusesCompleted;
  oilSum += w.oilPrice;

  let runGdp = 0;
  let runStab = 0;
  let runMaxInf = 0;
  const onsetDays: number[] = [];
  for (let c = 0; c < n; c++) {
    runGdp += w.gdpBillions[c];
    runStab += w.stability[c];
    runMaxInf = Math.max(runMaxInf, w.inflation[c]);
    nationGdpSum[c] += w.gdpBillions[c];
    nationInfSum![c] += w.inflation[c];
    nationDebtSum![c] += w.debtToGdp[c];
    nationStabSum![c] += w.stability[c];
    nationArmySum![c] += totalForces(w, c);
    nationFactorySum![c] += factoriesOf(w, c);

    if (infOnsetDay[c] >= 0) {
      onsetDays.push(infOnsetDay[c]);
      const cid = w.ids[c];
      const cur = nationOnsetAgg[cid] ?? { count: 0, daySum: 0 };
      cur.count++;
      cur.daySum += infOnsetDay[c];
      nationOnsetAgg[cid] = cur;
    }
  }
  aiUse.subjectsMade += w.stats.subjectsMade;
  aiUse.subjectsFreed += w.stats.subjectsFreed;
  gdpSum += runGdp;
  stabSum += runStab / n;
  maxInfSum += runMaxInf;

  if (collapsedNations.length > 0) {
    runsWithCollapse++;
    totalCollapseEvents += collapsedNations.length;
    for (const cid of collapsedNations) {
      collapseCountPerNation[cid] = (collapseCountPerNation[cid] ?? 0) + 1;
    }
  }

  firstWinPathCounts[firstWinnerPath]++;
  if (firstWinnerId) {
    winnerNationCounts[firstWinnerId] = (winnerNationCounts[firstWinnerId] ?? 0) + 1;
  }
  if (firstWinnerDay !== null) firstWinDays.push(firstWinnerDay);
  if (achievedWinPaths.economic) anyAchievedPathCounts.economic++;
  if (achievedWinPaths.bloc) anyAchievedPathCounts.bloc++;
  if (achievedWinPaths.military) anyAchievedPathCounts.military++;
  peakPctSum.economic += peakWinPathPct.economic;
  peakPctSum.bloc += peakWinPathPct.bloc;
  peakPctSum.military += peakWinPathPct.military;

  startedHighInflationCount = runStartedHighInf;
  if (onsetDays.length > 0) {
    runsWithNewInflationOnset++;
    totalNationsCrossing12 += onsetDays.length;
    onsetDays.sort((a, b) => a - b);
    firstOnsetDays.push(onsetDays[0]);
  }
}

type Counts = Record<string, number>;

/** Everything the runs since the last call added, with the counters set back to zero. */
function factoriesOf(w: WorldState, c: number): number {
  return getBuildingCount(w, c, 'civilianFactory') + getBuildingCount(w, c, 'militaryFactory');
}

function takeTotals() {
  const out = {
    sums: [invalidRuns, wars, warsActive, alliances, sanctions, focuses, gdpSum, stabSum, oilSum, maxInfSum, freeWars,
      runsWithCollapse, totalCollapseEvents, runsWithNewInflationOnset, totalNationsCrossing12],
    counts: [collapseCountPerNation, firstWinPathCounts, anyAchievedPathCounts, winnerNationCounts, peakPctSum, hardBattles,
      aiUse, aiBattles].map((o) => ({ ...o }) as Counts),
    arrays: [tensionYearSum, tensionYearCount, nationGdpSum, nationInfSum, nationDebtSum, nationStabSum, nationArmySum, nationFactorySum].map(
      (a) => Array.from(a ?? []),
    ),
    onsets: structuredClone(nationOnsetAgg),
    firstOnsetDays: firstOnsetDays.splice(0),
    firstWinDays: firstWinDays.splice(0),
    startedHighInflationCount,
    nationIds,
    aiWars: aiWars.splice(0),
  };
  invalidRuns = wars = warsActive = alliances = sanctions = focuses = gdpSum = stabSum = oilSum = maxInfSum = freeWars = 0;
  runsWithCollapse = totalCollapseEvents = runsWithNewInflationOnset = totalNationsCrossing12 = 0;
  for (const o of [collapseCountPerNation, winnerNationCounts, nationOnsetAgg] as object[]) {
    for (const k of Object.keys(o)) delete (o as Counts)[k];
  }
  for (const o of [firstWinPathCounts, anyAchievedPathCounts, peakPctSum, hardBattles, aiUse, aiBattles] as Counts[]) {
    for (const k of Object.keys(o)) o[k] = 0;
  }
  for (const a of [tensionYearSum, tensionYearCount, nationGdpSum, nationInfSum, nationDebtSum, nationStabSum, nationArmySum, nationFactorySum]) {
    a?.fill(0);
  }
  return out;
}
type Totals = ReturnType<typeof takeTotals>;

function addTotals(t: Totals): void {
  aiWars.push(...t.aiWars);
  const v = t.sums;
  invalidRuns += v[0]; wars += v[1]; warsActive += v[2]; alliances += v[3]; sanctions += v[4]; focuses += v[5];
  gdpSum += v[6]; stabSum += v[7]; oilSum += v[8]; maxInfSum += v[9]; freeWars += v[10];
  runsWithCollapse += v[11]; totalCollapseEvents += v[12]; runsWithNewInflationOnset += v[13]; totalNationsCrossing12 += v[14];
  const counts = [collapseCountPerNation, firstWinPathCounts, anyAchievedPathCounts, winnerNationCounts, peakPctSum, hardBattles,
    aiUse, aiBattles] as Counts[];
  counts.forEach((o, i) => {
    for (const [k, x] of Object.entries(t.counts[i])) o[k] = (o[k] ?? 0) + x;
  });
  nationIds = t.nationIds;
  const n = nationIds.length;
  nationGdpSum ??= new Float64Array(n);
  nationInfSum ??= new Float64Array(n);
  nationDebtSum ??= new Float64Array(n);
  nationStabSum ??= new Float64Array(n);
  nationArmySum ??= new Float64Array(n);
  nationFactorySum ??= new Float64Array(n);
  [tensionYearSum, tensionYearCount, nationGdpSum, nationInfSum, nationDebtSum, nationStabSum, nationArmySum, nationFactorySum].forEach((a, i) => {
    t.arrays[i].forEach((x, j) => (a[j] += x));
  });
  for (const [id, agg] of Object.entries(t.onsets)) {
    const cur = (nationOnsetAgg[id] ??= { count: 0, daySum: 0 });
    cur.count += agg.count;
    cur.daySum += agg.daySum;
  }
  firstOnsetDays.push(...t.firstOnsetDays);
  firstWinDays.push(...t.firstWinDays);
  startedHighInflationCount = t.startedHighInflationCount;
}

interface TaskResult {
  task: number;
  totals: Totals;
  lab?: LandBattles;
}

/** Tasks 0..finalRuns-1 are the seeded campaigns, the rest are the scripted wars. */
const TASKS = finalRuns + WAR_LAB.length;
function runTask(task: number): TaskResult {
  const lab = task < finalRuns ? undefined : runWarLab(task - finalRuns);
  if (!lab) runSeed(task);
  return { task, totals: takeTotals(), lab };
}

if (shard) {
  const [me, of] = shard.split('/').map(Number);
  for (let t = me; t < TASKS; t += of) process.send!(runTask(t));
  await new Promise<void>((sent) => process.send!('done', () => sent()));
  process.exit(0);
}

const results: TaskResult[] = [];
if (jobs === 1) for (let t = 0; t < TASKS; t++) results.push(runTask(t));
else {
  await Promise.all(
    Array.from({ length: jobs }, (_, i) => {
      const args = [...process.execArgv, process.argv[1], `--runs=${finalRuns}`, `--days=${finalDays}`, `--shard=${i}/${jobs}`];
      const child = spawn(process.execPath, args, { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      child.on('message', (m) => m !== 'done' && results.push(m as TaskResult));
      return new Promise((done) => child.on('exit', done));
    }),
  );
  if (results.length !== TASKS) throw new Error(`only ${results.length} of ${TASKS} runs came back`);
}
results.sort((a, b) => a.task - b.task);
const labBattles: LandBattles = { started: 0, resolved: 0, attackerWins: 0 };
for (const r of results) {
  addTotals(r.totals);
  if (!r.lab) continue;
  labBattles.started += r.lab.started;
  labBattles.resolved += r.lab.resolved;
  labBattles.attackerWins += r.lab.attackerWins;
}

const pct = (n: number) => +((n / finalRuns) * 100).toFixed(1);
const round2 = (n: number) => +n.toFixed(2);
const round1 = (n: number) => +n.toFixed(1);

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

const worldTensionPerYear: number[] = [];
for (let y = 0; y < numYears; y++) {
  worldTensionPerYear.push(tensionYearCount[y] > 0 ? round1(tensionYearSum[y] / tensionYearCount[y]) : 0);
}

const nations: Record<string, NationSnapshot> = {};
for (let c = 0; c < nationIds.length; c++) {
  nations[nationIds[c]] = {
    gdpB: round2(nationGdpSum![c] / finalRuns),
    inflationPct: round2(nationInfSum![c] / finalRuns),
    debtToGdpPct: round2(nationDebtSum![c] / finalRuns),
    stability: round2(nationStabSum![c] / finalRuns),
    armySize: round2(nationArmySum![c] / finalRuns),
    factories: round2(nationFactorySum![c] / finalRuns),
  };
}

const elapsedMs = Math.round(performance.now() - t0);
const snapshot: BatchSnapshot = {
  mode,
  runs: finalRuns,
  days: finalDays,
  years: round2(finalDays / 365),
  elapsedMs,
  invalidRuns,
  avgWarsStarted: round2(wars / finalRuns),
  avgWarsActive: round2(warsActive / finalRuns),
  worldTensionPerYear,
  avgAlliancesFormed: round2(alliances / finalRuns),
  avgSanctionsImposed: round2(sanctions / finalRuns),
  avgFocusesCompleted: round2(focuses / finalRuns),
  avgWorldGdpT: round2(gdpSum / finalRuns / 1000),
  avgStability: round1(stabSum / finalRuns),
  avgOilPriceUsd: round1(oilSum / finalRuns),
  avgMaxInflationPct: round1(maxInfSum / finalRuns),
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
      economic: round1(peakPctSum.economic / finalRuns),
      bloc: round1(peakPctSum.bloc / finalRuns),
      military: round1(peakPctSum.military / finalRuns),
    },
  },
  inflationOnset: {
    thresholdPct: 12,
    startedAboveThresholdAtDay0: startedHighInflationCount,
    runsWithNewOnset: runsWithNewInflationOnset,
    newOnsetRunRatePct: pct(runsWithNewInflationOnset),
    avgNationsCrossingPerRun: round2(totalNationsCrossing12 / finalRuns),
    earliestFirstOnsetDay: firstOnsetDays.length > 0 ? firstOnsetDays[0] : null,
    medianFirstOnsetDay:
      firstOnsetDays.length > 0 ? firstOnsetDays[Math.floor(firstOnsetDays.length / 2)] : null,
    avgFirstOnsetDay:
      firstOnsetDays.length > 0
        ? Math.round(firstOnsetDays.reduce((s, d) => s + d, 0) / firstOnsetDays.length)
        : null,
    topOnsetNations: topInflationOnsetNations,
  },
  nations,
};

function fmtDelta(curr: number, base: number, decimals = 2): string {
  const diff = curr - base;
  const sign = diff > 0 ? '+' : '';
  return `${base.toFixed(decimals)} -> ${curr.toFixed(decimals)} (${sign}${diff.toFixed(decimals)})`;
}

// A comparison never touches the baseline, but may keep its own numbers in --out.
if (compareMode && outPath) writeFileSync(outPath, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
if (compareMode) {
  if (!existsSync(comparePath)) {
    console.error(`Baseline file not found: ${comparePath}`);
    process.exit(1);
  }
  const base = JSON.parse(readFileSync(comparePath, 'utf8')) as BatchSnapshot;
  console.log(`=== Batch Comparison vs ${comparePath} ===`);
  console.log(`Runs: ${base.runs} -> ${snapshot.runs} | Days: ${base.days} -> ${snapshot.days}`);

  const globalChecks: Array<[string, number, number]> = [
    ['avgWarsStarted', snapshot.avgWarsStarted, base.avgWarsStarted],
    ['avgWarsActive', snapshot.avgWarsActive, base.avgWarsActive],
    ['avgAlliancesFormed', snapshot.avgAlliancesFormed, base.avgAlliancesFormed],
    ['avgSanctionsImposed', snapshot.avgSanctionsImposed, base.avgSanctionsImposed],
    ['avgFocusesCompleted', snapshot.avgFocusesCompleted, base.avgFocusesCompleted],
    ['avgWorldGdpT', snapshot.avgWorldGdpT, base.avgWorldGdpT],
    ['avgStability', snapshot.avgStability, base.avgStability],
    ['avgOilPriceUsd', snapshot.avgOilPriceUsd, base.avgOilPriceUsd],
    ['avgMaxInflationPct', snapshot.avgMaxInflationPct, base.avgMaxInflationPct],
    ['totalCollapseEvents', snapshot.collapses.totalCollapseEvents, base.collapses.totalCollapseEvents],
  ];

  let anyDiff = false;
  console.log('\nGlobal metrics:');
  for (const [label, curr, prev] of globalChecks) {
    if (Math.abs(curr - prev) > 1e-6) {
      anyDiff = true;
      console.log(`  ${label}: ${fmtDelta(curr, prev)}`);
    } else {
      console.log(`  ${label}: ${curr} (no change)`);
    }
  }

  console.log('\nWorld tension per year:');
  const maxYears = Math.max(snapshot.worldTensionPerYear.length, base.worldTensionPerYear?.length ?? 0);
  for (let y = 0; y < maxYears; y++) {
    const curr = snapshot.worldTensionPerYear[y] ?? 0;
    const prev = base.worldTensionPerYear?.[y] ?? 0;
    if (Math.abs(curr - prev) > 1e-6) {
      anyDiff = true;
      console.log(`  Y${y + 1}: ${fmtDelta(curr, prev, 1)}`);
    }
  }
  if (!snapshot.worldTensionPerYear.some((v, y) => Math.abs(v - (base.worldTensionPerYear?.[y] ?? 0)) > 1e-6)) {
    console.log('  (no change)');
  }

  const nationDiffs: Array<{ id: string; metric: string; base: number; curr: number; absDiff: number }> = [];
  const allIds = Array.from(new Set([...Object.keys(snapshot.nations), ...Object.keys(base.nations ?? {})])).sort();
  for (const id of allIds) {
    const curr = snapshot.nations[id];
    const prev = base.nations?.[id];
    if (!curr || !prev) {
      anyDiff = true;
      console.log(`  Nation ${id}: ${!prev ? 'added' : 'removed'}`);
      continue;
    }
    const keys: Array<keyof NationSnapshot> = ['gdpB', 'inflationPct', 'debtToGdpPct', 'stability', 'armySize'];
    for (const k of keys) {
      const d = Math.abs(curr[k] - prev[k]);
      if (d > 1e-6) {
        nationDiffs.push({ id, metric: k, base: prev[k], curr: curr[k], absDiff: d });
      }
    }
  }

  console.log(`\nNation metric diffs: ${nationDiffs.length}`);
  if (nationDiffs.length > 0) {
    anyDiff = true;
    nationDiffs.sort((a, b) => b.absDiff - a.absDiff);
    for (const item of nationDiffs.slice(0, 20)) {
      console.log(`  ${item.id}.${item.metric}: ${fmtDelta(item.curr, item.base)}`);
    }
    if (nationDiffs.length > 20) {
      console.log(`  ... and ${nationDiffs.length - 20} more`);
    }
  }

  console.log(`\nResult: ${anyDiff ? 'DIFFERENCES DETECTED' : 'EXACT MATCH'}`);
} else {
  const targetWrite = outPath ?? (mode === '10y' && !noWrite ? DEFAULT_BASELINE_PATH : null);
  if (targetWrite) {
    writeFileSync(targetWrite, `${JSON.stringify(snapshot, null, 2)}\n`, 'utf8');
  }
  const { nations: _nations, ...summary } = snapshot;
  console.log(
    JSON.stringify(
      {
        ...summary,
        nationCount: Object.keys(_nations).length,
        snapshotWrittenTo: targetWrite,
      },
      null,
      2,
    ),
  );
}

/** One line for each tier: the average nation at the end of the runs. */
function describeTiers(nations: Record<string, NationSnapshot>, label: string): void {
  const start = createWorld(1);
  for (const tier of [1, 2, 3]) {
    const members = start.ids.map((id, c) => ({ c, at: nations[id] })).filter((x) => x.at && start.aiTier[x.c] === tier);
    const mean = (value: (x: (typeof members)[number]) => number) => round2(members.reduce((sum, x) => sum + value(x), 0) / members.length);
    const collapses = members.reduce((sum, x) => sum + ((label === 'after' ? snapshot : comparedBase)?.collapses.collapseCountPerNation[start.ids[x.c]] ?? 0), 0);
    console.log(
      `Tier ${tier} ${label}: GDP growth ${mean((x) => ((x.at.gdpB / start.gdpBillions[x.c]) ** (365 / finalDays) - 1) * 100)}%/y, ` +
        `factories ${mean((x) => factoriesOf(start, x.c))} -> ${members[0].at.factories === undefined ? 'n/a' : mean((x) => x.at.factories!)}, ` +
        `debt ${mean((x) => x.at.debtToGdpPct)}%, inflation ${mean((x) => x.at.inflationPct)}%, stability ${mean((x) => x.at.stability)}, ` +
        `army ${mean((x) => x.at.armySize)}, collapses ${collapses}`,
    );
  }
}
console.log('\n=== By tier ===');
const comparedBase = compareMode ? (JSON.parse(readFileSync(comparePath, 'utf8')) as BatchSnapshot) : null;
if (comparedBase) describeTiers(comparedBase.nations, 'before');
describeTiers(snapshot.nations, 'after');

console.log(`Wars without a recorded casus belli: ${freeWars}`);
console.log(`Battles on mountains / across rivers (AI batch + war lab): ${hardBattles.mountain} / ${hardBattles.river}`);
console.log(`AI use over all runs: ${JSON.stringify(aiUse)}`);
console.log(`\n=== Wars the AI chose: ${aiWars.length}, lost by the attacker: ${aiWars.filter((x) => x.lost).length}, started with a negative result: ${aiWars.filter((x) => x.net <= 0).length} ===`);
for (const x of aiWars) console.log(x.line);
console.log('\n=== Land battles ===');
console.log(describeLandBattles('AI-only batch', aiBattles));
console.log(describeLandBattles('Scripted war lab', labBattles));

process.exit(invalidRuns > 0 ? 1 : 0);
