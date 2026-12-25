/**
 * The AI prepares its border divisions for the ground they would have to attack over, paying the
 * same experience, kits and prices as the player.
 */
import { getTile } from '../../data/tiles';
import { assignTerrainKit, KIT_MAX_ORDER, KIT_PER_BATTALION, KIT_PRICE_B, kitStock, purchaseTerrainKit, startTerrainTraining, TERRAIN_FOCUSES, type TerrainFocus } from '../terrainPrep';
import { divisionTileId, getBorderTiles, getTileOwner } from '../theater';
import type { DivisionUnit, WorldState } from '../types';
import { MAX_DEBT_PCT, threat } from './assess';

/** Divisions prepared in one month. */
const PER_MONTH = 2;
const CASH_FACTOR = 4;

/** The obstacle most of the enemy ground next to a tile puts in the way, if any. */
export function obstacleAhead(w: WorldState, tileId: string, rivals: number[]): TerrainFocus | null {
  const tile = getTile(tileId);
  const count: Record<TerrainFocus, number> = { desert: 0, mountain: 0, river: 0 };
  for (const next of tile?.neighbors ?? []) {
    if (!rivals.includes(getTileOwner(w, next))) continue;
    const terrain = getTile(next)!.terrain;
    if (terrain === 'desert' || terrain === 'mountain') count[terrain]++;
    if (getTile(next)!.riverNeighbors.includes(tileId)) count.river++;
  }
  const worst = TERRAIN_FOCUSES.reduce((a, b) => (count[b] > count[a] ? b : a));
  return count[worst] > 0 ? worst : null;
}

function giveKit(w: WorldState, c: number, div: DivisionUnit, terrain: TerrainFocus, atWar: boolean): boolean {
  const sets = div.stats.totalBattalions * KIT_PER_BATTALION;
  const missing = Math.ceil(sets - kitStock(w, c, terrain));
  if (missing > 0) {
    // Factories fill the store in peacetime; a war is worth the price.
    if (!atWar || missing > KIT_MAX_ORDER || w.debtToGdp[c] > MAX_DEBT_PCT) return false;
    if (w.treasury[c] < missing * KIT_PRICE_B * CASH_FACTOR || !purchaseTerrainKit(w, c, terrain, missing).ok) return false;
  }
  return assignTerrainKit(w, c, div.id, terrain).ok;
}

export function aiTerrainPrep(w: WorldState, c: number, enemies: number[]): void {
  const atWar = enemies.length > 0;
  if (w.aiTier[c] > 2 || (!atWar && threat(w, c) <= 0.75)) return;
  const rivals = atWar ? enemies : w.adjacency[c].filter((nb) => w.relations[c * w.n + nb] < -25);
  const border = new Set(rivals.flatMap((e) => getBorderTiles(w, c, e)));
  let left = PER_MONTH;
  for (const div of w.divisions[c]) {
    if (left === 0) return;
    const tile = divisionTileId(div);
    if (!border.has(tile) || div.targetZoneId) continue;
    const terrain = obstacleAhead(w, tile, rivals);
    if (!terrain) continue;
    const trained = !div.trainingTerrain && div.terrainTraining !== terrain && startTerrainTraining(w, c, div.id, terrain).ok;
    const equipped = div.terrainKit !== terrain && giveKit(w, c, div, terrain, atWar);
    if (trained || equipped) left--;
  }
}
