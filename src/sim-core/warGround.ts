/** What the ground says about a war: who touches whom, who holds what, and who may not lose. */
import { getZoneTiles } from '../data/tiles';
import { getBorderTiles, getCountryStrategicZones, getNationZones, getStrategicZoneById, getTileOwner, getZoneOwner } from './theater';
import { expeditionDivisions } from './seaTransport';
import type { War, WorldState } from './types';
import { clamp, isAdjacent } from './util';

/** Share of a nation's zones it has to lose before it surrenders, with and without its capital. */
export const CAPITULATION_SHARE_WITH_CAPITAL = 0.65;
export const CAPITULATION_SHARE = 0.75;

/** Zones of `nation` held by `holder`, counted by the share of each zone's tiles it holds. */
export function occupiedShare(w: WorldState, nation: number, holder: number): number {
  let sum = 0;
  for (const zone of getNationZones(w, nation)) {
    const tiles = getZoneTiles(zone.id);
    if (tiles.length === 0) sum += getZoneOwner(w, zone.id) === holder ? 1 : 0;
    else sum += tiles.filter((t) => getTileOwner(w, t.id) === holder).length / tiles.length;
  }
  return sum;
}

/** Can the armies of the two meet at all, by land or over a sea link? */
export function haveContact(w: WorldState, a: number, d: number): boolean {
  if (isAdjacent(w, a, d) || getBorderTiles(w, a, d).length > 0) return true;
  return getNationZones(w, a).some((z) =>
    z.seaLinks.some((l) => getStrategicZoneById(l.targetZoneId) && getZoneOwner(w, l.targetZoneId) === d),
  );
}

/** Only two AI nations that cannot reach each other fight by the abstract front value. */
export function usesHiddenFront(w: WorldState, war: War): boolean {
  if (war.attacker === w.player || war.defender === w.player) return false;
  if (haveContact(w, war.attacker, war.defender)) return false;
  // Troops brought over the sea settle it on the ground as well.
  return expeditionDivisions(w, war.attacker, war.defender).length === 0 && expeditionDivisions(w, war.defender, war.attacker).length === 0;
}

function lossPct(w: WorldState, nation: number, holder: number): number {
  const zones = getNationZones(w, nation).length;
  if (zones === 0) return 0;
  const need = holdsCapital(w, holder, nation) ? CAPITULATION_SHARE_WITH_CAPITAL : CAPITULATION_SHARE;
  return Math.min(100, (occupiedShare(w, nation, holder) / zones / need) * 100);
}

/** -100 to 100: how much closer the defender is to surrender than the attacker, by land alone. */
export function groundFront(w: WorldState, war: War): number {
  const { attacker: a, defender: d } = war;
  return clamp(Math.round((lossPct(w, d, a) - lossPct(w, a, d)) * 10) / 10, -100, 100);
}

export function holdsCapital(w: WorldState, holder: number, nation: number): boolean {
  const capital = getCountryStrategicZones(nation)[0];
  return capital !== undefined && getZoneOwner(w, capital.id) === holder;
}

/** Who stands on the enemy's capital, or took more land than it lost, never loses the war. */
export function mayNotLose(w: WorldState, c: number, enemy: number): boolean {
  if (holdsCapital(w, c, enemy)) return true;
  let taken = 0;
  for (const war of w.wars) {
    if (war.attacker === c) taken += occupiedShare(w, war.defender, c);
    else if (war.defender === c) taken += occupiedShare(w, war.attacker, c);
  }
  if (taken === 0) return false;
  const own = getNationZones(w, c);
  return taken > own.length - occupiedShare(w, c, c);
}
