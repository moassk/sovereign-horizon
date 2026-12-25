/**
 * What a war would bring and cost (E11), on one scale: percent of the attacker's yearly GDP. It uses
 * only what the attacker can know, changes nothing and rolls no dice.
 */
import { setPolicies, improveRelations, imposeSanctions } from '../actions';
import { isCoastalCountry } from '../construction';
import { nuclearDeterrenceScore } from '../deterrence';
import { getReadyCasusBelli } from '../diplomacyWar';
import { getEquipmentCount } from '../equipment';
import { estimate } from '../fogOfWar';
import { TRANSPORT_SHIPS_PER_DIVISION } from '../naval';
import { rivalHeat } from '../rivalry';
import { canReachBySea } from '../seaTransport';
import { SUBJECT } from '../subjectRules';
import { overlordOf } from '../subjects';
import { GOV, type WorldState } from '../types';
import { clamp, hasSanctions, isAdjacent, isAllied, militaryPower, projectionScore, rel, sanctionsWeightOn } from '../util';
import { haveContact } from '../warGround';
import { expectedJoiners } from '../warJoiners';
import { myFront } from './assess';

export const WAR_RISK = {
  minWinChance: 0.6,
  /** The gain has to beat the costs by this share of them. */
  minMargin: 0.2,
  /** Strength ratio that gives an even chance: attacking is harder than holding. */
  evenRatio: 1.35,
  helperChance: { overlord: 0.95, bloc: 0.9, guarantee: 0.9, coalition: 0.6, ally: 0.35 },
  maxDebtAfter: 130,
  minStabilityAfter: 25,
  tributeYears: 10,
  /** Share of a nation's GDP its government collects, roughly. */
  incomeOfGdp: 0.25,
  /** Yearly loss for one great power's sanctions: growth and income together. */
  sanctionYearly: 2.4,
  sanctionYears: 2,
  /** What ending a hostile neighbour's threat is worth. */
  threatWorth: 9,
  goalWorth: 1.5,
  nuclearCost: 8,
  /** Divisions a landing across the open sea needs ships for. */
  farDivisions: 3,
  /** What a fully awake old hostility changes (rivalry.ts). */
  rival: { settle: 14, winChance: 0.22, sanctions: 0.75, helpers: 0.4, debt: 40, stability: 8 },
} as const;

export type WarBlocker = 'reach' | 'weak' | 'helpers' | 'money' | 'stability' | 'sanctions' | 'cost';

export interface WarAssessment {
  winChance: number;
  /** Before the chance to win. */
  gains: { labelAr: string; pct: number }[];
  costs: { labelAr: string; pct: number }[];
  /** Gain times the chance to win, minus the costs. */
  net: number;
  go: boolean;
  blocker: WarBlocker | null;
  reasonAr: string;
}

const REASON_AR: Record<WarBlocker, string> = {
  reach: 'قواتنا لا تستطيع الوصول إليها',
  weak: 'فرصة النصر ضعيفة أمام جيشها',
  helpers: 'من سيقف معها أقوى من أن نواجهه',
  money: 'كلفة الحرب تقودنا إلى الإفلاس',
  stability: 'الشارع لا يحتمل حربًا الآن',
  sanctions: 'العقوبات وخسارة التجارة أكبر من المكسب',
  cost: 'الخسائر أكبر من المكسب',
};

const RIVAL_GAIN_AR = 'حسم عداء تاريخي';

const r1 = (v: number) => Math.round(v * 10) / 10;

function canReach(w: WorldState, c: number, target: number): boolean {
  const ships = getEquipmentCount(w, c, 'transportShips');
  if (haveContact(w, c, target)) return isAdjacent(w, c, target) || ships >= TRANSPORT_SHIPS_PER_DIVISION;
  return (
    isCoastalCountry(w.ids[c]) &&
    isCoastalCountry(w.ids[target]) &&
    projectionScore(w, c) > 0.45 &&
    canReachBySea(w, c, target, WAR_RISK.farDivisions)
  );
}

/** How likely `o` is to sanction `c` for attacking `target`. */
function sanctionChance(w: WorldState, o: number, c: number, target: number): number {
  if (isAllied(w, o, c) || hasSanctions(w, o, c)) return 0;
  const friend = isAllied(w, o, target) ? 0.35 : clamp(rel(w, o, target) / 400, 0, 0.2);
  return clamp((-rel(w, o, c) - 10) / 90, 0, 0.6) + friend;
}

