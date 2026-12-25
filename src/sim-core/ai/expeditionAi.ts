/** How an AI nation brings its army over the sea to a war it started or joined far from home. */
import { accessUntil, grantAccess } from '../access';
import { emitEvent, getCause, setCause } from '../causality';
import { commandLine } from '../lineCommand';
import { TRANSPORT_SHIPS_PER_DIVISION } from '../naval';
import {
  checkTransport,
  expeditionDivisions,
  expeditionLine,
  hostsAgainst,
  transportDivisions,
  transportFleet,
  voyageDays,
} from '../seaTransport';
import { getBorderTiles, getCountryStrategicZones, getZoneOwner, moveDivision } from '../theater';
import { CAUSE_SLOT, type StrategicZoneDef, type WorldState } from '../types';
import { findWar, hasSanctions, isAdjacent, isAllied, rel } from '../util';

/** Share of the army that may leave home for one far war. */
export const EXPEDITION_SHARE = 0.7;
/** A neighbour of the enemy opens its ports from these relations, when it fears the enemy too. */
const HOST_RELATIONS = 15;

/** Asks the neighbours of the enemy for their ports. The player's ports are never opened for them. */
function openPorts(w: WorldState, c: number, enemy: number): void {
  const willing = w.adjacency[enemy]
    .filter(
      (h) =>
        h !== c && h !== w.player && !isAllied(w, h, enemy) && !hasSanctions(w, h, c) && !hasSanctions(w, c, h) &&
        findWar(w, h, c) === undefined && rel(w, h, c) >= HOST_RELATIONS && rel(w, h, enemy) < 0 &&
        getCountryStrategicZones(h).some((z) => z.hasPort && getZoneOwner(w, z.id) === h),
    )
    .sort((a, b) => rel(w, b, c) - rel(w, a, c) || a - b);
  const host = willing.find((h) => accessUntil(w, c, h) === null && !isAllied(w, c, h));
  if (host === undefined) return;
  grantAccess(w, c, host);
  setCause(w, c, CAUSE_SLOT.diplomacy, emitEvent(w, 'access_granted', host, c, [getCause(w, c, CAUSE_SLOT.war)], 0));
}

/** Weekly: the next divisions board for the nearest port beside the enemy, or land on its coast. */
export function aiSendExpedition(w: WorldState, c: number, enemy: number): void {
  const war = findWar(w, c, enemy);
  if (!war || war.attacker !== c || isAdjacent(w, c, enemy)) return;
  if (transportFleet(w, c).total < TRANSPORT_SHIPS_PER_DIVISION) return;
  const withPort = (h: number) => getCountryStrategicZones(h).filter((z) => z.hasPort && getZoneOwner(w, z.id) === h);
  if (!hostsAgainst(w, c, enemy).some((h) => withPort(h).length > 0)) openPorts(w, c, enemy);

  const home = getCountryStrategicZones(c).filter((z) => z.hasPort && getZoneOwner(w, z.id) === c);
  if (home.length === 0) return;
  const ports = hostsAgainst(w, c, enemy).flatMap(withPort);
  const capital = getCountryStrategicZones(enemy)[0];
  const toCapital = (z: StrategicZoneDef) => ((z.lng - capital.lng) * 0.87) ** 2 + (z.lat - capital.lat) ** 2;
  const goals = ports.length > 0 ? ports : getCountryStrategicZones(enemy).filter((z) => getZoneOwner(w, z.id) === enemy);
  const goal = goals
    .filter((z) => home.some((h) => checkTransport(w, c, h.id, z.id, 1).ok))
    // The port closest to the enemy's capital: a week more at sea is cheaper than a march over deserts.
    .sort((a, b) => toCapital(a) - toCapital(b) || (a.id < b.id ? -1 : 1))[0];
  if (!goal) return;

  const abroad = expeditionDivisions(w, c, enemy).length;
  let room = Math.min(
    Math.floor(w.divisions[c].length * EXPEDITION_SHARE) - abroad,
    Math.floor(transportFleet(w, c).free / TRANSPORT_SHIPS_PER_DIVISION),
  );
  const atHome = w.divisions[c].filter(
    (d) => !d.targetZoneId && d.strength >= 70 && d.organization >= d.stats.organization * 0.6 && getZoneOwner(w, d.zoneId) === c,
  );
  const inPort = atHome.filter((d) => home.some((z) => z.id === d.zoneId));
  inPort.sort((a, b) => voyageDays(a.zoneId, goal.id) - voyageDays(b.zoneId, goal.id) || a.id - b.id);
  for (const d of inPort) {
    if (room <= 0) return;
    if (transportDivisions(w, c, [d.id], goal.id).ok) room--;
  }
  // The rest walks to the quays and sails with a later convoy.
  for (const d of atHome.filter((x) => !inPort.includes(x))) {
    if (room-- <= 0) return;
    const quay = home.reduce((best, z) => (voyageDays(z.id, goal.id) < voyageDays(best.id, goal.id) ? z : best));
    moveDivision(w, c, d.id, quay.id);
  }
}

/** Daily: the divisions already there hold the host's border and attack over it. */
export function aiExpeditionOrders(w: WorldState, c: number, enemy: number): void {
  const army = expeditionDivisions(w, c, enemy).filter((d) => d.moveSeaZoneId === null);
  if (army.length === 0) return;
  const border = [...new Set([...expeditionLine(w, c, enemy), ...getBorderTiles(w, c, enemy)])];
  const capital = getCountryStrategicZones(enemy)[0]?.id;
  commandLine(w, c, army, [enemy], { border, goals: capital ? [capital] : [], attack: true });
}
