/**
 * Dynamic regional crises (P5.20). A crisis starts because its country is in trouble: a weak state,
 * debt, a new ruler, a tense border, a war next door. Chance only decides the month. Big ones near
 * the player ask for a decision; small ones are plain news. No crisis starts a war.
 */
import { COUNTRIES } from '../data/countries';
import type { GeoRegion } from '../data/types';
import { emitEvent, getCause, setCause } from './causality';
import { spendTreasuryOrDebt } from './economy';
import { addFavor } from './favors';
import { bringQuestionForward, triggerCrisisChapterNewspaper } from './pulse';
import { chance, nextFloat } from './rng';
import { isoDate, nationTree } from './systems/treeRules';
import { treeValue } from './systems/treeValues';
import { CAUSE_SLOT, GOV, type CrisisKind, type CrisisView, type NewspaperChoice, type RunningCrisis, type WorldState } from './types';
import { addRelation, adjustWorldTension, clamp, findWar, isAdjacent, isAllied, isAtWar, rel } from './util';

export const MAX_CRISES = 3;
/** Months a crisis lasts. */
const BIG_MONTHS = 6;
const SMALL_MONTHS = 2;
/** Days between two crises, by size. */
export const BIG_INTERVAL_DAYS = 240;
export const SMALL_INTERVAL_DAYS = 180;
/** Days before the same trouble can return to the same country. */
export const REPEAT_DAYS = 3 * 365;
const START_CHANCE = 0.3;
/** Where armed groups of this era cross borders. */
const TERROR_REGIONS: readonly GeoRegion[] = ['mena', 'asia', 'africa'];
/** States so closed that nobody can protest or arm a group. */
const CLOSED_STATES: readonly string[] = ['PRK'];
/** A dated event of the country's own tree tells the story: no crisis there this many days around it. */
const TREE_EVENT_DAYS = 90;
const NEW_RULER_DAYS = 240;
const DRAIN_FLOOR = 25;
/** Below this a country is no longer stable enough to be left alone. */
const POOR_GDP_PER_CAPITA = 1000;

interface Option {
  id: string;
  labelAr: string;
  descAr: string;
  effectsAr: (w: WorldState, home: number) => string;
  /** `c` decides about the crisis in `home`; returns how hard the crisis goes on hitting (1 = in full). */
  apply: (w: WorldState, c: number, home: number) => number;
}

interface CrisisDef {
  titleAr: string;
  size: 'big' | 'small';
  /** Made by the people or by armed groups, not by rulers or lenders. */
  fromBelow?: true;
  /** The condition, 0 when there is none; more is more likely. */
  pressure: (w: WorldState, c: number) => number;
  bodyAr: (home: string) => string;
  /** What it does to its country every month. */
  monthly: (w: WorldState, c: number, share: number) => void;
  monthlyAr: string;
  /** For the ruler of the country; an AI takes the first. */
  own: Option[];
  /** For a neighbour or friend watching it. */
  other: Option[];
}

const isPoor = (w: WorldState, c: number) => (w.gdpBillions[c] * 1000) / Math.max(0.1, COUNTRIES[c].populationM) < POOR_GDP_PER_CAPITA;
const occupiedZones = (w: WorldState, c: number) =>
  Object.values(w.zoneOccupation).filter((z) => z.originalOwnerIndex === c && z.occupierIndex !== c).length;
const warNextDoor = (w: WorldState, c: number) => w.adjacency[c].some((nb) => isAtWar(w, nb));
const regimeFell = (w: WorldState, c: number) => c === w.index['IRQ'] && w.treeState.flags.includes('iraqRegimeFallen');

/** How close a country is to losing control at home, 0 to about 120. */
export function fragility(w: WorldState, c: number): number {
  return (
    100 - w.stability[c] +
    (isPoor(w, c) ? 20 : 0) +
    (regimeFell(w, c) ? 20 : 0) +
    (occupiedZones(w, c) > 0 ? 25 : 0) +
    (warNextDoor(w, c) ? 8 : 0) +
    w.tension * 0.1
  );
}

