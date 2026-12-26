/**
 * Ten years of each kind of power plant in different nations: price, upkeep and fuel for one unit of
 * electricity. Usage: npx tsx scripts/plant-lab.ts [--year=2006]
 */
import { createWorld } from '../src/sim-core';
import { recomputeStrategicResources } from '../src/sim-core/strategicResources';
import { bestPlant, plantCostOfTenYears, plantOutput } from '../src/sim-core/plants';
import { PLANT_DEFS, PLANT_KINDS } from '../src/data/powerPlants';

const w = createWorld(1);
w.player = -1;
recomputeStrategicResources(w);
console.log(['nation', ...PLANT_KINDS.map((k) => `${k} $M/unit`), 'best before research', 'best with all research', 'best with few places', 'quickest'].join(' | '));
for (const id of ['SAU', 'KWT', 'RUS', 'USA', 'DEU', 'GBR', 'JPN', 'IND', 'EGY', 'TUR', 'JOR', 'SWE', 'KEN']) {
  const c = w.index[id];
  const known = w.research[c].done;
  const early = bestPlant(w, c, false, 20);
  w.research[c].done = [...known, 'power_wind_plants', 'power_solar_plants'];
  const row = PLANT_KINDS.map((k) => Math.round(plantCostOfTenYears(w, c, k) * 1000));
  console.log([id, ...row, early, bestPlant(w, c, false, 20), bestPlant(w, c, false, 1), bestPlant(w, c, true, 20)].join(' | '));
  w.research[c].done = known;
}
console.log('days per unit:', PLANT_KINDS.map((k) => `${k} ${(PLANT_DEFS[k].days / PLANT_DEFS[k].output).toFixed(0)}`).join(', '), '| sample', plantOutput(w, w.index.DEU, 'solar'));
