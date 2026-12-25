/**
 * Front plans (E3): one or more generals hold a stretch of the border together, prepare, and attack
 * toward goal tiles. The line moves with the ground they take. An order given by hand always wins.
 */
import { getTile, getZoneTiles } from '../data/tiles';
import { commandLine } from './lineCommand';
import { divisionTileId, getBorderTiles, getStrategicZoneById, getTileOwner, getZoneOwner } from './theater';
import type { DivisionUnit, FrontPlan, MilitaryOfficer, WorldState } from './types';
import { findWar } from './util';

export interface PlanResult {
  ok: boolean;
  reasonAr?: string;
  plan?: FrontPlan;
}

const far = (a: string, b: string): number => {
  const [ax, ay] = getTile(a)!.center;
  const [bx, by] = getTile(b)!.center;
  return (ax - bx) ** 2 + (ay - by) ** 2;
};

/** Sorts tiles into one line: from an end of the front to the nearest next tile. */
function alongFront(tiles: string[]): string[] {
  if (tiles.length < 3) return [...tiles].sort();
  const sorted = [...tiles].sort();
  const start = sorted.reduce((best, t) => (far(t, sorted[0]) > far(best, sorted[0]) ? t : best));
  const left = new Set(sorted);
  left.delete(start);
  const out = [start];
  while (left.size > 0) {
    let next = '';
    for (const t of left) if (next === '' || far(t, out.at(-1)!) < far(next, out.at(-1)!)) next = t;
    left.delete(next);
    out.push(next);
  }
  return out;
}

/** The enemy zones the front touches, tile by tile. */
function defaultGoals(w: WorldState, front: string[], enemy: number): string[] {
  const zones = new Set<string>();
  for (const t of front) {
    for (const n of getTile(t)?.neighbors ?? []) if (getTileOwner(w, n) === enemy) zones.add(getTile(n)!.zoneId);
  }
  return [...zones].sort().flatMap((z) => getZoneTiles(z).filter((t) => getTileOwner(w, t.id) === enemy).map((t) => t.id));
}

function drawArrow(plan: FrontPlan): void {
  const goal = plan.goalTiles[0] ?? plan.frontTiles[0];
  plan.arrowStart = plan.frontTiles.reduce((best, t) => (far(t, goal) < far(best, goal) ? t : best), plan.frontTiles[0]);
  plan.arrowEnd = plan.goalTiles.reduce((best, t) => (far(t, plan.arrowStart) > far(best, plan.arrowStart) ? t : best), goal);
}

export const planOf = (w: WorldState, c: number, planId: number): FrontPlan | undefined =>
  w.frontPlans.find((p) => p.id === planId && p.countryIndex === c);

export function planDivisions(w: WorldState, plan: FrontPlan): DivisionUnit[] {
  const ids = new Set(
    w.generals[plan.countryIndex].filter((g) => plan.generalIds.includes(g.id)).flatMap((g) => g.assignedDivisionIds),
  );
  return w.divisions[plan.countryIndex].filter((d) => ids.has(d.id) && !plan.releasedDivisionIds?.includes(d.id));
}

export interface FrontPlanOrder {
  targetCountry: number;
  generalIds: number[];
  frontTiles?: string[];
  goalTiles?: string[];
  planId?: number;
}

