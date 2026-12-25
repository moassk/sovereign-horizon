/**
 * A quiet player must never see a world war by 2030: campaigns of 30 years in which the player gives
 * no orders. Usage: npx tsx scripts/quiet-world.ts [--jobs=4] [--years=30] [--seeds=2]
 */
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createWorld, stepDay } from '../src/sim-core';
import { freshTension } from '../src/sim-core/rivalry';

const NATIONS = ['SAU', 'USA', 'CHN', 'RUS', 'IRN', 'ISR', 'EGY', 'PSE'];
const arg = (name: string, fallback: number) => Number(process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback);
const years = arg('years', 30);

if (process.send) {
  process.on('message', ({ id, seed }: { id: string; seed: number }) => {
    const w = createWorld(seed);
    w.player = w.index[id];
    let peak = 0;
    let longest = 0;
    while (w.day < years * 365.25) {
      stepDay(w);
      peak = Math.max(peak, freshTension(w));
      longest = Math.max(longest, w.worldWar.tenseDays);
    }
    process.send!({ line: `${id} seed ${seed}: world war ${w.worldWar.startedDay >= 0 ? `ON DAY ${w.worldWar.startedDay}` : 'never'}, fresh tension peak ${peak.toFixed(0)}, longest on the edge ${longest} days, wars ${w.stats.warsStarted}`, war: w.worldWar.startedDay >= 0 });
  });
} else {
  const tasks = NATIONS.flatMap((id) => Array.from({ length: arg('seeds', 2) }, (_, i) => ({ id, seed: 20000101 + i * 7919 })));
  const total = tasks.length;
  let seen = 0;
  let done = 0;
  for (let j = 0; j < Math.min(arg('jobs', 4), total); j++) {
    const child = fork(fileURLToPath(import.meta.url), process.argv.slice(2), { execArgv: process.execArgv });
    const next = () => {
      const t = tasks.shift();
      if (t) child.send(t);
      else child.kill();
    };
    child.on('message', (r: { line: string; war: boolean }) => {
      console.log(r.line);
      if (r.war) seen++;
      if (++done === total) console.log(`${seen} world wars in ${total} quiet campaigns of ${years} years`);
      next();
    });
    next();
  }
}
