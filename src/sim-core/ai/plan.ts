/**
 * The plan of every AI nation: recover, grow, catch up with a rival or arm against a threat. It is
 * reviewed twice a year from the real situation, and at once in an emergency. It only decides how
 * the nation uses the same levers, prices and limits as the player.
 */
import { COUNTRIES } from '../../data/countries';
import { setPolicies } from '../actions';
import { dayToDate } from '../calendar';
import { emitEvent, getCause, isWorthLogging } from '../causality';
import { getBuildingCount } from '../construction';
import { PP_COSTS } from '../economy';
import { moneyLevel } from '../moneyTrouble';
import { CAUSE_SLOT, type AiPlan, type AiPlanKind, type BudgetPillarLevel, type WorldState } from '../types';
import { clamp, isAtWar, rel } from '../util';
import { threat } from './assess';

export const REVIEW_MONTHS = 6;
/** Trouble that starts a recovery, before it is a crisis; and the calm that ends it. */
export const TROUBLE = { debt: 100, inflation: 10, stability: 35 } as const;
const HEALED = { debt: 85, inflation: 7, stability: 48 } as const;
export const THREAT_TO_ARM = 0.75;
const THREAT_TO_STAND_DOWN = 0.5;
/** Behind its rivals by this much on two counts, a nation tries to catch up. */
const BEHIND = 0.85;
const RIVALS = 3;
/** Months between two changes of policy outside a recovery. */
const POLICY_MONTHS = 3;
const RESERVE_MONTHS = 2;
const HOARD_MONTHS = 12;

export const PLAN_AR: Record<AiPlanKind, string> = {
  recover: 'التعافي',
  grow: 'النمو',
  catchUp: 'اللحاق بالمنافسين',
  arm: 'التسلح',
};

type Measure = 'income' | 'factories' | 'research' | 'army';
const MEASURE_AR: Record<Measure, string> = {
  income: 'دخل الفرد',
  factories: 'المصانع',
  research: 'الأبحاث',
  army: 'جودة الجيش',
};

const myTurn = (w: WorldState, c: number, everyMonths: number): boolean => {
  const d = dayToDate(w.day);
  return (d.year * 12 + d.month) % everyMonths === c % everyMonths;
};

/** Average strength and experience of the divisions, 0 to 1.5. */
export function armyQuality(w: WorldState, c: number): number {
  const divs = w.divisions[c].filter((d) => !d.isMercenary);
  if (divs.length === 0) return 0;
  return divs.reduce((sum, d) => sum + (d.strength / 100) * (1 + d.experience / 200), 0) / divs.length;
}

const MEASURES: Record<Measure, (w: WorldState, c: number) => number> = {
  income: (w, c) => (w.gdpBillions[c] * 1000) / Math.max(0.05, w.populationM[c]),
  factories: (w, c) => getBuildingCount(w, c, 'civilianFactory') + getBuildingCount(w, c, 'militaryFactory'),
  research: (w, c) => 5 + w.research[c].done.length,
  army: armyQuality,
};

/** Two or three neighbours or equals it measures itself against: those nearest in size first. */
export function rivalsOf(w: WorldState, c: number): number[] {
  const distance = (o: number) => Math.abs(Math.log(w.gdpBillions[o] / w.gdpBillions[c]));
  const near = new Set(w.adjacency[c]);
  return w.ids
    .map((_, o) => o)
    .filter((o) => o !== c && (near.has(o) || w.aiTier[o] === w.aiTier[c]) && distance(o) < Math.log(4))
    // A neighbour counts as closer, a hostile one more so.
    .map((o) => ({ o, d: distance(o) - (near.has(o) ? 0.8 : 0) + Math.min(0, rel(w, c, o)) / 100 }))
    .sort((a, b) => a.d - b.d || a.o - b.o)
    .slice(0, RIVALS)
    .map((x) => x.o);
}

/** The measures in which the nation is behind the average of its rivals, the worst first. */
export function gaps(w: WorldState, c: number, rivals: readonly number[]): Measure[] {
  if (rivals.length === 0) return [];
  return (Object.keys(MEASURES) as Measure[])
    .map((m) => {
      const theirs = rivals.reduce((sum, o) => sum + MEASURES[m](w, o), 0) / rivals.length;
      return { m, share: theirs > 0 ? MEASURES[m](w, c) / theirs : 1 };
    })
    .filter((x) => x.share < BEHIND)
    .sort((a, b) => a.share - b.share)
    .map((x) => x.m);
}

