/** What finished research is worth: the systems read their numbers here. */
import { RESEARCH_ITEMS, UNLOCKED_BY, type ResearchEffectKey } from '../data/research';
import { BATTALION_DEFS } from './divisions';
import type { BuildingType, DivisionStats, SupportCompanyType, WorldState } from './types';

const byKey = new Map<string, { id: string; value: number }[]>();
for (const item of RESEARCH_ITEMS) {
  for (const [key, value] of Object.entries(item.effects)) {
    byKey.set(key, [...(byKey.get(key) ?? []), { id: item.id, value }]);
  }
}

/** These keys are steps of a generation: each multiplies what the one before gave. */
const GENERATION_KEYS: ReadonlySet<string> = new Set<ResearchEffectKey>(['smallArms', 'vehicles', 'tankPower', 'artilleryPower', 'supportPower']);

/** Values worked out once for each list of finished items; the list only grows, so its length tells when it changed. */
const known = new WeakMap<readonly string[], { length: number; values: Map<string, number> }>();

/** Sum of an effect over what the nation has finished; percent for most keys. */
export function researchValue(w: WorldState, c: number, key: ResearchEffectKey): number {
  const done = w.research?.[c]?.done;
  if (!done || done.length === 0) return 0;
  let memo = known.get(done);
  if (!memo || memo.length !== done.length) known.set(done, (memo = { length: done.length, values: new Map() }));
  let value = memo.values.get(key);
  if (value === undefined) {
    const mine = (byKey.get(key) ?? []).filter((e) => done.includes(e.id));
    value = GENERATION_KEYS.has(key) ? (mine.reduce((m, e) => m * (1 + e.value / 100), 1) - 1) * 100 : mine.reduce((sum, e) => sum + e.value, 0);
    memo.values.set(key, value);
  }
  return value;
}

/** Why a building or a support company cannot be ordered yet; null when nothing stands in the way. */
export function lockedByResearch(w: WorldState, c: number, thing: BuildingType | SupportCompanyType): string | null {
  const item = UNLOCKED_BY.get(thing);
  return !item || w.research[c].done.includes(item.id) ? null : `يحتاج بحث: ${item.nameAr}`;
}

/** 1 plus the effect as a share. */
export const researchMul = (w: WorldState, c: number, key: ResearchEffectKey): number => 1 + researchValue(w, c, key) / 100;

/** 0..1: the part of a stat of a division that comes from its armor or artillery battalions. */
function shareFrom(stats: DivisionStats, type: 'armor' | 'artillery', stat: 'softAttack' | 'hardAttack' | 'defense'): number {
  const def = BATTALION_DEFS[type];
  const battalions = stats.equipmentCost[type] / def.equipment[type];
  return Math.min(1, (battalions * def[stat]) / Math.max(1, stats[stat]));
}

/** What the generations and the single improvements of a nation are worth to each arm. */
interface Gear {
  infantryAttack: number;
  infantryAntiArmor: number;
  infantryDefense: number;
  guns: number;
  tankAttack: number;
  tankDefense: number;
  /** Added for each support company of a division. */
  perCompany: number;
}

/** What a support company gives a division on average, before research makes it stronger. */
const COMPANY_SHARE = 0.07;
const GEAR_OF_COMPANY = 22;
const MAX_COMPANIES = 4;

function gearOf(w: WorldState, c: number): Gear {
  const arms = researchMul(w, c, 'smallArms');
  const vehicles = researchMul(w, c, 'vehicles');
  const old = w.customTankStats[c] ? 0 : researchValue(w, c, 'oldTanks') / 100;
  const tanks = researchMul(w, c, 'tankPower');
  return {
    infantryAttack: arms,
    infantryAntiArmor: vehicles,
    infantryDefense: (arms + vehicles) / 2,
    guns: researchMul(w, c, 'artilleryPower') * researchMul(w, c, 'artilleryAttack'),
    tankAttack: tanks * (1 + old + researchValue(w, c, 'tankAttack') / 100),
    tankDefense: tanks * (1 + old + researchValue(w, c, 'tankDefense') / 100),
    perCompany: (COMPANY_SHARE * researchValue(w, c, 'supportPower')) / 100,
  };
}

/** Soft attack, hard attack and defense of a division with the weapons its nation has researched. */
export function researchedStats(w: WorldState, c: number, stats: DivisionStats): Pick<DivisionStats, 'softAttack' | 'hardAttack' | 'defense'> {
  return withGear(gearOf(w, c), stats);
}

/** The same for every division of a nation, for callers that add up a whole army. */
export function armyStats(w: WorldState, c: number): (stats: DivisionStats) => Pick<DivisionStats, 'softAttack' | 'hardAttack' | 'defense'> {
  const gear = gearOf(w, c);
  return (stats) => withGear(gear, stats);
}

function withGear(g: Gear, stats: DivisionStats): Pick<DivisionStats, 'softAttack' | 'hardAttack' | 'defense'> {
  const support = 1 + g.perCompany * Math.min(MAX_COMPANIES, stats.equipmentCost.supportGear / GEAR_OF_COMPANY);
  const mix = (stat: 'softAttack' | 'hardAttack' | 'defense', infantry: number, armor: number, guns: number): number => {
    const a = shareFrom(stats, 'armor', stat);
    const g2 = Math.min(1 - a, shareFrom(stats, 'artillery', stat));
    return stats[stat] * (infantry * (1 - a - g2) + armor * a + guns * g2) * support;
  };
  return {
    softAttack: mix('softAttack', g.infantryAttack, g.tankAttack, g.guns),
    hardAttack: mix('hardAttack', g.infantryAntiArmor, g.tankAttack, g.guns),
    defense: mix('defense', g.infantryDefense, g.tankDefense, g.guns),
  };
}

/** Everything still locked for a nation, with the reason. */
export function listNotResearched(w: WorldState, c: number): Partial<Record<BuildingType | SupportCompanyType, string>> {
  const out: Partial<Record<BuildingType | SupportCompanyType, string>> = {};
  for (const thing of UNLOCKED_BY.keys() as IterableIterator<BuildingType | SupportCompanyType>) {
    const why = lockedByResearch(w, c, thing);
    if (why) out[thing] = why;
  }
  return out;
}

/** Share of the multirole fighters counted for each of the two missions; without the research they only fly air combat. */
export function multiroleShares(w: WorldState, c: number): { fighters: number; cas: number } {
  const both = researchValue(w, c, 'multiroleShare') / 100;
  return both > 0 ? { fighters: both, cas: both } : { fighters: 1, cas: 0 };
}
