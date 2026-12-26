/**
 * What the player is told about wars and battles. Figures of the player and allies are exact
 * ([v, v, v]); everyone else's are [low, guess, high] estimates (fog of war).
 */
import { getTile } from '../data/tiles';
import { computeSideCombatPower, divisionTerrainPenalties, entrenchmentScale } from './combat';
import { isFriendly, playerEstimate } from './fogOfWar';
import { capitulationProgress } from './peaceConference';
import type { TerrainObstacle } from './terrainPenalty';
import { getAirSuperiority } from './air';
import type { ActiveBattle, War, WorldState, ZoneTerrain } from './types';

export type Figure = [number, number, number];

export interface WarSideReport {
  country: number;
  divisions: Figure;
  /** How close the nation is to surrendering, 0..100. */
  capitulationPct: number;
  /** Losses in this war's division battles. */
  men: Figure;
  armor: Figure;
  artillery: Figure;
  infantryGear: Figure;
  /** The balance of the war so far, all under the same fog of war as the rest. */
  losses: WarLosses;
}

export interface WarLosses {
  killed: Figure;
  /** Wounded who returned to the ranks. */
  recovered: Figure;
  /** Rifles, armor, guns and support gear together. */
  equipmentLost: Figure;
  equipmentCaptured: Figure;
  tanks: Figure;
  aircraft: Figure;
  ships: Figure;
  divisionsDestroyed: Figure;
}

export interface WarReport {
  warId: number;
  sides: [WarSideReport, WarSideReport];
}

export interface BattleSideReport {
  country: number;
  divisions: Figure;
  men: Figure;
  /** Attack score for the attacker, defence score for the defender. */
  power: Figure;
  generals: string[];
  /** Local air superiority, percent. */
  airPct: number;
  casualties: Figure;
}

export interface BattleReport {
  battleId: number;
  terrain: ZoneTerrain;
  /** Average terrain penalty on the attacker, per obstacle. */
  penalties: { obstacle: TerrainObstacle; penaltyPct: number }[];
  sides: [BattleSideReport, BattleSideReport];
}

function figure(w: WorldState, c: number, value: number): Figure {
  if (w.player < 0 || isFriendly(w, w.player, c)) return [Math.round(value), Math.round(value), Math.round(value)];
  const e = playerEstimate(w, c, value);
  return [Math.round(e.low), Math.round(e.guess), Math.round(e.high)];
}

export function buildWarReport(w: WorldState, war: War): WarReport {
  const side = (c: number): WarSideReport => {
    const losses = war.casualties?.[c];
    return {
      country: c,
      divisions: figure(w, c, w.divisions[c].length),
      capitulationPct: capitulationProgress(w, c),
      men: figure(w, c, losses?.men ?? 0),
      armor: figure(w, c, losses?.armor ?? 0),
      artillery: figure(w, c, losses?.artillery ?? 0),
      infantryGear: figure(w, c, losses?.infantryGear ?? 0),
      losses: {
        killed: figure(w, c, (losses?.men ?? 0) - (losses?.recovered ?? 0)),
        recovered: figure(w, c, losses?.recovered ?? 0),
        equipmentLost: figure(
          w,
          c,
          losses ? losses.infantryGear + losses.armor + losses.artillery + losses.supportGear : 0,
        ),
        tanks: figure(w, c, losses?.armor ?? 0),
        aircraft: figure(w, c, losses?.aircraft ?? 0),
        ships: figure(w, c, losses?.ships ?? 0),
        equipmentCaptured: figure(w, c, losses?.captured ?? 0),
        divisionsDestroyed: figure(w, c, losses?.divisions ?? 0),
      },
    };
  };
  return { warId: war.id, sides: [side(war.attacker), side(war.defender)] };
}

export function buildBattleReport(w: WorldState, battle: ActiveBattle): BattleReport {
  const terrain = getTile(battle.tileId ?? battle.zoneId)!.terrain;
  const find = (c: number, id: number) => w.divisions[c].find((d) => d.id === id);
  const side = (attacking: boolean): BattleSideReport => {
    const c = attacking ? battle.attackerIndex : battle.defenderIndex;
    const ids = attacking ? battle.attackerDivisionIds : battle.defenderDivisionIds;
    const divs = ids.map((id) => find(c, id)).filter((d) => d !== undefined);
    const power = attacking
      ? computeSideCombatPower(w, c, ids, terrain, true, battle.isAmphibious, battle.isAirdrop, 0, battle.defenderIndex, battle)
      : computeSideCombatPower(w, c, ids, terrain, false, false, false, entrenchmentScale(w, battle), battle.attackerIndex, battle);
    return {
      country: c,
      divisions: figure(w, c, divs.length),
      men: figure(w, c, divs.reduce((s, d) => s + (d.stats.manpowerCost * d.strength) / 100, 0)),
      power: figure(w, c, power),
      generals: [...new Set(divs.map((d) => w.generals[c]?.find((g) => g.id === d.generalId)?.nameAr))].filter(
        (name) => name !== undefined,
      ),
      airPct: Math.round(getAirSuperiority(w, c, battle.zoneId) * 100),
      casualties: figure(w, c, attacking ? battle.attackerCasualties : battle.defenderCasualties),
    };
  };
  const totals = new Map<TerrainObstacle, number>();
  for (const id of battle.attackerDivisionIds) {
    const div = find(battle.attackerIndex, id);
    if (!div) continue;
    for (const p of divisionTerrainPenalties(w, div, battle)) {
      totals.set(p.obstacle, (totals.get(p.obstacle) ?? 0) + p.penaltyPct);
    }
  }
  const attackers = Math.max(1, battle.attackerDivisionIds.length);
  return {
    battleId: battle.id,
    terrain,
    penalties: [...totals].map(([obstacle, total]) => ({ obstacle, penaltyPct: Math.round(total / attackers) })),
    sides: [side(true), side(false)],
  };
}
