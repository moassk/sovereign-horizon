/**
 * Power plants of four kinds (N2.3). `buildings.powerPlant` stays the number of all of them; the ones
 * that are not regular are counted in `w.plants`. Gas plants burn oil from the stock each day and stop
 * when it falls below a level the government sets.
 */
import { civilianFactoryPriceB } from '../data/buildRules';
import { GAS_STOP_PCT, PLANT_DEFS, PLANT_KINDS, sunAt, windAt, type PlantKind } from '../data/powerPlants';
import { UNLOCKED_BY } from '../data/research';
import { getTile } from '../data/tiles';
import { getResourcePrice, getResourceStockpileCap } from './strategicResources';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX, type PlantView, type WorldState } from './types';

const oilIndex = (c: number) => c * STRATEGIC_RESOURCE_COUNT + STRATEGIC_RESOURCE_INDEX.oil;

export type PlantCounts = Record<PlantKind, number>;

/** How many of each kind stand. A lost plant is a regular one first. */
export function plantCounts(w: WorldState, c: number): PlantCounts {
  let left = w.buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX.powerPlant];
  const out: PlantCounts = { regular: 0, gas: 0, solar: 0, wind: 0 };
  for (const kind of ['gas', 'solar', 'wind'] as const) {
    out[kind] = Math.min(left, w.plants[c]?.[kind] ?? 0);
    left -= out[kind];
  }
  out.regular = left;
  return out;
}

const latitudes = new Map<string, number>();
function latitudeOf(countryId: string): number {
  let lat = latitudes.get(countryId);
  if (lat === undefined) latitudes.set(countryId, (lat = getTile(`${countryId}_capital`)?.center[1] ?? 35));
  return lat;
}

/** Units one plant of a kind makes in this country, before research. */
export function plantOutput(w: WorldState, c: number, kind: PlantKind): number {
  const lat = latitudeOf(w.ids[c]);
  const place = kind === 'solar' ? sunAt(lat) : kind === 'wind' ? windAt(lat) : 1;
  return Math.round(PLANT_DEFS[kind].output * place * 100) / 100;
}

export const gasStopPct = (w: WorldState, c: number): number => w.gasStopPct[c] ?? GAS_STOP_PCT;

/** Do the gas plants run today? */
export function gasRuns(w: WorldState, c: number): boolean {
  const stock = w.resourceStockpile[oilIndex(c)];
  return stock > 0 && stock >= (getResourceStockpileCap(w, c) * gasStopPct(w, c)) / 100;
}

/** Oil the gas plants burn in a month today. */
export function plantFuelPerMonth(w: WorldState, c: number): number {
  const gas = w.plants[c]?.gas ?? 0;
  return gas > 0 && gasRuns(w, c) ? plantCounts(w, c).gas * PLANT_DEFS.gas.fuel : 0;
}

export function plantsMade(w: WorldState, c: number): number {
  const counts = plantCounts(w, c);
  let made = counts.regular * PLANT_DEFS.regular.output;
  if (counts.gas > 0 && gasRuns(w, c)) made += counts.gas * plantOutput(w, c, 'gas');
  if (counts.solar > 0) made += counts.solar * plantOutput(w, c, 'solar');
  if (counts.wind > 0) made += counts.wind * plantOutput(w, c, 'wind');
  return made;
}

/** The price upkeep is counted from: a tiny economy keeps its plants with tiny wages. */
const upkeepBaseB = (w: WorldState, c: number): number => Math.min(civilianFactoryPriceB(w.gdpBillions[c]), w.gdpBillions[c] * 0.01);

/** Upkeep of all plants for a month, in USD billions. */
export function plantUpkeepB(w: WorldState, c: number): number {
  const counts = plantCounts(w, c);
  let share = 0;
  for (const kind of PLANT_KINDS) share += counts[kind] * PLANT_DEFS[kind].upkeepShare;
  return (share * upkeepBaseB(w, c)) / 12;
}

