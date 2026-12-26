/**
 * Pure Headless Ground Combat, Movement Resolution & Battle Bubbles Engine (Phase 3-B).
 * - Advances active division movement daily (fast O(n) skip for idle divisions).
 * - Creates & resolves deterministic `ActiveBattle` bubbles with (lng, lat), progress (0..100),
 *   terrain & Special Forces modifiers (mountaineer, marine, paratrooper),
 *   General + 50% Field Marshal bonuses, Close Air Support (CAS), and XP awards.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { capitalZoneId } from './theater';
import { afterRetreat, isPursued } from './divisions';
import { dailyFrontPlansTick } from './frontPlans';
import { dailyOccupyOrdersTick } from './occupyOrders';
import { treeBorderDefense } from './systems/treeValues';
import { dailyHomecomingTick } from './homecoming';
import { DRY_ATTACK_LOSS, DRY_SPEED_LOSS, dryMultiplier } from './fuel';
import { researchedStats, researchMul, researchValue } from './researchValues';
import { weaponCover, weaponMultiplier } from './weapons';
import { getBuildingCount, hasZoneWork } from './construction';
import { addArmyXp, ARMY_XP_PER_BATTLE_DAY } from './terrainPrep';
import { orgRecoveryPerDay, RAIL_SPEEDUP } from './divisions';
import { isFriendly } from './fogOfWar';
import {
  terrainPenalty,
  type TerrainCapability,
  type TerrainObstacle,
  type TerrainPenalty,
} from './terrainPenalty';
import { getTile, getZoneTiles, type LandTile } from '../data/tiles';
import { moneyReadiness } from './moneyTrouble';
import { seaRoute, voyageDays } from './seaTransport';
import { applyCasStrikeInBattle, getAirSuperiority } from './air';
import { emitEvent, getCause, setCause } from './causality';
import { getBuildingCombatBonuses } from './construction';
import { awardCombatXp, getEffectiveGeneralBonuses } from './generals';
import { recordBattleCasualties } from './manpower';
import { ARMOR_BREAKTHROUGH, getArmorShare, isDivisionEncircled, surrenderDivision } from './divisions';
import { seizeTile } from './occupation';
import {
  hasReachedZoneCapitulation,
  openPeaceConference,
  recordWarContribution,
} from './peaceConference';
import {
  cleanTileControl,
  computeDivisionSupplyStatus,
  divisionTileId,
  getTileOwner,
  dailyFrontPlanningTick,
  dailyStrandedDivisionTick,
  getStrategicZoneById,
} from './theater';
import {
  CAUSE_SLOT,
  type ActiveBattle,
  type DivisionUnit,
  type WorldState,
  type ZoneTerrain,
} from './types';
import { clamp, findWar } from './util';

const TERRAIN_MOVE_SPEED_MUL: Record<ZoneTerrain, number> = {
  plains: 1.0,
  desert: 0.85,
  coastal: 0.95,
  urban: 0.8,
  mountain: 0.6,
};

// Mountains and deserts weigh on the attacker instead (terrainPenalty.ts).
export const TERRAIN_DEFENSE_MUL: Record<ZoneTerrain, number> = {
  plains: 1.0,
  desert: 1.0,
  coastal: 1.15,
  urban: 1.25,
  mountain: 1.0,
};

const r1 = (v: number) => Math.round(v * 10) / 10;

function findDivision(w: WorldState, countryIndex: number, divisionId: number): DivisionUnit | undefined {
  return w.divisions[countryIndex]?.find((d) => d.id === divisionId);
}

/** Divisions of a nation standing on one tile. */
export function getDefendingDivisionsOnTile(w: WorldState, countryIndex: number, tileId: string): DivisionUnit[] {
  return (w.divisions[countryIndex] ?? []).filter((d) => d.strength > 0 && divisionTileId(d) === tileId);
}

/** Strength lost by a division driven off its ground. */
export const RETREAT_LOSS = 0.08;
/** Under this much of the day's fight, and with this little organization left, a side that can still leave does. */
const HOPELESS_RATIO = 0.68;
const WORN_ORGANIZATION = 0.35;

/** The neighbouring tile a beaten side falls back to: one that is no trap, then the emptiest with the fewest enemies beside it. */
function retreatTile(w: WorldState, c: number, from: LandTile): string | undefined {
  const crowd = (id: string) => w.divisions[c].filter((d) => divisionTileId(d) === id).length;
  const enemies = (id: string) => getTile(id)!.neighbors.filter((n) => findWar(w, c, getTileOwner(w, n)) !== undefined).length;
  const trap = (id: string) => (isDivisionEncircled(w, c, { zoneId: getTile(id)!.zoneId, tileId: id }) ? 1 : 0);
  return from.neighbors
    .filter((n) => getTileOwner(w, n) === c)
    .sort((a, b) => trap(a) - trap(b) || crowd(a) + enemies(a) - crowd(b) - enemies(b) || (a < b ? -1 : 1))[0];
}

