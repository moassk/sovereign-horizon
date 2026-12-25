/**
 * Sea transport over any distance: from a friendly port to a friendly or host's port, or a landing
 * on an enemy coast. It needs transport ships, a route no enemy fleet closes, and real days.
 */
import { mayCross } from './access';
import { getAirSuperiority } from './air';
import { emitEvent, getCause } from './causality';
import { getEquipmentCount } from './equipment';
import {
  canCrossSeaZone,
  fleetTileId,
  primarySeaZoneForCountry,
  SEA_ZONE_DEFS,
  TRANSPORT_SHIPS_PER_DIVISION,
} from './naval';
import { COUNTRIES } from '../data/countries';
import { findSeaPath, getSeaTile, getSeaTiles, getTile, getZoneTiles } from '../data/tiles';
import { divisionTileId, getStrategicZoneById, getStrategicZoneGraph, getTileOwner, getZoneOwner } from './theater';
import { CAUSE_SLOT, type DivisionUnit, type SeaZoneId, type StrategicZoneDef, type WorldState } from './types';
import { findWar, isAllied } from './util';

/** Days to load and unload, besides one day for each sea tile. */
export const SEA_LOADING_DAYS = 2;

/** Coasts that do not lie on their nation's home sea. */
const PORT_SEA: Readonly<Record<string, SeaZoneId>> = {
  USA_california: 'pacific', USA_pacific_nw: 'pacific', RUS_vladivostok: 'pacific', RUS_st_petersburg: 'atlantic',
  CHN_beijing: 'pacific', CHN_shanghai: 'pacific',
};

const portTiles = new Map<string, string>();

/** The sea tile a zone's port opens on. */
export function portSeaTile(zoneId: string): string {
  const known = portTiles.get(zoneId);
  if (known) return known;
  const zone = getStrategicZoneById(zoneId)!;
  const country = COUNTRIES[zone.countryIndex];
  let tile: string = PORT_SEA[zoneId] ?? primarySeaZoneForCountry(country.countryId, country.geoRegion);
  if (getZoneTiles(zoneId).some((t) => t.polygon)) {
    const far = (c: readonly [number, number]) => ((c[0] - zone.lng) * 0.87) ** 2 + (c[1] - zone.lat) ** 2;
    tile = getSeaTiles().reduce((best, t) => (far(t.center) < far(best.center) ? t : best)).id;
  }
  portTiles.set(zoneId, tile);
  return tile;
}

const routes = new Map<string, readonly string[]>();

/** Sea tiles between two shores, both ends included. The map is fixed, so each route is found once. */
export function seaRoute(fromZoneId: string, toZoneId: string): readonly string[] {
  const key = `${fromZoneId}>${toZoneId}`;
  let route = routes.get(key);
  if (!route) {
    const start = portSeaTile(fromZoneId);
    route = [start, ...findSeaPath(start, portSeaTile(toZoneId))];
    routes.set(key, route);
  }
  return route;
}

export const voyageDays = (fromZoneId: string, toZoneId: string): number =>
  SEA_LOADING_DAYS + seaRoute(fromZoneId, toZoneId).length;

const isCoast = (zone: StrategicZoneDef) => zone.hasPort || zone.terrain === 'coastal';

/** A few raiders close no sea to a great navy: the convoy gets an escort. Share of its warships needed. */
const BLOCKADE_SHARE = 0.1;

/** The first sea on the way that an enemy's fleet closes to `c`, or null. */
export function closedSea(w: WorldState, c: number, fromZoneId: string, toZoneId: string): SeaZoneId | null {
  const seas = new Set(seaRoute(fromZoneId, toZoneId).map((t) => getSeaTile(t)!.zoneId));
  const escort = getEquipmentCount(w, c, 'warships') * BLOCKADE_SHARE;
  for (const sea of seas) {
    let ours = 0;
    let theirs = 0;
    for (const f of w.fleets) {
      if (f.warships <= 0 || getSeaTile(fleetTileId(f))?.zoneId !== sea) continue;
      if (f.countryIndex === c || isAllied(w, c, f.countryIndex)) ours += f.warships;
      else if (findWar(w, c, f.countryIndex)) theirs += f.warships;
    }
    if (theirs > ours && theirs > escort && getAirSuperiority(w, c, sea) < 0.5) return sea;
  }
  return null;
}

/** Transport ships and how many are at sea with troops today. */
export function transportFleet(w: WorldState, c: number): { total: number; busy: number; free: number } {
  const total = Math.floor(getEquipmentCount(w, c, 'transportShips'));
  const busy = w.divisions[c].filter((d) => d.moveSeaZoneId !== null).length * TRANSPORT_SHIPS_PER_DIVISION;
  return { total, busy, free: Math.max(0, total - busy) };
}

export interface TransportCheck {
  ok: boolean;
  code: string;
  reasonAr?: string;
  kind?: 'port' | 'landing';
  days?: number;
}

const refuse = (code: string, reasonAr: string): TransportCheck => ({ ok: false, code, reasonAr });

