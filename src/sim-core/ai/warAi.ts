/**
 * The AI's army: it trains within the same limits as the player and fights with the same divisions,
 * tiles and move orders. Each day a nation at war covers its hostile borders, keeps a reserve behind
 * them, answers breakthroughs and attacks where it has the advantage.
 */
import { getTile, getZoneTiles } from '../../data/tiles';
import { cancelDivisionTraining, computeDivisionStats, disbandDivision, queueDivisionTraining } from '../divisions';
import { createViewer } from '../fogOfWar';
import { liberateNation } from '../occupation';
import { armyBattalions, armyUpkeepCeiling, canAiRaiseDivision } from '../systems/military';
import { divisionTileId, getBorderTiles, getCountryStrategicZones, getStrategicZoneById, getTileOwner, moveDivision } from '../theater';
import type { DivisionUnit, WorldState } from '../types';
import { findWar } from '../util';
import { enemiesAtWar } from './assess';

/** Share of the army held behind the front. */
export const AI_RESERVE_SHARE = 0.2;
/** The AI attacks a defended tile only with this much more strength than its defenders. */
export const AI_ATTACK_RATIO = 1.4;
const MIN_FIT_STRENGTH = 25;
const MIN_ATTACK_ORGANIZATION = 0.5;

/** One new division a month at most, armoured while less than a third of the army is. */
export function aiTrainDivision(w: WorldState, c: number): void {
  // A shrunken budget cannot keep the old army: the newest divisions are disbanded.
  while (armyBattalions(w, c) > armyUpkeepCeiling(w, c)) {
    const queued = w.divisionTrainingQueue[c].at(-1);
    const newest = w.divisions[c].filter((d) => !d.isMercenary && !d.targetZoneId).at(-1);
    if (queued) cancelDivisionTraining(w, c, queued.id);
    else if (!newest || !disbandDivision(w, c, newest.id)) break;
  }
  if (w.divisionTrainingQueue[c].length > 0) return;
  const templates = w.divisionTemplates[c];
  if (!templates?.length) return;
  const armoured = w.divisions[c].filter((d) => d.templateId === templates[1]?.id).length;
  const order = armoured * 3 < w.divisions[c].length ? [templates[1], templates[0]] : [templates[0]];
  for (const tpl of order) {
    if (!tpl) continue;
    const stats = computeDivisionStats(tpl, w.customTankStats[c], w.industryLevel[c]);
    if (canAiRaiseDivision(w, c, stats) && queueDivisionTraining(w, c, tpl.id)) return;
  }
}

function power(d: DivisionUnit): number {
  const org = d.stats.organization > 0 ? d.organization / d.stats.organization : 0;
  return d.stats.totalBattalions * (d.strength / 100) * (0.3 + 0.7 * org);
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

function order(w: WorldState, c: number, d: DivisionUnit, tileId: string): boolean {
  // A refused order is the AI's own business, not a message for the screen.
  const error = w.lastCommandError;
  const ok = moveDivision(w, c, d.id, getTile(tileId)!.zoneId, false, tileId).ok;
  w.lastCommandError = error;
  return ok;
}

export function aiWarOrders(w: WorldState, c: number): void {
  const enemies = enemiesAtWar(w, c);
  const army = w.divisions[c];
  if (enemies.length === 0 || !army?.length) return;

  const border = [...new Set(enemies.flatMap((e) => getBorderTiles(w, c, e)))];
  const attacked = new Set(
    w.activeBattles.filter((b) => b.defenderIndex === c).map((b) => b.tileId ?? b.zoneId),
  );
  // Own ground in enemy hands: a breakthrough to close.
  const lost = getCountryStrategicZones(c)
    .flatMap((z) => getZoneTiles(z.id))
    .filter((t) => enemies.includes(getTileOwner(w, t.id)))
    .map((t) => t.id);
  if (border.length === 0 && attacked.size === 0) return;

  const busy = new Set<number>();
  const free = army.filter(
    (d) => !d.targetZoneId && d.strength >= MIN_FIT_STRENGTH && !attacked.has(divisionTileId(d)),
  );
  const holders = new Map<string, number>();
  for (const d of army) holders.set(postOf(d), (holders.get(postOf(d)) ?? 0) + 1);
  const onBorder = new Set(border);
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
  // Defenders are judged only by what this nation can see.
  const viewer = createViewer(w, c);
  const plans = [...targets].map(([tile, attackers]) => {
    const owner = getTileOwner(w, tile);
    const defence = w.divisions[owner]
      .filter((d) => divisionTileId(d) === tile && viewer.seesDivision(d))
      .reduce((sum, d) => sum + power(d), 0);
    const sides = new Set(attackers.map(divisionTileId)).size;
    const attack = attackers.reduce((sum, d) => sum + power(d), 0);
    return { tile, attackers, defence, sides, ratio: defence > 0 ? attack / defence : Infinity };
  });
  // Weakest targets first; among equals, the one that can be hit from more sides (flanks, pockets).
  plans.sort((a, b) => a.defence - b.defence || b.sides - a.sides);
  for (const plan of plans) {
    if (plan.ratio < AI_ATTACK_RATIO) continue;
    // A lone holder may attack only when the target is all it faces: the line then moves with it.
    const canLeave = (d: DivisionUnit) =>
      spare(d) ||
      getTile(divisionTileId(d))!.neighbors.every((n) => n === plan.tile || !enemies.includes(getTileOwner(w, n)));
    let ready = plan.attackers.filter((d) => !busy.has(d.id) && canLeave(d));
    if (ready.reduce((sum, d) => sum + power(d), 0) < plan.defence * AI_ATTACK_RATIO) continue;
    if (plan.defence === 0) ready = ready.slice(0, 1);
    for (const d of ready) send(d, plan.tile);
  }
}

/** Holding conquered land costs money and calm: an AI that can no longer bear it lets the nations go. */
export function aiReleaseUnaffordableLands(w: WorldState, c: number): void {
  if (w.debtToGdp[c] <= 100 && w.stability[c] >= 55 && w.treasury[c] > 0) return;
  const owners = new Set(
    Object.entries(w.zoneControl)
      .filter(([, holder]) => holder === c)
      .map(([zoneId]) => getStrategicZoneById(zoneId)!.countryIndex),
  );
  for (const nation of [...owners].sort((a, b) => a - b)) {
    if (nation !== c && !findWar(w, c, nation)) liberateNation(w, nation, c);
  }
}

/** Daily orders for every AI nation at war. */
export function dailyAiWarTick(w: WorldState): void {
  const fighting = new Set(w.wars.flatMap((war) => [war.attacker, war.defender]));
  for (const c of [...fighting].sort((a, b) => a - b)) {
    if (c !== w.player) aiWarOrders(w, c);
  }
}
