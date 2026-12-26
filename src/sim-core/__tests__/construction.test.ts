/** Construction by the rules of N2.1: crews of 1 to 10, a limit of projects, prices that follow the economy. */
import { describe, expect, it } from 'vitest';
import { BUILD_RULES, civilianFactoryPriceB, crewSpeed } from '../../data/buildRules';
import { BUILDING_DEFS, buildingPriceB, getBuildingCount, getEffectiveBuildingSlotsMax, projectCrews, projectLimit } from '../construction';
import { createDiffTracker } from '../diff';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, type WorldState } from '../types';

function saudi(): { w: WorldState; sau: number } {
  const w = createWorld(51);
  w.player = w.index.SAU;
  w.treasury[w.player] = 1000;
  return { w, sau: w.player };
}
const queue = (w: WorldState, count: number, factories?: number) => {
  for (let i = 0; i < count; i++) enqueueCommand(w, { type: 'queueBuilding', country: w.player, buildingType: 'civilianFactory', factories });
  flushCommands(w);
};
const refused = (w: WorldState) => w.lastCommandError?.messageAr ?? '';

describe('crews', () => {
  it('needs 365 days with one factory, and 15% more speed for each one added', () => {
    expect(BUILDING_DEFS.civilianFactory.buildCost / BUILD_RULES.pointsPerFactory).toBe(365);
    expect([1, 2, 5, 10].map(crewSpeed).map((v) => Math.round(v * 100) / 100)).toEqual([1, 1.15, 1.6, 2.35]);
    const speed = (factories: number) => {
      const { w, sau } = saudi();
      queue(w, 1, factories);
      stepDay(w);
      return w.buildQueue[sau][0].progress;
    };
    expect(speed(2) / speed(1)).toBeCloseTo(1.15, 2);
    expect(speed(10) / speed(1)).toBeCloseTo(2.35, 2);
  });

  it('keeps the ratios of the other buildings', () => {
    const days = (t: 'militaryFactory' | 'refinery' | 'radar') => BUILDING_DEFS[t].buildCost / BUILDING_DEFS.civilianFactory.buildCost;
    expect([days('militaryFactory'), days('refinery'), days('radar')].map((v) => Math.round(v * 100) / 100)).toEqual([0.86, 0.81, 0.31]);
  });

  it('puts the factories where the player wants them, never more than there are', () => {
    const { w, sau } = saudi();
    queue(w, 3);
    // Twelve factories on two projects; the third waits.
    expect(projectCrews(w, sau)).toEqual([6, 6, 0]);
    const [first, second] = w.buildQueue[sau];
    enqueueCommand(w, { type: 'setProjectFactories', country: sau, itemId: second.id, factories: 10 });
    flushCommands(w);
    expect(projectCrews(w, sau)).toEqual([2, 10, 0]);
    enqueueCommand(w, { type: 'setProjectFactories', country: sau, itemId: first.id, factories: 9 });
    flushCommands(w);
    expect(projectCrews(w, sau)).toEqual([9, 3, 0]);
    enqueueCommand(w, { type: 'setProjectFactories', country: sau, itemId: first.id, factories: null });
    enqueueCommand(w, { type: 'setProjectFactories', country: sau, itemId: second.id, factories: 11 });
    flushCommands(w);
    expect(refused(w)).toContain('من 1 إلى 10');
    expect(w.buildQueue[sau][0].factories).toBeUndefined();
  });
});

describe('projects and places', () => {
  it('starts Saudi Arabia with two projects and the large industrial nations with more; each generation adds one', () => {
    const { w, sau } = saudi();
    expect(projectLimit(w, sau)).toBe(2);
    expect(projectLimit(w, w.index.USA)).toBe(6);
    expect(projectLimit(w, w.index.ISR)).toBe(3);
    const slots = getEffectiveBuildingSlotsMax(w, sau);
    w.research[sau].done.push('gen_construction_1995');
    expect(projectLimit(w, sau)).toBe(3);
    expect(getEffectiveBuildingSlotsMax(w, sau)).toBe(slots + BUILD_RULES.slotsPerGeneration);
    w.infraInvestment[sau] += 2;
    expect(getEffectiveBuildingSlotsMax(w, sau)).toBeGreaterThan(slots + BUILD_RULES.slotsPerGeneration);
  });

  it('no longer stops at 60 civilian factories', () => {
    const { w, sau } = saudi();
    w.buildings[sau * BUILDING_TYPE_COUNT + BUILDING_INDEX.civilianFactory] = 80;
    w.buildings[sau * BUILDING_TYPE_COUNT + BUILDING_INDEX.powerPlant] = 30;
    w.buildingSlotsMax[sau] = 300;
    queue(w, 1);
    expect(w.buildQueue[sau]).toHaveLength(1);
    runDays(w, 250);
    expect(getBuildingCount(w, sau, 'civilianFactory')).toBeGreaterThan(80);
  });
});

describe('prices', () => {
  it('follow the economy between 0.45 and 2.5 billion, the others in the same ratio', () => {
    expect([1, 100, 525, 10_000].map((gdp) => Math.round(civilianFactoryPriceB(gdp) * 100) / 100)).toEqual([0.45, 0.8, 2.5, 2.5]);
    const { w, sau } = saudi();
    const factory = buildingPriceB(w, sau, 'civilianFactory');
    expect(factory).toBeCloseTo(0.4 + w.gdpBillions[sau] * 0.004, 1);
    expect(buildingPriceB(w, sau, 'navalDockyard') / factory).toBeCloseTo(2 / 1.6, 1);
    const before = w.treasury[sau];
    queue(w, 1);
    expect(before - w.treasury[sau]).toBeCloseTo(factory, 2);
  });
});

it('shows the crews and days, and goes on the same after save and load', () => {
  const { w, sau } = saudi();
  queue(w, 3, 4);
  const view = createDiffTracker().snapshot(w).playerDetail!.construction!;
  expect(view).toMatchObject({ projectLimit: 2, factories: 12, factoriesFree: 4, maxFactoriesPerProject: 10 });
  expect(view.projects.map((p) => p.factories)).toEqual([4, 4, 0]);
  expect(view.projects[2].daysLeft).toBeNull();
  expect(view.pricesB.civilianFactory).toBe(buildingPriceB(w, sau, 'civilianFactory'));
  const [days, start] = [view.projects[0].daysLeft!, w.day];
  const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
  runDays(loaded, 40);
  runDays(w, 40);
  expect(hashWorld(loaded)).toBe(hashWorld(w));
  const count = getBuildingCount(w, sau, 'civilianFactory');
  while (getBuildingCount(w, sau, 'civilianFactory') === count) stepDay(w);
  // The estimate holds unless the economy changes on the way.
  expect(Math.abs(w.day - start - days)).toBeLessThan(days * 0.2);
});
