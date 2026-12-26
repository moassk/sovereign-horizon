/**
 * Fuel of the armed forces (N1.3). Tanks, vehicles, aircraft and ships burn oil from the national
 * stock every day: little at rest, more on the march, most in battle. It has nothing to do with
 * electricity. What the army burns is also part of the oil the nation needs, so it is bought like
 * any other oil; a nation cut off from oil lives on its stock until that is gone.
 */
import { plantFuelPerMonth } from './plants';
import { emitEvent, getCause, isWorthLogging, setCause } from './causality';
import { CAUSE_SLOT, EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT, STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX, type DivisionStats, type DivisionUnit, type EquipmentType, type FuelView, type WorldState } from './types';
import { getArmorShare } from './divisions';

/** Units of oil a month, at rest. */
export const FUEL_RATES = {
  tank: 0.0025,
  /** Trucks, tractors and engineer vehicles, counted from the support gear and the guns. */
  vehicle: 0.0008,
  /** Every division has some trucks. */
  division: 0.02,
  aircraft: 0.0006,
  warship: 0.012,
  transportShip: 0.004,
} as const;
export const MARCH_FUEL = 2.5;
export const BATTLE_FUEL = 5;
/** Aircraft on a mission and ships at sea, against those parked or in port. */
export const MISSION_FUEL = 6;
export const AT_SEA_FUEL = 4;

/** Oil of the stock that only the armed forces may touch: a shortage at home does not empty their tanks. */
export const ARMY_RESERVE = 30;
/** Oil every nation has at least in stock on the first day. */
export const STARTING_FUEL = 60;
/** What a dry tank costs an armored division: part of its speed and of its attack, by its share of armor. */
export const DRY_SPEED_LOSS = 0.5;
export const DRY_ATTACK_LOSS = 0.4;
const DAYS_PER_MONTH = 30;

const oilIndex = (c: number) => c * STRATEGIC_RESOURCE_COUNT + STRATEGIC_RESOURCE_INDEX.oil;

/** Oil a division burns in a month of rest. */
export function divisionFuelPerMonth(div: Pick<DivisionUnit, 'strength'> & { stats: Pick<DivisionStats, 'equipmentCost'> }): number {
  const e = div.stats.equipmentCost;
  return ((e.armor * FUEL_RATES.tank + (e.supportGear + e.artillery) * FUEL_RATES.vehicle + FUEL_RATES.division) * div.strength) / 100;
}

/** Ids of the divisions fighting today. */
export function divisionsInBattle(w: WorldState): Set<number> {
  const ids = new Set<number>();
  for (const b of w.activeBattles) for (const id of [...b.attackerDivisionIds, ...b.defenderDivisionIds]) ids.add(id);
  return ids;
}

export interface FuelUse {
  divisions: number;
  aircraft: number;
  ships: number;
  total: number;
}

/** What is away from home and burns more: collected once for all nations. */
interface Abroad {
  inBattle: ReadonlySet<number>;
  flying: Float64Array;
  warships: Float64Array;
  transportShips: Float64Array;
}

export function collectAbroad(w: WorldState): Abroad {
  const flying = new Float64Array(w.n);
  const warships = new Float64Array(w.n);
  const transportShips = new Float64Array(w.n);
  for (const a of w.airAssignments ?? []) flying[a.countryIndex] += a.fighters + a.casBombers;
  for (const f of w.fleets ?? []) {
    warships[f.countryIndex] += f.warships;
    transportShips[f.countryIndex] += f.transportShips;
  }
  return { inBattle: divisionsInBattle(w), flying, warships, transportShips };
}

