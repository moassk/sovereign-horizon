/** The state of Palestine and what it means for the other systems. A leaf module: it starts nothing. */
import { GAUGE_AR, GAUGES, PALESTINE, type Gauge, type LiberationWay } from './palestineRules';
import { treeValue } from './systems/treeValues';
import type { EquipmentType, PalestineState, WorldState } from './types';
import { clamp, findWar, isAllied } from './util';

export const PSE_ID = 'PSE';
const r1 = (v: number) => Math.round(v * 10) / 10;

export function initialPalestine(): PalestineState {
  return {
    status: 'occupied',
    gauges: { ...PALESTINE.start },
    anchors: { ...PALESTINE.start },
    last: { ...PALESTINE.start },
    control: PALESTINE.startControl,
    controlBase: PALESTINE.startControl,
    closure: PALESTINE.startClosure,
    talks: 0,
    clearanceHeldUntil: -1,
    divided: false,
    freedDay: -1,
    freedBy: null,
    readySaid: [],
    log: {},
  };
}

export const occupied = (w: WorldState): boolean => w.palestine?.status === 'occupied';

/** True for Palestine while the occupation limits it. */
export const underOccupation = (w: WorldState, c: number): boolean => c === w.index[PSE_ID] && occupied(w);

/** The occupation is not an ordinary war: neither side declares one, except by the decision of a war of independence. */
export function occupationBinds(w: WorldState, a: number, b: number): boolean {
  const [p, i] = [w.index[PSE_ID], w.index['ISR']];
  return ((a === p && b === i) || (a === i && b === p)) && occupied(w);
}

/** What a change is really worth: lasting gains count for less near the top. */
export function gaugeChange(w: WorldState, g: Gauge, delta: number, lasting: boolean): number {
  return r1(lasting && delta > 0 && g !== 'pressure' && w.palestine.anchors[g] >= PALESTINE.steepAbove ? delta * PALESTINE.steepShare : delta);
}

/** Moves a gauge now. A lasting change also moves the point it rests at. */
export function shiftGauge(w: WorldState, g: Gauge, by: number, lasting: boolean): void {
  const p = w.palestine;
  const delta = gaugeChange(w, g, by, lasting);
  p.gauges[g] = r1(clamp(p.gauges[g] + delta, 0, 100));
  if (lasting) p.anchors[g] = r1(clamp(p.anchors[g] + delta, 0, 100));
}

export interface GaugeFactor {
  labelAr: string;
  value: number;
}

/** What holds a gauge up or down, besides the decisions already in its resting point. */
export function gaugeFactors(w: WorldState, g: Gauge): GaugeFactor[] {
  const c = w.index[PSE_ID];
  const p = w.palestine;
  const calm = (w.stability[c] - 50) * 0.2;
  const shut = -Math.max(0, p.closure - PALESTINE.usualClosure) * 0.25;
  const held = p.clearanceHeldUntil > w.day;
  const list: Record<Gauge, GaugeFactor[]> = {
    unity: [
      { labelAr: 'استقرار الداخل', value: calm },
      { labelAr: 'انقسام الضفة وغزة', value: p.divided ? -20 : 0 },
    ],
    recognition: [{ labelAr: 'انقسام الضفة وغزة', value: p.divided ? -4 : 0 }],
    institutions: [
      { labelAr: 'انقسام الضفة وغزة', value: p.divided ? -5 : 0 },
      { labelAr: 'الخزينة فارغة', value: w.treasury[c] <= 0 ? -8 : 0 },
      { labelAr: 'الدين كبير', value: w.debtToGdp[c] > 100 ? -8 : 0 },
    ],
    resilience: [
      { labelAr: 'استقرار الداخل', value: calm },
      { labelAr: 'إغلاق المعابر', value: shut },
      { labelAr: 'حجز أموال المقاصة', value: held ? -5 : 0 },
    ],
    pressure: [
      { labelAr: 'ضغط دولي على إسرائيل', value: -Math.max(0, p.gauges.recognition - 40) * 0.2 },
      { labelAr: 'قوتك العسكرية', value: Math.max(0, p.gauges.force - 40) * 0.3 },
    ],
    force: [{ labelAr: 'الفرق الجاهزة', value: Math.min(PALESTINE.forceFromDivisions, Math.max(0, w.divisions[c].length - 1) * PALESTINE.forcePerDivision) }],
  };
  return list[g].map((f) => ({ ...f, value: r1(f.value) })).filter((f) => f.value !== 0);
}

export function gaugeTarget(w: WorldState, g: Gauge): number {
  return clamp(w.palestine.anchors[g] + gaugeFactors(w, g).reduce((s, f) => s + f.value, 0), 0, 100);
}

export function endOccupation(w: WorldState, way: NonNullable<PalestineState['freedBy']>): void {
  const p = w.palestine;
  p.status = 'free';
  p.freedDay = w.day;
  p.freedBy = way;
  p.control = 100;
  p.closure = 0;
  p.divided = false;
  p.clearanceHeldUntil = -1;
  p.anchors.pressure = PALESTINE.free.pressure;
}

