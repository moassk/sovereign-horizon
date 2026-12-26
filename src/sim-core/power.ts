/**
 * Electricity (N2.2). Plants make it, buildings use it. A shortage does nothing for 30 days, with a
 * warning; after that every building that uses electricity slows down by how much is missing, and in a
 * deep shortage only those first in the order of the government still work. It ends the day power is back.
 */
import { emitEvent, isWorthLogging } from './causality';
import { getCompanyBonuses } from './companies';
import { BUILDING_DEFS } from './construction';
import { buildPlantViews, gasStopPct, plantsMade } from './plants';
import { researchMul, researchValue } from './researchValues';
import { treeValue } from './systems/treeValues';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, BUILDING_TYPES, type BuildingType, type PowerView, type WorldState } from './types';

export const POWER_RULES = {
  /** What the smallest grid makes without a plant. */
  minimum: 4,
  graceDays: 30,
  /** From this share of the demand up the loss is `mild`, from the second one `heavy`, below it `deep`. */
  mildFrom: 0.8,
  heavyFrom: 0.6,
  mild: 0.8,
  heavy: 0.5,
  /** Buildings that still get power in a deep shortage: the grid keeps failing under them too. */
  deep: 0.8,
} as const;

/** Every building that draws power, in the order of BUILDING_TYPES. */
const powerUsers = (): readonly BuildingType[] => (usersMemo ??= BUILDING_TYPES.filter((t) => BUILDING_DEFS[t].powerDemand > 0));
/** Filled on first use: construction.ts and this file need each other. */
let usersMemo: readonly BuildingType[] | undefined;
/** Factories come first unless the government says otherwise; the others follow by age. */
const FIRST: readonly BuildingType[] = ['civilianFactory', 'militaryFactory'];

const standing = (w: WorldState, c: number, type: BuildingType): number => w.buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX[type]];

const useFactor = (w: WorldState, c: number): number => 1 - researchValue(w, c, 'powerUse') / 100;

export function powerDemand(w: WorldState, c: number): number {
  const base = c * BUILDING_TYPE_COUNT;
  let demand = treeValue(w, c, 'powerDemand');
  for (const t of powerUsers()) demand += w.buildings[base + BUILDING_INDEX[t]] * BUILDING_DEFS[t].powerDemand;
  return demand * useFactor(w, c);
}

export function powerSupply(w: WorldState, c: number): number {
  const made = Math.max(POWER_RULES.minimum, plantsMade(w, c)) * researchMul(w, c, 'power') + treeValue(w, c, 'power');
  const attacked = w.shadowOps?.some((op) => op.active && op.targetIndex === c && op.type === 'GRID_DISRUPTION') ?? false;
  if (!attacked) return made;
  return made * (1 - 0.35 * (1 - getCompanyBonuses(w, c).cyberResilience) * (1 - researchValue(w, c, 'gridDamage') / 100));
}

const isShort = (supply: number, demand: number): boolean => supply < demand - 1e-6;

/** The order in which buildings keep their power: what the player set, the factories, then the oldest. */
export function powerOrder(w: WorldState, c: number): BuildingType[] {
  const set = w.powerPriority[c] ?? [];
  return [...new Set([...set, ...FIRST, ...powerUsers()])];
}

/** 0..1: how well the buildings of a type work with the electricity of today. */
export function buildingPower(w: WorldState, c: number, type: BuildingType): number {
  if (w.powerShortDays[c] <= POWER_RULES.graceDays || BUILDING_DEFS[type].powerDemand === 0) return 1;
  const demand = powerDemand(w, c);
  const supply = powerSupply(w, c);
  if (!isShort(supply, demand)) return 1;
  const ratio = supply / demand;
  if (ratio >= POWER_RULES.mildFrom) return POWER_RULES.mild;
  if (ratio >= POWER_RULES.heavyFrom) return POWER_RULES.heavy;
  return POWER_RULES.deep * deepShare(w, c, type, supply);
}

/** Share of the buildings of a type that still get power in a deep shortage. */
function deepShare(w: WorldState, c: number, wanted: BuildingType, supply: number): number {
  const each = (t: BuildingType) => BUILDING_DEFS[t].powerDemand * useFactor(w, c);
  let left = supply;
  const running = new Map<BuildingType, number>();
  const serve = (type: BuildingType, count: number) => {
    const on = Math.min(count, left / each(type));
    left = Math.max(0, left - on * each(type));
    running.set(type, (running.get(type) ?? 0) + on);
  };
  const young = w.builtSince2000[c].map((i) => BUILDING_TYPES[i]);
  const first = [...new Set([...(w.powerPriority[c] ?? []), ...FIRST])];
  for (const type of first) serve(type, standing(w, c, type));
  // The rest by age: what stood in 2000, then the newer ones in the order they were built.
  const rest = powerUsers().filter((t) => !first.includes(t));
  for (const type of rest) serve(type, Math.max(0, standing(w, c, type) - young.filter((t) => t === type).length));
  const served = new Map<BuildingType, number>();
  for (const type of young) {
    if (first.includes(type)) continue;
    const taken = served.get(type) ?? 0;
    if (taken >= standing(w, c, type)) continue;
    served.set(type, taken + 1);
    serve(type, 1);
  }
  const count = standing(w, c, wanted);
  return count > 0 ? (running.get(wanted) ?? 0) / count : 1;
}

