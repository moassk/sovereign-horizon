/** Repeatable government decisions: what they cost, what they change, and when they are open. */
import { campaignCut, changeCorruption, corruptionFloor } from './corruption';
import { withTensionSource } from './worldTension';
import { GOV_DECISIONS, type GovDecision, type GovNeed } from '../data/govDecisions';
import type { TreeEffects } from '../data/trees';
import { emitEvent, getCause, isWorthLogging } from './causality';
import { getCountryMaxManpower } from './manpower';
import { applyTreeEffects } from './systems/treeEffects';
import { addArmyXp } from './terrainPrep';
import { CAUSE_SLOT, type GovDecisionView, type WorldState } from './types';
import { addRelation, clamp } from './util';

/** Decisions one government can carry out at the same time. */
export const MAX_GOV_DECISIONS = 2;

/** Effects of these decisions that the decision trees do not have. */
export const GOV_EFFECT_KEYS = ['corruption', 'corruptionCampaign', 'warWeariness', 'manpowerPct', 'armyXp', 'relationsNeighbours'] as const;

const r2 = (v: number) => Math.round(v * 100) / 100;
const keyOf = (c: number, id: string) => `${c}:${id}`;

export const govDecisionsOf = (w: WorldState, c: number): GovDecision[] =>
  GOV_DECISIONS.filter((d) => !d.nations || d.nations.includes(w.ids[c]));

/** Each repeat costs this much more than the time before; after two years without it the price is the first one again. */
export const REPEAT_COST = 0.25;
export const REPEAT_FORGOTTEN_DAYS = 730;

function timesRepeated(w: WorldState, c: number, id: string): number {
  const used = w.govUses[keyOf(c, id)];
  return used && w.day - used.day < REPEAT_FORGOTTEN_DAYS ? used.count : 0;
}

/** Political power the decision costs today. */
export const govCost = (w: WorldState, c: number, d: GovDecision): number => Math.round(d.cost * Math.pow(1 + REPEAT_COST, timesRepeated(w, c, d.id)));

/** USD billions paid on the first day. */
export const govMoneyB = (w: WorldState, c: number, d: GovDecision): number =>
  r2((Math.max(0, -Number(d.once?.treasuryPctGdp ?? 0)) * w.gdpBillions[c]) / 100);

const NEEDS: Record<GovNeed, { value: (w: WorldState, c: number) => number; textAr: (n: number) => string }> = {
  corruptionAbove: { value: (w, c) => w.corruption[c] - corruptionFloor(c), textAr: (n) => `الفساد قريب من أدنى حد في دولتك. تفتح الحملة إذا زاد عن الحد أكثر من ${n} نقاط.` },
  warWearinessAbove: { value: (w, c) => w.warWeariness[c], textAr: (n) => `لا يوجد إرهاق حرب كافٍ. يفتح إذا تجاوز ${n}%.` },
  inflationAbove: { value: (w, c) => w.inflation[c], textAr: (n) => `التضخم منخفض. يفتح إذا تجاوز ${n}%.` },
  debtAbove: { value: (w, c) => w.debtToGdp[c], textAr: (n) => `الدين منخفض. يفتح إذا تجاوز ${n}% من الناتج.` },
  stabilityAbove: { value: (w, c) => w.stability[c], textAr: (n) => `يحتاج استقرارًا أعلى من ${n}%.` },
};

const running = (w: WorldState, c: number) => w.govDecisions.filter((g) => g.country === c);