/** What is wrong with the money or the calm of a nation; null when it may plan ahead. */
function troubleAr(w: WorldState, c: number, limits: { debt: number; inflation: number; stability: number }): string | null {
  if (w.stability[c] <= limits.stability) return `الاستقرار ${Math.round(w.stability[c])}`;
  if (w.debtToGdp[c] >= limits.debt) return `الدين ${Math.round(w.debtToGdp[c])}% من الناتج`;
  if (w.inflation[c] >= limits.inflation) return `التضخم ${Math.round(w.inflation[c])}%`;
  if (moneyLevel(w, c) >= 2) return 'الخزينة تحت الصفر';
  return null;
}

function choose(w: WorldState, c: number): Omit<AiPlan, 'sinceDay'> {
  const before = w.aiPlans[c]?.kind;
  const rivals = rivalsOf(w, c);
  const trouble = troubleAr(w, c, before === 'recover' ? HEALED : TROUBLE);
  if (trouble) return { kind: 'recover', reasonAr: trouble, rivals, behind: [] };
  if (isAtWar(w, c)) return { kind: 'arm', reasonAr: 'الدولة في حرب', rivals, behind: [] };
  if (threat(w, c) > (before === 'arm' ? THREAT_TO_STAND_DOWN : THREAT_TO_ARM)) {
    const foe = [...w.adjacency[c]].sort((a, b) => rel(w, c, a) - rel(w, c, b) || a - b)[0];
    return { kind: 'arm', reasonAr: foe === undefined ? 'تهديد خارجي' : `تهديد من ${COUNTRIES[foe].nameAr}`, rivals, behind: [] };
  }
  const behind = gaps(w, c, rivals);
  if (behind.length >= 2) {
    return { kind: 'catchUp', reasonAr: `متأخرة عن المنافسين في ${behind.map((m) => MEASURE_AR[m]).join(' و')}`, rivals, behind };
  }
  return { kind: 'grow', reasonAr: 'الوضع مستقر ولا خطر قريب', rivals, behind };
}

const CAUSE: Record<AiPlanKind, number> = {
  recover: CAUSE_SLOT.debt,
  grow: CAUSE_SLOT.gdp,
  catchUp: CAUSE_SLOT.gdp,
  arm: CAUSE_SLOT.war,
};

/** Is a new plan due: the half-yearly review, a new war, or trouble the plan does not deal with? */
function reviewIsDue(w: WorldState, c: number, plan: AiPlan | null): boolean {
  if (!plan || myTurn(w, c, REVIEW_MONTHS)) return true;
  if (plan.kind === 'recover') return false;
  return troubleAr(w, c, TROUBLE) !== null || (plan.kind !== 'arm' && isAtWar(w, c));
}

export function reviewPlan(w: WorldState, c: number): void {
  const old = w.aiPlans[c];
  if (!reviewIsDue(w, c, old)) return;
  const next = choose(w, c);
  w.aiPlans[c] = { ...next, sinceDay: old?.kind === next.kind ? old.sinceDay : w.day };
  if (old?.kind === next.kind || !isWorthLogging(w, c)) return;
  emitEvent(w, 'ai_policy_stabilize', c, -1, [getCause(w, c, CAUSE[next.kind])], w.debtToGdp[c], `خطة ${PLAN_AR[next.kind]}: ${next.reasonAr}`);
}

export const planKind = (w: WorldState, c: number): AiPlanKind => w.aiPlans[c]?.kind ?? 'grow';

/** In a recovery nothing new is bought, except for the defense of a nation at war. */
export const mayInvest = (w: WorldState, c: number): boolean => planKind(w, c) !== 'recover' || isAtWar(w, c);

/** Most the armed forces may take, in percent of GDP: a share of the income that grows with the danger. */
export function militaryShareCap(w: WorldState, c: number): number {
  const income = (w.monthlyIncome[c] * 1200) / Math.max(0.1, w.gdpBillions[c]);
  return income * (isAtWar(w, c) ? 0.5 : 0.15 + 0.12 * threat(w, c));
}

const toward = (now: number, goal: number, step: number): number => (goal > now ? Math.min(goal, now + step) : Math.max(goal, now - step));