/* ---------------- What the occupation does ---------------- */

/** The part of the government's income that arrives. */
export function occupationIncomeMul(w: WorldState, c: number): number {
  if (!underOccupation(w, c) || w.palestine.clearanceHeldUntil <= w.day) return 1;
  return treeValue(w, c, 'clearanceReserve') > 0 ? PALESTINE.heldIncomeReserve : PALESTINE.heldIncome;
}

/** Points of yearly growth lost to closed crossings. */
export function occupationGrowthDrag(w: WorldState, c: number): number {
  if (!underOccupation(w, c)) return 0;
  return Math.max(0, w.palestine.closure - PALESTINE.usualClosure) * PALESTINE.closureGrowth;
}

const HEAVY: readonly EquipmentType[] = [
  'armor', 'warships', 'transportShips', 'fighters', 'casBombers', 'transportPlanes', 'multirole', 'attackHeli', 'transportHeli',
];

/** Weapons that do not pass the crossings while the occupation lasts. */
export const forbiddenWeapon = (w: WorldState, c: number, item: EquipmentType): boolean => underOccupation(w, c) && HEAVY.includes(item);

export function divisionLimit(w: WorldState, c: number): number {
  return underOccupation(w, c) ? PALESTINE.divisionsAllowed + treeValue(w, c, 'divisionLimit') : Infinity;
}

/** The start of 2000: police and security services, no army. */
export function setUpPalestine(w: WorldState, dropWeapon: (c: number, item: EquipmentType) => void): void {
  const c = w.index[PSE_ID];
  if (c === undefined) return;
  for (const item of HEAVY) dropWeapon(c, item);
  for (const d of w.divisions[c]) d.nameAr = 'قوات الأمن الوطني';
}

/* ---------------- The three ways ---------------- */

export interface WayCondition {
  labelAr: string;
  have: number;
  need: number;
  met: boolean;
  gauge?: Gauge;
}

export function israelIsBusy(w: WorldState): boolean {
  const [p, i] = [w.index[PSE_ID], w.index['ISR']];
  return w.stability[i] < PALESTINE.israelWeakStability || w.wars.some((x) => (x.attacker === i || x.defender === i) && x.attacker !== p && x.defender !== p);
}

export function alliesOf(w: WorldState, c: number): number[] {
  return w.ids.map((_, o) => o).filter((o) => o !== c && isAllied(w, c, o) && !findWar(w, c, o));
}

/** The conditions of a way out, and whether they all hold today. */
export function readWay(w: WorldState, way: LiberationWay): { ready: boolean; conditions: WayCondition[] } {
  const p = w.palestine;
  const conditions: WayCondition[] = GAUGES.flatMap((g) => {
    const need = PALESTINE.needs[way][g];
    return need === undefined ? [] : [{ labelAr: GAUGE_AR[g], have: p.gauges[g], need, met: p.gauges[g] >= need, gauge: g }];
  });
  if (way === 'political') {
    const done = w.completedFocuses[w.index[PSE_ID]].includes('pse_constitution') ? 1 : 0;
    conditions.push({ labelAr: 'دستور الدولة', have: done, need: 1, met: done === 1 });
  }
  if (way === 'military') {
    const allies = alliesOf(w, w.index[PSE_ID]).length;
    conditions.push({ labelAr: 'دول حليفة', have: allies, need: PALESTINE.militaryAllies, met: allies >= PALESTINE.militaryAllies });
    const busy = israelIsBusy(w) ? 1 : 0;
    conditions.push({ labelAr: 'إسرائيل منشغلة بحرب أخرى أو استقرارها ضعيف', have: busy, need: 1, met: busy === 1 });
  }
  conditions.push({ labelAr: 'الضفة وغزة تحت حكومة واحدة', have: p.divided ? 0 : 1, need: 1, met: !p.divided });
  const years = Math.floor((w.day / 365.25) * 10) / 10;
  conditions.push({ labelAr: 'سنوات منذ بداية 2000', have: years, need: 8, met: w.day >= PALESTINE.minDays });
  return { ready: conditions.every((x) => x.met), conditions };
}

/** The conditions the tree file may ask for: `gauge:unity>=50`, `gauge:unity<50`, `palestine:occupied|free|divided|united|war_ready`. */
export function palestineCondition(w: WorldState, condition: string): boolean | undefined {
  const gauge = /^gauge:(\w+)(>=|<)(\d+)$/.exec(condition);
  if (gauge) {
    // Nobody plays Palestine: its history goes as it went.
    if (w.player !== w.index[PSE_ID]) return true;
    const now = w.palestine.gauges[gauge[1] as Gauge];
    return gauge[2] === '<' ? now < Number(gauge[3]) : now >= Number(gauge[3]);
  }
  switch (condition) {
    case 'palestine:occupied': return occupied(w);
    case 'palestine:free': return !occupied(w);
    case 'palestine:divided': return w.palestine.divided;
    case 'palestine:united': return !w.palestine.divided;
    case 'palestine:war_ready': return occupied(w) && readWay(w, 'military').ready;
    default: return undefined;
  }
}