const over = (value: number, limit: number) => Math.max(0, value - limit);
const addStability = (w: WorldState, c: number, by: number) => {
  w.stability[c] = clamp(w.stability[c] + by, 0, 100);
};
/** What a running crisis takes: it weakens a state but does not bring it down by itself. */
const drain = (w: WorldState, c: number, by: number) => {
  if (w.stability[c] > DRAIN_FLOOR) w.stability[c] = Math.max(DRAIN_FLOOR, w.stability[c] - by);
};
const addDebt = (w: WorldState, c: number, by: number) => {
  w.debtToGdp[c] = clamp(w.debtToGdp[c] + by, 0, 300);
};

/** What helping costs: 1% of the smaller economy of the two. */
const helpCostB = (w: WorldState, home: number) =>
  Math.round(clamp(w.gdpBillions[home] * 0.01, 0.1, 4) * 100) / 100;

const stayOut: Option = {
  id: 'wait',
  labelAr: 'نراقب ولا نتدخل',
  descAr: 'الأزمة تأخذ مجراها.',
  effectsAr: () => 'لا كلفة، والأزمة تستمر كاملة',
  apply: () => 1,
};

const help = (labelAr: string): Option => ({
  id: 'help',
  labelAr,
  descAr: 'تدفع من خزينتك، فتخف الأزمة ويصير لك فضل على الدولة.',
  effectsAr: (w, home) => `-${helpCostB(w, home)} مليار · +10 علاقات · فضل عليها · الأزمة تخف إلى النصف`,
  apply: (w, c, home) => {
    if (spendTreasuryOrDebt(w, c, helpCostB(w, home), 0.3).creditRefused) return 1;
    addRelation(w, c, home, 10);
    addFavor(w, c, home);
    return 0.5;
  },
});

const closeBorder: Option = {
  id: 'border',
  labelAr: 'نغلق الحدود ونشدد الحراسة',
  descAr: 'نحمي بلدنا من آثارها، وتستاء منا الدولة.',
  effectsAr: () => '+2 استقرار عندنا · -8 علاقات معها',
  apply: (w, c, home) => {
    addStability(w, c, 2);
    addRelation(w, c, home, -8);
    return 1;
  },
};

/** Every kind of crisis the game knows. */
export const CRISIS_KINDS: readonly CrisisKind[] = ['insurgency', 'unrest', 'debt', 'succession', 'border', 'terror', 'refugees'];

