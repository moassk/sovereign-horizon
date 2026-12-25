/**
 * The Weapon classes rule. Guns and helicopters work from the national stock: what matters is how
 * much there is for each division in the army.
 */
import { getArmorShare } from './divisions';
import { getEquipmentCount } from './equipment';
import { researchMul, researchValue } from './researchValues';
import type { EquipmentType, WorldState } from './types';

/** Pieces one division needs to be fully covered. */
export const PER_DIVISION: Partial<Record<EquipmentType, number>> = {
  antiTank: 100,
  antiAir: 40,
  attackHeli: 8,
  transportHeli: 8,
};

/** 0..1: how much of the army the stock of a weapon covers. */
export function weaponCover(w: WorldState, c: number, type: EquipmentType): number {
  const need = Math.max(1, w.divisions[c]?.length ?? 0) * (PER_DIVISION[type] ?? 1);
  return Math.min(1, getEquipmentCount(w, c, type) / need);
}

export const ATTACK_HELI_BONUS = 0.15;
export const ANTI_TANK_PENALTY = 0.25;
const MAX_ANTI_TANK = 0.6;
/** Long-range missiles hit the armor before contact: they count for more in these first days of a battle. */
const FIRST_STRIKE_DAYS = 3;

/**
 * Multiplier on a side's combat power: its attack helicopters and, when it is the one attacking,
 * the cost of driving its armor into the defender's anti-tank guns.
 */
export function weaponMultiplier(
  w: WorldState,
  own: number,
  enemy: number,
  ownDivisionIds: readonly number[],
  attacking: boolean,
  battleDays = FIRST_STRIKE_DAYS,
): number {
  const divs = w.divisions[own].filter((d) => ownDivisionIds.includes(d.id));
  const armor = divs.length === 0 ? 0 : divs.reduce((s, d) => s + getArmorShare(d.stats), 0) / divs.length;
  // Short-range defenses of the enemy weigh on the helicopters, less on those that work with drones.
  const heli =
    ATTACK_HELI_BONUS *
    weaponCover(w, own, 'attackHeli') *
    researchMul(w, own, 'heliSupport') *
    (1 - (researchValue(w, enemy, 'antiHeli') / 100) * weaponCover(w, enemy, 'antiAir') * (1 - researchValue(w, own, 'heliSurvival') / 100));
  const firstStrike = battleDays < FIRST_STRIKE_DAYS ? researchMul(w, enemy, 'firstStrike') : 1;
  const antiTank =
    ANTI_TANK_PENALTY * weaponCover(w, enemy, 'antiTank') * researchMul(w, enemy, 'antiTank') * firstStrike +
    (researchValue(w, enemy, 'heliAntiTank') / 100) * ANTI_TANK_PENALTY * weaponCover(w, enemy, 'attackHeli');
  const penalty = Math.min(MAX_ANTI_TANK, antiTank * (1 - researchValue(w, own, 'tankProtection') / 100));
  return (1 + heli) * (attacking ? 1 - penalty * armor : 1);
}

export const ANTI_SHIP_COST_B = 2;
/** Naval strength one missile-armed multirole fighter adds beside a fleet. */
export const ANTI_SHIP_POWER = 0.15;

export function upgradeAntiShip(w: WorldState, c: number): { ok: true } | { ok: false; reasonAr: string } {
  if (w.antiShipMissiles[c]) return { ok: false, reasonAr: 'المقاتلات مزودة بالصواريخ بالفعل' };
  if (getEquipmentCount(w, c, 'multirole') < 1) return { ok: false, reasonAr: 'لا توجد مقاتلات متعددة المهام' };
  if (w.treasury[c] < ANTI_SHIP_COST_B) return { ok: false, reasonAr: 'الخزينة لا تكفي' };
  w.treasury[c] -= ANTI_SHIP_COST_B;
  w.antiShipMissiles[c] = 1;
  return { ok: true };
}