/** Why `d` cannot be taken today, or null. */
export function govBlockAr(w: WorldState, c: number, d: GovDecision): string | null {
  if (running(w, c).some((g) => g.id === d.id)) return 'هذا القرار قيد التنفيذ.';
  const wait = (w.govReadyDay[keyOf(c, d.id)] ?? 0) - w.day;
  if (wait > 0) return `اتخذت هذا القرار قبل فترة. يفتح بعد ${wait} يومًا.`;
  if (running(w, c).length >= MAX_GOV_DECISIONS) return `لديك ${MAX_GOV_DECISIONS} من القرارات قيد التنفيذ. انتظر انتهاء أحدهما.`;
  for (const [need, limit] of Object.entries(d.needs ?? {}) as [GovNeed, number][]) {
    if (NEEDS[need].value(w, c) <= limit) return NEEDS[need].textAr(limit);
  }
  const cost = govCost(w, c, d);
  if (w.politicalPower[c] < cost) {
    return `القوة السياسية غير كافية (المطلوب ${cost}، المتوفر ${Math.floor(w.politicalPower[c])}).`;
  }
  const money = govMoneyB(w, c, d);
  if (money > 0 && w.treasury[c] < money) return `الخزينة لا تكفي (المطلوب ${money} مليار $).`;
  return null;
}

export function enactGovDecision(w: WorldState, c: number, id: string): { ok: boolean; reasonAr?: string } {
  const d = govDecisionsOf(w, c).find((x) => x.id === id);
  if (!d) return { ok: false, reasonAr: 'هذا القرار غير متاح لدولتك.' };
  const reasonAr = govBlockAr(w, c, d);
  if (reasonAr) return { ok: false, reasonAr };
  w.politicalPower[c] = r2(w.politicalPower[c] - govCost(w, c, d));
  w.govUses[keyOf(c, id)] = { count: timesRepeated(w, c, id) + 1, day: w.day };
  w.treasury[c] = r2(w.treasury[c] - govMoneyB(w, c, d));
  w.govDecisions.push({ country: c, id, endsDay: w.day + d.days });
  w.govReadyDay[keyOf(c, id)] = w.day + Math.max(d.days, d.cooldownDays);
  return { ok: true };
}

function applyOnce(w: WorldState, c: number, effects: TreeEffects): void {
  const rest: TreeEffects = {};
  for (const [key, value] of Object.entries(effects)) {
    const n = value as number;
    if (key === 'corruptionCampaign') changeCorruption(w, c, -campaignCut(w, c));
    else if (key === 'corruption') changeCorruption(w, c, n);
    else if (key === 'warWeariness') w.warWeariness[c] = clamp(w.warWeariness[c] + n, 0, 100);
    else if (key === 'armyXp') addArmyXp(w, c, n);
    else if (key === 'manpowerPct') {
      const max = getCountryMaxManpower(w, c);
      const room = Math.max(0, max - w.manpowerUsed[c] - w.manpowerPool[c]);
      w.manpowerPool[c] += Math.min(room, Math.round((max * n) / 100));
    } else if (key === 'relationsNeighbours') for (const o of w.adjacency[c]) addRelation(w, c, o, n);
    else if (key !== 'treasuryPctGdp' || n > 0) rest[key] = value;
  }
  applyTreeEffects(w, c, rest);
}

/** Finishes the decisions whose last day has come. */
export function dailyGovDecisionsTick(w: WorldState): void {
  if (w.govDecisions.length === 0) return;
  const due = w.govDecisions.filter((g) => g.endsDay <= w.day);
  if (due.length === 0) return;
  w.govDecisions = w.govDecisions.filter((g) => g.endsDay > w.day);
  for (const g of due) {
    const d = GOV_DECISIONS.find((x) => x.id === g.id);
    if (!d) continue;
    if (d.once) withTensionSource({ actor: g.country, textAr: d.nameAr, decision: true }, () => applyOnce(w, g.country, d.once!));
    if (d.lasting) applyTreeEffects(w, g.country, { timed: [{ effect: d.lasting.effects, forDays: d.lasting.days }] });
    if (isWorthLogging(w, g.country)) emitEvent(w, 'policy_change', g.country, -1, [getCause(w, g.country, CAUSE_SLOT.focus)], d.cost, d.nameAr);
  }
  for (const [key, day] of Object.entries(w.govReadyDay)) if (day <= w.day) delete w.govReadyDay[key];
  for (const [key, used] of Object.entries(w.govUses)) if (w.day - used.day >= REPEAT_FORGOTTEN_DAYS) delete w.govUses[key];
}