/** An AI army under hopeless pressure leaves before it is broken, if a way out is open; it never leaves its capital. */
function givesGround(w: WorldState, battle: ActiveBattle, tile: LandTile, ratio: number): boolean {
  const c = battle.defenderIndex;
  if (c === w.player || ratio < HOPELESS_RATIO || tile.id === capitalZoneId(c)) return false;
  let left = 0;
  let full = 0;
  for (const id of battle.defenderDivisionIds) {
    const d = findDivision(w, c, id);
    if (!d) continue;
    left += d.organization;
    full += d.stats.organization;
  }
  return left < full * WORN_ORGANIZATION && retreatTile(w, c, tile) !== undefined && !isDivisionEncircled(w, c, battle);
}

/** Creates or joins an `ActiveBattle` bubble at `zoneId`. */
export function startOrJoinGroundBattle(
  w: WorldState,
  attackerDiv: DivisionUnit,
  zoneId: string,
  defenderIndex: number,
  isAmphibious: boolean,
  isAirdrop: boolean,
  tileId: string = zoneId,
): ActiveBattle | null {
  const zone = getStrategicZoneById(zoneId);
  const tile = getTile(tileId);
  if (!zone || !tile) return null;

  const existing = w.activeBattles.find(
    (b) =>
      (b.tileId ?? b.zoneId) === tileId &&
      b.attackerIndex === attackerDiv.countryIndex &&
      b.defenderIndex === defenderIndex,
  );
  if (existing) {
    if (!existing.attackerDivisionIds.includes(attackerDiv.id)) {
      existing.attackerDivisionIds.push(attackerDiv.id);
    }
    if (isAmphibious) existing.isAmphibious = true;
    if (isAirdrop) existing.isAirdrop = true;
    return existing;
  }

  const defenders = getDefendingDivisionsOnTile(w, defenderIndex, tileId);
  const battle: ActiveBattle = {
    id: w.nextBattleId++,
    zoneId,
    tileId,
    lng: tile.center[0],
    lat: tile.center[1],
    attackerIndex: attackerDiv.countryIndex,
    defenderIndex,
    attackerDivisionIds: [attackerDiv.id],
    defenderDivisionIds: defenders.map((d) => d.id),
    progress: 50,
    isAmphibious,
    isAirdrop,
    startedDay: w.day,
    attackerCasualties: 0,
    defenderCasualties: 0,
  };
  w.activeBattles.push(battle);
  const war = findWar(w, attackerDiv.countryIndex, defenderIndex);
  if (war) war.lastBattleDay = w.day;
  w.stats.battlesStarted++;

  const id = emitEvent(
    w,
    'battle_started',
    attackerDiv.countryIndex,
    defenderIndex,
    [getCause(w, attackerDiv.countryIndex, CAUSE_SLOT.war)],
    50,
    zone.nameAr,
  );
  setCause(w, attackerDiv.countryIndex, CAUSE_SLOT.war, id);
  setCause(w, defenderIndex, CAUSE_SLOT.war, id);
  return battle;
}

/**
 * Weight of the defense stat. On open ground a standard infantry division defends about as well as it
 * attacks, so equal armies win 40 to 55% of their attacks there; ground and trenches do the rest
 * (scripts/battle-lab.ts measures it).
 */
export const DEFENSE_STAT_WEIGHT = 0.3;
export const ATTACK_SOFT_WEIGHT = 0.7;
export const ATTACK_HARD_WEIGHT = 0.3;

/** What a division brings against terrain, wherever it fights (air cover is judged per battle). */
export function divisionCapabilities(
  w: WorldState,
  div: DivisionUnit,
): { heavyShare: number; capabilities: TerrainCapability[] } {
  const tpl = w.divisionTemplates[div.countryIndex]?.find((t) => t.id === div.templateId);
  const battalions = tpl?.battalions ?? [];
  const heavyShare = battalions.length
    ? battalions.filter((b) => b === 'armor' || b === 'artillery').length / battalions.length
    : getArmorShare(div.stats);
  const capabilities: TerrainCapability[] = [];
  if (battalions.includes('mountaineer')) capabilities.push('mountaineers');
  if (battalions.includes('marine')) capabilities.push('marines');
  if (battalions.includes('paratrooper')) capabilities.push('paratroopers');
  if (tpl?.supportCompanies.includes('engineer')) capabilities.push('engineer');
  if (div.terrainTraining) capabilities.push(`${div.terrainTraining}Training`);
  if (div.terrainKit) capabilities.push(div.terrainKit === 'river' ? 'amphibiousKit' : `${div.terrainKit}Kit`);
  return { heavyShare, capabilities };
}

export const AIRLIFT_POINTS = 10;

