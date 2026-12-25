/**
 * The order «occupy the zone»: the divisions share the zone's tiles among themselves and go on to the
 * next one until the whole zone is taken.
 */
import { getZoneTiles } from '../data/tiles';
import { divisionTileId, getStrategicZoneById, getTileOwner, moveDivision } from './theater';
import type { DivisionUnit, WorldState } from './types';
import { findWar } from './util';

/** A division waits to recover below this share of its organization. */
const MIN_ORGANIZATION = 0.4;

const enemyTiles = (w: WorldState, c: number, zoneId: string) =>
  getZoneTiles(zoneId).filter((t) => findWar(w, c, getTileOwner(w, t.id)) !== undefined);

/** Sends one division to the nearest enemy tile of the zone that the fewest others are heading for. */
function sendToTile(w: WorldState, c: number, div: DivisionUnit, zoneId: string): { ok: boolean; reasonAr?: string } {
  const from = getZoneTiles(div.zoneId).find((t) => t.id === divisionTileId(div))?.center;
  const heading = (tileId: string) =>
    w.divisions[c].filter((d) => d.id !== div.id && d.targetZoneId === zoneId && d.path?.at(-1) === tileId).length;
  const options = enemyTiles(w, c, zoneId).map((t) => ({
    id: t.id,
    others: heading(t.id),
    far: from ? (t.center[0] - from[0]) ** 2 + (t.center[1] - from[1]) ** 2 : 0,
  }));
  options.sort((a, b) => a.others - b.others || a.far - b.far || (a.id < b.id ? -1 : 1));
  if (options.length === 0) return { ok: false, reasonAr: 'لا توجد أرض للعدو في هذه المنطقة.' };
  return moveDivision(w, c, div.id, zoneId, false, options[0].id);
}

export function occupyZone(w: WorldState, c: number, divisionIds: number[], zoneId: string): { ok: boolean; reasonAr?: string } {
  if (!getStrategicZoneById(zoneId)) return { ok: false, reasonAr: 'المنطقة غير موجودة.' };
  const divs = (w.divisions[c] ?? []).filter((d) => divisionIds.includes(d.id));
  if (divs.length === 0) return { ok: false, reasonAr: 'لم تحدد أي فرقة.' };
  if (enemyTiles(w, c, zoneId).length === 0) {
    return { ok: false, reasonAr: 'لا يمكن احتلال هذه المنطقة: لا توجد فيها أرض لدولة أنت في حرب معها.' };
  }
  let reasonAr: string | undefined;
  let sent = 0;
  for (const div of divs) {
    const move = sendToTile(w, c, div, zoneId);
    if (move.ok) {
      div.occupyZoneId = zoneId;
      sent++;
    } else reasonAr ??= move.reasonAr;
  }
  return sent > 0 ? { ok: true } : { ok: false, reasonAr };
}

/** Daily: divisions that finished one tile go to the next; the order ends with the zone or the war. */
export function dailyOccupyOrdersTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    for (const div of w.divisions[c] ?? []) {
      const zoneId = div.occupyZoneId;
      if (!zoneId) continue;
      if (enemyTiles(w, c, zoneId).length === 0) {
        delete div.occupyZoneId;
        continue;
      }
      if (div.targetZoneId || div.organization < div.stats.organization * MIN_ORGANIZATION) continue;
      if (w.activeBattles.some((b) => b.defenderIndex === c && (b.tileId ?? b.zoneId) === divisionTileId(div))) continue;
      // A road closed today may open tomorrow: no message for the player.
      const error = w.lastCommandError;
      sendToTile(w, c, div, zoneId);
      w.lastCommandError = error;
    }
  }
}