function expectedSanctions(w: WorldState, c: number, target: number, heat: number): { weight: number; trade: number } {
  let weight = 0;
  let trade = 0;
  const monthly = new Map<number, number>();
  for (const t of w.resourceTrades) {
    if (!t.active || (t.importerIndex !== c && t.exporterIndex !== c)) continue;
    const other = t.importerIndex === c ? t.exporterIndex : t.importerIndex;
    monthly.set(other, (monthly.get(other) ?? 0) + t.monthlyCostBillions);
  }
  for (let o = 0; o < w.n; o++) {
    if (o === c) continue;
    const p = o === target ? 1 : sanctionChance(w, o, c, target);
    if (o !== target) weight += p * (w.aiTier[o] === 1 ? 1 : w.aiTier[o] === 2 ? 0.45 : 0.15);
    trade += p * (monthly.get(o) ?? 0) * 12;
  }
  // The Security Council acts when tension is high, unless the attacker or an ally of it holds a veto.
  const shielded = ['USA', 'GBR', 'FRA', 'RUS', 'CHN'].some((id) => w.index[id] === c || isAllied(w, w.index[id], c));
  if (!shielded) weight += 1.4 * clamp(w.worldTension / 200, 0, 0.5);
  // In a tense world everyone minds his own quarrels: an old rivalry is punished far less.
  weight *= 1 - WAR_RISK.rival.sanctions * heat;
  trade *= 1 - WAR_RISK.rival.sanctions * heat;
  return {
    weight: Math.min(4 - Math.min(4, sanctionsWeightOn(w, c)), weight),
    trade: (trade / Math.max(1, w.gdpBillions[c])) * 100,
  };
}

/** Nations differ a little in what they dare, never enough to turn a bad war into a good one. */
const boldness = (w: WorldState, c: number): number => (w.gov[c] === GOV.dem ? 0.9 : 1.1);

/** `side`: nations already fighting `target`, when `c` would join their war. */
export function assessWar(w: WorldState, c: number, target: number, side: readonly number[] = []): WarAssessment {
  const seen = (o: number) => estimate(w, c, o, militaryPower(w, o)).guess;
  const near = isAdjacent(w, c, target);
  const mine = militaryPower(w, c) * (near ? 1 : 0.4 + 0.6 * projectionScore(w, c)) + side.reduce((s, o) => s + seen(o), 0);
  const theirs = seen(target);
  const heat = rivalHeat(w, c, target);
  const helpers = expectedJoiners(w, c, target, false).reduce((sum, j) => {
    const reach = isAdjacent(w, j.country, c) || isAdjacent(w, j.country, target) ? 1 : 0.3 + 0.7 * projectionScore(w, j.country);
    return sum + seen(j.country) * reach * WAR_RISK.helperChance[j.reason] * (1 - WAR_RISK.rival.helpers * heat);
  }, 0);
  const chanceAt = (enemy: number) => {
    const ratio = mine / Math.max(1, enemy) / WAR_RISK.evenRatio;
    return (ratio * ratio) / (1 + ratio * ratio);
  };
  const winChance = chanceAt(theirs + helpers);
  const ratio = mine / Math.max(1, theirs + helpers);

  const gdp = Math.max(1, w.gdpBillions[c]);
  const size = w.gdpBillions[target] / gdp;
  const hostility = clamp((-rel(w, c, target) - 30) / 60, 0, 1);
  const gains = [
    { labelAr: 'دولة تابعة تدفع جزءًا من دخلها', pct: size * SUBJECT.incomeShare * WAR_RISK.incomeOfGdp * WAR_RISK.tributeYears * 100 },
    { labelAr: 'الموارد والطاقة', pct: Math.min(6, (Math.max(0, w.energyBalance[target]) / 100) * size * 10) },
    { labelAr: 'إنهاء تهديدها', pct: hostility * Math.min(1.2, theirs / Math.max(1, mine)) * (near ? 1 : 0.4) * WAR_RISK.threatWorth },
    { labelAr: 'هدف سياسي معلن', pct: getReadyCasusBelli(w, c, target) ? WAR_RISK.goalWorth : WAR_RISK.goalWorth / 2 },
    { labelAr: RIVAL_GAIN_AR, pct: heat * WAR_RISK.rival.settle },
  ].map((g) => ({ ...g, pct: r1(Math.min(g.labelAr === RIVAL_GAIN_AR ? WAR_RISK.rival.settle : 12, g.pct) * boldness(w, c)) }));

  const months = clamp(16 / Math.max(0.2, ratio), 4, 30);
  const sanctions = expectedSanctions(w, c, target, heat);
  const army = w.milSpendPct[c] * 2;
  const sneak = w.adjacency[c]
    .filter((o) => o !== target && !isAllied(w, o, c) && rel(w, c, o) < -45)
    .reduce((s, o) => s + clamp(seen(o) / Math.max(1, mine) - 0.6, 0, 1) * 3, 0);
  const sanctionCost = sanctions.weight * WAR_RISK.sanctionYearly * WAR_RISK.sanctionYears * 0.35 + sanctions.trade;
  const costs = [
    { labelAr: 'العقوبات وخسارة التجارة', pct: sanctionCost },
    { labelAr: 'خسائر الجنود والعتاد', pct: army * clamp(0.08 + 0.3 / Math.max(0.2, ratio), 0, 0.8) },
    { labelAr: 'كلفة أشهر الحرب', pct: (months / 12) * 2 * (near ? 1 : 1.5) },
    { labelAr: 'خسارة العلاقات والنفوذ', pct: 0.2 + sanctions.weight * 0.2 },
    { labelAr: 'هجوم جار معاد في غياب الجيش', pct: Math.min(6, sneak) },
    { labelAr: 'خطر السلاح النووي', pct: nuclearDeterrenceScore(w, c, target) * WAR_RISK.nuclearCost },
  ].map((x) => ({ ...x, pct: r1(x.pct) }));

  const gain = gains.reduce((s, g) => s + g.pct, 0) * winChance;
  const cost = costs.reduce((s, x) => s + x.pct, 0);
  const net = r1(gain - cost);

  const debtAfter = w.debtToGdp[c] + costs[1].pct + costs[2].pct + sanctionCost / 2 - (w.treasury[c] / gdp) * 100;
  const stabilityAfter = w.stability[c] - months * 0.8 - sanctions.weight * 2.5;
  const minWinChance = WAR_RISK.minWinChance - WAR_RISK.rival.winChance * heat;
  let blocker: WarBlocker | null = null;
  if (!canReach(w, c, target)) blocker = 'reach';
  else if (winChance < minWinChance) blocker = chanceAt(theirs) >= minWinChance ? 'helpers' : 'weak';
  else if (debtAfter > WAR_RISK.maxDebtAfter + WAR_RISK.rival.debt * heat) blocker = 'money';
  else if (stabilityAfter < WAR_RISK.minStabilityAfter - WAR_RISK.rival.stability * heat) blocker = 'stability';
  else if (net < cost * WAR_RISK.minMargin * (1 - heat) || net <= 0) blocker = sanctionCost > cost / 2 ? 'sanctions' : 'cost';

  return {
    winChance: Math.round(winChance * 100) / 100,
    gains,
    costs,
    net,
    go: blocker === null,
    blocker,
    reasonAr: blocker ? REASON_AR[blocker] : 'المكسب أكبر من الكلفة بوضوح',
  };
}