/** The terrain and river penalties one attacking division suffers in a battle. */
export function divisionTerrainPenalties(w: WorldState, div: DivisionUnit, battle: ActiveBattle): TerrainPenalty[] {
  const tile = getTile(battle.tileId ?? battle.zoneId);
  if (!tile) return [];
  const obstacles: TerrainObstacle[] = [];
  if (tile.terrain === 'mountain' || tile.terrain === 'desert') obstacles.push(tile.terrain);
  if (tile.riverNeighbors.includes(divisionTileId(div))) obstacles.push('river');
  if (obstacles.length === 0) return [];

  const { heavyShare, capabilities } = divisionCapabilities(w, div);
  if (getAirSuperiority(w, div.countryIndex, battle.zoneId) > 0.5) capabilities.push('airSuperiority');
  if (weaponCover(w, div.countryIndex, 'attackHeli') >= 0.5) capabilities.push('attackHelicopters');
  // Bridges and roads of the zone the attack is launched from.
  const from = getTile(divisionTileId(div))!.zoneId;
  if (hasZoneWork(w, from, 'bridge')) capabilities.push('bridge');
  if (hasZoneWork(w, from, 'militaryRoad')) capabilities.push('militaryRoad');
  // Transport helicopters lift infantry over rivers and mountains.
  const c = div.countryIndex;
  const tooHeavy = researchValue(w, c, 'heliArtillery') > 0 ? getArmorShare(div.stats) : heavyShare;
  const lifted = tooHeavy < 0.5 && weaponCover(w, c, 'transportHeli') >= 0.5 * (1 - researchValue(w, c, 'heliSafety') / 100);
  const liftPoints = AIRLIFT_POINTS + researchValue(w, c, 'heliLift');
  return obstacles.map((o) => {
    const penalty = terrainPenalty(o, heavyShare, capabilities);
    if (lifted && o !== 'desert') penalty.penaltyPct = Math.max(0, penalty.penaltyPct - liftPoints);
    return penalty;
  });
}

/** What tanks add to a division that is all tanks, on each ground: strong in the open, weak in streets and mountains. */
export const TANK_GROUND: Record<ZoneTerrain, { attack: number; defense: number }> = {
  plains: { attack: 0.15, defense: 0.05 },
  desert: { attack: 0.08, defense: 0.05 },
  coastal: { attack: 0.05, defense: 0 },
  urban: { attack: -0.25, defense: -0.15 },
  mountain: { attack: -0.2, defense: -0.15 },
};
/** What trained and equipped troops add where they belong, attacking or defending. */
export const AT_HOME_BONUS = { specialists: 0.4, training: 0.03, kit: 0.05 } as const;

/** Every kind of division has its own ground, and the right equipment helps on it. */
export function armOnGround(div: DivisionUnit, terrain: ZoneTerrain, isAttacker: boolean, isAmphibious: boolean): number {
  const armor = getArmorShare(div.stats);
  let mul = 1 + armor * TANK_GROUND[terrain][isAttacker ? 'attack' : 'defense'];
  const ground = terrain === 'mountain' ? 'mountain' : terrain === 'desert' ? 'desert' : isAmphibious || terrain === 'coastal' ? 'river' : null;
  if (ground === null) return mul;
  // Mountaineers in mountains, marines on shores: part of the bonus of their battalions.
  const bonus = ground === 'mountain' ? div.stats.terrainBonus.mountain : ground === 'river' ? div.stats.terrainBonus.amphibious : 0;
  mul += Math.max(0, bonus) * AT_HOME_BONUS.specialists;
  if (div.terrainTraining === ground) mul += AT_HOME_BONUS.training;
  if (div.terrainKit === ground) mul += AT_HOME_BONUS.kit;
  return mul;
}

/** Computes effective deterministic combat score for a set of divisions in a battle. */
export function computeSideCombatPower(
  w: WorldState,
  countryIndex: number,
  divIds: number[],
  terrain: ZoneTerrain,
  isAttacker: boolean,
  isAmphibious: boolean,
  isAirdrop: boolean,
  entrenchScale = 0,
  enemyIndex = -1,
  battle?: ActiveBattle,
): number {
  let total = 0;
  const bld = getBuildingCombatBonuses(w, countryIndex);

  for (const id of divIds) {
    const div = findDivision(w, countryIndex, id);
    if (!div || div.strength <= 0) continue;

    const strFrac = clamp(div.strength / 100, 0.1, 1);
    const orgFrac = clamp(div.organization / Math.max(10, div.stats.organization), 0.15, 1);
    const genBonus = div.generalId !== null ? getEffectiveGeneralBonuses(w, countryIndex, div.generalId) : null;
    // A general who spares supplies makes a short supply go further.
    const supFrac = clamp((div.supplyStatus / 100) * (1 + (genBonus?.supplyReductionPct ?? 0)), 0.35, 1);
    const stats = researchedStats(w, countryIndex, div.stats);
    const baseStat = isAttacker
      ? stats.softAttack * ATTACK_SOFT_WEIGHT +
        stats.hardAttack * ATTACK_HARD_WEIGHT * (1 + (genBonus?.hardAttackBonusPct ?? 0))
      : stats.defense * DEFENSE_STAT_WEIGHT + stats.softAttack * 0.25;

    let terrainMul = 1.0;
    if (isAttacker) {
      if (terrain === 'urban') {
        terrainMul = clamp(0.85 + div.stats.terrainBonus.urban + (genBonus?.fortAttackBonusPct ?? 0), 0.75, 1.3);
      }
      if (isAmphibious) {
        // Marine Special Forces negate amphibious landing penalty (-35% -> 0%+)
        const landingPenalty = Math.max(0, 0.35 - div.stats.terrainBonus.amphibious);
        terrainMul *= clamp(1 - landingPenalty, 0.55, 1.15) * researchMul(w, countryIndex, 'landing');
      }
      if (isAirdrop) {
        // Paratrooper airdrop shock bonus
        terrainMul *= (1 + clamp(div.stats.terrainBonus.airdrop * 0.6, 0.05, 0.3)) * researchMul(w, countryIndex, 'airdropArmor');
      }
    } else {
      // Command of the air takes half the cover of streets and shores away, as it does with trenches.
      const cover = TERRAIN_DEFENSE_MUL[terrain] - 1;
      const exposed = cover > 0 && battle && getAirSuperiority(w, battle.attackerIndex, battle.zoneId) > 0.5;
      terrainMul = (1 + (exposed ? cover / 2 : cover)) * (1 + bld.landFortDefenseBonus * 0.5);
      if (battle) terrainMul *= 1 + treeBorderDefense(w, countryIndex, battle.zoneId) / 100;
    }

    terrainMul *= armOnGround(div, terrain, isAttacker, isAmphibious);

    const officerMul = isAttacker
      ? 1 + (genBonus?.attackBonusPct ?? 0)
      : 1 + (genBonus?.defenseBonusPct ?? 0);

    const entrenchMul = 1 + (div.entrenchDays ?? 0) * ENTRENCH_DEFENSE_PER_DAY * entrenchScale;

    const general = isAttacker && div.generalId !== null ? w.generals[countryIndex]?.find((g) => g.id === div.generalId) : undefined;
    const planMul = general?.planTargetIndex === enemyIndex ? 1 + (general.planBonusPct ?? 0) / 100 : 1;

    if (isAttacker && battle) {
      for (const t of divisionTerrainPenalties(w, div, battle)) terrainMul *= 1 - t.penaltyPct / 100;
    }

    const dry = isAttacker ? dryMultiplier(w, countryIndex, div.stats, DRY_ATTACK_LOSS) : 1;
    // Troops that have seen battle fight better: up to a fifth more.
    const veteran = 1 + clamp((div.experience - 10) * 0.003, 0, 0.2);
    total += veteran * dry * planMul * baseStat * strFrac * orgFrac * supFrac * terrainMul * officerMul * entrenchMul;
  }

  return Math.max(0, total * moneyReadiness(w, countryIndex));
}