/** One number for the whole grid: the average of the buildings, weighted by what each uses. */
export function getPowerEfficiency(w: WorldState, c: number): number {
  if (!w.buildings || c < 0 || c >= w.n || w.powerShortDays[c] <= POWER_RULES.graceDays) return 1;
  let use = 0;
  let working = 0;
  for (const type of powerUsers()) {
    const weight = standing(w, c, type) * BUILDING_DEFS[type].powerDemand;
    use += weight;
    working += weight * buildingPower(w, c, type);
  }
  return use > 0 ? Math.round((working / use) * 100) / 100 : 1;
}

/** Counts the days without enough electricity and tells the nation what is coming. */
export function dailyPowerTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const before = w.powerShortDays[c];
    // The others are looked at once a week while they have enough: their grids change slowly.
    if (before === 0 && c !== w.player && w.day % 7 !== c % 7) continue;
    const short = isShort(powerSupply(w, c), powerDemand(w, c));
    w.powerShortDays[c] = short ? before + 1 : 0;
    if (!isWorthLogging(w, c)) continue;
    if (short && before === 0) emitEvent(w, 'power_shortage', c, -1, [], POWER_RULES.graceDays, `نقص الكهرباء: ${POWER_RULES.graceDays} يومًا قبل أن تتأثر المنشآت`);
    else if (short && before === POWER_RULES.graceDays) emitEvent(w, 'power_shortage', c, -1, [], 0, 'نقص الكهرباء يبطئ المنشآت');
    else if (!short && before > POWER_RULES.graceDays) emitEvent(w, 'power_shortage', c, -1, [], 0, 'عادت الكهرباء كاملة');
  }
}

export function setPowerPriority(w: WorldState, c: number, order: readonly BuildingType[]): { ok: true } | { ok: false; reasonAr: string } {
  if (!Array.isArray(order) || new Set(order).size !== order.length || order.some((t) => !powerUsers().includes(t))) {
    return { ok: false, reasonAr: 'ترتيب الأولوية غير صالح.' };
  }
  w.powerPriority[c] = [...order];
  return { ok: true };
}

const LEVEL_AR = {
  enough: 'الكهرباء كافية.',
  mild: 'نقص خفيف: المنشآت التي تستهلك الكهرباء تعمل بكفاءة 80%.',
  heavy: 'نقص كبير: المنشآت التي تستهلك الكهرباء تعمل بكفاءة 50%.',
  deep: 'نقص شديد: تعمل المنشآت ذات الأولوية فقط، بكفاءة 80%.',
} as const;

export function buildPowerView(w: WorldState, c: number): PowerView {
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const production = powerSupply(w, c);
  const consumption = powerDemand(w, c);
  const ratio = consumption > 0 ? production / consumption : 1;
  const short = isShort(production, consumption);
  const level = !short ? 'enough' : ratio >= POWER_RULES.mildFrom ? 'mild' : ratio >= POWER_RULES.heavyFrom ? 'heavy' : 'deep';
  const graceDaysLeft = short ? Math.max(0, POWER_RULES.graceDays - w.powerShortDays[c]) : null;
  return {
    production: r2(production),
    consumption: r2(consumption),
    surplus: r2(production - consumption),
    level,
    shortDays: w.powerShortDays[c],
    graceDaysLeft,
    textAr: graceDaysLeft ? `نقص في الكهرباء. باقٍ ${graceDaysLeft} يومًا قبل أن يبدأ الأثر. ${LEVEL_AR[level]}` : LEVEL_AR[level],
    users: powerUsers().filter((t) => standing(w, c, t) > 0).map((type) => ({
      type,
      count: standing(w, c, type),
      each: r2(BUILDING_DEFS[type].powerDemand * useFactor(w, c)),
      total: r2(standing(w, c, type) * BUILDING_DEFS[type].powerDemand * useFactor(w, c)),
      workingPct: Math.round(buildingPower(w, c, type) * 100),
    })),
    priority: powerOrder(w, c),
    plants: buildPlantViews(w, c),
    gasStopPct: gasStopPct(w, c),
  };
}