export function setFrontPlan(w: WorldState, c: number, order: FrontPlanOrder): PlanResult {
  const enemy = order.targetCountry;
  if (enemy < 0 || enemy >= w.n || enemy === c) return { ok: false, reasonAr: 'اختر دولة صالحة للجبهة.' };
  const officers = w.generals[c] ?? [];
  const marshal: MilitaryOfficer | undefined = w.fieldMarshals[c];
  // The field marshal brings every general under him.
  const wholeArmy = marshal !== undefined && order.generalIds.includes(marshal.id);
  const generals = officers.filter((g) => g.role === 'general' && (wholeArmy || order.generalIds.includes(g.id)));
  if (generals.length === 0) return { ok: false, reasonAr: 'اختر جنرالًا واحدًا على الأقل.' };
  if (generals.every((g) => g.assignedDivisionIds.length === 0)) return { ok: false, reasonAr: 'لا توجد فرق تحت هذا الجنرال.' };
  if (generals.length > 1 && !marshal) return { ok: false, reasonAr: 'جبهة بأكثر من جنرال تحتاج مشيرًا يقودها.' };

  const border = getBorderTiles(w, c, enemy);
  if (border.length === 0) return { ok: false, reasonAr: 'لا توجد حدود برية لك مع هذه الدولة.' };
  const front = order.frontTiles?.length ? border.filter((t) => order.frontTiles!.includes(t)) : border;
  if (front.length === 0) return { ok: false, reasonAr: 'قطع الجبهة يجب أن تكون أرضك على حدود هذه الدولة.' };
  const goals = order.goalTiles?.length
    ? order.goalTiles.filter((t) => getTile(t) && getTileOwner(w, t) === enemy)
    : defaultGoals(w, front, enemy);
  if (goals.length === 0) return { ok: false, reasonAr: 'أهداف الخطة يجب أن تكون أرضًا لهذه الدولة.' };

  const old = order.planId === undefined ? undefined : planOf(w, c, order.planId);
  if (order.planId !== undefined && !old) return { ok: false, reasonAr: 'الخطة غير موجودة.' };
  const plan: FrontPlan = {
    id: old?.id ?? w.nextFrontPlanId++,
    countryIndex: c,
    generalIds: generals.map((g) => g.id),
    commanderId: generals.length > 1 || wholeArmy ? marshal!.id : generals[0].id,
    targetIndex: enemy,
    frontTiles: alongFront(front),
    goalTiles: goals,
    arrowStart: '',
    arrowEnd: '',
    state: old?.state === 'attacking' ? 'attacking' : 'preparing',
    bonusPct: 0,
    ...(front.length === border.length ? { wholeBorder: true } : {}),
  };
  drawArrow(plan);
  // A general follows one plan at a time.
  w.frontPlans = w.frontPlans.filter((p) => {
    if (p.id === plan.id) return false;
    if (p.countryIndex === c) p.generalIds = p.generalIds.filter((id) => !plan.generalIds.includes(id));
    return p.generalIds.length > 0;
  });
  w.frontPlans.push(plan);
  for (const g of generals) {
    if (g.planTargetIndex === enemy) continue;
    g.planTargetIndex = enemy;
    g.planBonusPct = 0;
  }
  plan.bonusPct = bonusOf(w, plan);
  return { ok: true, plan };
}

const bonusOf = (w: WorldState, plan: FrontPlan): number =>
  Math.min(...w.generals[plan.countryIndex].filter((g) => plan.generalIds.includes(g.id)).map((g) => g.planBonusPct ?? 0));

export function startFrontPlan(w: WorldState, c: number, planId: number): PlanResult {
  const plan = planOf(w, c, planId);
  if (!plan) return { ok: false, reasonAr: 'الخطة غير موجودة.' };
  if (!findWar(w, c, plan.targetIndex)) return { ok: false, reasonAr: 'لا يبدأ الهجوم إلا في حرب مع هذه الدولة.' };
  plan.state = 'attacking';
  // The divisions sent elsewhere by hand come back under the plan.
  delete plan.releasedDivisionIds;
  return { ok: true, plan };
}

/** Stops the attack where it stands: marches into enemy ground are called off. */
function halt(w: WorldState, plan: FrontPlan): void {
  for (const d of planDivisions(w, plan)) {
    const next = d.path?.[0];
    if (!d.targetZoneId || d.occupyZoneId || !next || getTileOwner(w, next) === plan.countryIndex) continue;
    d.targetZoneId = null;
    d.moveProgress = 0;
    delete d.path;
  }
}

export function pauseFrontPlan(w: WorldState, c: number, planId: number): PlanResult {
  const plan = planOf(w, c, planId);
  if (!plan) return { ok: false, reasonAr: 'الخطة غير موجودة.' };
  if (plan.state === 'attacking') halt(w, plan);
  plan.state = 'paused';
  return { ok: true, plan };
}

export function deleteFrontPlan(w: WorldState, c: number, planId: number): PlanResult {
  const plan = planOf(w, c, planId);
  if (!plan) return { ok: false, reasonAr: 'الخطة غير موجودة.' };
  if (plan.state === 'attacking') halt(w, plan);
  for (const g of w.generals[c]) {
    if (!plan.generalIds.includes(g.id)) continue;
    delete g.planTargetIndex;
    delete g.planBonusPct;
  }
  w.frontPlans = w.frontPlans.filter((p) => p !== plan);
  return { ok: true };
}

