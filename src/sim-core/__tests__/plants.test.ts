/** Four kinds of power plants (N2.3): what each costs, burns and makes, and where each is the best. */
import { describe, expect, it } from 'vitest';
import { PLANT_DEFS } from '../../data/powerPlants';
import { completeQueuedBuilding, getQueueBuildingQuote, queueBuilding } from '../construction';
import { createDiffTracker } from '../diff';
import { computeCashflow } from '../economy';
import { dailyFuelTick } from '../fuel';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { bestPlant, gasRuns, plantCounts, plantCostOfTenYears, plantOutput, plantUpkeepB } from '../plants';
import { powerSupply } from '../power';
import { getResourceStockpileCap, recomputeStrategicResources } from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, type WorldState } from '../types';

function nation(id = 'SAU'): { w: WorldState; c: number } {
  const w = createWorld(71);
  w.player = w.index[id];
  w.treasury[w.player] = 500;
  recomputeStrategicResources(w);
  return { w, c: w.player };
}
const learn = (w: WorldState, c: number) => w.research[c].done.push('power_wind_plants', 'power_solar_plants');
const build = (w: WorldState, c: number, plant: 'regular' | 'gas' | 'solar' | 'wind') => {
  expect(queueBuilding(w, c, 'powerPlant', plant)).not.toBeNull();
  completeQueuedBuilding(w, c, w.buildQueue[c].length - 1);
};

describe('the four kinds', () => {
  it('have the numbers the user gave', () => {
    const row = (k: keyof typeof PLANT_DEFS) => [PLANT_DEFS[k].output, PLANT_DEFS[k].days, PLANT_DEFS[k].priceShare];
    expect([row('regular'), row('gas'), row('solar'), row('wind')]).toEqual([[6, 300, 1], [11, 150, 0.5], [4, 180, 0.7], [3, 120, 0.5]]);
    const upkeep = (['regular', 'gas', 'wind', 'solar'] as const).map((k) => PLANT_DEFS[k].upkeepShare);
    expect([...upkeep].sort((a, b) => b - a)).toEqual(upkeep);
  });

  it('counts the plants of 2000 as regular', () => {
    const w = createWorld(1);
    for (let c = 0; c < w.n; c++) {
      const { regular, ...others } = plantCounts(w, c);
      expect(regular).toBeGreaterThan(0);
      expect(others).toEqual({ gas: 0, solar: 0, wind: 0 });
    }
  });

  it('asks for research before sun and wind, not before gas', () => {
    const { w, c } = nation();
    expect(getQueueBuildingQuote(w, c, 'powerPlant', 'gas').canQueue).toBe(true);
    enqueueCommand(w, { type: 'queueBuilding', country: c, buildingType: 'powerPlant', plant: 'solar' });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('يحتاج بحث');
    learn(w, c);
    enqueueCommand(w, { type: 'queueBuilding', country: c, buildingType: 'powerPlant', plant: 'solar' });
    flushCommands(w);
    expect(w.buildQueue[c][0]).toMatchObject({ type: 'powerPlant', plant: 'solar', cost: 1800 });
  });

  it('adds what each makes in this country, and its upkeep to the budget', () => {
    const { w, c } = nation();
    learn(w, c);
    const upkeep: number[] = [];
    for (const kind of ['regular', 'gas', 'solar', 'wind'] as const) {
      const [supply, paid] = [powerSupply(w, c), plantUpkeepB(w, c)];
      build(w, c, kind);
      expect(powerSupply(w, c) - supply).toBeCloseTo(plantOutput(w, c, kind), 5);
      upkeep.push(plantUpkeepB(w, c) - paid);
    }
    expect(upkeep[0]).toBeGreaterThan(upkeep[1]);
    expect(upkeep[1]).toBeGreaterThan(upkeep[3]);
    expect(upkeep[3]).toBeGreaterThan(upkeep[2]);
    expect(computeCashflow(w, c).powerPlants).toBeCloseTo(plantUpkeepB(w, c), 3);
    // Sun in Arabia, wind in Germany.
    expect(plantOutput(w, c, 'solar')).toBe(4);
    expect(plantOutput(w, w.index.DEU, 'solar')).toBeLessThan(plantOutput(w, w.index.DEU, 'wind'));
  });
});