/** May `count` divisions of `c` sail from one zone to the other today? */
export function checkTransport(w: WorldState, c: number, fromZoneId: string, toZoneId: string, count: number): TransportCheck {
  const from = getStrategicZoneById(fromZoneId);
  const to = getStrategicZoneById(toZoneId);
  if (!from || !to) return refuse('ZONE_NOT_FOUND', 'المنطقة غير موجودة.');
  if (from.id === to.id) return refuse('ALREADY_THERE', 'الفرقة في هذه المنطقة بالفعل.');
  if (!from.hasPort || !mayCross(w, c, getZoneOwner(w, from.id))) {
    return refuse('NOT_IN_PORT', `انقل الفرقة إلى ميناء أولًا: لا يوجد ميناء صديق في ${from.nameAr}.`);
  }
  const owner = getZoneOwner(w, to.id);
  const landing = findWar(w, c, owner) !== undefined;
  if (!landing && !mayCross(w, c, owner)) {
    return refuse('NO_ACCESS', `تحتاج إذن مرور من ${COUNTRIES[owner]?.nameAr ?? 'صاحب الأرض'} قبل إنزال قواتك فيها.`);
  }
  if (landing ? !isCoast(to) : !to.hasPort) {
    return refuse('NO_PORT', landing ? `لا يوجد ساحل للإنزال في ${to.nameAr}.` : `لا يوجد ميناء في ${to.nameAr}.`);
  }
  if (from.id !== to.id && portSeaTile(from.id) !== portSeaTile(to.id) && seaRoute(from.id, to.id).length < 2) {
    return refuse('NO_SEA_ROUTE', 'لا يوجد طريق بحري بين المنطقتين.');
  }
  const ships = transportFleet(w, c);
  const needed = count * TRANSPORT_SHIPS_PER_DIVISION;
  if (ships.free < needed) {
    return refuse('NO_TRANSPORT_SHIPS', `تحتاج ${needed} سفينة نقل، والمتاح ${ships.free}${ships.busy > 0 ? ` (${ships.busy} في البحر الآن)` : ''}.`);
  }
  const closed = closedSea(w, c, from.id, to.id);
  if (closed) return refuse('SEA_ROUTE_CLOSED', `أسطول العدو يغلق الطريق في ${SEA_ZONE_DEFS[closed].nameAr}. أرسل أسطولك إليه أولًا.`);
  if (landing) {
    const sea = getSeaTile(portSeaTile(to.id))!.zoneId;
    const control = canCrossSeaZone(w, c, sea, 0);
    if (!control.ok) {
      return refuse(control.code, `الإنزال في ${to.nameAr} يحتاج سيطرة بحرية أو جوية من 50% في ${SEA_ZONE_DEFS[sea].nameAr}.`);
    }
  }
  return { ok: true, code: 'OK', kind: landing ? 'landing' : 'port', days: voyageDays(from.id, to.id) };
}

/**
 * Could `count` divisions of `c` get at `enemy` over the sea, were they at war? Through a host's
 * port, or by a landing on a coast whose sea it controls.
 */
export function canReachBySea(w: WorldState, c: number, enemy: number, count: number): boolean {
  if (transportFleet(w, c).total < count * TRANSPORT_SHIPS_PER_DIVISION) return false;
  const portsOf = (h: number) => getStrategicZoneGraph().byCountry[h].filter((z) => z.hasPort && getZoneOwner(w, z.id) === h);
  const home = portsOf(c);
  const open = (toZoneId: string) => home.some((z) => closedSea(w, c, z.id, toZoneId) === null);
  if (hostsAgainst(w, c, enemy).some((h) => portsOf(h).some((z) => open(z.id)))) return true;
  return getStrategicZoneGraph().byCountry[enemy].some(
    (z) =>
      isCoast(z) && getZoneOwner(w, z.id) === enemy && open(z.id) &&
      canCrossSeaZone(w, c, getSeaTile(portSeaTile(z.id))!.zoneId, 0).ok,
  );
}

export interface SeaTransportView {
  /** Transport ships: all, at sea with troops now, and ready to load. Each division takes `perDivision`. */
  ships: { total: number; busy: number; free: number; perDivision: number };
  voyages: { divisionId: number; fromZoneId: string; toZoneId: string; daysLeft: number }[];
  /** Where a division in one of the player's ports may sail to, from the nearest such port. */
  destinations: { zoneId: string; fromZoneId: string; kind: 'port' | 'landing'; days: number; ok: boolean; reasonAr?: string }[];
}