/** The budget of the plan: a small step each time, judged by the balance of the last week. */
export function planPolicies(w: WorldState, c: number): void {
  const kind = planKind(w, c);
  if (kind !== 'recover' && !myTurn(w, c, POLICY_MONTHS)) return;
  const balance = w.budgetBalance[c];
  const calm = w.stability[c] >= 45;
  let tax = w.taxLevel[c];
  let infra = w.infraInvestment[c];
  let repay = w.debtRepayment[c];
  let mil = w.milSpendPct[c];
  let edu = Math.round(w.eduBudget[c]) as BudgetPillarLevel;
  let sec = Math.round(w.secBudget[c]) as BudgetPillarLevel;
  let welfare = Math.round(w.welfareBudget[c]) as BudgetPillarLevel;
  const cap = militaryShareCap(w, c);
  const danger = kind === 'arm' || isAtWar(w, c);
  const behind = w.aiPlans[c]?.behind ?? [];

  if (kind === 'recover') {
    if (balance < (w.debtToGdp[c] > HEALED.debt ? 2.5 : 1)) {
      // High taxes cost calm: a restless nation saves on spending first.
      tax = toward(tax, calm ? 31 : 26, 1);
      infra = toward(infra, 1.2, 0.3);
      if (!danger) mil = toward(mil, Math.min(mil, 1), 0.15);
      if (edu === 2) edu = 1;
    }
    // The whole surplus, and part of a hoard, goes to the debt: only what is repaid brings it down.
    if (w.debtToGdp[c] > HEALED.debt || w.inflation[c] > HEALED.inflation) {
      const cashMonths = w.treasury[c] / Math.max(0.01, w.monthlyExpenses[c]);
      repay = toward(repay, clamp(balance + (cashMonths > RESERVE_MONTHS ? 2 : 0), 0.4, 5), 0.6);
    }
    // Overheating stops first, whatever the balance.
    if (w.inflation[c] > HEALED.inflation) infra = Math.min(infra, 2.4);
    if (!calm) {
      tax = Math.min(tax, Math.max(26, tax - 1));
      if (balance > -3) welfare = 2;
      else sec = Math.max(1, sec) as BudgetPillarLevel;
    }
  } else {
    // Without a cash reserve it saves first: buildings and arms are paid from the treasury.
    const saving = w.treasury[c] < w.monthlyExpenses[c] * RESERVE_MONTHS ? 1.5 : 0;
    // Cash beyond a year of spending is put to work: lower taxes, more investment and less debt.
    const hoard = w.treasury[c] > w.monthlyExpenses[c] * HOARD_MONTHS ? 2.5 : 0;
    const goal = (kind === 'grow' ? -0.5 : -1.5) + saving - hoard;
    const spare = balance - goal;
    if (spare > 0.4) {
      // Under a threat the spare money goes to defense first.
      infra = toward(infra, kind === 'arm' ? Math.min(infra, 2.2) : kind === 'catchUp' && behind.includes('income') ? 3.4 : 3, 0.3);
      if (spare > 1.2 || behind.includes('research')) edu = 2;
      if (spare > 1.5 && w.corruption[c] > 45) sec = 2;
      if (spare > 2 && infra >= 2.8) tax = toward(tax, 17, 0.6);
      if (w.debtToGdp[c] > (hoard > 0 ? 20 : 60)) repay = toward(repay, 2.5, 0.3);
      else repay = toward(repay, 0.4, 0.3);
    } else if (spare < -0.4) {
      tax = toward(tax, 28, 0.8);
      infra = toward(infra, 1.6, 0.2);
      if (spare < -1.5) edu = Math.min(1, edu) as BudgetPillarLevel;
      if (spare < -2.5 && welfare === 2) welfare = 1;
    }
    if (kind === 'arm') mil = toward(mil, Math.max(mil, cap), balance < -3 ? 0.15 : 0.35);
    // Spare money also goes to the army, within its share of the income.
    else if (spare > (behind.includes('army') ? 0 : 1)) mil = toward(mil, Math.max(mil, cap * 0.95), 0.15);
  }
  // An army above its share of the income is cut when the money is short.
  if (!isAtWar(w, c) && mil > cap && balance < 0) mil = toward(w.milSpendPct[c], cap, 0.2);

  const pillars = edu !== Math.round(w.eduBudget[c]) || sec !== Math.round(w.secBudget[c]) || welfare !== Math.round(w.welfareBudget[c]);
  if (w.politicalPower[c] < (pillars ? PP_COSTS.policyPillarShift : PP_COSTS.policySliderShift)) return;
  setPolicies(
    w,
    c,
    {
      taxLevel: clamp(tax, 10, 38),
      infraInvestment: infra,
      debtRepayment: repay,
      milSpendPct: mil,
      ...(pillars ? { eduBudget: edu, secBudget: sec, welfareBudget: welfare } : {}),
    },
    false,
  );
}

/** The plan in words, for the developer panel. */
export function planTextAr(w: WorldState, c: number): string | null {
  const plan = w.aiPlans[c];
  if (!plan) return null;
  const rivals = plan.rivals.map((o) => COUNTRIES[o].nameAr).join('، ');
  const days = w.day - plan.sinceDay;
  return `${PLAN_AR[plan.kind]} (منذ ${days} يومًا) — ${plan.reasonAr}.${rivals ? ` تقارن نفسها مع: ${rivals}.` : ''}`;
}