/** Attack bonus by the number of directions the attack comes from (index = directions). */
export const FLANKING_BONUS = [0, 0, 0.15, 0.3, 0.6] as const;

export const ENTRENCH_DEFENSE_PER_DAY = 0.02;
export const MAX_ENTRENCH_DAYS = 15;
export const QUICK_DEFEAT_DAYS = 3;
export const RETREAT_SHOCK_DAYS = 3;

function sideArtillery(w: WorldState, c: number, divIds: number[]): number {
  let total = 0;
  for (const id of divIds) {
    const d = findDivision(w, c, id);
    if (d) total += (d.stats.equipmentCost.artillery * d.strength) / 100;
  }
  return total * researchMul(w, c, 'artilleryPower');
}

/**
 * Share of the entrenchment bonus the defender keeps: enemy air superiority halves it, stronger
 * enemy artillery halves it again, and encirclement removes it.
 */
export function entrenchmentScale(w: WorldState, battle: ActiveBattle): number {
  if (isDivisionEncircled(w, battle.defenderIndex, battle)) return 0;
  let scale = 1 - researchValue(w, battle.attackerIndex, 'entrenchBreak') / 100;
  if (getAirSuperiority(w, battle.attackerIndex, battle.zoneId) > 0.5) scale /= 2;
  if (
    sideArtillery(w, battle.attackerIndex, battle.attackerDivisionIds) >
    sideArtillery(w, battle.defenderIndex, battle.defenderDivisionIds)
  ) {
    scale /= 2;
  }
  return scale;
}

/** A side beaten within `QUICK_DEFEAT_DAYS` retreats disorganized and recovers nothing for a while. */
function applyRetreatShock(w: WorldState, c: number, divIds: number[], battle: ActiveBattle): void {
  if (w.day - battle.startedDay > QUICK_DEFEAT_DAYS) return;
  for (const id of divIds) {
    const d = findDivision(w, c, id);
    if (d) d.noRecoveryUntilDay = w.day + RETREAT_SHOCK_DAYS;
  }
}

/** How much of the armor breakthrough works on each terrain; none in landings or airdrops. */
const BREAKTHROUGH_TERRAIN: Record<ZoneTerrain, number> = {
  plains: 1,
  desert: 1,
  coastal: 1,
  urban: 0.5,
  mountain: 0,
};

/** Share of the organization loss that armor avoids when it defends open ground. */
const ARMOR_STEADINESS = 0.35;

/** Men still in the ranks of the given divisions. */
function sideStrength(w: WorldState, c: number, divIds: number[]): number {
  let total = 0;
  for (const id of divIds) {
    const d = findDivision(w, c, id);
    if (d) total += (d.stats.manpowerCost * d.strength) / 100;
  }
  return total;
}

/** At this strength a division is only a shell: it can hold no line and leaves the battle. */
export const SHATTERED_STRENGTH = 5;

const canFight = (d: DivisionUnit | undefined): boolean =>
  d !== undefined && d.organization > 0.1 && d.strength > SHATTERED_STRENGTH;

export const DEFENDER_WIDTH = 4;
export const ATTACKER_WIDTH = 4;
export const ATTACKER_WIDTH_PER_EXTRA_DIRECTION = 2;

/** Neighbouring tiles the attackers of a battle come from. */
function attackDirections(w: WorldState, battle: ActiveBattle): number {
  const tile = getTile(battle.tileId ?? battle.zoneId);
  if (!tile) return 0;
  const origins = new Set<string>();
  for (const id of battle.attackerDivisionIds) {
    const d = findDivision(w, battle.attackerIndex, id);
    if (d && tile.neighbors.includes(divisionTileId(d))) origins.add(divisionTileId(d));
  }
  return origins.size;
}