/** Oil the armed forces of a nation burn in a month at the pace of today. */
export function armyFuelPerMonth(w: WorldState, c: number, abroad: Abroad = collectAbroad(w)): FuelUse {
  let divisions = 0;
  for (const d of w.divisions?.[c] ?? []) {
    divisions += divisionFuelPerMonth(d) * (abroad.inBattle.has(d.id) ? BATTLE_FUEL : d.targetZoneId ? MARCH_FUEL : 1);
  }
  const stock = (type: EquipmentType) => w.equipmentStockpile[c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[type]];
  const flying = abroad.flying[c];
  const planes = stock('fighters') + stock('multirole') + stock('casBombers') + stock('transportPlanes');
  const aircraft = (Math.max(planes, flying) + flying * (MISSION_FUEL - 1)) * FUEL_RATES.aircraft;
  const ships =
    (Math.max(stock('warships'), abroad.warships[c]) + abroad.warships[c] * (AT_SEA_FUEL - 1)) * FUEL_RATES.warship +
    (Math.max(stock('transportShips'), abroad.transportShips[c]) + abroad.transportShips[c] * (AT_SEA_FUEL - 1)) * FUEL_RATES.transportShip;
  return { divisions, aircraft, ships, total: divisions + aircraft + ships };
}

/** No oil left for the army. */
export const isOutOfFuel = (w: WorldState, c: number): boolean => w.resourceStockpile[oilIndex(c)] <= 0;

/** 1, or less for a division with tanks whose nation has run dry. */
export const dryMultiplier = (w: WorldState, c: number, stats: DivisionStats, loss: number): number =>
  isOutOfFuel(w, c) ? 1 - loss * getArmorShare(stats) : 1;

/** Each day the armed forces take their fuel out of the stock. */
export function dailyFuelTick(w: WorldState): void {
  const abroad = collectAbroad(w);
  for (let c = 0; c < w.n; c++) {
    const i = oilIndex(c);
    const before = w.resourceStockpile[i];
    if (before <= 0) continue;
    const left = before - (armyFuelPerMonth(w, c, abroad).total + plantFuelPerMonth(w, c)) / DAYS_PER_MONTH;
    w.resourceStockpile[i] = left > 0 ? Math.round(left * 10_000) / 10_000 : 0;
    if (left <= 0 && w.divisions[c].length > 0 && isWorthLogging(w, c)) {
      const id = emitEvent(w, 'fuel_depleted', c, -1, [getCause(w, c, CAUSE_SLOT.war)], 0, 'نفد وقود الجيش');
      setCause(w, c, CAUSE_SLOT.war, id);
    }
  }
}

/**
 * What the month adds to the oil stock. The army and the gas plants, which burn from the stock, are served first: its share of the oil at hand goes
 * back into the stock it burns from. Of what is left over a quarter is stored; what is missing is
 * taken from the stock down to the reserve of the army.
 */
export function monthlyOilStockChange(w: WorldState, c: number): number {
  const i = oilIndex(c);
  const army = armyFuelPerMonth(w, c).total + plantFuelPerMonth(w, c);
  const supply = Math.max(0, w.resourceNet[i] + w.resourceCons[i]);
  const forArmy = Math.min(army, supply);
  const rest = supply - forArmy - Math.max(0, w.resourceCons[i] - army);
  if (rest >= 0) return forArmy + rest * 0.25;
  return forArmy - Math.min(-rest * 0.25, Math.max(0, w.resourceStockpile[i] - ARMY_RESERVE));
}

export function buildFuelView(w: WorldState, c: number, capacity: number): FuelView {
  const use = armyFuelPerMonth(w, c);
  const i = oilIndex(c);
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const supply = Math.max(0, w.resourceNet[i] + w.resourceCons[i]);
  const drain = use.total - Math.min(use.total, supply);
  const out = isOutOfFuel(w, c);
  return {
    stock: r2(w.resourceStockpile[i]),
    capacity,
    armyPerMonth: r2(use.total),
    divisions: r2(use.divisions),
    aircraft: r2(use.aircraft),
    ships: r2(use.ships),
    monthsLeft: drain > 0.005 ? r2(w.resourceStockpile[i] / drain) : null,
    outOfFuel: out,
    textAr: out
      ? `نفد الوقود: الفرق المدرعة أبطأ حتى ${DRY_SPEED_LOSS * 100}% وهجومها أضعف حتى ${DRY_ATTACK_LOSS * 100}%.`
      : drain > 0.005
        ? 'الجيش يحرق من المخزون أكثر مما يصل. اشترِ نفطًا أو أوقف الحركة.'
        : 'النفط الواصل يغطي وقود الجيش.',
  };
}
