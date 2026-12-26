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
import { capitalZoneId, divisionTileId, getBorderTiles, getCountryStrategicZones, getTileOwner, moveDivision } from './theater';
import { armyStats } from './researchValues';
import type { DivisionUnit, WorldState } from './types';
import { clamp, findWar } from './util';

/** Share of the army held behind the front. */
export const AI_RESERVE_SHARE = 0.2;
/** A defended tile is attacked only with this much more strength than its defenders. */
export const AI_ATTACK_RATIO = 1.4;
const MIN_FIT_STRENGTH = 25;
const MAX_SHIFTS_PER_DAY = 3;
/** Divisions sent to a capital under attack in one day. */
const CAPITAL_RELIEF = 2;
/** Divisions that stay in a capital on the front line when the others attack. */
const CAPITAL_GUARD = 3;
const MIN_ATTACK_ORGANIZATION = 0.5;

/** A quiet front makes a general bolder: after this many days without a battle he accepts these odds. */
export const BOLD_RATIO = 1.1;
const BOLD_AFTER_DAYS = 120;
/** Extra divisions a capital or a large city on the line is worth. */
const CAPITAL_WORTH = 2;
const CITY_WORTH = 0.5;

/** What a division can put into a fight today, by the same measures the battle uses. */
function fitness(d: DivisionUnit): number {
  const org = d.stats.organization > 0 ? d.organization / d.stats.organization : 0;
  return (d.strength / 100) * Math.max(0.15, org) * clamp(d.supplyStatus / 100, 0.35, 1);
}

const attackPower = (d: DivisionUnit, stats: Stats): number =>
  (stats.softAttack * ATTACK_SOFT_WEIGHT + stats.hardAttack * ATTACK_HARD_WEIGHT) * fitness(d);

type Stats = Pick<DivisionUnit['stats'], 'softAttack' | 'hardAttack' | 'defense'>;

/** Terrain and the holes dug since the division stopped count for the defender. */
const defencePower = (d: DivisionUnit, tileId: string, stats: Stats): number =>
  (stats.defense * DEFENSE_STAT_WEIGHT + stats.softAttack * 0.25) * fitness(d) *
  TERRAIN_DEFENSE_MUL[getTile(tileId)!.terrain] * (1 + (d.entrenchDays ?? 0) * ENTRENCH_DEFENSE_PER_DAY);

/** Only the divisions that fit into the battle count: the rest waits behind them. */
const front = (powers: number[], width: number): number =>
  powers.sort((a, b) => b - a).slice(0, width).reduce((sum, p) => sum + p, 0);

