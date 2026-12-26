/**
 * What a war uses up besides the battles (N3.1): tanks and guns worn out or hit along the front,
 * aircraft lost over it, ships at sea. Each week a share of everything the nation has in the field and
 * in its stores goes, more against a strong enemy than against a weak one. New weapons reach the
 * divisions at the front before the stores.
 */
import { getTile } from '../data/tiles';
import { projectionScore } from './util';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT, type BattleLosses, type DivisionUnit, type EquipmentType, type War, type WorldState } from './types';
import { reinforceFromProduction } from './divisions';
import { divisionTileId, getTileOwner } from './theater';
import { clamp, findWar, isAdjacent } from './util';
import { getDeployedFleetShips } from './naval';

/** Percent lost in a week of full war against an equal. */
export const WEEKLY_WEAR: Partial<Record<EquipmentType, number>> = {
  armor: 1.5,
  artillery: 0.9,
  supportGear: 0.6,
  infantryGear: 0.4,
  antiTank: 0.8,
  antiAir: 0.6,
  fighters: 4.5,
  multirole: 4.5,
  casBombers: 4.5,
  attackHeli: 2.4,
  transportHeli: 1.2,
  transportPlanes: 0.8,
};
/** Ships in a fleet that shares a sea with an enemy fleet. */
export const SHIP_WEAR_PER_WEEK = 2;
/** A much weaker enemy still costs something, a stronger one no more than this. */
const LEAST_PRESSURE = 0.08;
const MOST_PRESSURE = 1.4;
/** Without a common border only what flies and sails is worn, and less of it. */
const DISTANT = 0.35;
const AIR: ReadonlySet<EquipmentType> = new Set<EquipmentType>(['fighters', 'multirole', 'casBombers']);

const at = (c: number, t: EquipmentType) => c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[t];

/** Strength of what fights on land and in the air, for comparing two enemies. */
function weight(w: WorldState, c: number, t: EquipmentType): number {
  if (AIR.has(t)) return w.equipmentStockpile[at(c, 'fighters')] + w.equipmentStockpile[at(c, 'multirole')] + w.equipmentStockpile[at(c, 'casBombers')];
  let men = 0;
  for (const d of w.divisions[c]) men += (d.strength / 100) * d.stats.totalBattalions;
  return men;
}

export function emptyLosses(): BattleLosses {
  return { men: 0, infantryGear: 0, armor: 0, artillery: 0, supportGear: 0 };
}

function take(w: WorldState, war: War, c: number, t: EquipmentType, amount: number): void {
  const i = at(c, t);
  const lost = Math.min(w.equipmentStockpile[i], Math.round(amount * 10) / 10);
  if (lost <= 0) return;
  w.equipmentStockpile[i] = Math.round((w.equipmentStockpile[i] - lost) * 10) / 10;
  war.casualties ??= {};
  const tally = (war.casualties[c] ??= emptyLosses());
  if (t === 'armor' || t === 'artillery' || t === 'supportGear' || t === 'infantryGear') tally[t] = Math.round((tally[t] + lost) * 10) / 10;
  else if (t === 'warships' || t === 'transportShips') tally.ships = Math.round(((tally.ships ?? 0) + lost) * 10) / 10;
  else if (t !== 'antiTank' && t !== 'antiAir') tally.aircraft = Math.round(((tally.aircraft ?? 0) + lost) * 10) / 10;
}

/** Weapons of a type in the hands of the divisions; the stores replace what is lost there. */
function inField(w: WorldState, c: number, t: EquipmentType): number {
  if (t !== 'armor' && t !== 'artillery' && t !== 'supportGear' && t !== 'infantryGear') return 0;
  let sum = 0;
  for (const d of w.divisions[c]) if (!d.isMercenary) sum += (d.stats.equipmentCost[t] * d.strength) / 100;
  return sum;
}

function wearSide(w: WorldState, war: War, c: number, enemy: number): void {
  const contact = isAdjacent(w, c, enemy) || w.divisions[c].some((d) => getTileOwner(w, divisionTileId(d)) === enemy) || w.divisions[enemy].some((d) => getTileOwner(w, divisionTileId(d)) === c);
  if (!contact && Math.max(projectionScore(w, c), projectionScore(w, enemy)) < 0.3) return;
  for (const [type, pct] of Object.entries(WEEKLY_WEAR) as [EquipmentType, number][]) {
    if (!contact && !AIR.has(type)) continue;
    const pressure = clamp(weight(w, enemy, type) / Math.max(1, weight(w, c, type)), LEAST_PRESSURE, MOST_PRESSURE);
    const share = (pct / 100) * pressure * war.intensity * (contact ? 1 : DISTANT);
    take(w, war, c, type, (w.equipmentStockpile[at(c, type)] + inField(w, c, type)) * share);
  }
}

function wearShips(w: WorldState, war: War, c: number, enemy: number): void {
  for (const f of w.fleets) {
    if (f.countryIndex !== c || f.warships <= 0) continue;
    const against = w.fleets.reduce((sum, o) => sum + (o.countryIndex === enemy && o.seaZoneId === f.seaZoneId ? o.warships : 0), 0);
    if (against <= 0) continue;
    const pressure = clamp(against / f.warships, LEAST_PRESSURE, MOST_PRESSURE);
    take(w, war, c, 'warships', (f.warships * SHIP_WEAR_PER_WEEK * pressure * war.intensity) / 100);
    take(w, war, c, 'transportShips', (f.transportShips * SHIP_WEAR_PER_WEEK * pressure * war.intensity) / 200);
  }
  // A fleet never counts more ships than the nation still has.
  for (const type of ['warships', 'transportShips'] as const) {
    let over = getDeployedFleetShips(w, c)[type] - Math.floor(w.equipmentStockpile[at(c, type)]);
    for (const f of w.fleets) {
      if (over <= 0) break;
      if (f.countryIndex !== c) continue;
      const cut = Math.min(f[type], over);
      f[type] -= cut;
      over -= cut;
    }
  }
}

/** Divisions that touch the enemy: the first to get what the factories made. */
function atFront(w: WorldState, c: number, d: DivisionUnit): boolean {
  const tile = divisionTileId(d);
  if (getTileOwner(w, tile) !== c) return true;
  return (getTile(tile)?.neighbors ?? []).some((n) => findWar(w, c, getTileOwner(w, n)) !== undefined);
}

export function weeklyWarAttritionTick(w: WorldState): void {
  if (w.wars.length === 0) return;
  const sides = new Set<number>();
  for (const war of w.wars) {
    wearSide(w, war, war.attacker, war.defender);
    wearSide(w, war, war.defender, war.attacker);
    wearShips(w, war, war.attacker, war.defender);
    wearShips(w, war, war.defender, war.attacker);
    sides.add(war.attacker).add(war.defender);
  }
  w.fleets = w.fleets.filter((f) => f.warships > 0 || f.transportShips > 0);
  for (const c of [...sides].sort((a, b) => a - b)) {
    const weak = w.divisions[c].filter((d) => d.strength < 100 && !d.isMercenary && !d.encircledDays && atFront(w, c, d));
    if (weak.length > 0) reinforceFromProduction(w, c, weak.sort((a, b) => a.strength - b.strength || a.id - b.id));
  }
}
