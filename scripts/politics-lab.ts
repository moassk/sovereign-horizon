/**
 * Political power of an active player and corruption of the world over ten years.
 * The player takes one government decision a month, whichever is open and cheapest.
 * Usage: npx tsx scripts/politics-lab.ts [--nation=SAU] [--seeds=1] [--a-month=1]
 */
import { createWorld, enqueueCommand, stepDay } from '../src/sim-core';
import { buildGovDecisions } from '../src/sim-core/govDecisions';
import { treeDecisionsReady } from './player-bot';

const arg = (name: string, fallback: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const each = Number(arg('a-month', '1'));
for (const seed of arg('seeds', '1').split(',').map(Number)) {
  const w = createWorld(seed);
  const c = (w.player = w.index[arg('nation', 'SAU')]);
  const line: string[] = [];
  let taken = 0;
  for (let d = 0; d < 3650; d++) {
    if (w.activeNewspaper) enqueueCommand(w, { type: 'resolveNewspaperChoice', country: c, eventId: w.activeNewspaper.id, choiceId: w.activeNewspaper.choices[0].id });
    if (d % 30 === 0) {
      const ready = treeDecisionsReady(w, c);
      if (ready) enqueueCommand(w, { type: 'startFocus', country: c, focusId: ready });
      const open = buildGovDecisions(w, c).filter((g) => g.available).sort((a, b) => a.cost - b.cost);
      for (const g of open.slice(0, each)) {
        enqueueCommand(w, { type: 'enactGovDecision', country: c, decisionId: g.id });
        taken++;
      }
    }
    stepDay(w);
    if ((d + 1) % 365 === 0) line.push(`${2000 + (d + 1) / 365 - 1}:${Math.round(w.politicalPower[c])}`);
  }
  const zero = w.ids.filter((_, i) => w.corruption[i] < 1).length;
  const low = w.ids.filter((_, i) => w.corruption[i] < 12).length;
  const sorted = [...w.corruption].sort((a, b) => a - b);
  console.log(`seed ${seed}: political power ${line.join(' ')} | gain a day ${w.dailyPoliticalPowerGain[c]} | decisions ${taken} | corruption: zero ${zero}, under 12: ${low}, median ${Math.round(sorted[77])}, player ${Math.round(w.corruption[c])}`);
}
