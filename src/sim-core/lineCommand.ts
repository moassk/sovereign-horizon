/** How an army holds and moves a front line. The AI and the front plans of the player share it. */
import { getTile, getZoneTiles } from '../data/tiles';
import {
  ATTACK_HARD_WEIGHT,
  ATTACK_SOFT_WEIGHT,
  ATTACKER_WIDTH,
  ATTACKER_WIDTH_PER_EXTRA_DIRECTION,
  DEFENDER_WIDTH,
  DEFENSE_STAT_WEIGHT,
  ENTRENCH_DEFENSE_PER_DAY,
  FLANKING_BONUS,
  TERRAIN_DEFENSE_MUL,
} from './combat';
import { createViewer } from './fogOfWar';
import { divisionTileId, getBorderTiles, getCountryStrategicZones, getTileOwner, moveDivision } from './theater';
import type { DivisionUnit, WorldState } from './types';
import { clamp, findWar } from './util';

/** Share of the army held behind the front. */
export const AI_RESERVE_SHARE = 0.2;
/** A defended tile is attacked only with this much more strength than its defenders. */
export const AI_ATTACK_RATIO = 1.4;
const MIN_FIT_STRENGTH = 25;
/** Divisions that stay in a capital on the front line when the others attack. */
const CAPITAL_GUARD = 3;
const MIN_ATTACK_ORGANIZATION = 0.5;

/** What a division can put into a fight today, by the same measures the battle uses. */
function fitness(d: DivisionUnit): number {
  const org = d.stats.organization > 0 ? d.organization / d.stats.organization : 0;
  return (d.strength / 100) * Math.max(0.15, org) * clamp(d.supplyStatus / 100, 0.35, 1);
}

const attackPower = (d: DivisionUnit): number =>
  (d.stats.softAttack * ATTACK_SOFT_WEIGHT + d.stats.hardAttack * ATTACK_HARD_WEIGHT) * fitness(d);

/** Terrain and the holes dug since the division stopped count for the defender. */
const defencePower = (d: DivisionUnit, tileId: string): number =>
  (d.stats.defense * DEFENSE_STAT_WEIGHT + d.stats.softAttack * 0.25) * fitness(d) *
  TERRAIN_DEFENSE_MUL[getTile(tileId)!.terrain] * (1 + (d.entrenchDays ?? 0) * ENTRENCH_DEFENSE_PER_DAY);

/** Only the divisions that fit into the battle count: the rest waits behind them. */
const front = (powers: number[], width: number): number =>
  powers.sort((a, b) => b - a).slice(0, width).reduce((sum, p) => sum + p, 0);

function attackStrength(attackers: DivisionUnit[]): number {
  const sides = new Set(attackers.map(divisionTileId)).size;
  return front(attackers.map(attackPower), ATTACKER_WIDTH + Math.max(0, sides - 1) * ATTACKER_WIDTH_PER_EXTRA_DIRECTION) *
    (1 + FLANKING_BONUS[Math.min(4, sides)]);
}

/** Where a division is, or is going. */
function postOf(d: DivisionUnit): string {
  return d.targetZoneId ? (d.path?.[d.path.length - 1] ?? d.targetZoneId) : divisionTileId(d);
}

function distance(a: string, b: string): number {
  const [ax, ay] = getTile(a)!.center;
  const [bx, by] = getTile(b)!.center;
  return (ax - bx) ** 2 + (ay - by) ** 2;
}

/** True when a division that takes this tile would stand with the enemy's divisions on most sides. */
function isPocket(w: WorldState, c: number, tileId: string, sees: (d: DivisionUnit) => boolean): boolean {
  const around = getTile(tileId)?.neighbors ?? [];
  const manned = around.filter((n) => {
    const owner = getTileOwner(w, n);
    return owner !== c && findWar(w, c, owner) && w.divisions[owner].some((d) => divisionTileId(d) === n && sees(d));
  }).length;
  return manned >= 3 && manned * 2 > around.length;
}

