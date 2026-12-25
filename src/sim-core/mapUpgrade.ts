/** Saves made on an older tile map (before E6): anything that stands on a tile that is gone moves to
 *  the main tile of its zone, and a march over ground that is no longer connected stops. */
import { getTile } from '../data/tiles';
import type { WorldState } from './types';

const known = (tileId: string | undefined) => tileId === undefined || getTile(tileId) !== undefined;

export function repairTiles(w: WorldState): void {
  for (const list of w.divisions) {
    for (const d of list) {
      if (!known(d.tileId)) delete d.tileId;
      if (!d.path) continue;
      const steps = [d.tileId ?? d.zoneId, ...d.path];
      if (steps.every((id, i) => known(id) && (i === 0 || d.moveSeaZoneId !== null || getTile(id)!.neighbors.includes(steps[i - 1])))) continue;
      delete d.path;
      d.targetZoneId = null;
      d.moveProgress = 0;
      d.moveSeaZoneId = null;
    }
  }
  for (const b of w.activeBattles) if (!known(b.tileId)) delete b.tileId;
  for (const tileId of Object.keys(w.tileControl)) if (!known(tileId)) delete w.tileControl[tileId];
  // A plan drawn on lost tiles cannot be read any more: its divisions stay where they are.
  w.frontPlans = w.frontPlans.filter((p) => [...p.frontTiles, ...p.goalTiles, p.arrowStart, p.arrowEnd].every(known));
}
