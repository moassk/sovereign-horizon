/**
 * How many wars does a quiet world see in ten years, and a tense one? Nobody plays. In a tense run
 * something keeps world tension at the level given, as a reckless player would.
 * Usage: npx tsx scripts/tension-lab.ts [--hold=0,75] [--seeds=3] [--years=10]
 */
import { createWorld, stepDay } from '../src/sim-core';
import { freshTension } from '../src/sim-core/rivalry';
import { adjustWorldTension } from '../src/sim-core/util';

const arg = (name: string, fallback: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const years = Number(arg('years', '10'));

for (const hold of arg('hold', '0,75').split(',').map(Number)) {
  for (let seed = 1; seed <= Number(arg('seeds', '3')); seed++) {
    const w = createWorld(seed);
    w.player = -1;
    const wars = new Map<number, string>();
    let above70 = 0;
    let freshPeak = 0;
    while (w.day < years * 365) {
      if (hold > 0 && w.day >= 30 && w.worldTension < hold) adjustWorldTension(w, Math.min(2, hold - w.worldTension));
      stepDay(w);
      if (w.worldTension > 70) above70++;
      freshPeak = Math.max(freshPeak, freshTension(w));
      for (const x of w.wars) {
        if (!wars.has(x.id)) wars.set(x.id, `${w.ids[x.attacker]}>${w.ids[x.defender]}${x.isHistorical ? '*' : x.aiRisk ? '' : '+'}`);
      }
    }
    const list = [...wars.values()];
    console.log(
      `tension ${hold || 'free'}, seed ${seed}: ${list.length} wars (${list.filter((x) => x.endsWith('*')).length} historical *, ` +
        `${list.filter((x) => x.endsWith('+')).length} joined +), ${above70} days above 70, fresh peak ${freshPeak.toFixed(0)}: ${list.join(' ')}`,
    );
  }
}