export function attackerWidth(w: WorldState, battle: ActiveBattle): number {
  return ATTACKER_WIDTH + Math.max(0, attackDirections(w, battle) - 1) * ATTACKER_WIDTH_PER_EXTRA_DIRECTION;
}

/**
 * The divisions that fight today: the first `width` that still have organization. The rest wait in
 * reserve, lose nothing and take the place of those that drop out.
 */
function frontLine(w: WorldState, c: number, divIds: number[], width: number): number[] {
  return divIds.filter((id) => canFight(findDivision(w, c, id))).slice(0, width);
}

/**
 * Flanking: +15% from 2 neighbouring zones, +30% from 3, +60% from 4 or more or with the defender
 * encircled. A defender more than twice as strong as the attackers cancels it.
 */
export function computeFlankingBonus(w: WorldState, battle: ActiveBattle): number {
  if (!getStrategicZoneById(battle.zoneId)) return 0;
  const attackers = sideStrength(w, battle.attackerIndex, battle.attackerDivisionIds);
  if (sideStrength(w, battle.defenderIndex, battle.defenderDivisionIds) > attackers * 2) return 0;
  if (isDivisionEncircled(w, battle.defenderIndex, battle)) return FLANKING_BONUS[4];
  return FLANKING_BONUS[Math.min(4, attackDirections(w, battle))];
}

/** Tiles are a fraction of a zone, so a step between them takes a fraction of the time. */
export const TILE_STEP_SPEEDUP = 5;
/** The step between two tiles of the first map, in km: finer tiles are crossed faster, so a road takes as long as before. */
const USUAL_STEP_KM = 200;

const stepShares = new Map<string, number>();
/** 1 for a usual step, more for a short one. */
function shortStep(from: string, to: string): number {
  const key = `${from}>${to}`;
  let share = stepShares.get(key);
  if (share === undefined) {
    const [a, b] = [getTile(from)?.center, getTile(to)?.center];
    const km = a && b ? Math.hypot((a[0] - b[0]) * Math.cos(((a[1] + b[1]) * Math.PI) / 360), a[1] - b[1]) * 111 : USUAL_STEP_KM;
    share = clamp(USUAL_STEP_KM / Math.max(1, km), 0.7, 2.5);
    stepShares.set(key, share);
  }
  return share;
}

/** Sea tiles a troop transport passes between two shores, both ends counted. */
export function seaVoyageTiles(fromZoneId: string, toZoneId: string): number {
  return seaRoute(fromZoneId, toZoneId).length;
}

/** Puts a division on the next tile of its way, ending the move when nothing is left. */
function enterTile(div: DivisionUnit, tileId: string): void {
  div.zoneId = getTile(tileId)!.zoneId;
  div.tileId = tileId;
  div.moveProgress = 0;
  div.moveSeaZoneId = null;
  if (div.path?.[0] === tileId) div.path.shift();
  if (!div.path?.length) {
    delete div.path;
    delete div.byRail;
    div.targetZoneId = null;
  }
}

/** Takes a tile from `loser`; a zone that flips is occupied and may make the loser capitulate. */
function takeTile(w: WorldState, tileId: string, c: number, loser: number): void {
  if (!seizeTile(w, tileId, c, loser)) return;
  const war = findWar(w, c, loser);
  if (war && hasReachedZoneCapitulation(w, loser)) openPeaceConference(w, loser, war, c);
}

/** Speed on the march at home: 4% for each railway level after the first. */
export const railwayMarch = (level: number): number => 1 + 0.04 * Math.max(0, Math.min(10, level) - 1);

/** Progress (of 100) a division makes in a day towards the next tile. */
function marchDailyStep(
  w: WorldState,
  c: number,
  div: DivisionUnit,
  next: LandTile,
  fromZoneId: string,
  supplyStatus: number,
  fromTileId: string = divisionTileId(div),
): number {
  // Ships do not care for the ground: loading, one day for each sea tile, unloading.
  if (div.moveSeaZoneId) return Math.ceil(1000 / voyageDays(fromZoneId, next.zoneId)) / 10;
  const speedMul = TERRAIN_MOVE_SPEED_MUL[next.terrain] * clamp(supplyStatus / 100, 0.4, 1);
  const traitSpeed =
    div.generalId === null ? 0 : (getEffectiveGeneralBonuses(w, c, div.generalId)?.speedBonusPct ?? 0);
  const tileSpeed = getZoneTiles(next.zoneId).length > 1 ? TILE_STEP_SPEEDUP * shortStep(fromTileId, next.id) : 1;
  // The train only helps while the line ahead stays in friendly hands.
  const rail = div.byRail && isFriendly(w, c, getTileOwner(w, next.id)) ? RAIL_SPEEDUP : 1;
  // Good railways and the roads beside them carry the nation's own army across its own land.
  const works = getStrategicZoneById(next.zoneId)?.countryIndex === c && getTileOwner(w, next.id) === c ? railwayMarch(getBuildingCount(w, c, 'railwayLevel')) : 1;
  return works * dryMultiplier(w, c, div.stats, DRY_SPEED_LOSS) * 18 * (div.stats.speed / 5) * speedMul * (1 + traitSpeed) * tileSpeed * rail;
}