export function buildSeaTransport(w: WorldState, c: number): SeaTransportView {
  const divisions = w.divisions[c] ?? [];
  const voyages = divisions
    .filter((d) => d.moveSeaZoneId !== null && d.targetZoneId !== null)
    .map((d) => ({
      divisionId: d.id,
      fromZoneId: d.zoneId,
      toZoneId: d.targetZoneId!,
      daysLeft: Math.max(1, Math.ceil(((100 - d.moveProgress) / 100) * voyageDays(d.zoneId, d.targetZoneId!))),
    }));
  const quays = [...new Set(divisions.filter((d) => d.moveSeaZoneId === null).map((d) => d.zoneId))].filter(
    (id) => getStrategicZoneById(id)?.hasPort && mayCross(w, c, getZoneOwner(w, id)),
  );
  const destinations: SeaTransportView['destinations'] = [];
  if (quays.length > 0) {
    for (const zone of getStrategicZoneGraph().zones) {
      const owner = getZoneOwner(w, zone.id);
      const landing = findWar(w, c, owner) !== undefined;
      if (landing ? !isCoast(zone) : !zone.hasPort || !mayCross(w, c, owner)) continue;
      const from = quays.filter((id) => id !== zone.id).sort((a, b) => voyageDays(a, zone.id) - voyageDays(b, zone.id))[0];
      if (!from) continue;
      const check = checkTransport(w, c, from, zone.id, 1);
      destinations.push({
        zoneId: zone.id,
        fromZoneId: from,
        kind: landing ? 'landing' : 'port',
        days: voyageDays(from, zone.id),
        ok: check.ok,
        ...(check.ok ? {} : { reasonAr: check.reasonAr }),
      });
    }
  }
  return { ships: { ...transportFleet(w, c), perDivision: TRANSPORT_SHIPS_PER_DIVISION }, voyages, destinations };
}

/** Puts a checked division on board. It stays on its quay in the books until the day it arrives. */
function embark(div: DivisionUnit, toZoneId: string): void {
  delete div.byRail;
  delete div.occupyZoneId;
  div.targetZoneId = toZoneId;
  div.path = [toZoneId];
  div.moveProgress = 0;
  div.moveSeaZoneId = getSeaTile(portSeaTile(toZoneId))!.zoneId;
}

/** All of the divisions sail, or none does and the reason is given. */
export function transportDivisions(w: WorldState, c: number, divisionIds: readonly number[], toZoneId: string): TransportCheck {
  const ids = new Set(divisionIds);
  const divisions = (w.divisions[c] ?? []).filter((d) => ids.has(d.id));
  if (divisions.length === 0 || divisions.length !== ids.size) return refuse('DIVISION_NOT_FOUND', 'الفرقة غير موجودة.');
  if (divisions.some((d) => d.moveSeaZoneId !== null)) return refuse('AT_SEA', 'إحدى الفرق في البحر الآن.');
  if (w.activeBattles.some((b) => [...b.attackerDivisionIds, ...b.defenderDivisionIds].some((id) => ids.has(id)))) {
    return refuse('IN_BATTLE', 'إحدى الفرق في معركة الآن.');
  }
  let check: TransportCheck | null = null;
  for (const zoneId of new Set(divisions.map((d) => d.zoneId))) {
    check = checkTransport(w, c, zoneId, toZoneId, divisions.length);
    if (!check.ok) return check;
  }
  for (const d of divisions) embark(d, toZoneId);
  emitEvent(w, 'division_deployed', c, getZoneOwner(w, toZoneId), [getCause(w, c, CAUSE_SLOT.war)], divisions.length, getStrategicZoneById(toZoneId)!.nameAr);
  return check!;
}

/** Supply over the sea halves when an enemy fleet closes the way from every home port. */
export function overseasSupplyFactor(w: WorldState, c: number, zoneId: string): number {
  if (!w.wars.some((war) => war.attacker === c || war.defender === c)) return 1;
  const homes = getStrategicZoneGraph().byCountry[c].filter((z) => z.hasPort && getZoneOwner(w, z.id) === c);
  if (homes.length === 0) return 0.5;
  return homes.some((z) => closedSea(w, c, z.id, zoneId) === null) ? 1 : 0.5;
}

/** Zones held by a nation whose ground `c` may use, with land contact to `enemy`. */
export function hostsAgainst(w: WorldState, c: number, enemy: number): number[] {
  return w.adjacency[enemy].filter((h) => h !== c && mayCross(w, c, h));
}

/** Tiles from which divisions of `c` could step onto ground held by `enemy`, on a host's land or its own. */
export function expeditionLine(w: WorldState, c: number, enemy: number): string[] {
  const out: string[] = [];
  for (const h of hostsAgainst(w, c, enemy)) {
    for (const zone of getStrategicZoneGraph().byCountry[h]) {
      if (getZoneOwner(w, zone.id) !== h) continue;
      for (const t of getZoneTiles(zone.id)) {
        if (getTileOwner(w, t.id) === h && t.neighbors.some((n) => getTileOwner(w, n) === enemy)) out.push(t.id);
      }
    }
  }
  return out;
}

/** Divisions of `c` that stand on, touch or are sailing to ground from which they meet `enemy`. */
export function expeditionDivisions(w: WorldState, c: number, enemy: number): DivisionUnit[] {
  if (w.adjacency[c].includes(enemy)) return [];
  const near = new Set([enemy, ...w.adjacency[enemy].filter((h) => h !== c)]);
  return (w.divisions[c] ?? []).filter((d) => {
    const post = d.moveSeaZoneId !== null && d.targetZoneId ? d.targetZoneId : divisionTileId(d);
    const zone = getTile(post)?.zoneId ?? post;
    return near.has(getStrategicZoneById(zone)?.countryIndex ?? -1);
  });
}
