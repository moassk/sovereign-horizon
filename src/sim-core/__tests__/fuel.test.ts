/** Fuel of the armed forces (N1.3): who burns it, when it runs out and what that costs. */
import { describe, expect, it } from 'vitest';
import { computeSideCombatPower, marchEtaDays } from '../combat';
import { createDiffTracker } from '../diff';
import { deployTrainedDivision } from '../divisions';
import { powerDemand } from '../power';
import { ARMY_RESERVE, armyFuelPerMonth, BATTLE_FUEL, collectAbroad, dailyFuelTick, divisionFuelPerMonth, MARCH_FUEL, monthlyOilStockChange, STARTING_FUEL } from '../fuel';
import { createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { getResourceDeficitPenalty, recomputeStrategicResources } from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, type WorldState } from '../types';

function saudi(): { w: WorldState; sau: number; oil: number } {
  const w = createWorld(41);
  w.player = w.index.SAU;
  return { w, sau: w.player, oil: w.player * STRATEGIC_RESOURCE_COUNT };
}

describe('what the army burns', () => {
  it('follows the tanks and vehicles: an armored division burns many times what the infantry does', () => {
    const { w, sau } = saudi();
    const inf = deployTrainedDivision(w, sau, 'infantry_div', 'م');
    const arm = deployTrainedDivision(w, sau, 'armored_bde', 'د');
    expect(divisionFuelPerMonth(arm)).toBeGreaterThan(divisionFuelPerMonth(inf) * 3);
    // Half the tanks, about half the fuel.
    arm.strength /= 2;
    expect(divisionFuelPerMonth(arm)).toBeLessThan(divisionFuelPerMonth({ ...arm, strength: arm.strength * 2 }) * 0.51);
  });

  it('rises on the march and more in battle, and with aircraft on a mission and ships at sea', () => {
    const { w, sau } = saudi();
    w.divisions[sau] = [];
    const d = deployTrainedDivision(w, sau, 'armored_bde', 'د');
    const rest = armyFuelPerMonth(w, sau).divisions;
    d.targetZoneId = 'SAU_jeddah';
    expect(armyFuelPerMonth(w, sau).divisions).toBeCloseTo(rest * MARCH_FUEL, 5);
    expect(armyFuelPerMonth(w, sau, { ...collectAbroad(w), inBattle: new Set([d.id]) }).divisions).toBeCloseTo(rest * BATTLE_FUEL, 5);
    const parked = armyFuelPerMonth(w, sau).aircraft;
    w.airAssignments.push({ id: 1, countryIndex: sau, targetZoneId: 'IRQ_basra', mission: 'airSuperiority', fighters: 50, casBombers: 0 });
    expect(armyFuelPerMonth(w, sau).aircraft).toBeGreaterThan(parked * 1.5);
    const fleets = w.fleets;
    w.fleets = [];
    const port = armyFuelPerMonth(w, sau).ships;
    w.fleets = fleets;
    expect(armyFuelPerMonth(w, sau).ships).toBeGreaterThan(port);
  });

  it('comes out of the oil stock every day and has nothing to do with electricity', () => {
    const { w, sau, oil } = saudi();
    const power = powerDemand(w, sau);
    const before = w.resourceStockpile[oil];
    const month = armyFuelPerMonth(w, sau).total;
    for (let i = 0; i < 30; i++) dailyFuelTick(w);
    expect(before - w.resourceStockpile[oil]).toBeCloseTo(month, 2);
    w.resourceStockpile[oil] = 0;
    expect(powerDemand(w, sau)).toBe(power);
  });
});

describe('the stock', () => {
  it('starts with fuel in every nation, and a shortage at home leaves the reserve of the army alone', () => {
    const w = createWorld(3);
    for (let c = 0; c < w.n; c++) expect(w.resourceStockpile[c * STRATEGIC_RESOURCE_COUNT]).toBeGreaterThanOrEqual(STARTING_FUEL);
    recomputeStrategicResources(w);
    const deu = w.index.DEU;
    const i = deu * STRATEGIC_RESOURCE_COUNT;
    expect(w.resourceNet[i]).toBeLessThan(0);
    w.resourceStockpile[i] = ARMY_RESERVE;
    expect(monthlyOilStockChange(w, deu)).toBeGreaterThanOrEqual(0);
    // The reserve does not hide the shortage from the factories either.
    const penalty = getResourceDeficitPenalty(w, deu);
    w.resourceStockpile[i] = 0;
    expect(getResourceDeficitPenalty(w, deu)).toBe(penalty);
  });

  it('keeps every army of the world moving through five years', () => {
    const w = createWorld(4);
    w.player = -1;
    runDays(w, 5 * 365);
    const dry = w.ids.filter((_, c) => w.divisions[c].length > 0 && w.resourceStockpile[c * STRATEGIC_RESOURCE_COUNT] <= 0);
    expect(dry).toEqual([]);
  }, 60_000);

  it('running dry slows the tanks and weakens their attack, not the infantry', () => {
    const { w, sau, oil } = saudi();
    const inf = deployTrainedDivision(w, sau, 'infantry_div', 'م');
    const arm = deployTrainedDivision(w, sau, 'armored_bde', 'د');
    const attack = (id: number) => computeSideCombatPower(w, sau, [id], 'plains', true, false, false);
    const defence = (id: number) => computeSideCombatPower(w, sau, [id], 'plains', false, false, false);
    const eta = () => marchEtaDays(w, { ...arm, targetZoneId: 'SAU_jeddah', path: ['SAU_riyadh.2', 'SAU_riyadh.3', 'SAU_riyadh.2', 'SAU_riyadh.3', 'SAU_jeddah'], moveProgress: 0 })!;
    w.resourceStockpile[oil] = 50;
    const wet = { inf: attack(inf.id), arm: attack(arm.id), hold: defence(arm.id), eta: eta() };
    w.resourceStockpile[oil] = 0;
    expect(attack(inf.id)).toBe(wet.inf);
    expect(attack(arm.id)).toBeCloseTo(wet.arm * 0.8, 3); // half its battalions are tanks
    expect(defence(arm.id)).toBe(wet.hold);
    expect(eta()).toBeGreaterThan(wet.eta);
  });

  it('tells the player once, and shows the numbers', () => {
    const { w, oil } = saudi();
    w.resourceStockpile[oil] = 0.01;
    stepDay(w);
    stepDay(w);
    expect(w.events.filter((e) => e.kind === 'fuel_depleted')).toHaveLength(1);
    const fuel = createDiffTracker().snapshot(w).playerDetail!.fuel!;
    expect(fuel.outOfFuel).toBe(true);
    expect(fuel.textAr).toContain('نفد');
    expect(fuel.armyPerMonth).toBeCloseTo(fuel.divisions + fuel.aircraft + fuel.ships, 1);
  });

  it('goes on the same after save and load', () => {
    const { w } = saudi();
    runDays(w, 100);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    runDays(w, 60);
    runDays(loaded, 60);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