const DEFS: Record<CrisisKind, CrisisDef> = {
  insurgency: {
    titleAr: 'تمرد مسلح',
    size: 'big',
    fromBelow: true,
    // Iraq after 2003 and Yemen: a poor or occupied state that cannot hold its own ground.
    pressure: (w, c) => (isPoor(w, c) || regimeFell(w, c) || occupiedZones(w, c) > 0 ? over(fragility(w, c), 58) : 0),
    bodyAr: (home) => `جماعات مسلحة تسيطر على قرى وطرق في ${home}. الحكومة ضعيفة ولا تقدر على ضبط أرضها.`,
    monthly: (w, c, share) => {
      drain(w, c, 1.5 * share);
      w.stimulus[c] = clamp(w.stimulus[c] - 0.1 * share, 0, 5);
    },
    monthlyAr: 'استقرارها ينخفض كل شهر',
    own: [
      {
        id: 'talks',
        labelAr: 'نفاوض القبائل ونشركها في الحكم',
        descAr: 'أبطأ، لكنه يخفف التمرد كثيرًا.',
        effectsAr: () => '+2 دين · التمرد يخف إلى الثلث',
        apply: (w, c) => {
          addDebt(w, c, 2);
          return 0.33;
        },
      },
      {
        id: 'force',
        labelAr: 'نضربهم بالجيش',
        descAr: 'نتيجة سريعة، وثمنها من رصيد الجيش والناس.',
        effectsAr: () => '+3 استقرار الآن · +5 إنهاك حرب · التمرد يخف قليلًا',
        apply: (w, c) => {
          addStability(w, c, 3);
          w.warWeariness[c] = clamp(w.warWeariness[c] + 5, 0, 100);
          return 0.75;
        },
      },
    ],
    other: [help('ندعم حكومتها بالمال والسلاح'), closeBorder, stayOut],
  },
  unrest: {
    titleAr: 'احتجاجات واسعة',
    size: 'big',
    fromBelow: true,
    pressure: (w, c) => over(fragility(w, c), 52) + over(w.inflation[c], 25) * 0.5,
    bodyAr: (home) => `آلاف الناس في شوارع ${home} غاضبون من المعيشة والحكم.`,
    monthly: (w, c, share) => drain(w, c, 1.2 * share),
    monthlyAr: 'استقرارها ينخفض كل شهر',
    own: [
      {
        id: 'reform',
        labelAr: 'إصلاحات ودعم للأسعار',
        descAr: 'يهدأ الشارع، والخزينة تدفع.',
        effectsAr: () => '+4 استقرار · +2.5 دين · الاحتجاج يخف إلى الثلث',
        apply: (w, c) => {
          addStability(w, c, 4);
          addDebt(w, c, 2.5);
          return 0.33;
        },
      },
      {
        id: 'crackdown',
        labelAr: 'نفرض الأمن بالقوة',
        descAr: 'يهدأ الشارع الآن، ويبقى الغضب.',
        effectsAr: () => '+2 استقرار · +3 فساد · -6 علاقات مع أمريكا وبريطانيا وفرنسا',
        apply: (w, c) => {
          addStability(w, c, 2);
          w.corruption[c] = clamp(w.corruption[c] + 3, 0, 100);
          for (const id of ['USA', 'GBR', 'FRA']) if (w.index[id] !== c) addRelation(w, c, w.index[id], -6);
          return 0.7;
        },
      },
    ],
    other: [help('ندعم اقتصادها'), closeBorder, stayOut],
  },
  debt: {
    titleAr: 'أزمة ديون',
    size: 'big',
    pressure: (w, c) => (w.budgetBalance[c] < -2 ? over(w.debtToGdp[c], 105) * 0.5 : 0),
    bodyAr: (home) => `المقرضون يخافون ألا تسدد ${home} ديونها، والفائدة ترتفع وعملتها تضعف.`,
    monthly: (w, c, share) => {
      w.inflation[c] = clamp(w.inflation[c] + 0.6 * share, -2, 120);
      drain(w, c, 0.8 * share);
    },
    monthlyAr: 'أسعارها ترتفع واستقرارها ينخفض كل شهر',
    own: [
      {
        id: 'cuts',
        labelAr: 'نقلّل الإنفاق',
        descAr: 'الدين ينخفض فعلًا، والناس يتذمرون.',
        effectsAr: () => '-6 دين · -4 استقرار · الأزمة تخف إلى الثلث',
        apply: (w, c) => {
          addDebt(w, c, -6);
          addStability(w, c, -4);
          return 0.33;
        },
      },
      {
        id: 'print',
        labelAr: 'نطبع المال',
        descAr: 'الدين يخف قليلًا، والأسعار ترتفع.',
        effectsAr: () => '-3 دين · +4 تضخم',
        apply: (w, c) => {
          addDebt(w, c, -3);
          w.inflation[c] = clamp(w.inflation[c] + 4, -2, 120);
          return 0.7;
        },
      },
    ],
    other: [help('نقرضها ونودع في بنوكها'), stayOut],
  },
  succession: {
    titleAr: 'صراع على الحكم',
    size: 'big',
    pressure: (w, c) => {
      const since = w.crises.newRulerDay[c];
      if (since === undefined || w.day - since > NEW_RULER_DAYS || w.gov[c] === GOV.dem) return 0;
      return over(fragility(w, c), 25);
    },
    bodyAr: (home) => `حاكم جديد في ${home}، وخصومه في القصر والجيش ينافسونه على القرار.`,
    monthly: (w, c, share) => drain(w, c, share),
    monthlyAr: 'استقرارها ينخفض كل شهر',
    own: [
      {
        id: 'share',
        labelAr: 'نرضي الخصوم بمناصب',
        descAr: 'يهدأ الصراع، ويزيد الفساد.',
        effectsAr: () => '+3 فساد · الصراع يخف إلى الثلث',
        apply: (w, c) => {
          w.corruption[c] = clamp(w.corruption[c] + 3, 0, 100);
          return 0.33;
        },
      },
      {
        id: 'purge',
        labelAr: 'نبعد الخصوم كلهم',
        descAr: 'الحكم يصير بيد واحدة، والقصر يغلي فترة.',
        effectsAr: () => '-4 استقرار · -3 فساد · الصراع ينتهي',
        apply: (w, c) => {
          addStability(w, c, -4);
          w.corruption[c] = clamp(w.corruption[c] - 3, 0, 100);
          return 0;
        },
      },
    ],
    other: [help('ندعم الحاكم الجديد'), stayOut],
  },
  border: {
    titleAr: 'توتر على الحدود',
    size: 'big',
    pressure: (w, c) => (borderRival(w, c) >= 0 ? over(w.tension, 40) : 0),
    bodyAr: (home) => `حشود وتصريحات غاضبة على حدود ${home} مع جار بينهما خلاف قديم. لا أحد أعلن حربًا.`,
    monthly: (w, c, share) => adjustWorldTension(w, 1 * share, 'crisis_border_month', { actor: c }),
    monthlyAr: 'التوتر العالمي يرتفع كل شهر',
    own: [
      {
        id: 'calm',
        labelAr: 'نفتح خطًا مباشرًا مع الجار',
        descAr: 'تهدأ الحدود، ويقول خصومك إنك تراجعت.',
        effectsAr: () => '+10 علاقات مع الجار · -4 توتر · -2 استقرار',
        apply: (w, c) => {
          const rival = borderRival(w, c);
          if (rival >= 0) addRelation(w, c, rival, 10);
          adjustWorldTension(w, -4, 'crisis_border', { actor: c });
          addStability(w, c, -2);
          return 0;
        },
      },
      {
        id: 'mobilize',
        labelAr: 'نرفع جاهزية الجيش',
        descAr: 'رسالة قوة، ويكبر التوتر.',
        effectsAr: () => '+3 استقرار · +15 اعتراضيًا · +1 دين · +4 توتر',
        apply: (w, c) => {
          addStability(w, c, 3);
          w.interceptors[c] += 15;
          addDebt(w, c, 1);
          adjustWorldTension(w, 4, 'crisis_border', { actor: c });
          return 1;
        },
      },
    ],
    other: [
      {
        id: 'mediate',
        labelAr: 'نتوسط بين الجارين',
        descAr: 'تجمع الطرفين عندك.',
        effectsAr: () => '+6 علاقات معها · -4 توتر · الأزمة تخف إلى النصف',
        apply: (w, c, home) => {
          addRelation(w, c, home, 6);
          adjustWorldTension(w, -4, 'crisis_border', { actor: c });
          return 0.5;
        },
      },
      stayOut,
    ],
  },
  terror: {
    titleAr: 'هجوم إرهابي',
    size: 'small',
    fromBelow: true,
    // Groups cross from a war or a failed state next door. The tree's terrorRisk is a percentage of this.
    pressure: (w, c) => {
      if (!TERROR_REGIONS.includes(COUNTRIES[c].geoRegion)) return 0;
      const spill = (warNextDoor(w, c) ? 14 : 0) + (runsNextDoor(w, c, 'insurgency') ? 14 : 0) + over(fragility(w, c), 50) * 0.5;
      return spill * Math.max(0, 1 + treeValue(w, c, 'terrorRisk') / 100);
    },
    bodyAr: (home) => `انفجار في مدينة كبيرة في ${home}، والشرطة تطارد المنفذين. جاء المهاجمون من فوضى الجوار.`,
    monthly: (w, c, share) => drain(w, c, share),
    monthlyAr: 'استقرارها ينخفض قليلًا',
    own: [],
    other: [],
  },
  refugees: {
    titleAr: 'موجة لاجئين',
    size: 'small',
    pressure: (w, c) => (!isAtWar(w, c) && w.adjacency[c].some((nb) => isAtWar(w, nb) && w.stability[nb] < 60) ? 12 : 0),
    bodyAr: (home) => `عائلات هاربة من الحرب تعبر الحدود إلى ${home}، والمدن القريبة منها مزدحمة.`,
    monthly: (w, c, share) => {
      addDebt(w, c, 0.3 * share);
      drain(w, c, 0.4 * share);
    },
    monthlyAr: 'كلفة على الخزينة، واستقرار أقل قليلًا',
    own: [],
    other: [],
  },
};