function attackStrength(attackers: DivisionUnit[], equipped: (s: DivisionUnit['stats']) => Stats): number {
  const sides = new Set(attackers.map(divisionTileId)).size;
  return front(attackers.map((d) => attackPower(d, equipped(d.stats))), ATTACKER_WIDTH + Math.max(0, sides - 1) * ATTACKER_WIDTH_PER_EXTRA_DIRECTION) *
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

/** The tile of a zone's main city carries the id of the zone. */
const isCityTile = (tileId: string): boolean => getTile(tileId)?.zoneId === tileId;

export interface LineOptions {
  /** Own tiles to hold; absent: the whole border with the enemies. */
  border?: string[];
  /** Enemy tiles the attack heads for: nearer ones come first. */
  goals?: readonly string[];
  attack: boolean;
  /** With enemies on several sides only divisions their post can spare go forward. */
  cautious?: boolean;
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
  const ours = armyStats(w, c);
  const theirs = new Map(enemies.map((e) => [e, armyStats(w, e)] as const));
  const defenceOf = (tileId: string) =>
    front(
      w.divisions[getTileOwner(w, tileId)]
        .filter((d) => divisionTileId(d) === tileId && viewer.seesDivision(d))
        .map((d) => defencePower(d, tileId, theirs.get(d.countryIndex)?.(d.stats) ?? d.stats)),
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
      if (attackStrength(attackers, ours) >= defenceOf(tileId)) continue;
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
  const capital = capitalZoneId(c);
  const guard = Math.min(CAPITAL_GUARD, Math.max(1, Math.floor(army.length / 4)));
  // Enemies in sight of a post, shared among the posts they threaten; a capital and a city are worth more.
  // All that stand before the capital count against it: a siege is answered while it gathers, not once it storms.
  const facing = new Map<string, number>();
  for (const e of enemies) {
    for (const d of w.divisions[e]) {
      if (!viewer.seesDivision(d)) continue;
      const posts = (getTile(divisionTileId(d))?.neighbors ?? []).filter((t) => onBorder.has(t));
      for (const t of posts) facing.set(t, (facing.get(t) ?? 0) + d.strength / 100 / (t === capital ? 1 : posts.length));
    }
  }
  /** How many divisions a post still wants. */
  const need = (tile: string): number =>
    (facing.get(tile) ?? 0) + (tile === capital ? CAPITAL_WORTH : isCityTile(tile) ? CITY_WORTH : 0) - (holders.get(tile) ?? 0);
  /** A division that can leave its post without opening a hole in the line. */
  const spare = (d: DivisionUnit) =>
    !busy.has(d.id) && (!onBorder.has(divisionTileId(d)) || holders.get(divisionTileId(d))! > (divisionTileId(d) === capital ? guard : 1));
  /** One its post can do without: what it faces is still answered when the division is gone. */
  const surplus = (d: DivisionUnit) => spare(d) && (!onBorder.has(divisionTileId(d)) || need(divisionTileId(d)) <= -1);
  const send = (d: DivisionUnit, tileId: string) => {
    const from = divisionTileId(d);
    if (!order(w, c, d, tileId)) return false;
    holders.set(from, holders.get(from)! - 1);
    holders.set(tileId, (holders.get(tileId) ?? 0) + 1);
    busy.add(d.id);
    return true;
  };
  const sendNearest = (tileId: string, from: (d: DivisionUnit) => boolean = spare) => {
    const candidates = free.filter((d) => from(d) && divisionTileId(d) !== tileId);
    candidates.sort((a, b) => distance(divisionTileId(a), tileId) - distance(divisionTileId(b), tileId));
    return candidates.some((d) => send(d, tileId));
  };

  // 1. No hostile border stays empty while a division is available.
  for (const tile of border) {
    if (!holders.get(tile)) sendNearest(tile);
  }

  // 2. The reserve answers breakthroughs first: it reinforces attacked tiles and marches on lost ones.
  const reserveSize = Math.min(Math.floor(army.length * AI_RESERVE_SHARE), Math.max(0, army.length - border.length));
  for (const tile of attacked) {
    if (tile !== capital) sendNearest(tile, surplus);
    // The capital is worth thinning every other post for, while it is weaker than what attacks it.
    else for (let i = 0; i < CAPITAL_RELIEF && need(tile) > -1; i++) if (!sendNearest(tile)) break;
  }
  // Lost ground is retaken with enough divisions or not at all: feeding them in one by one empties the line.
  for (const tile of lost) {
    const there = enemies.reduce((sum, e) => sum + w.divisions[e].reduce((s, d) => s + (divisionTileId(d) === tile && viewer.seesDivision(d) ? d.strength / 100 : 0), 0), 0);
    const going = holders.get(tile) ?? 0;
    const missing = Math.ceil(there * AI_ATTACK_RATIO) + 1 - going;
    if (missing <= 0 || (going === 0 && free.filter((d) => surplus(d)).length < missing)) continue;
    for (let i = 0; i < missing; i++) if (!sendNearest(tile, surplus)) break;
  }

  // 3. Beyond the reserve, spare divisions thicken the thinnest parts of the line.
  let behind = free.filter((d) => !busy.has(d.id) && !onBorder.has(divisionTileId(d))).length;
  while (behind > reserveSize && border.length > 0) {
    const thinnest = border.reduce((best, t) => (need(t) > need(best) ? t : best));
    const interior = free.filter((d) => !busy.has(d.id) && !onBorder.has(divisionTileId(d)));
    interior.sort((a, b) => distance(divisionTileId(a), thinnest) - distance(divisionTileId(b), thinnest));
    if (!interior.some((d) => send(d, thinnest))) break;
    behind--;
  }

  // 3b. Mass answers mass: a stack that faces little sends one division to the post that faces more.
  for (let moves = 0; moves < MAX_SHIFTS_PER_DAY && border.length > 1; moves++) {
    const neediest = border.reduce((best, t) => (need(t) > need(best) ? t : best));
    const giver = free
      .filter((d) => spare(d) && onBorder.has(divisionTileId(d)) && need(neediest) - need(divisionTileId(d)) >= 2 && (divisionTileId(d) !== capital || holders.get(capital!)! > guard))
      .sort((a, b) => need(divisionTileId(a)) - need(divisionTileId(b)) || distance(divisionTileId(a), neediest) - distance(divisionTileId(b), neediest))[0];
    if (!giver || !send(giver, neediest)) break;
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
    const attack = attackStrength(attackers, ours);
    return { tile, attackers, defence, sides, ratio: defence > 0 ? attack / defence : Infinity };
  });
  const goals = options.goals ?? [];
  const toGoal = (tile: string) => goals.reduce((best, g) => Math.min(best, distance(tile, g)), Infinity);
  const far = new Map(plans.map((p) => [p.tile, goals.length > 0 ? toGoal(p.tile) : 0]));
  // Weakest targets first; among equals, the one that can be hit from more sides (flanks, pockets).
  plans.sort((a, b) => a.defence - b.defence || b.sides - a.sides || far.get(a.tile)! - far.get(b.tile)!);
  const quiet = Math.max(0, ...w.wars.filter((x) => x.attacker === c || x.defender === c).map((x) => w.day - (x.lastBattleDay ?? x.startDay)));
  const odds = AI_ATTACK_RATIO - (AI_ATTACK_RATIO - BOLD_RATIO) * Math.min(1, quiet / BOLD_AFTER_DAYS);
  /** An enemy tile whose divisions could march into a post left empty: beaten ones cannot. */
  const threat = (tile: string) => {
    const owner = getTileOwner(w, tile);
    return enemies.includes(owner) && w.divisions[owner].some((d) => divisionTileId(d) === tile && viewer.seesDivision(d) && d.organization >= d.stats.organization * MIN_ATTACK_ORGANIZATION);
  };
  for (const plan of plans) {
    if (plan.ratio < odds) continue;
    if (isPocket(w, c, plan.tile, viewer.seesDivision)) continue;
    // A post is given up only when the target is the only danger it faces: the line then moves with it. Otherwise
    // some divisions stay behind, more of them in the capital.
    const leaving = new Map<string, number>();
    const canLeave = (d: DivisionUnit) => {
      const from = divisionTileId(d);
      if (!options.cautious && from !== capital && getTile(from)!.neighbors.every((n) => n === plan.tile || !(plan.defence > 0 && plan.ratio >= 3 ? threat(n) : enemies.includes(getTileOwner(w, n))))) return true;
      const gone = leaving.get(from) ?? 0;
      if (onBorder.has(from) && holders.get(from)! - gone <= (from === capital ? guard : 1)) return false;
      if (options.cautious && onBorder.has(from) && need(from) + gone > -1) return false;
      leaving.set(from, gone + 1);
      return true;
    };
    let ready = plan.attackers.filter((d) => !busy.has(d.id) && canLeave(d));
    if (attackStrength(ready, ours) < plan.defence * odds) continue;
    if (plan.defence === 0) ready = ready.slice(0, 1);
    for (const d of ready) send(d, plan.tile);
  }
}
