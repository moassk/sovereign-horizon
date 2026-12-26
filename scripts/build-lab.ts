/**
 * How fast an active player builds: civilian factories finished each year, with every other order left
 * to simple rules (projects while there is cash, research on construction and industry first).
 * Usage: npx tsx scripts/build-lab.ts [--nation=SAU] [--seeds=1,2,3] [--years=15]
 */
import { createWorld, enqueueCommand, getBuildingCount, stepDay } from '../src/sim-core';
import { RESEARCH_ITEMS } from '../src/data/research';
import { getEffectiveBuildingSlotsMax, getBuildingSlotsUsed, buildingPriceB, projectLimit } from '../src/sim-core/construction';
import { powerDemand, powerSupply } from '../src/sim-core/power';
import { treeDecisionsReady } from './player-bot';

const arg = (name: string, fallback: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const nation = arg('nation', 'SAU');
const years = Number(arg('years', '15'));
for (const seed of arg('seeds', '1').split(',').map(Number)) {
  const w = createWorld(seed);
  const c = w.index[nation];
  w.player = c;
  const perYear: string[] = [];
  let last = getBuildingCount(w, c, 'civilianFactory');
  for (let y = 0; y < years; y++) {
    for (let d = 0; d < 365; d++) {
      if (w.activeNewspaper) enqueueCommand(w, { type: 'resolveNewspaperChoice', country: c, eventId: w.activeNewspaper.id, choiceId: w.activeNewspaper.choices[0].id });
      if (d % 15 === 0) {
        const cash = w.treasury[c];
        const wantsPower = w.buildQueue[c].every((q) => q.type !== 'powerPlant') && powerSupply(w, c) < powerDemand(w, c) + 4;
        if (w.buildQueue[c].length < projectLimit(w, c) + 1 && cash > buildingPriceB(w, c, 'civilianFactory') * 1.5) {
          const rail = getBuildingSlotsUsed(w, c) >= getEffectiveBuildingSlotsMax(w, c) - 3;
          enqueueCommand(w, { type: 'queueBuilding', country: c, buildingType: wantsPower ? 'powerPlant' : rail ? 'railwayLevel' : 'civilianFactory' });
        }
        const open = RESEARCH_ITEMS.filter((i) => !i.nation && !w.research[c].done.includes(i.id) && !w.research[c].active.some((a) => a.id === i.id) && (!i.after || w.research[c].done.includes(i.after)));
        const first = open.sort((a, b) => (a.branch === 'construction' ? -3000 : a.branch === 'industry' ? -2000 : 0) + a.year - ((b.branch === 'construction' ? -3000 : b.branch === 'industry' ? -2000 : 0) + b.year)).filter((i) => i.year <= 2001 + w.day / 365);
        for (const i of first.slice(0, 2)) enqueueCommand(w, { type: 'startResearch', country: c, itemId: i.id });
        if (d === 0 && y === 0) enqueueCommand(w, { type: 'setPolicy', country: c, infraInvestment: 3, eduBudget: 2, taxLevel: 25, milSpendPct: 5, debtRepayment: 0 });
        if (d % 90 === 0 && w.treasury[c] > 20) enqueueCommand(w, { type: 'upgradeCompany', country: c, sector: 'constructionLogistics' });
        const ready = treeDecisionsReady(w, c);
        if (ready) enqueueCommand(w, { type: 'startFocus', country: c, focusId: ready });
      }
      stepDay(w);
    }
    const now = getBuildingCount(w, c, 'civilianFactory');
    perYear.push(`${2000 + y}:+${now - last}(${Math.round(w.treasury[c])})`);
    last = now;
  }
  console.log(`${nation} seed ${seed}: ${perYear.join(' ')} | total ${last}, treasury ${Math.round(w.treasury[c])}, debt ${Math.round(w.debtToGdp[c])}%, slots ${getBuildingSlotsUsed(w, c)}/${getEffectiveBuildingSlotsMax(w, c)}, projects ${projectLimit(w, c)}, GDP ${Math.round(w.gdpBillions[c])}, price ${buildingPriceB(w, c, 'civilianFactory')}, political power ${Math.round(w.politicalPower[c])}`);
}
