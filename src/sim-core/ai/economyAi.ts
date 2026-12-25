/**
 * The AI's factories, arms contracts and resource deals, through the player's own functions and
 * prices. A deal is never signed with the player: that is the player's to accept.
 */
import { dayToDate } from '../calendar';
import { getAirbaseCapacity } from '../air';
import { getAvailableCivilianFactories, getBuildingCount } from '../construction';
import { computeCashflow } from '../economy';
import { getEquipmentCount } from '../equipment';
import { getImportQuote, orderImport } from '../imports';
import { LEASE_FEE_B, LEASE_MONTHS, rentCapacity } from '../leases';
import { createPledge, PLEDGE_AMOUNT } from '../pledges';
import { canProduceLocally, NAVAL_ITEMS, setLineItem } from '../production';
import {
  cancelResourceTrade,
  createResourceTrade,
  getResourceTradeQuote,
  isResourceTradeBlocked,
  recomputeStrategicResources,
} from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCES, type EquipmentType, type WorldState } from '../types';
import { rel } from '../util';
import { PER_DIVISION } from '../weapons';
import { MAX_DEBT_PCT, threat } from './assess';
import { mayInvest } from './plan';

/** Covered needs at which a line may be given up, and below which an item counts as short. */
const SURPLUS_COVER = 3;
const SHORT_COVER = 0.5;
const SHORT_COVER_AT_WAR = 1;
/** Months between two looks at the factory lines, and between two resource deals. */
const LINE_REVIEW_MONTHS = 6;
const DEAL_REVIEW_MONTHS = 3;
/** Cash held for each contract: this many times its price (arms) or its monthly cost (resources). */
const ARMS_CASH_FACTOR = 4;
const MONTHS_OF_CASH = 6;
const MONTHS_OF_SAVINGS = 24;
const MAX_ARMS_CONTRACTS = 2;
const MAX_RESOURCE_CONTRACTS = 3;
const MAX_PLEDGES = 1;
const MAX_AI_LEASES = 1;
/** A shortage worth a contract, as a share of what the nation consumes. */
const DEFICIT_SHARE = 0.1;
const MIN_DEAL = 2;
/** Only a shortage this deep is worth a factory. */
const PLEDGE_DEFICIT_SHARE = 0.4;
/** The seller keeps this share of its surplus. */
const SELLER_RESERVE = 0.2;

const monthNumber = (w: WorldState): number => {
  const d = dayToDate(w.day);
  return d.year * 12 + d.month;
};
/** Nations take turns, so the world's deals do not all fall in one month. */
const myTurn = (w: WorldState, c: number, everyMonths: number): boolean => monthNumber(w) % everyMonths === c % everyMonths;

/** What the army needs in store of each item; items without a clear need are left out. */
export function equipmentNeeds(w: WorldState, c: number): Partial<Record<EquipmentType, number>> {
  const divisions = w.divisions[c]?.length ?? 0;
  const needs: Partial<Record<EquipmentType, number>> = {};
  if (divisions === 0) return needs;
  // Replacements for a tenth of the army.
  const spares = Math.max(1, divisions / 10);
  for (const item of ['infantryGear', 'armor', 'artillery', 'supportGear'] as const) {
    const perDivision = w.divisions[c].reduce((sum, d) => sum + d.stats.equipmentCost[item], 0) / divisions;
    if (perDivision > 0) needs[item] = perDivision * spares;
  }
  for (const [item, each] of Object.entries(PER_DIVISION)) needs[item as EquipmentType] = divisions * each * 0.5;
  const planes = getAirbaseCapacity(w, c);
  if (planes > 0) {
    needs.fighters = planes / 2;
    needs.casBombers = planes / 2;
  }
  return needs;
}

const cover = (w: WorldState, c: number, item: EquipmentType, need: number): number =>
  need > 0 ? getEquipmentCount(w, c, item) / need : Infinity;

