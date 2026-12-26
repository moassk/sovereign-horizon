/**
 * Research: a few slots, a speed that follows the nation's research points, and days that depend on
 * how early an item is taken up. The finished items are read by researchValues.ts.
 */
import { RESEARCH_BY_ID, RESEARCH_ITEMS, type ResearchItem } from '../data/research';
import { dayToDate, daysInYear } from './calendar';
import { emitEvent, isWorthLogging } from './causality';
import { getCompanyLevel } from './companies';
import { spendTreasuryOrDebt } from './economy';
import { shiftGauge } from './palestineState';
import { treeValue } from './systems/treeValues';
import type { ResearchItemView, ResearchView, WorldState } from './types';

export const START_SLOTS = 2;
/** What each slot after the first two needs: items finished in the campaign, and points a month. */
export const EXTRA_SLOTS = [{ finished: 4, points: 10 }, { finished: 12, points: 14 }] as const;

/** Points at which an item takes exactly the days of the table. */
const NORMAL_POINTS = 10;
const MIN_SPEED = 0.6;
const MAX_SPEED = 1.5;
/** Extra days for the years an item is taken up early, and more for each further year: two years early take 3.8 times as long. */
const EARLY = { perYear: 0.9, perYearSquared: 0.2575 };
const LATE_PER_YEAR = 0.06;
const LATE_FLOOR = 0.7;
/** Days saved on the lines of a weapon the nation learned to build from others. */
const KNOW_HOW = 0.25;

/** Students abroad: their yearly price in percent of GDP for each level, and when they come home. */
export const SCHOLARSHIP_COST_PCT = 0.05;
export const SCHOLARSHIP_YEARS = 4;
export const MAX_SCHOLARSHIP_LEVEL = 2;
const POINTS_PER_CLASS = 0.5;
const MAX_CLASS_POINTS = 4;

const r1 = (v: number) => Math.round(v * 10) / 10;

export function researchSources(w: WorldState, c: number): { labelAr: string; points: number }[] {
  const universities = [1, 2, 4][Math.round(Math.min(2, Math.max(0, w.eduBudget[c])))];
  const centers = (getCompanyLevel(w, c, 'techComms') - 1) * 1.5;
  const home = w.research[c].classes.reduce((sum, k) => sum + (k.homeDay <= w.day ? k.level : 0), 0);
  // The logarithm keeps the largest economies from running away.
  const gdp = 2.2 * Math.log(1 + w.gdpBillions[c] / 20);
  const sources = [
    { labelAr: 'حصة ثابتة من الناتج', points: gdp },
    { labelAr: 'الجامعات (ميزانية التعليم)', points: universities },
    { labelAr: 'مراكز البحث (شركة التقنية)', points: centers },
    { labelAr: 'خريجو الابتعاث', points: Math.min(MAX_CLASS_POINTS, home * POINTS_PER_CLASS) },
  ];
  const sum = sources.reduce((s, x) => s + x.points, 0);
  const tree = (sum * treeValue(w, c, 'researchSpeed')) / 100;
  sources.push({ labelAr: 'قرارات الشجرة', points: tree });
  const calm = 0.6 + 0.4 * Math.min(1, w.stability[c] / 70);
  sources.push({ labelAr: 'ضعف الاستقرار', points: (sum + tree) * (calm - 1) });
  return sources.map((s) => ({ ...s, points: r1(s.points) })).filter((s) => s.points !== 0);
}

export const researchPoints = (w: WorldState, c: number): number => r1(researchSources(w, c).reduce((s, x) => s + x.points, 0));

/** Days of the table done in one day. */
const speedOf = (points: number): number => Math.min(MAX_SPEED, Math.max(MIN_SPEED, 0.6 + (0.4 * points) / NORMAL_POINTS));

export function researchSlots(w: WorldState, c: number, points = researchPoints(w, c)): number {
  let slots = START_SLOTS;
  for (const need of EXTRA_SLOTS) {
    if (w.research[c].finished < need.finished || points < need.points) break;
    slots++;
  }
  return slots;
}

function yearFraction(day: number): number {
  const { year } = dayToDate(day);
  let start = 0;
  for (let y = 2000; y < year; y++) start += daysInYear(y);
  return year + (day - start) / daysInYear(year);
}

