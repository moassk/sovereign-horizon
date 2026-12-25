/**
 * After a peace, soldiers go home by themselves: a division may stand only on its own nation's
 * ground (occupied land it guards included), on an ally's or a host's, or on the ground of a war it is fighting.
 * The end of a nation's last war also brings back those on an ally's or a host's ground: they were
 * there for the war. Later it may station troops there again.
 */
import { mayCross } from './access';
import { getTile } from '../data/tiles';
import { isCoastalCountry } from './construction';
import { primarySeaZoneForCountry } from './naval';
import { divisionTileId, getCountryStrategicZones, getTileOwner, getZoneOwner } from './theater';
import { COUNTRIES } from '../data/countries';
import type { DivisionUnit, WorldState } from './types';
import { findWar } from './util';

/** Two nations fighting the same enemy may cross each other's lines. */
function fightsBeside(w: WorldState, a: number, b: number): boolean {
  return w.wars.some((war) => {
    const enemy = war.attacker === a ? war.defender : war.defender === a ? war.attacker : -1;
    return enemy >= 0 && enemy !== b && findWar(w, b, enemy) !== undefined;
  });
}

function mayStandIn(w: WorldState, c: number, owner: number): boolean {
  return mayCross(w, c, owner) || findWar(w, c, owner) !== undefined || fightsBeside(w, c, owner);
}

/** The way over `c`'s, its allies' and the host's ground to the nearest tile of the homeland. */
function wayHome(w: WorldState, c: number, from: string): string[] | null {
  const host = getTileOwner(w, from);
  const came = new Map<string, string>([[from, from]]);
  const open = [from];
  for (let i = 0; i < open.length; i++) {
    for (const next of getTile(open[i])?.neighbors ?? []) {
      if (came.has(next)) continue;
      const owner = getTileOwner(w, next);
      if (owner !== host && !mayCross(w, c, owner)) continue;
      came.set(next, open[i]);
      const zoneId = getTile(next)!.zoneId;
      if (owner === c && getCountryStrategicZones(c).some((z) => z.id === zoneId)) {
        const path = [next];
        for (let step = open[i]; step !== from; step = came.get(step)!) path.unshift(step);
        return path;
      }
      open.push(next);
    }
  }
  return null;
}

/** Orders a division home by land, or by transport when no land way is open. */
export function sendDivisionHome(w: WorldState, c: number, div: DivisionUnit): void {
  const path = wayHome(w, c, divisionTileId(div));
  const homes = getCountryStrategicZones(c).filter((z) => getZoneOwner(w, z.id) === c);
  const landing = homes.find((z) => z.hasPort) ?? homes[0];
  if (!path && !landing) return;
  if (!getTile(divisionTileId(div))) {
    // Raised while its country had no free zone, so it never stood anywhere on the map.
    div.zoneId = landing.id;
    delete div.tileId;
    return;
  }
  delete div.byRail;
  div.path = path ?? [landing.id];
  div.targetZoneId = path ? getTile(path[path.length - 1])!.zoneId : landing.id;
  div.moveProgress = 0;
  const { countryId, geoRegion } = COUNTRIES[c];
  div.moveSeaZoneId = !path && isCoastalCountry(countryId) ? primarySeaZoneForCountry(countryId, geoRegion) : null;
}

function cancelMarch(div: DivisionUnit): void {
  div.targetZoneId = null;
  div.moveProgress = 0;
  div.moveSeaZoneId = null;
  delete div.path;
}

const headsHome = (w: WorldState, c: number, div: DivisionUnit) =>
  div.targetZoneId !== null && getZoneOwner(w, div.targetZoneId) === c;

/** Called when a war of `c` ends: if it was the last one, every division abroad starts for home. */
export function demobilize(w: WorldState, c: number): void {
  if (w.wars.some((war) => war.attacker === c || war.defender === c)) return;
  for (const div of w.divisions[c]) {
    if (headsHome(w, c, div)) continue;
    if (div.targetZoneId) cancelMarch(div);
    if (getTileOwner(w, divisionTileId(div)) !== c) sendDivisionHome(w, c, div);
  }
}

/** Daily: calls off marches into countries now at peace and brings the divisions left there home. */
export function dailyHomecomingTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    for (const div of w.divisions[c]) {
      if (headsHome(w, c, div)) continue;
      if (div.targetZoneId && !mayStandIn(w, c, getZoneOwner(w, div.targetZoneId))) cancelMarch(div);
      if (!mayStandIn(w, c, getTileOwner(w, divisionTileId(div)))) sendDivisionHome(w, c, div);
    }
  }
}