/** An order given by hand takes the division out of its plan until the plan is started again. */
export function releaseFromPlan(w: WorldState, c: number, divisionIds: readonly number[]): void {
  for (const plan of w.frontPlans) {
    if (plan.countryIndex !== c) continue;
    const mine = planDivisions(w, plan).filter((d) => divisionIds.includes(d.id)).map((d) => d.id);
    if (mine.length > 0) plan.releasedDivisionIds = [...(plan.releasedDivisionIds ?? []), ...mine];
  }
}

/** The stretch of border the plan holds today: yesterday's line, moved with the ground taken. */
function refreshPlan(w: WorldState, plan: FrontPlan): boolean {
  const border = getBorderTiles(w, plan.countryIndex, plan.targetIndex);
  if (border.length === 0) return false;
  const line = new Set(plan.frontTiles);
  const taken = new Set(plan.goalTiles.filter((t) => getTileOwner(w, t) === plan.countryIndex));
  const mine = plan.wholeBorder
    ? border
    : border.filter((t) => line.has(t) || taken.has(t) || getTile(t)!.neighbors.some((n) => line.has(n) && !border.includes(n)));
  const front = mine.length > 0 ? mine : border;
  if (front.length !== line.size || front.some((t) => !line.has(t))) plan.frontTiles = alongFront(front);

  const left = plan.goalTiles.filter((t) => getTileOwner(w, t) === plan.targetIndex);
  if (left.length === 0) {
    // The goal is taken: the line stops there and prepares for the zones behind it.
    if (plan.state === 'attacking' && plan.countryIndex === w.player) plan.state = 'preparing';
    plan.goalTiles = defaultGoals(w, plan.frontTiles, plan.targetIndex);
  } else if (left.length !== plan.goalTiles.length && plan.countryIndex !== w.player) {
    plan.goalTiles = left;
  }
  drawArrow(plan);
  plan.bonusPct = bonusOf(w, plan);
  return true;
}

/** Daily: every plan of the player gives its divisions their orders. */
export function dailyFrontPlansTick(w: WorldState): void {
  if (w.frontPlans.length === 0) return;
  w.frontPlans = w.frontPlans.filter((plan) => {
    const c = plan.countryIndex;
    const officers = w.generals[c] ?? [];
    plan.generalIds = plan.generalIds.filter((id) => officers.some((g) => g.id === id));
    if (c !== w.player && !findWar(w, c, plan.targetIndex)) return false;
    return plan.generalIds.length > 0 && refreshPlan(w, plan);
  });
  for (const plan of w.frontPlans) {
    if (plan.countryIndex !== w.player) continue;
    if (plan.state === 'attacking' && !findWar(w, plan.countryIndex, plan.targetIndex)) plan.state = 'preparing';
    const army = planDivisions(w, plan).filter((d) => !d.occupyZoneId);
    // Off to its place, a division may still be far behind: that march needs no war.
    commandLine(w, plan.countryIndex, army, [plan.targetIndex], {
      border: plan.frontTiles,
      goals: plan.goalTiles,
      attack: plan.state === 'attacking',
    });
  }
}

/** An AI at war keeps one attacking plan for each enemy it touches. */
export function updateAiPlans(w: WorldState, c: number, enemies: readonly number[]): void {
  const generals = (w.generals[c] ?? []).filter((g) => g.role === 'general' && g.assignedDivisionIds.length > 0);
  for (const enemy of enemies) {
    if (w.frontPlans.some((p) => p.countryIndex === c && p.targetIndex === enemy)) continue;
    const free = generals.filter((g) => !w.frontPlans.some((p) => p.countryIndex === c && p.generalIds.includes(g.id)));
    if (free.length === 0) return;
    const made = setFrontPlan(w, c, { targetCountry: enemy, generalIds: [free[0].id] });
    if (made.plan) made.plan.state = 'attacking';
  }
}

/** For the tests and the view: the plans of one nation. */
export const plansOf = (w: WorldState, c: number): FrontPlan[] => w.frontPlans.filter((p) => p.countryIndex === c);

export const zoneIsTaken = (w: WorldState, zoneId: string, c: number): boolean =>
  getStrategicZoneById(zoneId) !== undefined &&
  getZoneOwner(w, zoneId) === c &&
  getZoneTiles(zoneId).every((t) => getTileOwner(w, t.id) === c);

export const divisionsOnLine = (w: WorldState, plan: FrontPlan): number =>
  planDivisions(w, plan).filter((d) => plan.frontTiles.includes(divisionTileId(d))).length;
