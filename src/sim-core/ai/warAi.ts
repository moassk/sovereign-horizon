/**
 * The AI's army: it trains within the same limits as the player and fights with the same divisions,
 * tiles and move orders. Each day a nation at war covers its hostile borders, keeps a reserve behind
 * them, answers breakthroughs and attacks where it has the advantage.
 */
import { cancelDivisionTraining, computeDivisionStats, disbandDivision, queueDivisionTraining } from '../divisions';
import { liberateNation } from '../occupation';
import { armyBattalions, armyUpkeepCeiling, canAiRaiseDivision, startingArmyBattalions } from '../systems/military';
import { updateAiPlans } from '../frontPlans';
import { commandLine } from '../lineCommand';
import { getZoneSovereign } from '../theater';
import { expeditionDivisions } from '../seaTransport';
import type { DivisionUnit, WorldState } from '../types';
import { findWar, isAdjacent, isAtWar, rel } from '../util';
import { armyStats } from '../researchValues';
import { computeForceUpkeep, isCreditRefused } from '../economy';
import { enemiesAtWar } from './assess';
import { mayInvest } from './plan';
import { aiExpeditionOrders, aiSendExpedition } from './expeditionAi';

export { AI_ATTACK_RATIO, AI_RESERVE_SHARE } from '../lineCommand';

/** One new division a month at most, armoured while less than a third of the army is. */
export function aiTrainDivision(w: WorldState, c: number): void {
  // A shrunken budget cannot keep the old army: the newest divisions are disbanded.
  while (armyBattalions(w, c) > armyUpkeepCeiling(w, c)) {
    const queued = w.divisionTrainingQueue[c].at(-1);
    const newest = w.divisions[c].filter((d) => !d.isMercenary && !d.targetZoneId).at(-1);
    if (queued) cancelDivisionTraining(w, c, queued.id);
    else if (!newest || !disbandDivision(w, c, newest.id)) break;
  }
  const war = isAtWar(w, c);
  // Divisions the budget does not cover go home, the newest first, while the money is short. What ships
  // and aircraft cost, in service or in storage, is no reason: fewer soldiers would not lower it. A
  // passing budget cut does not dissolve the core of the army of 2000; only lost credit does.
  const upkeep = computeForceUpkeep(w, c);
  if (!war && upkeep.divisionsB > upkeep.budgetB && w.monthlyNet[c] < 0) {
    const newest = w.divisions[c].filter((d) => !d.isMercenary && !d.targetZoneId).at(-1);
    const core = isCreditRefused(w, c) ? 0 : startingArmyBattalions(w, c) * CORE_ARMY_SHARE;
    if (newest && w.divisions[c].length > 1 && armyBattalions(w, c) - newest.stats.totalBattalions >= core) disbandDivision(w, c, newest.id);
    return;
  }
  if (w.divisionTrainingQueue[c].length > 0 || !mayInvest(w, c)) return;
  // Quality before number: the divisions it has are filled first, and stay within the budget.
  if (!war) {
    const own = w.divisions[c].filter((d) => !d.isMercenary);
    if (own.some((d) => d.strength < FILLED_STRENGTH)) return;
    const perDivision = upkeep.divisionsB / Math.max(1, own.length);
    if (upkeep.totalB + perDivision > upkeep.budgetB * ARMY_BUDGET_SHARE) return;
  }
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

/** Peacetime rules for a new division: every other one is at this strength, and upkeep stays below this share of the budget. */
const FILLED_STRENGTH = 90;
const ARMY_BUDGET_SHARE = 0.95;
/** Share of the army of 2000 that a nation at peace keeps through lean years. */
const CORE_ARMY_SHARE = 0.8;

/** Neighbours at war with this much more army than its own make a nation stand on the defensive. */
export const OUTNUMBERED = 1.2;

/** Attacking on every border at once wears out the smaller army; it digs in and holds instead. */
export function isOutnumbered(w: WorldState, c: number, enemies: readonly number[]): boolean {
  // Weapons count as much as numbers.
  const army = (n: number) => {
    const equipped = armyStats(w, n);
    return w.divisions[n].reduce((sum, d) => sum + d.strength * (equipped(d.stats).softAttack + equipped(d.stats).defense), 0);
  };
  const near = enemies.filter((e) => isAdjacent(w, c, e));
  // One enemy is a duel: there the odds of each battle decide.
  return near.length > 1 && near.reduce((sum, e) => sum + army(e), 0) > army(c) * OUTNUMBERED;
}

/** Daily orders of one AI nation at war: the same line command the player's front plans use. */
export function aiWarOrders(w: WorldState, c: number): void {
  const enemies = enemiesAtWar(w, c);
  if (enemies.length === 0 || !w.divisions[c]?.length) return;
  updateAiPlans(w, c, enemies);
  const goals = w.frontPlans.filter((p) => p.countryIndex === c).flatMap((p) => p.goalTiles);
  // Wars over the sea have their own army: it sails once a week and fights from the host's land.
  const abroad = new Set<DivisionUnit>();
  for (const enemy of enemies) {
    if (isAdjacent(w, c, enemy)) continue;
    if (w.day % 7 === c % 7) aiSendExpedition(w, c, enemy);
    for (const d of expeditionDivisions(w, c, enemy)) abroad.add(d);
    aiExpeditionOrders(w, c, enemy);
  }
  commandLine(w, c, abroad.size > 0 ? w.divisions[c].filter((d) => !abroad.has(d)) : w.divisions[c], enemies, { goals, attack: !isOutnumbered(w, c, enemies), cautious: enemies.filter((e) => isAdjacent(w, c, e)).length > 1 });
}

/** Holding conquered land costs money and calm: an AI that can no longer bear it lets the nations go. */
export function aiReleaseUnaffordableLands(w: WorldState, c: number): void {
  if (w.debtToGdp[c] <= 100 && w.stability[c] >= 55 && w.treasury[c] > 0) return;
  const owners = new Set(
    Object.entries(w.zoneControl)
      .filter(([, holder]) => holder === c)
      .map(([zoneId]) => getZoneSovereign(w, zoneId)),
  );
  for (const nation of [...owners].sort((a, b) => a - b)) {
    if (nation !== c && !findWar(w, c, nation)) liberateNation(w, nation, c);
  }
}

/** A neighbour below these relations is watched, and one with this many divisions at the border is answered. */
const WATCHED_RELATIONS = -20;

/**
 * Once a week in peace: divisions stand on the borders with neighbours that are no friends, as many as
 * those have massed there and the army can spare, and some stay in the capital. No border with such a
 * neighbour is left empty while a division is free.
 */
export function aiPeacePosture(w: WorldState, c: number): void {
  const army = w.divisions[c].filter((d) => !d.isMercenary);
  const watched = w.adjacency[c].filter((o) => o !== c && w.divisions[o].length > 0 && rel(w, c, o) <= WATCHED_RELATIONS);
  if (army.length < 2 || watched.length === 0) return;
  commandLine(w, c, army, watched, { attack: false });
}

/** Daily orders for every AI nation at war, and once a week for the others. */
export function dailyAiWarTick(w: WorldState): void {
  const fighting = new Set(w.wars.flatMap((war) => [war.attacker, war.defender]));
  for (let c = 0; c < w.n; c++) if (c !== w.player && !fighting.has(c) && (w.day + c) % 7 === 0) aiPeacePosture(w, c);
  for (const c of [...fighting].sort((a, b) => a - b)) {
    if (c !== w.player) aiWarOrders(w, c);
  }
}