const EFFECT_AR: Record<string, [label: string, unit: string]> = {
  stability: ['استقرار', ''], corruption: ['فساد إداري', ''], warWeariness: ['إرهاق حرب', ''], inflation: ['تضخم', '%'],
  debt: ['دين من الناتج', '%'], growth: ['نمو سنوي', '%'], manpowerPct: ['مجندون من الحد الأقصى', '%'], armyXp: ['خبرة الجيش', ''],
  relationsNeighbours: ['علاقات مع الجيران', ''], worldTension: ['توتر عالمي', '%'], oilPrice: ['سعر النفط', '%'],
  terrorRisk: ['خطر الإرهاب', '%'], domesticDecisionSpeed: ['سرعة قرارات الاقتصاد والمجتمع', '%'], taxIncome: ['دخل الضرائب', '%'],
  divisionOrg: ['قوة القتال', '%'], militaryFactoryEfficiency: ['إنتاج المصانع الحربية', '%'], airDefense: ['الدفاع الجوي', '%'],
  workforce: ['سرعة البناء', '%'],
};
const GROUP_AR: Record<string, string> = { majors: 'الدول الكبرى', islamic: 'الدول الإسلامية', gcc: 'دول الخليج', south: 'الجنوب' };
const signed = (n: number, unit: string) => `${n > 0 ? '+' : '-'}${Math.abs(n)}${unit}`;

/** The effects in words, made from the same numbers the game applies. */
export function govEffectsAr(w: WorldState, c: number, d: GovDecision): string {
  const words = (effects: TreeEffects): string[] =>
    Object.entries(effects).flatMap(([key, value]) => {
      if (key === 'corruptionCampaign') return [`-${campaignCut(w, c)} فساد إداري (10% مما فوق ${corruptionFloor(c)}%)`];
      if (key === 'treasuryPctGdp') {
        const n = r2((Number(value) * w.gdpBillions[c]) / 100);
        return [`${signed(n, '')} مليار $ ${n < 0 ? 'تُدفع عند البدء' : 'للخزينة'}`];
      }
      if (typeof value === 'object') {
        const what = key === 'relations' ? 'علاقات مع' : 'دفاع';
        return Object.entries(value as Record<string, number>).map(([who, n]) => `${signed(n, key === 'relations' ? '' : '%')} ${what} ${GROUP_AR[who] ?? who}`);
      }
      const [label, unit] = EFFECT_AR[key] ?? [key, ''];
      return [`${signed(Number(value), unit)} ${label}`];
    });
  const parts = words(d.once ?? {});
  if (d.lasting) parts.push(`${words(d.lasting.effects).join('، ')} لمدة ${d.lasting.days} يومًا`);
  return parts.join(' · ');
}

export function buildGovDecisions(w: WorldState, c: number): GovDecisionView[] {
  return govDecisionsOf(w, c).map((d) => {
    const reasonAr = govBlockAr(w, c, d);
    const active = running(w, c).find((g) => g.id === d.id);
    const cooldownLeft = Math.max(0, (w.govReadyDay[keyOf(c, d.id)] ?? 0) - w.day);
    return {
      id: d.id,
      nameAr: d.nameAr,
      category: d.category,
      cost: govCost(w, c, d),
      baseCost: d.cost,
      ...(timesRepeated(w, c, d.id) > 0 ? { baseCostInDays: REPEAT_FORGOTTEN_DAYS - (w.day - w.govUses[keyOf(c, d.id)].day) } : {}),
      days: d.days,
      cooldownDays: d.cooldownDays,
      effectsAr: govEffectsAr(w, c, d),
      available: reasonAr === null,
      ...(reasonAr ? { reasonAr } : {}),
      ...(active ? { daysLeft: Math.max(0, active.endsDay - w.day) } : {}),
      ...(cooldownLeft > 0 ? { cooldownLeft } : {}),
    };
  });
}
