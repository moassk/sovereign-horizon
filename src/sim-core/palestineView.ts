/** Everything the Palestine panel shows (E14): only for a player who leads Palestine. */
import { NATION_TREES, type TreeDecision, type TreeEffects } from '../data/trees';
import { alliesOf, divisionLimit, gaugeChange, gaugeFactors, gaugeTarget, occupied, PSE_ID, readWay, type GaugeFactor, type WayCondition } from './palestineState';
import { GAUGE_AR, GAUGES, PALESTINE, WAY_AR, WAYS, type Gauge, type LiberationWay } from './palestineRules';
import { isoDate, decisionBlock, opensOnDate } from './systems/treeRules';
import type { WorldState } from './types';
import { clamp } from './util';

export interface PalestineWayView {
  id: LiberationWay;
  nameAr: string;
  /** How much of the conditions is met, 0..100. */
  pct: number;
  ready: boolean;
  conditions: WayCondition[];
  /** What happens once the conditions hold, with its own progress. */
  stage: { labelAr: string; pct: number };
}

export interface PalestineStep {
  decisionId: string;
  nameAr: string;
  days: number;
  gainAr: string;
  lossAr: string;
}

export interface PalestineComparison {
  id: string;
  nameAr: string;
  realDate: string;
  /** Null: not in this campaign so far. */
  yourDate: string | null;
  status: 'same' | 'earlier' | 'later' | 'changed' | 'pending';
}

export interface PalestineView {
  status: 'occupied' | 'free';
  statusAr: string;
  freedDate: string | null;
  gauges: { id: Gauge; nameAr: string; value: number; trend: number; target: number; factors: GaugeFactor[] }[];
  controlPct: number;
  closurePct: number;
  /** Days left of the tax money held back; 0 when it arrives. */
  clearanceHeldDays: number;
  divided: boolean;
  divisions: { have: number; limit: number | null };
  allies: string[];
  ways: PalestineWayView[];
  /** The way closest to its conditions. */
  bestWay: LiberationWay | null;
  /** The three conditions furthest from being met on that way. */
  blockersAr: string[];
  steps: PalestineStep[];
  /** What each decision does to the gauges, before it is taken: `now` and `after`. */
  whatIf: Record<string, { gauge: Gauge; delta: number; after: number; lasting: boolean }[]>;
  /** Why a decision with a condition is closed. */
  conditionsAr: Record<string, string>;
  comparison: PalestineComparison[];
  /** Before 2000, for the opening screen. */
  background: { date: string; textAr: string }[];
}

const BACKGROUND: PalestineView['background'] = [
  { date: '1964', textAr: 'تأسيس منظمة التحرير الفلسطينية' },
  { date: '1974', textAr: 'قمة الرباط: المنظمة هي الممثل الشرعي الوحيد، ثم صفة مراقب في الأمم المتحدة' },
  { date: '1987–1993', textAr: 'الانتفاضة الأولى' },
  { date: '1988-11-15', textAr: 'إعلان الاستقلال في الجزائر، واعتراف دول كثيرة' },
  { date: '1993-09-13', textAr: 'اتفاق أوسلو وقيام السلطة' },
  { date: '1994-05', textAr: 'اتفاق القاهرة: غزة وأريحا أول أرض تحت السلطة' },
  { date: '1995-09-28', textAr: 'أوسلو 2: تقسيم الأرض إلى مناطق أ وب وج' },
  { date: '1997-01-17', textAr: 'بروتوكول الخليل: المدينة مقسومة' },
  { date: '1998-10-23', textAr: 'اتفاق واي ريفر، نُفّذ جزء منه فقط' },
  { date: '1998-11-24', textAr: 'افتتاح مطار غزة' },
  { date: '1999-09-04', textAr: 'اتفاق شرم الشيخ: نحو 17% منطقة أ و25% منطقة ب' },
];

/** The gauge changes written in a set of effects, those of its delayed parts left out. */
function gaugeDeltas(effects: TreeEffects): { gauge: Gauge; delta: number; lasting: boolean }[] {
  return (['gauges', 'gaugeShock'] as const).flatMap((key) =>
    Object.entries((effects[key] ?? {}) as Record<Gauge, number>).map(([g, delta]) => ({ gauge: g as Gauge, delta, lasting: key === 'gauges' })),
  );
}

function conditionAr(w: WorldState, condition: string): string {
  const gauge = /^gauge:(\w+)(>=|<)(\d+)$/.exec(condition);
  if (gauge) {
    const g = gauge[1] as Gauge;
    return `${GAUGE_AR[g]} ${gauge[2] === '<' ? 'أقل من' : ''} ${gauge[3]} (الآن ${Math.floor(w.palestine.gauges[g])})`.replace('  ', ' ');
  }
  const taken = /^(not_)?decision:(\w+)\.(\w+)$/.exec(condition);
  if (taken) {
    const name = NATION_TREES[taken[2]]?.decisions.find((d) => d.id === taken[3])?.name ?? taken[3];
    return taken[1] ? `ألا تكون أخذت «${name}»` : `أن تأخذ «${name}»`;
  }
  switch (condition) {
    case 'palestine:occupied': return 'قبل التحرر';
    case 'palestine:free': return 'بعد التحرر';
    case 'palestine:divided': return 'وقت الانقسام بين الضفة وغزة';
    case 'palestine:united': return 'الضفة وغزة تحت حكومة واحدة';
    case 'palestine:war_ready': return 'اكتمال شروط الطريق العسكري';
    default: return 'شرط خاص بهذا القرار';
  }
}