/** Work days of an item taken up on `day`: slower before its year, down to 70% after it. */
export function researchDays(item: ResearchItem, day: number): number {
  const now = yearFraction(day);
  const early = item.year - now;
  const late = now - (item.year + 1);
  const mul = early > 0 ? 1 + early * EARLY.perYear + early * early * EARLY.perYearSquared : late > 0 ? Math.max(LATE_FLOOR, 1 - late * LATE_PER_YEAR) : 1;
  return Math.round(item.days * mul);
}

/** Licences and transferred know-how: the nation builds a weapon it could not build by itself. */
const hasKnowHow = (w: WorldState, c: number, item: ResearchItem): boolean =>
  item.weapon !== undefined && (treeValue(w, c, 'unlockLocalArms') > 0 || w.licenses.some((l) => l.country === c && l.item === item.weapon));

const workDays = (w: WorldState, c: number, item: ResearchItem): number =>
  Math.round(researchDays(item, w.day) * (hasKnowHow(w, c, item) ? 1 - KNOW_HOW : 1));

type Answer = { ok: true } | { ok: false; reasonAr: string };
const no = (reasonAr: string): Answer => ({ ok: false, reasonAr });

const openTo = (w: WorldState, c: number, item: ResearchItem): boolean => item.nation === undefined || item.nation === w.ids[c];

/** Why an item cannot be started, slots aside. */
function lockedBy(w: WorldState, c: number, item: ResearchItem): string | null {
  return item.after && !w.research[c].done.includes(item.after) ? `يحتاج: ${RESEARCH_BY_ID.get(item.after)!.nameAr}` : null;
}

export function startResearch(w: WorldState, c: number, itemId: string): Answer {
  const item = RESEARCH_BY_ID.get(itemId);
  if (!item || !openTo(w, c, item)) return no('البحث غير معروف');
  const r = w.research[c];
  if (r.done.includes(itemId)) return no('هذا البحث مكتمل');
  if (r.active.some((a) => a.id === itemId)) return no('هذا البحث جارٍ بالفعل');
  const locked = lockedBy(w, c, item);
  if (locked) return no(locked);
  const slots = researchSlots(w, c);
  if (r.active.length >= slots) return no(`كل خانات البحث مشغولة (${slots})`);
  r.active.push({ id: itemId, total: workDays(w, c, item), done: 0 });
  return { ok: true };
}

/** The work done so far is lost. */
export function cancelResearch(w: WorldState, c: number, itemId: string): Answer {
  const r = w.research[c];
  if (!r.active.some((a) => a.id === itemId)) return no('هذا البحث ليس جاريًا');
  r.active = r.active.filter((a) => a.id !== itemId);
  return { ok: true };
}

export function setScholarships(w: WorldState, c: number, level: number): Answer {
  if (!Number.isInteger(level) || level < 0 || level > MAX_SCHOLARSHIP_LEVEL) return no('مستوى الابتعاث غير صالح');
  w.research[c].scholarships = level;
  return { ok: true };
}

function complete(w: WorldState, c: number, itemId: string): void {
  const item = RESEARCH_BY_ID.get(itemId)!;
  const r = w.research[c];
  r.active = r.active.filter((a) => a.id !== itemId);
  r.done.push(itemId);
  r.finished++;
  for (const g of ['resilience', 'institutions'] as const) if (item.effects[g]) shiftGauge(w, g, item.effects[g], true);
  if (item.effects.antiShipMissiles) w.antiShipMissiles[c] = 1;
  if (isWorthLogging(w, c)) emitEvent(w, 'policy_change', c, -1, [], item.year, `بحث: ${item.nameAr}`);
}

/** Developer mode: everything under way is finished now. */
export function completeActiveResearch(w: WorldState, c: number): boolean {
  const ids = w.research[c].active.map((a) => a.id);
  for (const id of ids) complete(w, c, id);
  return ids.length > 0;
}

/** On 1 January the students of the year leave, and their price is paid. */
function sendStudents(w: WorldState, c: number): void {
  const r = w.research[c];
  if (r.scholarships === 0) return;
  const pct = SCHOLARSHIP_COST_PCT * r.scholarships;
  spendTreasuryOrDebt(w, c, (w.gdpBillions[c] * pct) / 100, pct);
  r.classes.push({ homeDay: w.day + SCHOLARSHIP_YEARS * 365, level: r.scholarships });
}

/** The AI looks for free slots this often. */
const AI_DAYS = 15;