const KINDS = Object.keys(DEFS) as CrisisKind[];

/** A neighbour this country has a bitter quarrel with, and no war. */
function borderRival(w: WorldState, c: number): number {
  return w.adjacency[c].find((nb) => rel(w, c, nb) <= -55 && !findWar(w, c, nb) && !isAllied(w, c, nb)) ?? -1;
}

function runsNextDoor(w: WorldState, c: number, kind: CrisisKind): boolean {
  return w.crises.running.some((x) => x.kind === kind && w.adjacency[c].includes(x.country));
}

/** Troubles that reach the player: at home, next door, at an ally's, or in the region. */
function concernsPlayer(w: WorldState, c: number): boolean {
  const p = w.player;
  return c === p || isAdjacent(w, c, p) || isAllied(w, c, p) || COUNTRIES[c].geoRegion === COUNTRIES[p].geoRegion;
}

const daysBetween = (a: string, b: string) => (Date.parse(a) - Date.parse(b)) / 86_400_000;

function nearTreeEvent(w: WorldState, c: number): boolean {
  const today = isoDate(w.day);
  return Boolean(nationTree(w, c)?.events.some((e) => Math.abs(daysBetween(e.date, today)) <= TREE_EVENT_DAYS));
}

function mayHappen(w: WorldState, kind: CrisisKind, c: number): boolean {
  if (w.crises.running.some((x) => x.country === c)) return false;
  if (CLOSED_STATES.includes(w.ids[c]) && DEFS[kind].fromBelow) return false;
  const last = w.crises.lastDay[`${kind}:${c}`];
  return (last === undefined || w.day - last >= REPEAT_DAYS) && !nearTreeEvent(w, c);
}

