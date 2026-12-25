/**
 * Starts a developer scenario (E13) or a saved game, runs some days and prints the key numbers.
 *   npx tsx scripts/dev-scenario.ts --list
 *   npx tsx scripts/dev-scenario.ts big_battle --days=30
 *   npx tsx scripts/dev-scenario.ts --save=path/to/save.json --days=100 --out=after.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  createWorld,
  DEV_SCENARIO_IDS,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  hashWorld,
  importWorldState,
  runDays,
  runDevWork,
  type DevScenarioId,
  type WorldState,
} from '../src/sim-core';
import { isoDate } from '../src/sim-core/systems/treeRules';

const args = process.argv.slice(2);
const option = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const scenario = args.find((a) => !a.startsWith('--'));
const days = Number(option('days') ?? 0);

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function summary(w: WorldState) {
  const p = w.player;
  const r1 = (v: number) => Math.round(v * 10) / 10;
  const name = (c: number) => w.ids[c] ?? null;
  return {
    date: isoDate(w.day),
    player: name(p),
    outcome: w.victory.outcome,
    treasuryB: r1(w.treasury[p]),
    gdpB: r1(w.gdpBillions[p]),
    debtPct: r1(w.debtToGdp[p]),
    inflationPct: r1(w.inflation[p]),
    stability: r1(w.stability[p]),
    lowStabilityDays: w.lowStabilityDays[p],
    politicalPower: r1(w.politicalPower[p]),
    divisions: w.divisions[p].length,
    victoryHoldDays: w.victoryHold.days,
    overlord: name(w.puppets.find((x) => x.active && x.puppetIndex === p)?.overlordIndex ?? -1),
    worldTension: r1(w.worldTension),
    wars: w.wars.map((x) => `${name(x.attacker)} -> ${name(x.defender)}`),
    battles: w.activeBattles.map((b) => ({
      zone: b.zoneId,
      attacker: name(b.attackerIndex),
      divisions: [b.attackerDivisionIds.length, b.defenderDivisionIds.length],
      progress: b.progress,
    })),
    battlesResolved: w.stats.battlesResolved,
    openPeace: w.peaceConferences.filter((c) => c.status === 'open').map((c) => name(c.loserIndex)),
    news: w.activeNewspaper?.headlineAr ?? null,
    hash: hashWorld(w),
  };
}

if (args.includes('--list')) {
  console.log(DEV_SCENARIO_IDS.join('\n'));
  process.exit(0);
}
if (!Number.isInteger(days) || days < 0) fail('--days must be a whole number');
const savePath = option('save');
let w: WorldState;
if (savePath) w = importWorldState(JSON.parse(readFileSync(savePath, 'utf8')));
else {
  if (!scenario) fail('give a scenario id, --save=<file> or --list');
  w = createWorld(1);
  w.player = 0;
  enqueueCommand(w, { type: 'setDevMode', country: 0, on: true });
  enqueueCommand(w, { type: 'devLoadScenario', country: 0, scenarioId: scenario as DevScenarioId });
  flushCommands(w);
  runDevWork(w);
  if (w.lastCommandError) fail(`${scenario}: ${w.lastCommandError.messageAr}`);
}
const start = summary(w);
runDays(w, days);
console.log(JSON.stringify(days > 0 ? { start, after: summary(w) } : start, null, 2));
const out = option('out');
if (out) writeFileSync(out, JSON.stringify(exportWorldState(w)));