export function dailyResearchTick(w: WorldState): void {
  const { day, month } = dayToDate(w.day);
  const newYear = w.day > 0 && month === 0 && day === 1;
  for (let c = 0; c < w.n; c++) {
    const r = w.research[c];
    if (newYear) sendStudents(w, c);
    if (r.active.length > 0) {
      if (r.speed === 0 || w.day % 7 === 0) r.speed = Math.round(speedOf(researchPoints(w, c)) * 1000) / 1000;
      for (const a of r.active) a.done += r.speed;
      for (const a of r.active.filter((x) => x.done >= x.total)) complete(w, c, a.id);
    }
    if (c !== w.player && (w.day + c) % AI_DAYS === 0) aiResearch(w, c);
  }
}

const GENERATION_WORTH = 1.7;

/** The quickest useful item first: the economy in peace, weapons in war. Items ahead of their time are slow, so they wait. */
function aiResearch(w: WorldState, c: number): void {
  const r = w.research[c];
  // Rich and calm nations send students abroad.
  r.scholarships = w.treasury[c] > 0 && w.debtToGdp[c] < 60 && w.aiPlans[c]?.kind !== 'recover' ? 1 : 0;
  const slots = researchSlots(w, c);
  if (r.active.length >= slots) return;
  const atWar = w.wars.some((x) => x.attacker === c || x.defender === c);
  const coast = w.merchantConvoys[c] > 0;
  // A generation is worth more than a single improvement.
  const weight = (i: ResearchItem) =>
    (i.category === 'industry' ? (atWar ? 0.8 : 1.4) : i.category === 'navy' && !coast ? 0.3 : 1) * (i.generation === undefined ? 1 : GENERATION_WORTH);
  const open = RESEARCH_ITEMS.filter((i) => openTo(w, c, i) && !r.done.includes(i.id) && !r.active.some((a) => a.id === i.id) && !lockedBy(w, c, i))
    .map((i) => ({ id: i.id, cost: workDays(w, c, i) / weight(i) }))
    .sort((a, b) => a.cost - b.cost);
  for (const { id } of open.slice(0, slots - r.active.length)) startResearch(w, c, id);
}

export function buildResearchView(w: WorldState, c: number): ResearchView {
  const r = w.research[c];
  const sources = researchSources(w, c);
  const pointsPerMonth = r1(sources.reduce((s, x) => s + x.points, 0));
  const slots = researchSlots(w, c, pointsPerMonth);
  const speed = speedOf(pointsPerMonth);
  const year = dayToDate(w.day).year;
  const items = RESEARCH_ITEMS.filter((i) => openTo(w, c, i)).map((i): ResearchItemView => {
    const active = r.active.find((a) => a.id === i.id);
    const done = r.done.includes(i.id);
    const locked = done || active ? null : lockedBy(w, c, i);
    return {
      id: i.id,
      nameAr: i.nameAr,
      category: i.category,
      branch: i.branch,
      ...(i.generation !== undefined ? { generation: i.generation } : {}),
      lineAr: i.lineAr,
      year: i.year,
      daysNow: Math.ceil(workDays(w, c, i) / speed),
      timing: year < i.year ? 'early' : year > i.year ? 'late' : 'onTime',
      effectAr: i.effectAr,
      ...(i.noteAr ? { noteAr: i.noteAr } : {}),
      state: done ? 'done' : active ? 'active' : locked ? 'locked' : 'open',
      ...(locked ? { reasonAr: locked } : {}),
      ...(active ? { daysLeft: Math.max(1, Math.ceil((active.total - active.done) / speed)) } : {}),
    };
  });
  const next = EXTRA_SLOTS[slots - START_SLOTS];
  return {
    slots,
    slotsUsed: r.active.length,
    pointsPerMonth,
    sources,
    items,
    ...(next ? { nextSlotAr: `الخانة التالية: أكمل ${next.finished} أبحاث (أكملت ${r.finished}) وارفع النقاط إلى ${next.points}` } : {}),
    scholarships: {
      level: r.scholarships,
      maxLevel: MAX_SCHOLARSHIP_LEVEL,
      yearlyCostB: Math.round(w.gdpBillions[c] * SCHOLARSHIP_COST_PCT) / 100,
      abroad: r.classes.filter((k) => k.homeDay > w.day).length,
      textAr: `لكل مستوى تدفع ${SCHOLARSHIP_COST_PCT}% من الناتج كل أول يناير، ويرجع الطلاب بعد ${SCHOLARSHIP_YEARS} سنوات ويزيدون نقاط البحث دائمًا.`,
    },
  };
}