/** Days until a marching division reaches the end of its path, if nothing stops it on the way. */
export function marchEtaDays(w: WorldState, div: DivisionUnit): number | null {
  if (!div.targetZoneId) return null;
  let days = 0;
  let from = div.zoneId;
  let fromTile = divisionTileId(div);
  let progress = div.moveProgress;
  for (const id of div.path?.length ? div.path : [div.targetZoneId]) {
    const next = getTile(id);
    if (!next) return null;
    const supply = computeDivisionSupplyStatus(w, div.countryIndex, from);
    days += Math.max(1, Math.ceil((100 - progress) / marchDailyStep(w, div.countryIndex, div, next, from, supply, fromTile)));
    from = next.zoneId;
    fromTile = next.id;
    progress = 0;
  }
  return days;
}

/**
 * Daily deterministic theater movement + ground combat tick.
 * Optimized to skip idle divisions and return immediately when no battles are active.
 */
export function dailyTheaterAndCombatTick(w: WorldState): void {
  // Uses the battles carried over from yesterday, so the first day of an attack gets the full plan.
  cleanTileControl(w);
  dailyHomecomingTick(w);
  dailyFrontPlanningTick(w);
  dailyStrandedDivisionTick(w);
  dailyOccupyOrdersTick(w);
  dailyFrontPlansTick(w);

  // 1. Advance active division movement (skips idle divisions in O(1))
  for (let c = 0; c < w.n; c++) {
    const divs = w.divisions[c];
    if (!divs || divs.length === 0) continue;

    for (const div of divs) {
      if (div.targetZoneId) {
        if (div.entrenchDays) div.entrenchDays = 0;
      } else if ((div.entrenchDays ?? 0) < MAX_ENTRENCH_DAYS) {
        div.entrenchDays = (div.entrenchDays ?? 0) + 1;
      }

      if (div.targetZoneId && div.moveProgress < 100 && !isPursued(w, div) && div.organization < div.stats.organization && getTileOwner(w, divisionTileId(div)) === c) {
        div.organization = r1(Math.min(div.stats.organization, div.organization + orgRecoveryPerDay(div) * afterRetreat(w, div)));
      }

      if (!div.targetZoneId) {
        // Passive organization recovery when stationary (none while defending in a battle)
        const isDefending = w.activeBattles.some(
          (b) => b.defenderIndex === c && (b.tileId ?? b.zoneId) === divisionTileId(div),
        );
        const shocked = (div.noRecoveryUntilDay !== undefined && w.day <= div.noRecoveryUntilDay) || isPursued(w, div);
        if (!isDefending && !shocked && div.organization < div.stats.organization) {
          div.organization = r1(Math.min(div.stats.organization, div.organization + orgRecoveryPerDay(div) * afterRetreat(w, div)));
        }
        continue;
      }

      const targetZone = getStrategicZoneById(div.targetZoneId);
      if (!targetZone) {
        div.targetZoneId = null;
        div.moveProgress = 0;
        div.moveSeaZoneId = null;
        continue;
      }
      // An order without a matching path (or a stale one) heads straight for the city.
      const planned = div.path?.length ? getTile(div.path[div.path.length - 1])?.zoneId : undefined;
      if (planned !== targetZone.id) div.path = [targetZone.id];
      const next = getTile(div.path![0])!;

      div.supplyStatus = computeDivisionSupplyStatus(w, c, div.zoneId);
      const dailyStep = marchDailyStep(w, c, div, next, div.zoneId, div.supplyStatus);
      // Arrived before today without being in the battle yet: airdrop. Attackers already fighting also sit at 100.
      const wasAirdrop =
        div.moveProgress >= 100 &&
        !div.moveSeaZoneId &&
        !w.activeBattles.some(
          (b) => (b.tileId ?? b.zoneId) === next.id && b.attackerIndex === c && b.attackerDivisionIds.includes(div.id),
        );
      div.moveProgress = Math.min(100, r1(div.moveProgress + dailyStep));

      if (div.moveProgress >= 100) {
        const targetOwner = getTileOwner(w, next.id);
        const isHostile = targetOwner !== c && findWar(w, c, targetOwner) !== undefined;

        if (isHostile) {
          const defenders = getDefendingDivisionsOnTile(w, targetOwner, next.id);
          if (defenders.length > 0) {
            startOrJoinGroundBattle(
              w,
              div,
              next.zoneId,
              targetOwner,
              div.moveSeaZoneId !== null,
              wasAirdrop,
              next.id,
            );
            continue;
          }
          // Undefended hostile tile -> taken at once
          takeTile(w, next.id, c, targetOwner);
        }

        enterTile(div, next.id);
        div.supplyStatus = computeDivisionSupplyStatus(w, c, div.zoneId);
      }
    }
  }

  // 2. Resolve active ground battles (zero overhead when no active battles)
  if (!w.activeBattles || w.activeBattles.length === 0) return;

  for (let bi = w.activeBattles.length - 1; bi >= 0; bi--) {
    const battle = w.activeBattles[bi];
    if (!battle) continue; // a peace conference can end several battles at once
    const zone = getStrategicZoneById(battle.zoneId);
    if (!zone) {
      w.activeBattles.splice(bi, 1);
      continue;
    }

    // Refresh participating defender IDs (any reinforcements present in zone)
    const battleTile = getTile(battle.tileId ?? battle.zoneId)!;
    const liveDefenders = getDefendingDivisionsOnTile(w, battle.defenderIndex, battleTile.id);
    battle.defenderDivisionIds = liveDefenders.map((d) => d.id);
    battle.attackerDivisionIds = battle.attackerDivisionIds.filter((id) => {
      const d = findDivision(w, battle.attackerIndex, id);
      return Boolean(d && d.strength > 0);
    });

    if (battle.defenderDivisionIds.length === 0) {
      // Attacker wins by default
      seizeTile(w, battleTile.id, battle.attackerIndex, battle.defenderIndex);
      recordWarContribution(w, battle.attackerIndex, battle.defenderIndex, 1, battle.defenderCasualties);
      for (const aid of battle.attackerDivisionIds) {
        const d = findDivision(w, battle.attackerIndex, aid);
        if (d) enterTile(d, battleTile.id);
      }
      w.activeBattles.splice(bi, 1);
      w.stats.battlesResolved++;
      emitEvent(
        w,
        'battle_resolved',
        battle.attackerIndex,
        battle.defenderIndex,
        [getCause(w, battle.attackerIndex, CAUSE_SLOT.war)],
        100,
        `انتصار هجومي في ${zone.nameAr}`,
      );
      const activeWar = findWar(w, battle.attackerIndex, battle.defenderIndex);
      if (activeWar && hasReachedZoneCapitulation(w, battle.defenderIndex)) {
        openPeaceConference(w, battle.defenderIndex, activeWar, battle.attackerIndex);
      }
      continue;
    }

    if (battle.attackerDivisionIds.length === 0) {
      recordWarContribution(w, battle.defenderIndex, battle.attackerIndex, 1, battle.attackerCasualties);
      w.activeBattles.splice(bi, 1);
      w.stats.battlesResolved++;
      emitEvent(
        w,
        'battle_resolved',
        battle.defenderIndex,
        battle.attackerIndex,
        [getCause(w, battle.defenderIndex, CAUSE_SLOT.war)],
        0,
        `صمود دفاعي في ${zone.nameAr}`,
      );
      continue;
    }

    const attFront = frontLine(w, battle.attackerIndex, battle.attackerDivisionIds, attackerWidth(w, battle));
    const defFront = frontLine(w, battle.defenderIndex, battle.defenderDivisionIds, DEFENDER_WIDTH);

    const attCas = applyCasStrikeInBattle(w, battle.attackerIndex, battle.defenderIndex, battle.zoneId);
    const defCas = applyCasStrikeInBattle(w, battle.defenderIndex, battle.attackerIndex, battle.zoneId);

    const attPow =
      computeSideCombatPower(
        w,
        battle.attackerIndex,
        attFront,
        battleTile.terrain,
        true,
        battle.isAmphibious,
        battle.isAirdrop,
        0,
        battle.defenderIndex,
        battle,
      ) *
      (1 + attCas.damageBonus) *
      weaponMultiplier(w, battle.attackerIndex, battle.defenderIndex, attFront, true, w.day - battle.startedDay) *
      (1 + computeFlankingBonus(w, battle));

    const defPow =
      computeSideCombatPower(
        w,
        battle.defenderIndex,
        defFront,
        battleTile.terrain,
        false,
        false,
        false,
        entrenchmentScale(w, battle),
        battle.attackerIndex,
        battle,
      ) *
      (1 + defCas.damageBonus) *
      weaponMultiplier(w, battle.defenderIndex, battle.attackerIndex, defFront, false);

    const ratio = attPow / Math.max(1, attPow + defPow);
    battle.progress = r1(clamp(battle.progress + (ratio - 0.5) * 26, 0, 100));

    // Apply organization & strength losses deterministically
    const attOrgLoss = r1(clamp((1 - ratio) * 9, 1.5, 9));
    const attStrLoss = r1(clamp((1 - ratio) * 2.4, 0.3, 3.0));
    const defOrgLoss = r1(clamp(ratio * 9, 1.5, 9));
    const defStrLoss = r1(clamp(ratio * 2.4, 0.3, 3.0));

    const war = findWar(w, battle.attackerIndex, battle.defenderIndex);
    /** Applies the strength loss and returns the men it cost. */
    const takeLosses = (c: number, d: DivisionUnit, strLoss: number): number => {
      const before = d.strength;
      // A beaten division falls back as a shell of itself; only a pocket destroys it.
      d.strength = r1(Math.max(Math.min(before, SHATTERED_STRENGTH), before - strLoss));
      // Mercenaries cost the nation no manpower or equipment, so they are not tallied.
      if (!war || d.isMercenary) return Math.round(d.stats.manpowerCost * ((before - d.strength) / 100));
      return recordBattleCasualties(w, war, c, d.stats, before, d.strength);
    };

    for (const aid of attFront) {
      const d = findDivision(w, battle.attackerIndex, aid);
      if (!d) continue;
      const terrainShare = battle.isAmphibious || battle.isAirdrop ? 0 : BREAKTHROUGH_TERRAIN[battleTile.terrain];
      const orgLoss = attOrgLoss * (1 - ARMOR_BREAKTHROUGH * getArmorShare(d.stats) * terrainShare);
      d.organization = r1(Math.max(0, d.organization - orgLoss));
      battle.attackerCasualties += takeLosses(battle.attackerIndex, d, attStrLoss);
      d.experience = r1(Math.min(100, d.experience + 0.8));
    }

    for (const did of defFront) {
      const d = findDivision(w, battle.defenderIndex, did);
      if (!d) continue;
      // Dug-in or not, tanks in the open are hard to shake.
      const steady = 1 - ARMOR_STEADINESS * getArmorShare(d.stats) * BREAKTHROUGH_TERRAIN[battleTile.terrain];
      d.organization = r1(Math.max(0, d.organization - defOrgLoss * steady));
      battle.defenderCasualties += takeLosses(battle.defenderIndex, d, defStrLoss);
      d.experience = r1(Math.min(100, d.experience + 0.8));
    }

    // Reserves count: a side breaks only when none of its divisions can fight.
    const orgLeft = (c: number, ids: number[]) =>
      ids.reduce((sum, id) => {
        const d = findDivision(w, c, id);
        return sum + (d && canFight(d) ? d.organization : 0);
      }, 0);
    const attAliveOrg = orgLeft(battle.attackerIndex, battle.attackerDivisionIds);
    const defAliveOrg = orgLeft(battle.defenderIndex, battle.defenderDivisionIds);

    // Award XP to Generals & Field Marshal on both sides
    awardCombatXp(w, battle.attackerIndex, 3.0);
    awardCombatXp(w, battle.defenderIndex, 3.0);
    addArmyXp(w, battle.attackerIndex, ARMY_XP_PER_BATTLE_DAY);
    addArmyXp(w, battle.defenderIndex, ARMY_XP_PER_BATTLE_DAY);

    // Check battle victory / defeat resolution
    if (battle.progress >= 100 || defAliveOrg <= 0.1 || givesGround(w, battle, battleTile, ratio)) {
      // Checked before the zone changes hands: an encircled defender has nowhere to retreat to.
      const trapped = isDivisionEncircled(w, battle.defenderIndex, battle);
      seizeTile(w, battleTile.id, battle.attackerIndex, battle.defenderIndex);
      recordWarContribution(w, battle.attackerIndex, battle.defenderIndex, 1, battle.defenderCasualties);
      for (const aid of battle.attackerDivisionIds) {
        const d = findDivision(w, battle.attackerIndex, aid);
        if (d) enterTile(d, battleTile.id);
      }
      // Retreat defeated defenders to a neighbouring tile they still hold: the one least crowded and farthest from the enemy.
      const retreatTileId = retreatTile(w, battle.defenderIndex, battleTile);
      if (trapped) {
        for (const did of battle.defenderDivisionIds) surrenderDivision(w, battle.defenderIndex, did, battle.attackerIndex);
      } else if (retreatTileId) {
        applyRetreatShock(w, battle.defenderIndex, battle.defenderDivisionIds, battle);
        for (const did of battle.defenderDivisionIds) {
          const d = findDivision(w, battle.defenderIndex, did);
          if (d) {
            d.zoneId = getTile(retreatTileId)!.zoneId;
            d.tileId = retreatTileId;
            delete d.path;
            d.targetZoneId = null;
            d.moveProgress = 0;
            d.entrenchDays = 0;
            d.retreatedDay = w.day;
            // A hurried retreat leaves men and equipment behind.
            const before = d.strength;
            d.strength = r1(Math.max(Math.min(before, SHATTERED_STRENGTH), before * (1 - RETREAT_LOSS)));
            if (war && !d.isMercenary) battle.defenderCasualties += recordBattleCasualties(w, war, battle.defenderIndex, d.stats, before, d.strength);
          }
        }
      }
      w.activeBattles.splice(bi, 1);
      w.stats.battlesResolved++;
      emitEvent(
        w,
        'battle_resolved',
        battle.attackerIndex,
        battle.defenderIndex,
        [getCause(w, battle.attackerIndex, CAUSE_SLOT.war)],
        100,
        `سيطرة على ${zone.nameAr}`,
      );
      const activeWar = findWar(w, battle.attackerIndex, battle.defenderIndex);
      if (activeWar && hasReachedZoneCapitulation(w, battle.defenderIndex)) {
        openPeaceConference(w, battle.defenderIndex, activeWar, battle.attackerIndex);
      }
    } else if (battle.progress <= 0 || attAliveOrg <= 0.1) {
      applyRetreatShock(w, battle.attackerIndex, battle.attackerDivisionIds, battle);
      recordWarContribution(w, battle.defenderIndex, battle.attackerIndex, 1, battle.attackerCasualties);
      for (const aid of battle.attackerDivisionIds) {
        const d = findDivision(w, battle.attackerIndex, aid);
        if (d) {
          d.targetZoneId = null;
          d.moveProgress = 0;
          d.moveSeaZoneId = null;
        }
      }
      w.activeBattles.splice(bi, 1);
      w.stats.battlesResolved++;
      emitEvent(
        w,
        'battle_resolved',
        battle.defenderIndex,
        battle.attackerIndex,
        [getCause(w, battle.defenderIndex, CAUSE_SLOT.war)],
        0,
        `صد الهجوم في ${zone.nameAr}`,
      );
    }
  }
}