/** Items short of their need, the shortest first. */
function shortages(w: WorldState, c: number, atWar: boolean): Array<[EquipmentType, number]> {
  const limit = atWar ? SHORT_COVER_AT_WAR : SHORT_COVER;
  return (Object.entries(equipmentNeeds(w, c)) as Array<[EquipmentType, number]>)
    .filter(([item, need]) => cover(w, c, item, need) < limit)
    .sort((a, b) => cover(w, c, a[0], a[1]) - cover(w, c, b[0], b[1]) || a[0].localeCompare(b[0]));
}

/** Twice a year one line may move from the item in greatest plenty to the one in shortest supply. */
function aiFactoryLine(w: WorldState, c: number, atWar: boolean): void {
  if (!myTurn(w, c, LINE_REVIEW_MONTHS) || getBuildingCount(w, c, 'militaryFactory') < 1) return;
  const lines = w.factoryLines[c];
  const wanted = shortages(w, c, atWar).find(([item]) => !NAVAL_ITEMS.has(item) && canProduceLocally(w, c, item))?.[0];
  if (!lines || !wanted || lines.filter((l) => l.active && l.item === wanted).length > 1) return;
  const needs = equipmentNeeds(w, c);
  let best = -1;
  let plenty = SURPLUS_COVER;
  lines.forEach((line, i) => {
    const need = needs[line.item];
    if (need === undefined || line.item === wanted) return;
    // A line for something the nation may not build is idle, and costs nothing to move.
    const has = canProduceLocally(w, c, line.item) ? cover(w, c, line.item, need) : Infinity;
    if (has > plenty) [best, plenty] = [i, has];
  });
  if (best >= 0) setLineItem(w, c, best, wanted);
}

/** Buys abroad what it cannot build, and in war also what it cannot build fast enough. */
function aiArmsImport(w: WorldState, c: number, atWar: boolean): void {
  if (w.debtToGdp[c] > MAX_DEBT_PCT || w.importContracts.filter((k) => k.buyer === c).length >= MAX_ARMS_CONTRACTS) return;
  for (const [item, need] of shortages(w, c, atWar)) {
    if (!atWar && canProduceLocally(w, c, item)) continue;
    if (w.importContracts.some((k) => k.buyer === c && k.item === item)) continue;
    const missing = Math.ceil(need - getEquipmentCount(w, c, item));
    for (const amount of [missing, Math.ceil(missing / 4)]) {
      const quote = getImportQuote(w, c, item, amount);
      if (!quote.ok || quote.supplier === w.player || w.treasury[c] < quote.costB * ARMS_CASH_FACTOR) continue;
      if (orderImport(w, c, item, amount)) return;
    }
  }
}

const net = (w: WorldState, c: number, r: number): number => w.resourceNet[c * STRATEGIC_RESOURCE_COUNT + r];
/** What a nation would part with. */
const forSale = (w: WorldState, c: number, r: number): number => Math.floor(net(w, c, r) * (1 - SELLER_RESERVE));

function isShortOf(w: WorldState, c: number, r: number): boolean {
  const i = c * STRATEGIC_RESOURCE_COUNT + r;
  return w.resourceDeficit[i] >= MIN_DEAL && w.resourceDeficit[i] > w.resourceCons[i] * DEFICIT_SHARE;
}

function mayDeal(w: WorldState, a: number, b: number): boolean {
  return a !== b && a !== w.player && b !== w.player && rel(w, a, b) >= 0 && !isResourceTradeBlocked(w, a, b);
}

const tradesOf = (w: WorldState, c: number) => w.resourceTrades.filter((t) => t.active && t.importerIndex === c);