/** Monthly, during its own war: does going on still bring more than it costs? */
export function warStillWorthIt(w: WorldState, c: number, enemy: number): boolean {
  const now = assessWar(w, c, enemy);
  const front = myFront(w, c, enemy);
  const chance = clamp(now.winChance + front / 150, 0, 1);
  // What is already lost no longer counts: only the losses and months still ahead do.
  const ahead = (now.costs[1].pct + now.costs[2].pct) * (1 - clamp(front, 0, 90) / 100) + now.costs[5].pct;
  return chance >= 0.35 && now.gains.reduce((s, g) => s + g.pct, 0) * chance > ahead * 0.8;
}

/** A war that does not pay leaves the month free for what would change the answer. */
export function aiInsteadOfWar(w: WorldState, c: number, target: number, blocker: WarBlocker): void {
  const friendliestPower = (): number => {
    let best = -1;
    for (let o = 0; o < w.n; o++) {
      if (o === c || o === target || w.aiTier[o] !== 1 || rel(w, c, o) >= 60) continue;
      if (best < 0 || rel(w, c, o) > rel(w, c, best)) best = o;
    }
    return best;
  };
  if (blocker === 'weak') {
    if (w.milSpendPct[c] < 7 && w.debtToGdp[c] < 90 && overlordOf(w, c) === null) {
      setPolicies(w, c, { milSpendPct: w.milSpendPct[c] + 0.25 }, false);
    }
  } else if (blocker === 'money') {
    setPolicies(w, c, { debtRepayment: Math.min(3, w.debtRepayment[c] + 0.3) }, false);
  } else if (blocker === 'stability') {
    setPolicies(w, c, { infraInvestment: Math.min(4, w.infraInvestment[c] + 0.3) }, false);
  } else if (blocker === 'helpers' || blocker === 'sanctions') {
    const o = friendliestPower();
    if (o >= 0) improveRelations(w, c, o);
  } else if (rel(w, c, target) < -65 && !hasSanctions(w, c, target)) {
    imposeSanctions(w, c, target);
  }
}

/** For logs: one line about a war. */
export function describeAssessment(w: WorldState, c: number, target: number, a: WarAssessment): string {
  return `${w.ids[c]} -> ${w.ids[target]} net ${a.net} win ${Math.round(a.winChance * 100)}% (day ${w.day})`;
}
