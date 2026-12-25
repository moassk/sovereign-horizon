/**
 * A player who gives no orders must never win (E10): the 9 core nations, 5 seeds each, 20 years.
 * Usage: npx tsx scripts/victory-idle.ts [--jobs=4] [--years=20] [--seeds=5]
 */
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createWorld, stepDay } from '../src/sim-core';

const NATIONS = ['SAU', 'USA', 'CHN', 'RUS', 'TUR', 'IRN', 'EGY', 'ISR', 'IRQ'];
const arg = (name: string, fallback: number) =>
  Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
const years = arg('years', 20);
const seeds = arg('seeds', 5);
const jobs = arg('jobs', 4);

interface Result {
  id: string;
  seed: number;
  win: string | null;
  best: string;
}

function play(id: string, seed: number): Result {
  const w = createWorld(seed);
  w.player = w.index[id];
  let win: string | null = null;
  const best = { economic: 0, bloc: 0, military: 0 };
  for (let d = 0; d < years * 365; d++) {
    stepDay(w);
    for (const p of ['economic', 'bloc', 'military'] as const) best[p] = Math.max(best[p], w.victoryHold.days[p]);
    if (w.victory.outcome === 'victory') {
      win = `${w.victory.path} on day ${w.day}`;
      break;
    }
    if (w.victory.outcome === 'defeat') break;
  }
  return { id, seed, win, best: `longest holds: economic ${best.economic}, region ${best.bloc}, security ${best.military}; ended day ${w.day}` };
}

if (process.send) {
  process.on('message', ({ id, seed }: { id: string; seed: number }) => process.send!(play(id, seed)));
} else {
  const tasks = NATIONS.flatMap((id) => Array.from({ length: seeds }, (_, s) => ({ id, seed: 20000101 + s * 7919 })));
  const results: Result[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: jobs }, () =>
      new Promise<void>((done) => {
        const child = fork(fileURLToPath(import.meta.url), process.argv.slice(2), { execArgv: process.execArgv });
        const give = () => (next < tasks.length ? child.send(tasks[next++]) : (child.kill(), done()));
        child.on('message', (r: Result) => {
          results.push(r);
          console.log(`${r.id} seed ${r.seed}: ${r.win ? `WON ${r.win}` : 'no victory'} (${r.best})`);
          give();
        });
        give();
      }),
    ),
  );
  const wins = results.filter((r) => r.win);
  console.log(`${wins.length} victories in ${results.length} idle campaigns of ${years} years`);
  process.exit(wins.length > 0 ? 1 : 0);
}
