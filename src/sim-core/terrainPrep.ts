/**
 * Terrain training and terrain equipment (P4.9b). A division trains for one terrain, paying Army
 * experience and time, and may carry one kit drawn from the national stock.
 */
import { getBuildingCount } from './construction';
import { spendTreasuryOrDebt, creditBlockReason } from './economy';
import type { DivisionUnit, WorldState } from './types';
import { clamp } from './util';

export const TERRAIN_FOCUSES = ['desert', 'mountain', 'river'] as const;
export type TerrainFocus = (typeof TERRAIN_FOCUSES)[number];

/** The kit that goes with each terrain (river: amphibious equipment), in storage order. */
export const KIT_INDEX: Record<TerrainFocus, number> = { desert: 0, mountain: 1, river: 2 };

export const TRAINING_XP_COST = 20;
export const TRAINING_DAYS = 60;
export const ARMY_XP_START = 50;
export const ARMY_XP_MAX = 500;
/** Army experience from a day of fighting, and from a month of peacetime drill. */
export const ARMY_XP_PER_BATTLE_DAY = 0.5;
export const ARMY_XP_PER_MONTH = 2;
/** Kit sets one battalion needs, their price, and what a military factory makes in a week. */
export const KIT_PER_BATTALION = 10;
export const KIT_PRICE_B = 0.004;
export const KIT_WEEKLY_PER_FACTORY = 0.5;
export const KIT_MAX_ORDER = 500;

export function kitStock(w: WorldState, c: number, terrain: TerrainFocus): number {
  return w.terrainKits[c * 3 + KIT_INDEX[terrain]];
}

export function addArmyXp(w: WorldState, c: number, xp: number): void {
  w.armyXp[c] = Math.min(ARMY_XP_MAX, w.armyXp[c] + xp);
}

type Result = { ok: true } | { ok: false; reasonAr: string };
const fail = (reasonAr: string): Result => ({ ok: false, reasonAr });
const find = (w: WorldState, c: number, id: number): DivisionUnit | undefined => w.divisions[c]?.find((d) => d.id === id);

export function startTerrainTraining(w: WorldState, c: number, divisionId: number, terrain: TerrainFocus): Result {
  const div = find(w, c, divisionId);
  if (!div) return fail('الفرقة غير موجودة');
  if (div.trainingTerrain) return fail('الفرقة في تدريب بالفعل');
  if (div.terrainTraining === terrain) return fail('الفرقة مدربة على هذه التضاريس');
  if (w.armyXp[c] < TRAINING_XP_COST) return fail(`خبرة الجيش لا تكفي (المطلوب ${TRAINING_XP_COST})`);
  w.armyXp[c] -= TRAINING_XP_COST;
  div.trainingTerrain = terrain;
  div.trainingDaysLeft = TRAINING_DAYS;
  return { ok: true };
}

/** Gives a division a kit, returning its old one to stock; `null` only returns it. */
export function assignTerrainKit(w: WorldState, c: number, divisionId: number, terrain: TerrainFocus | null): Result {
  const div = find(w, c, divisionId);
  if (!div) return fail('الفرقة غير موجودة');
  if ((div.terrainKit ?? null) === terrain) return { ok: true };
  const sets = div.stats.totalBattalions * KIT_PER_BATTALION;
  if (terrain && kitStock(w, c, terrain) < sets) return fail(`مخزون المعدات لا يكفي (المطلوب ${sets})`);
  if (div.terrainKit) w.terrainKits[c * 3 + KIT_INDEX[div.terrainKit]] += sets;
  if (terrain) {
    w.terrainKits[c * 3 + KIT_INDEX[terrain]] -= sets;
    div.terrainKit = terrain;
  } else {
    delete div.terrainKit;
  }
  return { ok: true };
}

export function purchaseTerrainKit(w: WorldState, c: number, terrain: TerrainFocus, amount: number): Result {
  if (c < 0 || c >= w.n) return fail('دولة غير صالحة');
  const sets = Math.round(clamp(amount, 1, KIT_MAX_ORDER));
  const costB = Math.round(sets * KIT_PRICE_B * 100) / 100;
  const debtPct = clamp((costB / Math.max(10, w.gdpBillions[c])) * 100, 0.1, 8);
  if (w.treasury[c] < costB && w.debtToGdp[c] + debtPct > 285) return fail('الخزينة لا تكفي');
  const blocked = creditBlockReason(w, c, costB);
  if (blocked) return fail(blocked);
  spendTreasuryOrDebt(w, c, costB, debtPct);
  w.terrainKits[c * 3 + KIT_INDEX[terrain]] += sets;
  return { ok: true };
}

/** Training counts down daily; kits and experience arrive weekly and monthly. */
export function dailyTerrainPrepTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    for (const div of w.divisions[c]) {
      if (!div.trainingTerrain) continue;
      div.trainingDaysLeft = (div.trainingDaysLeft ?? 1) - 1;
      if (div.trainingDaysLeft > 0) continue;
      div.terrainTraining = div.trainingTerrain;
      delete div.trainingTerrain;
      delete div.trainingDaysLeft;
    }
    if (w.day % 7 === 0) {
      const made = getBuildingCount(w, c, 'militaryFactory') * KIT_WEEKLY_PER_FACTORY;
      for (let k = 0; k < 3; k++) w.terrainKits[c * 3 + k] = Math.min(2000, w.terrainKits[c * 3 + k] + made);
    }
    if (w.day % 30 === 0) addArmyXp(w, c, ARMY_XP_PER_MONTH);
  }
}
