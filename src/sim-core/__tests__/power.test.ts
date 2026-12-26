/** Electricity (N2.2): balance, thirty days of grace, three depths of shortage, and who keeps the light on. */
import { describe, expect, it } from 'vitest';
import { completeQueuedBuilding, buildPointsPerDay, getBuildingCombatBonuses, queueBuilding } from '../construction';
import { createDiffTracker } from '../diff';
import { buildingPower, dailyPowerTick, getPowerEfficiency, POWER_RULES, powerDemand, powerOrder, powerSupply } from '../power';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { applyTreeEffects } from '../systems/treeEffects';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, type BuildingType, type WorldState } from '../types';

function saudi(): { w: WorldState; sau: number } {
  const w = createWorld(61);
  w.player = w.index.SAU;
  return { w, sau: w.player };
}
/** Leaves the nation with this share of the electricity it needs, for this many days already. */
function shortage(w: WorldState, c: number, ratio: number, days = POWER_RULES.graceDays + 1): void {
  applyTreeEffects(w, c, { power: powerDemand(w, c) * ratio - powerSupply(w, c) });
  w.powerShortDays[c] = days;
}
const count = (w: WorldState, c: number, t: BuildingType) => w.buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX[t]];

describe('the grid of 2000', () => {
  it('carries what stands in every nation', () => {
    const w = createWorld(1);
    for (let c = 0; c < w.n; c++) expect(powerSupply(w, c), w.ids[c]).toBeGreaterThanOrEqual(powerDemand(w, c));
  });
});

describe('a shortage', () => {
  it('has no effect for thirty days, then does, and ends at once', () => {
    const { w, sau } = saudi();
    const full = buildPointsPerDay(w, sau);
    shortage(w, sau, 0.9, 0);
    for (let d = 1; d <= 30; d++) {
      dailyPowerTick(w);
      expect(buildPointsPerDay(w, sau)).toBe(full);
    }
    dailyPowerTick(w);
    expect(buildPointsPerDay(w, sau)).toBeCloseTo(full * 0.8, 6);
    applyTreeEffects(w, sau, { power: 50 });
    expect(buildPointsPerDay(w, sau)).toBe(full);
    dailyPowerTick(w);
    expect(w.powerShortDays[sau]).toBe(0);
    const told = w.events.filter((e) => e.kind === 'power_shortage' && e.countryIndex === sau).map((e) => e.label);
    expect(told).toHaveLength(3);
    expect(told[0]).toContain('30');
  });

  it.each([[0.99, 0.8], [0.8, 0.8], [0.79, 0.5], [0.6, 0.5]])('with %f of the need, works at %f', (ratio, efficiency) => {
    const { w, sau } = saudi();
    shortage(w, sau, ratio + 1e-9);
    for (const t of ['civilianFactory', 'militaryFactory', 'radar'] as const) expect(buildingPower(w, sau, t)).toBe(efficiency);
    // What uses no electricity does not notice.
    expect(buildingPower(w, sau, 'powerPlant')).toBe(1);
    expect(getPowerEfficiency(w, sau)).toBe(efficiency);
  });

  it('below 60% only what comes first still works: the factories, or what the player chose', () => {
    const { w, sau } = saudi();
    shortage(w, sau, 0.5);
    expect(buildingPower(w, sau, 'civilianFactory')).toBe(POWER_RULES.deep);
    expect(buildingPower(w, sau, 'antiAir')).toBe(0);
    expect(getBuildingCombatBonuses(w, sau).radarIntelBonus).toBe(0);
    // Never better than a smaller shortage.
    expect(getPowerEfficiency(w, sau)).toBeLessThan(POWER_RULES.heavy);
    enqueueCommand(w, { type: 'setPowerPriority', country: sau, order: ['radar', 'antiAir'] });
    flushCommands(w);
    expect(powerOrder(w, sau).slice(0, 4)).toEqual(['radar', 'antiAir', 'civilianFactory', 'militaryFactory']);
    expect(buildingPower(w, sau, 'radar')).toBe(POWER_RULES.deep);
    enqueueCommand(w, { type: 'setPowerPriority', country: sau, order: ['powerPlant'] });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('الأولوية');
  });

  it('after the factories the oldest buildings keep their power', () => {
    const { w, sau } = saudi();
    w.treasury[sau] = 100;
    w.powerPriority[sau] = [];
    // Bases of 2000 against new railways.
    for (let i = 0; i < 3; i++) {
      queueBuilding(w, sau, 'railwayLevel');
      completeQueuedBuilding(w, sau);
    }
    const old = count(w, sau, 'railwayLevel') - 3;
    const factories = count(w, sau, 'civilianFactory') + count(w, sau, 'militaryFactory') * 1.2;
    const rest = powerDemand(w, sau) - factories - 3 * 0.3;
    // Everything of 2000 has power, the three new railways do not. That is no deep shortage, so ask the share directly.
    applyTreeEffects(w, sau, { powerDemand: 100 });
    applyTreeEffects(w, sau, { power: factories + rest - powerSupply(w, sau) - 0.001 });
    w.powerShortDays[sau] = 31;
    expect(buildingPower(w, sau, 'railwayLevel')).toBeCloseTo((POWER_RULES.deep * old) / (old + 3), 1);
    expect(buildingPower(w, sau, 'antiAir')).toBeCloseTo(POWER_RULES.deep, 2);
  });
});

describe('the numbers for the screen', () => {
  it('adds up, and warns with the days left', () => {
    const { w, sau } = saudi();
    const view = () => createDiffTracker().snapshot(w).playerDetail!.power!;
    const calm = view();
    expect(calm.level).toBe('enough');
    expect(calm.graceDaysLeft).toBeNull();
    expect(calm.surplus).toBeCloseTo(calm.production - calm.consumption, 1);
    expect(calm.users.reduce((s, u) => s + u.total, 0)).toBeCloseTo(calm.consumption, 0);
    shortage(w, sau, 0.7, 0);
    for (let i = 0; i < 10; i++) dailyPowerTick(w);
    expect(view()).toMatchObject({ level: 'heavy', graceDaysLeft: 20, shortDays: 10 });
    expect(view().textAr).toContain('20 يومًا');
    expect(view().users[0].workingPct).toBe(100);
    for (let i = 0; i < 25; i++) dailyPowerTick(w);
    expect(view().users[0].workingPct).toBe(50);
  });

  it('goes on the same after save and load', () => {
    const { w, sau } = saudi();
    shortage(w, sau, 0.5, 20);
    w.powerPriority[sau] = ['navalDockyard'];
    runDays(w, 5);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    for (let i = 0; i < 40; i++) {
      stepDay(w);
      stepDay(loaded);
    }
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});

it('the AI builds its plants before the lights go out', () => {
  const w = createWorld(8);
  w.player = -1;
  let short = 0;
  for (let d = 0; d < 5 * 365; d++) {
    stepDay(w);
    if (d % 30 === 0) short += w.ids.filter((_, c) => w.aiTier[c] <= 2 && w.powerShortDays[c] > POWER_RULES.graceDays).length;
  }
  // Nation-months with an effect, of 55 nations over 60 months.
  expect(short / (55 * 60)).toBeLessThan(0.05);
}, 60_000);
