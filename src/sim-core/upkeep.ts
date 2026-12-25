/**
 * What the armed forces cost each month: every division, ship and aircraft. The military budget
 * pays first; an army too large for it takes the rest straight from the treasury.
 */
import { getAirbaseCapacity } from './air';
import { getEquipmentCount } from './equipment';
import { getDeployedFleetShips } from './naval';
import type { ForceUpkeep, WorldState } from './types';

/** USD billions a month in the richest nations; wages and prices make it cheaper elsewhere. */
export const UPKEEP_RATES = { battalion: 0.02, warship: 0.04, transportShip: 0.004, aircraft: 0.0015 } as const;
/** Ships and aircraft in storage, out of service, cost this share. */
export const STORED_SHARE = 0.03;

const r3 = (v: number) => Math.round(v * 1e5) / 1e5;

/** Income per person at which the rates above apply in full, and the most they grow to. */
const RICH_INCOME = 36_000;
const MAX_PRICE = 1.2;
/** The army a nation starts with takes at most this share of its military budget. */
const START_SHARE = 0.85;

const incomePerPerson = (w: WorldState, c: number) => (w.gdpBillions[c] * 1000) / Math.max(0.05, w.populationM[c]);

/**
 * Fixed once, when a campaign begins (or an older save is opened): how dear a soldier is for each
 * dollar of income, so that every nation can pay for the army it has. Only a larger one costs extra.
 */
export function calibrateUpkeep(w: WorldState): void {
  w.upkeepWage = w.ids.map((_, c) => {
    w.upkeepWage[c] = 1 / RICH_INCOME;
    const total = forceUpkeep(w, c).totalB;
    const budget = (w.milSpendPct[c] * w.gdpBillions[c]) / 1200;
    return total > budget * START_SHARE ? (w.upkeepWage[c] * budget * START_SHARE) / total : w.upkeepWage[c];
  });
}

/** Wages and prices of the army follow the income of the nation. */
export const upkeepPriceLevel = (w: WorldState, c: number): number =>
  Math.min(MAX_PRICE, incomePerPerson(w, c) * (w.upkeepWage[c] ?? 1 / RICH_INCOME));

export function forceUpkeep(w: WorldState, c: number): Omit<ForceUpkeep, 'budgetB' | 'extraB'> {
  const price = upkeepPriceLevel(w, c);
  let battalions = 0;
  for (const d of w.divisions[c] ?? []) if (!d.isMercenary) battalions += d.stats.totalBattalions;
  const atSea = getDeployedFleetShips(w, c);
  const cost = (all: number, serving: number, rate: number) => (serving + Math.max(0, all - serving) * STORED_SHARE) * rate * price;
  const aircraft = getEquipmentCount(w, c, 'fighters') + getEquipmentCount(w, c, 'casBombers');
  const divisionsB = battalions * UPKEEP_RATES.battalion * price;
  const shipsB =
    cost(getEquipmentCount(w, c, 'warships'), atSea.warships, UPKEEP_RATES.warship) +
    cost(getEquipmentCount(w, c, 'transportShips'), atSea.transportShips, UPKEEP_RATES.transportShip);
  const aircraftB = cost(aircraft, Math.min(aircraft, getAirbaseCapacity(w, c)), UPKEEP_RATES.aircraft);
  return { divisionsB: r3(divisionsB), shipsB: r3(shipsB), aircraftB: r3(aircraftB), totalB: r3(divisionsB + shipsB + aircraftB) };
}