/** Why a kind cannot be built yet, or null. */
export function plantLockedAr(w: WorldState, c: number, kind: PlantKind): string | null {
  const item = UNLOCKED_BY.get(kind);
  return !item || w.research[c].done.includes(item.id) ? null : `يحتاج بحث: ${item.nameAr}`;
}

export const plantPriceB = (w: WorldState, c: number, kind: PlantKind): number =>
  Math.round(civilianFactoryPriceB(w.gdpBillions[c]) * PLANT_DEFS[kind].priceShare * 100) / 100;

/** What a unit of oil burned at home costs the nation: the market price, or what an exporter would get for one unit more. */
export function oilWorthB(w: WorldState, c: number): number {
  const spare = w.resourceNet[oilIndex(c)];
  const sold = w.resourceTrades.reduce((sum, t) => sum + (t.active && t.exporterIndex === c && t.resource === 'oil' ? t.amount : 0), 0);
  const price = getResourcePrice(w, 'oil');
  if (spare <= 0) return price;
  // The more a nation has to sell, the less the next unit brings (strategicResources.ts).
  return price * Math.pow(20 / (20 + sold + spare), 2);
}

/** Price, upkeep and fuel of ten years for one unit of electricity, in USD billions. */
export function plantCostOfTenYears(w: WorldState, c: number, kind: PlantKind): number {
  const def = PLANT_DEFS[kind];
  const total = plantPriceB(w, c, kind) + def.upkeepShare * upkeepBaseB(w, c) * 10 + def.fuel * oilWorthB(w, c) * 120;
  return total / plantOutput(w, c, kind);
}

/** The kind that suits a nation: the cheapest over ten years, the quickest when the lights are about to go out. */
export function bestPlant(w: WorldState, c: number, urgent: boolean, slotsFree: number): PlantKind {
  const net = w.resourceNet[oilIndex(c)];
  const usable = PLANT_KINDS.filter((k) => plantLockedAr(w, c, k) === null && (k !== 'gas' || (gasRuns(w, c) && net >= PLANT_DEFS.gas.fuel)));
  const score = (k: PlantKind) => {
    const daysPerUnit = PLANT_DEFS[k].days / plantOutput(w, c, k);
    // Few places left: a plant that makes little is a waste of one.
    const crowded = slotsFree < 6 ? 6 / plantOutput(w, c, k) : 1;
    return (urgent ? daysPerUnit : plantCostOfTenYears(w, c, k)) * crowded;
  };
  return usable.reduce((best, k) => (score(k) < score(best) ? k : best), 'regular' as PlantKind);
}

export function setGasStop(w: WorldState, c: number, pct: number): { ok: true } | { ok: false; reasonAr: string } {
  if (!Number.isInteger(pct) || pct < 0 || pct > 90) return { ok: false, reasonAr: 'النسبة من 0 إلى 90.' };
  w.gasStopPct[c] = pct;
  return { ok: true };
}

export function buildPlantViews(w: WorldState, c: number): PlantView[] {
  const counts = plantCounts(w, c);
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  return PLANT_KINDS.map((kind) => {
    const locked = plantLockedAr(w, c, kind);
    const running = kind !== 'gas' || gasRuns(w, c);
    return {
      kind,
      nameAr: PLANT_DEFS[kind].nameAr,
      descAr: PLANT_DEFS[kind].descAr,
      count: counts[kind],
      output: plantOutput(w, c, kind),
      made: running ? Math.round(counts[kind] * plantOutput(w, c, kind) * 100) / 100 : 0,
      days: PLANT_DEFS[kind].days,
      priceB: plantPriceB(w, c, kind),
      upkeepPerYearB: r3(PLANT_DEFS[kind].upkeepShare * upkeepBaseB(w, c)),
      fuelPerMonth: PLANT_DEFS[kind].fuel,
      costOfTenYearsB: r3(plantCostOfTenYears(w, c, kind)),
      running,
      ...(locked ? { reasonAr: locked } : {}),
    };
  });
}