/** Every country in trouble now, and how much. */
export function crisisCandidates(w: WorldState, size: CrisisDef['size']): { kind: CrisisKind; country: number; pressure: number }[] {
  const out: { kind: CrisisKind; country: number; pressure: number }[] = [];
  for (let c = 0; c < w.n; c++) {
    if (w.player >= 0 ? !concernsPlayer(w, c) : w.aiTier[c] > 2) continue;
    for (const kind of KINDS) {
      if (DEFS[kind].size !== size || !mayHappen(w, kind, c)) continue;
      const pressure = DEFS[kind].pressure(w, c);
      if (pressure > 0) out.push({ kind, country: c, pressure });
    }
  }
  return out;
}

const optionsFor = (w: WorldState, crisis: RunningCrisis): Option[] =>
  crisis.country === w.player
    ? DEFS[crisis.kind].own
    : DEFS[crisis.kind].other.filter((o) => o.id !== 'help' || !findWar(w, w.player, crisis.country));

function announce(w: WorldState, crisis: RunningCrisis, eventId: number): void {
  const def = DEFS[crisis.kind];
  const homeAr = COUNTRIES[crisis.country].nameAr;
  const options = def.size === 'big' ? optionsFor(w, crisis) : [];
  const choices: NewspaperChoice[] = options.map((o) => ({
    id: `crisis:${crisis.id}:${o.id}`,
    labelAr: o.labelAr,
    descAr: o.descAr,
    effectsSummaryAr: o.effectsAr(w, crisis.country),
  }));
  const key = `crisis:${crisis.id}`;
  triggerCrisisChapterNewspaper(w, {
    key,
    headlineAr: `${def.titleAr} في ${homeAr}`,
    subheadlineAr: def.monthlyAr,
    bodyAr: def.bodyAr(homeAr),
    countryIndex: crisis.country,
    triggerEventId: eventId,
    choices: choices.length > 0 ? choices : [{ id: `crisis:${crisis.id}:ack`, labelAr: 'اطّلعنا', descAr: 'خبر فقط.', effectsSummaryAr: def.monthlyAr }],
  });
  if (choices.length > 1) bringQuestionForward(w, key);
}