function order(w: WorldState, c: number, d: DivisionUnit, tileId: string): boolean {
  // A refused order is the AI's own business, not a message for the screen.
  const error = w.lastCommandError;
  const ok = moveDivision(w, c, d.id, getTile(tileId)!.zoneId, false, tileId).ok;
  w.lastCommandError = error;
  return ok;
}

export interface LineOptions {
  /** Own tiles to hold; absent: the whole border with the enemies. */
  border?: string[];
  /** Enemy tiles the attack heads for: nearer ones come first. */
  goals?: readonly string[];
  attack: boolean;
}

/**
 * One day of orders for `army` along its line: cover the front, answer breakthroughs, thicken the
 * thin parts and attack where it has the advantage, without walking into a pocket.
 */
export function commandLine(w: WorldState, c: number, army: DivisionUnit[], enemies: number[], options: LineOptions): void {
  const border = options.border ?? [...new Set(enemies.flatMap((e) => getBorderTiles(w, c, e)))];
  const attacked = new Set(
    w.activeBattles.filter((b) => b.defenderIndex === c).map((b) => b.tileId ?? b.zoneId),
  );
  // Own ground in enemy hands: a breakthrough to close.
  const lost = getCountryStrategicZones(c)
    .flatMap((z) => getZoneTiles(z.id))
    .filter((t) => enemies.includes(getTileOwner(w, t.id)))
    .map((t) => t.id);
  if (border.length === 0 && attacked.size === 0) return;

  // Defenders are judged only by what this nation can see.
  const viewer = createViewer(w, c);
  const defenceOf = (tileId: string) =>
    front(
      w.divisions[getTileOwner(w, tileId)]
        .filter((d) => divisionTileId(d) === tileId && viewer.seesDivision(d))
        .map((d) => defencePower(d, tileId)),
      DEFENDER_WIDTH,
    );

  // An attack still on the march is called off when the target has filled up in the meantime.
  if (options.attack) {
    const coming = new Map<string, DivisionUnit[]>();
    for (const d of army) {
      const next = d.targetZoneId && !d.moveSeaZoneId ? d.path?.[0] : undefined;
      if (!next || d.moveProgress >= 100 || !enemies.includes(getTileOwner(w, next))) continue;
      coming.set(next, [...(coming.get(next) ?? []), d]);
    }
    for (const [tileId, attackers] of coming) {
      if (w.activeBattles.some((b) => b.attackerIndex === c && (b.tileId ?? b.zoneId) === tileId)) continue;
      if (attackStrength(attackers) >= defenceOf(tileId)) continue;
      for (const d of attackers) {
        d.targetZoneId = null;
        d.moveProgress = 0;
        delete d.path;
      }
    }
  }

  const busy = new Set<number>();
  const free = army.filter(
    (d) => !d.targetZoneId && d.strength >= MIN_FIT_STRENGTH && !attacked.has(divisionTileId(d)),
  );
  const holders = new Map<string, number>();
  for (const d of army) holders.set(postOf(d), (holders.get(postOf(d)) ?? 0) + 1);
  const onBorder = new Set(border);
  const capital = getTile(`${w.ids[c]}_capital`)?.id;
  const guard = Math.min(CAPITAL_GUARD, Math.max(1, Math.floor(army.length / 4)));
  /** A division that can leave its post without opening a hole in the line. */
  const spare = (d: DivisionUnit) =>
    !busy.has(d.id) && (!onBorder.has(divisionTileId(d)) || holders.get(divisionTileId(d))! > 1);
  const send = (d: DivisionUnit, tileId: string) => {
    const from = divisionTileId(d);
    if (!order(w, c, d, tileId)) return false;
    holders.set(from, holders.get(from)! - 1);
    holders.set(tileId, (holders.get(tileId) ?? 0) + 1);
    busy.add(d.id);
    return true;
  };
  const sendNearest = (tileId: string) => {
    const candidates = free.filter((d) => spare(d) && divisionTileId(d) !== tileId);
    candidates.sort((a, b) => distance(divisionTileId(a), tileId) - distance(divisionTileId(b), tileId));
    return candidates.some((d) => send(d, tileId));
  };

  // 1. No hostile border stays empty while a division is available.
  for (const tile of border) {
    if (!holders.get(tile)) sendNearest(tile);
  }

  // 2. The reserve answers breakthroughs first: it reinforces attacked tiles and marches on lost ones.
  const reserveSize = Math.min(Math.floor(army.length * AI_RESERVE_SHARE), Math.max(0, army.length - border.length));
  for (const tile of [...attacked, ...lost]) sendNearest(tile);

  // 3. Beyond the reserve, spare divisions thicken the thinnest parts of the line.
  let behind = free.filter((d) => !busy.has(d.id) && !onBorder.has(divisionTileId(d))).length;
  while (behind > reserveSize && border.length > 0) {
    const thinnest = border.reduce((best, t) => ((holders.get(t) ?? 0) < (holders.get(best) ?? 0) ? t : best));
    const interior = free.filter((d) => !busy.has(d.id) && !onBorder.has(divisionTileId(d)));
    interior.sort((a, b) => distance(divisionTileId(a), thinnest) - distance(divisionTileId(b), thinnest));
    if (!interior.some((d) => send(d, thinnest))) break;
    behind--;
  }

  if (!options.attack) return;

  // 4. Attack with the advantage, from every side that touches the target.
  const fresh = free.filter(
    (d) => !busy.has(d.id) && d.organization >= d.stats.organization * MIN_ATTACK_ORGANIZATION,
  );
  const targets = new Map<string, DivisionUnit[]>();
  for (const d of fresh) {
    for (const next of getTile(divisionTileId(d))?.neighbors ?? []) {
      if (!enemies.includes(getTileOwner(w, next))) continue;
      const list = targets.get(next);
      if (list) list.push(d);
      else targets.set(next, [d]);
    }
  }
  const plans = [...targets].map(([tile, attackers]) => {
    const defence = defenceOf(tile);
    const sides = new Set(attackers.map(divisionTileId)).size;
    const attack = attackStrength(attackers);
    return { tile, attackers, defence, sides, ratio: defence > 0 ? attack / defence : Infinity };
  });
  const goals = options.goals ?? [];
  const toGoal = (tile: string) => goals.reduce((best, g) => Math.min(best, distance(tile, g)), Infinity);
  const far = new Map(plans.map((p) => [p.tile, goals.length > 0 ? toGoal(p.tile) : 0]));
  // Weakest targets first; among equals, the one that can be hit from more sides (flanks, pockets).
  plans.sort((a, b) => a.defence - b.defence || b.sides - a.sides || far.get(a.tile)! - far.get(b.tile)!);
  for (const plan of plans) {
    if (plan.ratio < AI_ATTACK_RATIO) continue;
    if (isPocket(w, c, plan.tile, viewer.seesDivision)) continue;
    // A post is given up only when the target is all it faces: the line then moves with it. Otherwise
    // some divisions stay behind, more of them in the capital.
    const leaving = new Map<string, number>();
    const canLeave = (d: DivisionUnit) => {
      const from = divisionTileId(d);
      if (from !== capital && getTile(from)!.neighbors.every((n) => n === plan.tile || !enemies.includes(getTileOwner(w, n)))) return true;
      const gone = leaving.get(from) ?? 0;
      if (onBorder.has(from) && holders.get(from)! - gone <= (from === capital ? guard : 1)) return false;
      leaving.set(from, gone + 1);
      return true;
    };
    let ready = plan.attackers.filter((d) => !busy.has(d.id) && canLeave(d));
    if (attackStrength(ready) < plan.defence * AI_ATTACK_RATIO) continue;
    if (plan.defence === 0) ready = ready.slice(0, 1);
    for (const d of ready) send(d, plan.tile);
  }
}
