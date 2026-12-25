/** What finished research is worth: the systems read their numbers here. */
import { RESEARCH_ITEMS, type ResearchEffectKey } from '../data/research';
import { BATTALION_DEFS } from './divisions';
import type { DivisionStats, WorldState } from './types';

const byKey = new Map<string, { id: string; value: number }[]>();
for (const item of RESEARCH_ITEMS) {
  for (const [key, value] of Object.entries(item.effects)) {
    byKey.set(key, [...(byKey.get(key) ?? []), { id: item.id, value }]);
  }
}

/** Sum of an effect over what the nation has finished; percent for most keys. */
export function researchValue(w: WorldState, c: number, key: ResearchEffectKey): number {
  const done = w.research?.[c]?.done;
  if (!done || done.length === 0) return 0;
  let sum = 0;
  for (const { id, value } of byKey.get(key) ?? []) if (done.includes(id)) sum += value;
  return sum;
}

/** 1 plus the effect as a share. */
export const researchMul = (w: WorldState, c: number, key: ResearchEffectKey): number => 1 + researchValue(w, c, key) / 100;

/** 0..1: the part of a stat of a division that comes from its armor or artillery battalions. */
function shareFrom(stats: DivisionStats, type: 'armor' | 'artillery', stat: 'softAttack' | 'hardAttack' | 'defense'): number {
  const def = BATTALION_DEFS[type];
  const battalions = stats.equipmentCost[type] / def.equipment[type];
  return Math.min(1, (battalions * def[stat]) / Math.max(1, stats[stat]));
}

/** Soft attack, hard attack and defense of a division after its nation's research on guns and tanks. */
export function researchedStats(w: WorldState, c: number, stats: DivisionStats): Pick<DivisionStats, 'softAttack' | 'hardAttack' | 'defense'> {
  const guns = researchValue(w, c, 'artilleryAttack') / 100;
  const old = w.customTankStats[c] ? 0 : researchValue(w, c, 'oldTanks') / 100;
  const tankAttack = old + researchValue(w, c, 'tankAttack') / 100;
  const tankDefense = old + researchValue(w, c, 'tankDefense') / 100;
  if (!guns && !tankAttack && !tankDefense) return stats;
  return {
    softAttack: stats.softAttack * (1 + guns * shareFrom(stats, 'artillery', 'softAttack') + tankAttack * shareFrom(stats, 'armor', 'softAttack')),
    hardAttack: stats.hardAttack * (1 + guns * shareFrom(stats, 'artillery', 'hardAttack') + tankAttack * shareFrom(stats, 'armor', 'hardAttack')),
    defense: stats.defense * (1 + tankDefense * shareFrom(stats, 'armor', 'defense')),
  };
}

/** Share of the multirole fighters counted for each of the two missions; without the research they only fly air combat. */
export function multiroleShares(w: WorldState, c: number): { fighters: number; cas: number } {
  const both = researchValue(w, c, 'multiroleShare') / 100;
  return both > 0 ? { fighters: both, cas: both } : { fighters: 1, cas: 0 };
}