export function startCrisis(w: WorldState, kind: CrisisKind, country: number): RunningCrisis | null {
  if (w.crises.running.length >= MAX_CRISES) return null;
  const def = DEFS[kind];
  const months = def.size === 'big' ? BIG_MONTHS : SMALL_MONTHS;
  const crisis: RunningCrisis = { id: w.crises.nextId++, kind, country, startDay: w.day, untilDay: w.day + months * 30, share: 1 };
  w.crises.running.push(crisis);
  w.crises.lastDay[`${kind}:${country}`] = w.day;
  w.crises.lastDay[def.size] = w.day;
  const eventId = emitEvent(w, 'crisis_started', country, -1, [getCause(w, country, CAUSE_SLOT.stability)], 1, def.titleAr);
  setCause(w, country, CAUSE_SLOT.stability, eventId);
  // An AI ruler acts at once; a neighbour's decision comes on top of it.
  if (country !== w.player && def.own.length > 0) crisis.share = def.own[0].apply(w, country, country);
  if (w.player >= 0) announce(w, crisis, eventId);
  return crisis;
}

export function resolveCrisisChoice(w: WorldState, c: number, choiceId: string): boolean {
  const [, id, optionId] = choiceId.split(':');
  const crisis = w.crises.running.find((x) => x.id === Number(id));
  if (!crisis || crisis.answerAr !== undefined) return false;
  const option = optionsFor(w, crisis).find((o) => o.id === optionId);
  if (!option) return false;
  crisis.share *= option.apply(w, c, crisis.country);
  crisis.answerAr = option.labelAr;
  w.stats.crisesResolved++;
  return true;
}

/** Ends what is over, lets the rest hurt, then lets a new one start if some country is in trouble. */
export function monthlyCrisesTick(w: WorldState): void {
  for (const crisis of w.crises.running) {
    if (w.day < crisis.untilDay && crisis.share > 0) {
      DEFS[crisis.kind].monthly(w, crisis.country, crisis.share);
      continue;
    }
    emitEvent(w, 'crisis_ended', crisis.country, -1, [getCause(w, crisis.country, CAUSE_SLOT.stability)], 0, DEFS[crisis.kind].titleAr);
    w.crises.ended.push(crisis);
  }
  w.crises.running = w.crises.running.filter((x) => !w.crises.ended.includes(x));
  w.crises.ended = w.crises.ended.slice(-3);

  for (const size of ['big', 'small'] as const) {
    const wait = size === 'big' ? BIG_INTERVAL_DAYS : SMALL_INTERVAL_DAYS;
    if (w.crises.running.length >= MAX_CRISES || w.day - (w.crises.lastDay[size] ?? 0) < wait) continue;
    const candidates = crisisCandidates(w, size);
    if (candidates.length === 0 || !chance(w.rng, START_CHANCE)) continue;
    let pick = nextFloat(w.rng) * candidates.reduce((sum, x) => sum + x.pressure, 0);
    const chosen = candidates.find((x) => (pick -= x.pressure) < 0) ?? candidates[candidates.length - 1];
    startCrisis(w, chosen.kind, chosen.country);
  }
}

export function crisisViews(w: WorldState): CrisisView[] {
  const view = (x: RunningCrisis, running: boolean): CrisisView => ({
    id: x.id,
    titleAr: DEFS[x.kind].titleAr,
    effectAr: DEFS[x.kind].monthlyAr,
    countryIndex: x.country,
    daysLeft: running ? Math.max(0, x.untilDay - w.day) : 0,
    running,
    answerAr: x.answerAr,
  });
  return [...w.crises.running.map((x) => view(x, true)), ...w.crises.ended.map((x) => view(x, false)).reverse()];
}