function wayView(w: WorldState, way: LiberationWay): PalestineWayView {
  const { ready, conditions } = readWay(w, way);
  const pct = conditions.reduce((s, c) => s + Math.min(1, c.have / c.need), 0) / conditions.length;
  const stage =
    way === 'political' ? { labelAr: 'مفاوضات الاتفاق النهائي', pct: Math.round(w.palestine.talks) }
    : way === 'steadfast' ? { labelAr: 'الأرض تحت إدارتك', pct: Math.round(w.palestine.control) }
    : { labelAr: 'حرب الاستقلال: قرار «إعلان حرب الاستقلال»', pct: 0 };
  return { id: way, nameAr: WAY_AR[way], pct: Math.floor(pct * 100), ready, conditions, stage };
}

const short = (c: WayCondition) => Math.max(0, 1 - c.have / c.need);

/** The three open decisions that close the most of the gap on the best way. */
function bestSteps(w: WorldState, way: LiberationWay, decisions: TreeDecision[]): PalestineStep[] {
  const c = w.index[PSE_ID];
  const gap = (g: Gauge) => Math.max(0, (PALESTINE.needs[way][g] ?? 0) - w.palestine.anchors[g]);
  return decisions
    .filter((d) => decisionBlock(w, c, d).kind === 'open')
    .map((d) => {
      const worth = gaugeDeltas(d.effects)
        .filter((x) => x.lasting)
        .reduce((s, x) => s + (x.delta > 0 ? Math.min(x.delta, gap(x.gauge)) : PALESTINE.needs[way][x.gauge] ? x.delta : 0), 0);
      const heals = w.palestine.divided && d.effects.divided === false ? 30 : 0;
      const needed = way === 'political' && d.id === 'pse_constitution' ? 10 : 0;
      return { d, score: ((worth + heals + needed) / d.days) * 100 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (a.d.id < b.d.id ? -1 : 1))
    .slice(0, 3)
    .map(({ d }) => ({ decisionId: d.id, nameAr: d.name, days: d.days, gainAr: d.gives, lossAr: d.cost }));
}

function compare(w: WorldState): PalestineComparison[] {
  const tree = NATION_TREES[PSE_ID];
  const today = isoDate(w.day);
  const row = (id: string, nameAr: string, realDate: string, skipped: boolean): PalestineComparison => {
    const day = w.palestine.log[id];
    const yourDate = day === undefined ? null : isoDate(day);
    const apart = yourDate === null ? 0 : (Date.parse(yourDate) - Date.parse(realDate)) / 86_400_000;
    const status = yourDate === null ? (skipped || realDate < today ? 'changed' : 'pending') : Math.abs(apart) <= 200 ? 'same' : apart < 0 ? 'earlier' : 'later';
    return { id, nameAr, realDate, yourDate, status };
  };
  return [
    ...tree.events.map((e) => row(e.id, e.name, e.date, w.treeState.fired[e.id] === -1)),
    ...tree.decisions.filter((d) => d.history).map((d) => row(d.id, d.name, d.history!, false)),
  ].sort((a, b) => (a.realDate < b.realDate ? -1 : a.realDate > b.realDate ? 1 : 0));
}

export function buildPalestineView(w: WorldState): PalestineView | null {
  const c = w.index[PSE_ID];
  if (c === undefined || w.player !== c) return null;
  const p = w.palestine;
  const tree = NATION_TREES[PSE_ID];
  const under = occupied(w);
  const ways = WAYS.map((way) => wayView(w, way));
  const best = under ? ways.reduce((a, b) => (b.pct > a.pct ? b : a)) : null;
  const limit = divisionLimit(w, c);
  return {
    status: p.status,
    statusAr: under ? 'تحت الاحتلال' : 'دولة مستقلة',
    freedDate: p.freedDay >= 0 ? isoDate(p.freedDay) : null,
    gauges: GAUGES.map((g) => ({
      id: g,
      nameAr: GAUGE_AR[g],
      value: Math.round(p.gauges[g]),
      trend: Math.round((p.gauges[g] - p.last[g]) * 10) / 10,
      target: Math.round(gaugeTarget(w, g)),
      factors: gaugeFactors(w, g),
    })),
    controlPct: Math.round(p.control),
    closurePct: Math.round(p.closure),
    clearanceHeldDays: Math.max(0, p.clearanceHeldUntil - w.day),
    divided: p.divided,
    divisions: { have: w.divisions[c].length, limit: Number.isFinite(limit) ? limit : null },
    allies: alliesOf(w, c).map((o) => w.ids[o]),
    ways,
    bestWay: best?.id ?? null,
    blockersAr: (best?.conditions ?? [])
      .filter((x) => !x.met)
      .sort((a, b) => short(b) - short(a))
      .slice(0, 3)
      .map((x) => (x.need === 1 ? x.labelAr : `${x.labelAr}: ${Math.floor(x.have)} من ${x.need}`)),
    steps: best ? bestSteps(w, best.id, tree.decisions) : [],
    whatIf: Object.fromEntries(
      tree.decisions.map((d) => [
        d.id,
        gaugeDeltas(d.effects).map((x) => {
          const delta = gaugeChange(w, x.gauge, x.delta, x.lasting);
          return { ...x, delta, after: Math.round(clamp(p.gauges[x.gauge] + delta, 0, 100)) };
        }),
      ]),
    ),
    conditionsAr: Object.fromEntries(
      tree.decisions.flatMap((d) => {
        const block = decisionBlock(w, c, d);
        if (block.kind === 'early') return [[d.id, `يفتح في ${opensOnDate(d)}`]];
        if (block.kind !== 'condition') return [];
        return [[d.id, `يحتاج: ${block.condition.split(' & ').map((x) => conditionAr(w, x)).join('، ')}`]];
      }),
    ),
    comparison: compare(w),
    background: BACKGROUND,
  };
}