/** One contract between two AI nations, if the buyer can carry it for months. */
function sign(w: WorldState, buyer: number, seller: number, r: number): boolean {
  // A nation without cash cannot carry any contract.
  if (w.treasury[buyer] <= 0 || tradesOf(w, buyer).length >= MAX_RESOURCE_CONTRACTS) return false;
  const short = Math.ceil(w.resourceDeficit[buyer * STRATEGIC_RESOURCE_COUNT + r]);
  const resource = STRATEGIC_RESOURCES[r];
  // Contracts hold civilian factories: at least half of them stay at home.
  const byFactories = Math.floor(getAvailableCivilianFactories(w, buyer) / 2) * 8;
  const amount = Math.min(short, forSale(w, seller, r), byFactories, 80);
  if (amount < MIN_DEAL) return false;
  const quote = getResourceTradeQuote(w, buyer, seller, resource, amount);
  if (!quote.canCreate || w.treasury[buyer] < quote.monthlyCostBillions * MONTHS_OF_CASH) return false;
  // Paid out of income, or out of savings that last for years.
  const months = computeCashflow(w, buyer).net >= quote.monthlyCostBillions ? MONTHS_OF_CASH : MONTHS_OF_SAVINGS;
  if (w.treasury[buyer] < quote.monthlyCostBillions * months) return false;
  return createResourceTrade(w, buyer, seller, resource, amount) !== null;
}

function aiResources(w: WorldState, c: number, inDanger: boolean): void {
  // Contracts it no longer needs are given up in any month; unpaid ones end by themselves.
  for (const t of tradesOf(w, c)) {
    const r = STRATEGIC_RESOURCES.indexOf(t.resource);
    if (net(w, c, r) > t.amount * 1.5) cancelResourceTrade(w, c, t.id);
  }
  if (!myTurn(w, c, DEAL_REVIEW_MONTHS)) return;
  const others = w.ids.map((_, o) => o).filter((o) => mayDeal(w, c, o));
  const friendliest = (list: number[]) => list.sort((a, b) => rel(w, c, b) - rel(w, c, a) || a - b);

  for (let r = 0; r < STRATEGIC_RESOURCE_COUNT; r++) {
    if (!isShortOf(w, c, r)) continue;
    const sellers = friendliest(others.filter((o) => forSale(w, o, r) >= MIN_DEAL));
    if (sellers.some((o) => sign(w, c, o, r))) return;
    // Without the cash, a nation in danger lets a factory work for the supplier instead.
    if (!inDanger) continue;
    const partner = sellers.find((o) => forSale(w, o, r) >= PLEDGE_AMOUNT);
    if (partner === undefined || w.pledges.filter((p) => p.owner === c).length >= MAX_PLEDGES) continue;
    const i = c * STRATEGIC_RESOURCE_COUNT + r;
    if (w.resourceDeficit[i] < w.resourceCons[i] * PLEDGE_DEFICIT_SHARE || getAvailableCivilianFactories(w, c) < 4) continue;
    if (createPledge(w, c, partner, STRATEGIC_RESOURCES[r], 'civilianFactory').ok) {
      recomputeStrategicResources(w);
      return;
    }
  }
  // Plenty of its own is offered to the friends who lack it.
  for (let r = 0; r < STRATEGIC_RESOURCE_COUNT; r++) {
    if (forSale(w, c, r) < MIN_DEAL) continue;
    if (friendliest(others.filter((o) => isShortOf(w, o, r))).some((o) => sign(w, o, c, r))) return;
  }
}

/** A nation in danger, with cash to spare, rents a military factory from a friend. */
function aiRent(w: WorldState, c: number): void {
  if (w.leases.filter((l) => l.tenant === c).length >= MAX_AI_LEASES) return;
  if (w.debtToGdp[c] > MAX_DEBT_PCT || w.treasury[c] < LEASE_FEE_B * LEASE_MONTHS * 2) return;
  const lessor = w.ids
    .map((_, o) => o)
    .filter((o) => mayDeal(w, c, o) && w.aiTier[o] <= 2 && getBuildingCount(w, o, 'militaryFactory') >= 4)
    .sort((a, b) => rel(w, c, b) - rel(w, c, a) || a - b)[0];
  if (lessor !== undefined) rentCapacity(w, c, lessor, 'militaryFactory');
}

/** Once a month, for every nation. In a recovery nothing new is bought. */
export function aiEconomy(w: WorldState, c: number, atWar: boolean): void {
  aiFactoryLine(w, c, atWar);
  if (mayInvest(w, c)) aiArmsImport(w, c, atWar);
  const inDanger = atWar || threat(w, c) > 0.75;
  aiResources(w, c, inDanger);
  if (inDanger && mayInvest(w, c)) aiRent(w, c);
}