describe('gas plants', () => {
  it('burn oil from the stock every day and stop below 30%, or where the player says', () => {
    const { w, c } = nation();
    const oil = c * STRATEGIC_RESOURCE_COUNT;
    const day = () => {
      const before = w.resourceStockpile[oil];
      dailyFuelTick(w);
      return before - w.resourceStockpile[oil];
    };
    const army = day();
    for (let i = 0; i < 5; i++) build(w, c, 'gas');
    expect(day() - army).toBeCloseTo((5 * PLANT_DEFS.gas.fuel) / 30, 3);
    const running = powerSupply(w, c);
    w.resourceStockpile[oil] = getResourceStockpileCap(w, c) * 0.29;
    expect(gasRuns(w, c)).toBe(false);
    expect(running - powerSupply(w, c)).toBeCloseTo(5 * PLANT_DEFS.gas.output, 5);
    expect(day()).toBeCloseTo(army, 3);
    enqueueCommand(w, { type: 'setGasStop', country: c, pct: 10 });
    flushCommands(w);
    expect(powerSupply(w, c)).toBeCloseTo(running, 5);
    enqueueCommand(w, { type: 'setGasStop', country: c, pct: 95 });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('0 إلى 90');
  });
});

describe('no kind is always the best', () => {
  it('over ten years: gas for an oil exporter, sun in the south, wind in the north, regular before research or without places', () => {
    const { w } = nation();
    const best = (id: string, slots = 20) => bestPlant(w, w.index[id], false, slots);
    expect([best('DEU'), best('EGY')]).toEqual(['regular', 'regular']);
    for (const id of ['SAU', 'DEU', 'EGY']) learn(w, w.index[id]);
    expect([best('SAU'), best('EGY'), best('DEU')]).toEqual(['gas', 'solar', 'wind']);
    expect(best('DEU', 1)).toBe('regular');
    // Burning bought oil is the dearest way to make electricity.
    const cost = (id: string, k: 'gas' | 'regular') => plantCostOfTenYears(w, w.index[id], k);
    expect(cost('SAU', 'gas')).toBeLessThan(cost('SAU', 'regular') / 2);
    expect(cost('DEU', 'gas')).toBeGreaterThan(cost('DEU', 'regular') * 1.4);
  });

  it('the AI builds different kinds in ten years', () => {
    const w = createWorld(9);
    w.player = -1;
    runDays(w, 3650);
    const all = { gas: 0, solar: 0, wind: 0 };
    for (let c = 0; c < w.n; c++) for (const k of ['gas', 'solar', 'wind'] as const) all[k] += plantCounts(w, c)[k];
    expect(all.gas).toBeGreaterThan(10);
    expect(all.solar).toBeGreaterThan(10);
    expect(all.wind).toBeGreaterThan(10);
  }, 60_000);
});

it('shows the four kinds, and goes on the same after save and load', () => {
  const { w, c } = nation();
  learn(w, c);
  build(w, c, 'gas');
  build(w, c, 'solar');
  queueBuilding(w, c, 'powerPlant', 'wind');
  const view = createDiffTracker().snapshot(w).playerDetail!.power!;
  expect(view.plants.map((p) => [p.kind, p.count > 0])).toEqual([['regular', true], ['gas', true], ['solar', true], ['wind', false]]);
  expect(view.gasStopPct).toBe(30);
  const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
  for (let i = 0; i < 90; i++) {
    stepDay(w);
    stepDay(loaded);
  }
  expect(hashWorld(loaded)).toBe(hashWorld(w));
});
