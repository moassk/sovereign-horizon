/**
 * Pure Headless World Pulse Engine (Milestone M2.5-A):
 *  1) Global Economic Cycles (BOOM -> STABLE -> SLOWDOWN -> RECESSION)
 *  2) Major Newspaper / Breaking News Events («الجريدة العالمية»)
 *  3) First-5-Minutes Tailored Strategic Dilemma Hook (Months 3–6)
 *  4) Quarterly World Ledger Rank Snapshots
 *
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { resolveDatedCrisis } from './datedCrises';
import { changeCorruption } from './corruption';
import { resolveOffer } from './offers';
import { shiftGauge } from './palestineState';
import { resolvePeaceOffer } from './peaceOffers';
import { acceptCeasefireOffer, getPendingCeasefireOffer, refuseCeasefireOffer } from './peaceConference';
import { resolveTreeEventChoice } from './systems/treeEvents';
import { COUNTRIES } from '../data/countries';
import { resolveWorldWarChoice } from './worldWar';
import { resolveWarCall } from './callToWar';
import { emitEvent, getCause, setCause } from './causality';
import { applyDeterrenceNewspaperChoice } from './deterrence';
import { addEquipment } from './equipment';
import { chance, nextFloat } from './rng';
import { resolveCrisisChoice } from './crises';
import {
  CAUSE_SLOT,
  type EconomicCyclePhase,
  type EscalationLevel,
  type NewspaperCategory,
  type NewspaperChoice,
  type NewspaperEvent,
  type War,
  type WorldState,
} from './types';
import { computeArmsLeverage } from './unsc';
import { addRelation, adjustWorldTension, clamp, isAllied } from './util';

export interface EconomicCycleModifiers {
  phase: EconomicCyclePhase;
  labelAr: string;
  shortLabelAr: string;
  growthDelta: number;
  inflationDelta: number;
  taxYieldMul: number;
}

export const ECONOMIC_CYCLE_MODIFIERS: Record<EconomicCyclePhase, EconomicCycleModifiers> = {
  BOOM: {
    phase: 'BOOM',
    labelAr: 'ازدهار اقتصادي عالمي',
    shortLabelAr: 'ازدهار',
    growthDelta: 1.15,
    inflationDelta: 0.55,
    taxYieldMul: 1.07,
  },
  STABLE: {
    phase: 'STABLE',
    labelAr: 'استقرار اقتصادي عالمي',
    shortLabelAr: 'استقرار',
    growthDelta: 0,
    inflationDelta: 0,
    taxYieldMul: 1.0,
  },
  SLOWDOWN: {
    phase: 'SLOWDOWN',
    labelAr: 'تباطؤ اقتصادي عالمي',
    shortLabelAr: 'تباطؤ',
    growthDelta: -0.95,
    inflationDelta: -0.35,
    taxYieldMul: 0.94,
  },
  RECESSION: {
    phase: 'RECESSION',
    labelAr: 'ركود اقتصادي عالمي',
    shortLabelAr: 'ركود',
    growthDelta: -2.25,
    inflationDelta: -0.65,
    taxYieldMul: 0.86,
  },
};

export function getEconomicCycleModifiers(phase: EconomicCyclePhase): EconomicCycleModifiers {
  return ECONOMIC_CYCLE_MODIFIERS[phase];
}

export function computeGdpRanks(w: WorldState): Int16Array {
  const n = w.n;
  const order = new Array<number>(n);
  for (let i = 0; i < n; i++) order[i] = i;
  order.sort((a, b) => w.gdpBillions[b] - w.gdpBillions[a] || a - b);
  const ranks = new Int16Array(n);
  for (let r = 0; r < n; r++) {
    ranks[order[r]] = r + 1;
  }
  return ranks;
}

/** Choices put to the player's own nation: its tree, a crisis at home, an offer or a call to war. */
const ADDRESSED_CHOICE = /^(dated|tree|crisis|offer|warcall|ceasefire|peaceoffer|dilemma|recession)[:_]/;

/**
 * True only when the news concerns the player's nation (it is a party, or an ally or a neighbour of
 * one at war, or it is about the nation's own tree and economy) and its choices differ in effect.
 */
export function newsNeedsDecision(
  w: WorldState,
  ev: Pick<NewspaperEvent, 'category' | 'countryIndex' | 'targetIndex' | 'choices'>,
): boolean {
  if (w.player < 0 || ev.choices.length < 2) return false;
  // A question of the player's own is always a question, also when its effects are not written out.
  if (ev.choices.some((c) => ADDRESSED_CHOICE.test(c.id))) return true;
  if (new Set(ev.choices.map((c) => c.effectsSummaryAr)).size < 2) return false;
  const sides = [ev.countryIndex, ev.targetIndex].filter((c) => c >= 0);
  if (sides.includes(w.player) || sides.some((c) => isAllied(w, w.player, c))) return true;
  return ev.category === 'war' && sides.some((c) => w.adjacency[w.player].includes(c));
}

const PLAIN_ACK: NewspaperChoice = {
  id: 'ack_neutral',
  labelAr: 'اطلعت على الخبر',
  descAr: 'خبر للعلم فقط، لا يغيّر شيئًا في دولتك.',
  effectsSummaryAr: 'لا شيء',
};

/** News for information only: a finished war, a finished decision, a warning. */
export function enqueueNotice(
  w: WorldState,
  payload: {
    key: string;
    category: NewspaperCategory;
    headlineAr: string;
    subheadlineAr: string;
    bodyAr: string;
    countryIndex: number;
    targetIndex?: number;
    triggerEventId?: number;
    /** What it changed, shown apart from the text. */
    effectAr?: string;
  },
): boolean {
  const { effectAr, ...news } = payload;
  return enqueueNewspaper(w, { ...news, choices: [effectAr ? { ...PLAIN_ACK, effectsSummaryAr: effectAr } : PLAIN_ACK] });
}

/** How a war the player fought ended: 1 the attacker won, -1 the defender won, 0 peace. */
export function triggerWarEndedNewspaper(w: WorldState, war: War, outcome: -1 | 0 | 1, triggerEventId: number): void {
  if (war.attacker !== w.player && war.defender !== w.player) return;
  const enemy = war.attacker === w.player ? war.defender : war.attacker;
  const enemyAr = COUNTRIES[enemy].nameAr;
  const won = outcome !== 0 && (outcome === 1) === (war.attacker === w.player);
  const result = outcome === 0 ? 'توقف القتال بالاتفاق' : won ? 'انتهت بانتصار دولتك' : 'انتهت بخسارة دولتك';
  const days = Math.max(0, w.day - war.startDay);
  enqueueNotice(w, {
    key: `war_end_${war.id}`,
    category: 'war',
    headlineAr: outcome === 0 ? `السلام مع ${enemyAr}` : won ? `انتصرت على ${enemyAr}` : `خسرت الحرب أمام ${enemyAr}`,
    subheadlineAr: result,
    bodyAr: `استمرت الحرب بينك وبين ${enemyAr} ${days} يومًا. ${result}.`,
    countryIndex: w.player,
    targetIndex: enemy,
    triggerEventId,
  });
}

/** A decision of the player's own tree is finished. */
export function triggerDecisionDoneNewspaper(w: WorldState, c: number, id: string, nameAr: string, givesAr: string, triggerEventId: number): void {
  if (c !== w.player) return;
  enqueueNotice(w, {
    key: `decision_done_${id}`,
    category: 'geopolitics',
    headlineAr: `اكتمل القرار: ${nameAr}`,
    subheadlineAr: 'أصبح القرار نافذًا اليوم',
    bodyAr: `انتهت الحكومة من تنفيذ «${nameAr}»، وبدأ العمل به في ${COUNTRIES[c].nameAr}. يمكنك الآن اختيار القرار التالي.`,
    effectAr: givesAr,
    countryIndex: c,
    triggerEventId,
  });
}

function enqueueNewspaper(
  w: WorldState,
  payload: {
    key: string;
    category: NewspaperCategory;
    headlineAr: string;
    subheadlineAr: string;
    bodyAr: string;
    countryIndex: number;
    targetIndex?: number;
    triggerEventId?: number;
    choices: NewspaperChoice[];
    allowRepeat?: boolean;
  },
): boolean {
  if (w.player < 0 || w.player >= w.n) return false;
  if (!payload.allowRepeat && w.triggeredNewspaperKeys.includes(payload.key)) return false;
  if (!w.triggeredNewspaperKeys.includes(payload.key)) {
    w.triggeredNewspaperKeys.push(payload.key);
  }
  const ev: NewspaperEvent = {
    id: w.nextNewspaperId++,
    key: payload.key,
    day: w.day,
    category: payload.category,
    headlineAr: payload.headlineAr,
    subheadlineAr: payload.subheadlineAr,
    bodyAr: payload.bodyAr,
    countryIndex: payload.countryIndex,
    targetIndex: payload.targetIndex ?? -1,
    ...(payload.triggerEventId && payload.triggerEventId > 0
      ? { triggerEventId: payload.triggerEventId }
      : {}),
    choices: payload.choices,
  };
  ev.needsDecision = newsNeedsDecision(w, ev);
  // News that asks nothing of the player has one plain button.
  if (!ev.needsDecision && ev.choices.length > 1) ev.choices = [PLAIN_ACK];
  if (w.activeNewspaper === null) w.activeNewspaper = ev;
  else w.newspaperQueue.push(ev);
  return true;
}

/** A question must not wait behind plain news nobody has opened. */
export function bringQuestionForward(w: WorldState, key: string): void {
  const current = w.activeNewspaper;
  if (!current || current.needsDecision) return;
  const at = w.newspaperQueue.findIndex((n) => n.key === key);
  if (at < 0) return;
  w.activeNewspaper = w.newspaperQueue.splice(at, 1)[0];
  w.newspaperQueue.unshift(current);
}

/** Asks the player to enter somebody else's war (see callToWar.ts). */
export function enqueueWarCall(
  w: WorldState,
  payload: Omit<Parameters<typeof enqueueNewspaper>[1], 'category' | 'allowRepeat'>,
): void {
  if (enqueueNewspaper(w, { ...payload, category: 'war' })) bringQuestionForward(w, payload.key);
}

/** Brings the player an offer to accept or decline (see offers.ts). */
export function enqueueOffer(
  w: WorldState,
  payload: Omit<Parameters<typeof enqueueNewspaper>[1], 'category' | 'allowRepeat'>,
): boolean {
  const shown = enqueueNewspaper(w, { ...payload, category: 'geopolitics', allowRepeat: true });
  if (shown) bringQuestionForward(w, payload.key);
  return shown;
}

export function shiftEconomicCycle(
  w: WorldState,
  nextPhase: EconomicCyclePhase,
  reasonAr: string,
): void {
  if (w.economicCycle === nextPhase) return;
  w.economicCycle = nextPhase;
  w.economicCycleDaysInPhase = 0;
  const phaseSpan = 420 + Math.floor(nextFloat(w.rng) * 480);
  w.economicCycleNextShiftDay = w.day + (w.campaignMode === 'sandbox' ? Math.round(phaseSpan * 0.8) : phaseSpan);

  const mod = ECONOMIC_CYCLE_MODIFIERS[nextPhase];
  const cycleCode =
    nextPhase === 'BOOM' ? 2 : nextPhase === 'STABLE' ? 1 : nextPhase === 'SLOWDOWN' ? -1 : -2;
  const cycleEvId = emitEvent(
    w,
    'economic_cycle_shift',
    -1,
    -1,
    [
      w.lastGlobalEnergyEventId > 0 ? w.lastGlobalEnergyEventId : null,
      w.lastEconomicCycleEventId > 0 ? w.lastEconomicCycleEventId : null,
    ],
    cycleCode,
    `${mod.labelAr} (${reasonAr})`,
  );
  w.lastEconomicCycleEventId = cycleEvId;

  if (nextPhase === 'RECESSION' && w.day - w.lastRecessionNewsDay >= 730) {
    const shown = enqueueNewspaper(w, {
      key: `recession_${Math.floor(w.day / 730)}`,
      category: 'economy',
      headlineAr: 'صدمة ركود اقتصادي عالمي تهز الأسواق الدولية',
      subheadlineAr: 'انكماش الطلب العالمي وتراجع الإيرادات الضريبية يضعان الحكومات أمام اختبار مالي صعب',
      bodyAr: `دخل الاقتصاد العالمي مرحلة «الركود» (${reasonAr})، مما يخفض النمو السنوي بنحو 2.25% ويقلّص حصيلة الضرائب بنحو 14%. كيف ستواجه قيادتك هذه الموجة؟`,
      countryIndex: w.player,
      triggerEventId: cycleEvId,
      choices: [
        {
          id: 'recession_stimulus',
          labelAr: 'إطلاق حزمة تحفيز اقتصادي طارئة',
          descAr: 'ضخ سيولة لحماية النمو ومنع تراجع الاستقرار الداخلي.',
          effectsSummaryAr: '+1.6 تحفيز نمو · +3 استقرار · +2.4% دين عام',
        },
        {
          id: 'recession_austerity',
          labelAr: 'انضباط مالي ومكافحة الهدر والفساد',
          descAr: 'حماية الملاءة المالية وتقليص الفساد الإداري على حساب ضغط شعبي محدود.',
          effectsSummaryAr: '-2.2% دين عام · -4 فساد إداري · -2.5 استقرار',
        },
      ],
    });
    if (shown) w.lastRecessionNewsDay = w.day;
  }
}

function buildEarlyDilemmaForPlayer(w: WorldState): {
  headlineAr: string;
  subheadlineAr: string;
  bodyAr: string;
  choices: NewspaperChoice[];
} {
  const p = w.player;
  const cid = w.ids[p];
  const nameAr = COUNTRIES[p].nameAr;
  const lev = computeArmsLeverage(w, p);

  // Palestine has no army to modernize: its question of the spring of 2000 is the land still promised to it.
  if (cid === 'PSE') {
    return {
      headlineAr: 'إسرائيل تؤجل الانسحاب الثالث من الضفة الغربية',
      subheadlineAr: 'رام الله تختار طريقها قبل أشهر من الموعد النهائي لاتفاق الحل النهائي',
      bodyAr:
        'تنص الاتفاقات على انسحاب إسرائيلي ثالث من أراضٍ في الضفة، لكن الحكومة الإسرائيلية تؤجله من جديد. يطلب الناس في نابلس والخليل وغزة نتيجة يرونها في حياتهم اليومية. اجتمعت القيادة في رام الله لتقرر أين تضع جهدها هذا الصيف.',
      choices: [
        {
          id: 'dilemma_pse_diplomacy',
          labelAr: 'حملة دبلوماسية في واشنطن والعواصم العربية',
          descAr: 'نطلب ضغطًا دوليًا لتنفيذ الانسحاب في موعده.',
          effectsSummaryAr: '+2 الاعتراف · +6 علاقات مع الولايات المتحدة · +4 علاقات مع الدول العربية · -2 استقرار',
        },
        {
          id: 'dilemma_pse_institutions',
          labelAr: 'نبني مؤسسات الدولة من الآن',
          descAr: 'محاكم وبلديات ومالية منظمة، حتى قبل الاتفاق.',
          effectsSummaryAr: '+3 الدولة · -4 فساد إداري · +2.0% دين عام',
        },
        {
          id: 'dilemma_pse_people',
          labelAr: 'ندعم المزارعين وسكان القرى المهددة',
          descAr: 'طرق وآبار ومدارس تثبّت الناس في أرضهم.',
          effectsSummaryAr: '+3 الصمود · +3 استقرار · +1.5% دين عام · -4 علاقات مع إسرائيل',
        },
      ],
    };
  }

  // Variant 1: Major Oil & Energy Exporters (SAU, ARE, IRQ, IRN, RUS, etc.)
  if (
    cid === 'SAU' ||
    cid === 'ARE' ||
    cid === 'IRQ' ||
    cid === 'IRN' ||
    cid === 'RUS' ||
    w.energyBalance[p] >= 45
  ) {
    return {
      headlineAr: `ضغوط أوبك وأسواق الطاقة العالمية على طاولة ${nameAr}`,
      subheadlineAr: 'المستهلكون الكبار يطالبون بزيادة الإمدادات بينما يضغط المنتجون لتثبيت الأسعار',
      bodyAr:
        'مع مطلع الألفية الجديدة، تتصاعد الضغوط الدولية حول حصص الإنتاج النفطي وعوائد الطاقة. القرار الذي تتخذه اليوم سيرسم علاقاتك مع القوى الكبرى ومسار ميزانيتك للسنوات القادمة.',
      choices: [
        {
          id: 'dilemma_opec_stabilize',
          labelAr: 'قيادة استقرار السوق وتهدئة الأسعار',
          descAr: 'تأمين إمدادات منتظمة لتعزيز الثقة الدولية والنفوذ الدبلوماسي.',
          effectsSummaryAr: '+10 علاقات مع القوى الكبرى · +3 استقرار · +1.4% دين مؤقت',
        },
        {
          id: 'dilemma_opec_cut',
          labelAr: 'تشديد الحصص لتعظيم العائد المالي',
          descAr: 'رفع الفائض السيادي وتقليص الدين العام مع تحمّل توتر دبلوماسي مع المستوردين.',
          effectsSummaryAr: '-3.5% دين عام · +1.1 تحفيز · +1.0% تضخم · -8 علاقات مع الغرب',
        },
        {
          id: 'dilemma_opec_diversify',
          labelAr: 'توجيه الفوائض للصناعة ومكافحة الفساد',
          descAr: 'استثمار هيكلي طويل الأمد لتقليل الاعتماد على النفط ورفع كفاءة الدولة.',
          effectsSummaryAr: '+0.35% نمو أساسي · -4 فساد إداري · +2.0% دين عام',
        },
      ],
    };
  }

  // Variant 2: Arms-Dependent Regional Powers (EGY, TUR, or >40% single foreign supplier)
  if (cid === 'EGY' || cid === 'TUR' || lev.isVulnerable) {
    const supName =
      lev.dominantSupplierId && w.index[lev.dominantSupplierId] !== undefined
        ? COUNTRIES[w.index[lev.dominantSupplierId]].nameAr
        : 'المورّد الرئيسي';
    return {
      headlineAr: `شروط مورّد السلاح وصفقة التحديث العسكري في ${nameAr}`,
      subheadlineAr: `مفاوضات حساسة مع ${supName} حول قطع الغيار والمنظومات الدفاعية`,
      bodyAr: `تعتمد ترسانتك العسكرية بشكل ملموس على إمدادات ${supName}. يطرح المورّد حزمة تحديث مشروطة بمواءمة سياسية، بينما يدفع قادة الصناعة نحو البدء الفوري بالتوطين.`,
      choices: [
        {
          id: 'dilemma_arms_accept',
          labelAr: 'إبرام الصفقة وضمان تدفق قطع الغيار',
          descAr: 'تعزيز الدفاع الجوي الفوري وتوطيد العلاقة مع المورّد الرئيسي.',
          effectsSummaryAr: `+12 علاقات مع ${supName} · +28 صواريخ اعتراضية · -2.5 استقرار`,
        },
        {
          id: 'dilemma_arms_localize',
          labelAr: 'رفض الشروط وتمويل التوطين الدفاعي',
          descAr: 'تقليص التبعية العسكرية ورفع حصة التصنيع المحلي على حساب توتر دبلوماسي مؤقت.',
          effectsSummaryAr: `+9% تصنيع محلي · +2.2% دين عام · -8 علاقات مع ${supName}`,
        },
        {
          id: 'dilemma_arms_audit',
          labelAr: 'مفاوضات متوازنة مع رقابة صارمة على العقود',
          descAr: 'تحديث محدود بتكلفة منضبطة وإغلاق ثغرات الهدر في المشتريات.',
          effectsSummaryAr: '+5 علاقات · -5 فساد إداري · +20 مسيّرات',
        },
      ],
    };
  }

  // Variant 3: Superpowers & General Strategic Dilemma
  return {
    headlineAr: `اختبار النفوذ الإقليمي ومفترق طرق الألفية أمام ${nameAr}`,
    subheadlineAr: 'توتر حدودي وتجاذب استراتيجي يفرضان اختيار العقيدة الحاكمة للعقد القادم',
    bodyAr:
      'تراقب العواصم الكبرى توجهات قيادتك في مطلع عام 2000: هل تعطي الأولوية للردع العسكري المبكر، أم لقيادة مبادرة دبلوماسية وتكتل إقليمي، أم للإصلاح الاقتصادي العميق؟',
    choices: [
      {
        id: 'dilemma_geo_diplomacy',
        labelAr: 'مبادرة دبلوماسية وبناء جسور الثقة',
        descAr: 'تهدئة الإقليم وتوسيع شبكة العلاقات الاستراتيجية مع الجيران والقوى الرئيسية.',
        effectsSummaryAr: '+9 علاقات مع الجيران · -6 توتر عالمي · +3 استقرار',
      },
      {
        id: 'dilemma_geo_deterrence',
        labelAr: 'تعزيز الردع العسكري والجاهزية الصاروخية',
        descAr: 'إرسال رسالة قوة حازمة وتحديث القوات المدرعة والذخائر الدقيقة.',
        effectsSummaryAr: '+2 وحدات مدرعة · +35 صواريخ دقيقة · +5 توتر · +1.8% دين',
      },
      {
        id: 'dilemma_geo_reform',
        labelAr: 'برنامج إصلاح داخلي ومكافحة الفساد',
        descAr: 'تحديث البنية الإدارية وتعزيز النمو المستدام على المدى الطويل.',
        effectsSummaryAr: '+0.40% نمو أساسي · -5 فساد إداري · +2.0% دين مؤقت',
      },
    ],
  };
}

const FOREIGN_WAR_CHOICES: NewspaperChoice[] = [
  {
    id: 'ack_readiness',
    labelAr: 'رفع الجاهزية الدفاعية ومراقبة الجبهة',
    descAr: 'تأمين مخزون الدفاع الجوي دون الانجرار المباشر.',
    effectsSummaryAr: '+12 صواريخ اعتراضية · +0.6% دين عام',
  },
  {
    id: 'ack_diplomatic_note',
    labelAr: 'متابعة التطورات وإبقاء القنوات الدبلوماسية مفتوحة',
    descAr: 'الإبقاء على الاستقرار المالي والهدوء الدبلوماسي.',
    effectsSummaryAr: '-2 توتر عالمي · +1 استقرار',
  },
];

/** The same two orders in the words of a nation that is itself at war. */
const OWN_WAR_CHOICES: NewspaperChoice[] = [
  {
    id: 'ack_readiness',
    labelAr: 'تعبئة الدفاع الجوي',
    descAr: 'نحمي المدن والقواعد من ضربات العدو.',
    effectsSummaryAr: '+12 صواريخ اعتراضية · +0.6% دين عام',
  },
  {
    id: 'ack_diplomatic_note',
    labelAr: 'خطاب للشعب ورسالة للعالم',
    descAr: 'نشرح هدف الحرب ونطمئن الداخل والدول الصديقة.',
    effectsSummaryAr: '-2 توتر عالمي · +1 استقرار',
  },
];

export function triggerWarNewspaper(
  w: WorldState,
  attacker: number,
  defender: number,
  reasonAr: string,
  triggerEventId?: number,
  onBehalfOf?: number,
): void {
  if (w.player < 0) return;
  const involvesPlayer = attacker === w.player || defender === w.player;
  const involvesMajor = w.aiTier[attacker] === 1 || w.aiTier[defender] === 1;
  if (!involvesPlayer && !involvesMajor) return;
  // Let the player's tailored First-5-Minutes strategic dilemma lead unless the player is directly at war
  if (!involvesPlayer && !w.triggeredNewspaperKeys.includes('early_dilemma')) return;

  const attName = COUNTRIES[attacker].nameAr;
  const defName = COUNTRIES[defender].nameAr;
  enqueueNewspaper(w, {
    key: `war_${Math.min(attacker, defender)}_${Math.max(attacker, defender)}_${involvesPlayer ? `d${w.day}` : Math.floor(w.day / 180)}`,
    category: 'war',
    headlineAr:
      onBehalfOf === undefined ? `${attName} تعلن الحرب على ${defName}!` : `${attName} تدخل الحرب ضد ${defName}!`,
    subheadlineAr: `السبب: ${reasonAr}`,
    bodyAr:
      onBehalfOf === undefined
        ? `بدأت ${attName} الحرب على ${defName}. السبب المعلن: ${reasonAr}.`
        : `دخلت ${attName} الحرب ضد ${defName}. السبب: ${reasonAr}.`,
    countryIndex: attacker,
    targetIndex: defender,
    triggerEventId,
    choices: involvesPlayer ? OWN_WAR_CHOICES : FOREIGN_WAR_CHOICES,
  });
}

export function triggerUnscSanctionNewspaper(
  w: WorldState,
  target: number,
  labelAr: string,
  triggerEventId?: number,
): void {
  if (w.player < 0) return;
  const targetName = COUNTRIES[target].nameAr;
  enqueueNewspaper(w, {
    key: `unsc_${target}_${Math.floor(w.day / 365)}`,
    category: 'unsc',
    headlineAr: `مجلس الأمن الدولي يقرّ «${labelAr}» ضد ${targetName}`,
    subheadlineAr: 'توافق الأعضاء الدائمين يفرض ضغوطاً اقتصادية وتسليحية صارمة',
    bodyAr: `مرّر مجلس الأمن قراراً ملزماً (${labelAr}) بحق ${targetName} دون استخدام حق النقض (الفيتو)، مما يقيّد سلاسل التوريد العسكري ويرفع الضغوط التضخمية.`,
    countryIndex: target,
    triggerEventId,
    choices: [
      {
        id: 'ack_neutral',
        labelAr: 'الإحاطة بالقرار الدولي ومتابعة آثاره',
        descAr: 'توثيق القرار في غرفة العمليات ومراقبة توازن القوى.',
        effectsSummaryAr: 'توثيق في سجل السببية',
      },
    ],
  });
}

export function triggerIndustryL3Newspaper(
  w: WorldState,
  c: number,
  triggerEventId?: number,
): void {
  if (w.player < 0 || w.day < 5) return;
  const nameAr = COUNTRIES[c].nameAr;
  enqueueNewspaper(w, {
    key: `ind_l3_${c}`,
    category: 'industry',
    headlineAr: `إنجاز تقني تاريخي: ${nameAr} تبلغ السيادة الصناعية الدفاعية (المستوى 3)!`,
    subheadlineAr: 'قدرة كاملة على التصميم الوطني وتصدير المنظومات وكسر التبعية للمورّدين',
    bodyAr: `نجحت ${nameAr} في تدشين مجمعها الصناعي الدفاعي من المستوى الثالث، ما يفتح الباب لتطوير منظومات مدرعة سيادية ويعزز مسار السيادة العسكرية والتقنية.`,
    countryIndex: c,
    triggerEventId,
    choices: [
      {
        id: 'ack_industry_l3',
        labelAr: c === w.player ? 'إعلان الإنجاز الوطني والاستعداد لتصميم الدبابة' : 'تقييم التوازن التقني الجديد',
        descAr: c === w.player ? 'يرفع المعنويات الوطنية والاستقرار الداخلي.' : 'تحديث تقديرات الردع الإقليمي.',
        effectsSummaryAr: c === w.player ? '+3 استقرار داخلي' : 'توثيق في سجل السببية',
      },
    ],
  });
}

export function triggerOilShockNewspaper(
  w: WorldState,
  oilPrice: number,
  direction: 'spike' | 'crash',
  triggerEventId?: number,
  previousPrice = 0,
): void {
  if (w.player < 0) return;
  const isSpike = direction === 'spike';
  const since = previousPrice > 0 ? ` كان السعر $${previousPrice.toFixed(1)} في الصدمة السابقة.` : '';
  enqueueNewspaper(w, {
    key: `oil_${direction}_${w.day}`,
    category: 'economy',
    headlineAr: isSpike
      ? `صدمة طاقة عالمية: برميل النفط يقفز إلى $${oilPrice.toFixed(1)}!`
      : `انهيار في سوق الطاقة: برميل النفط يهبط إلى $${oilPrice.toFixed(1)}!`,
    subheadlineAr: isSpike
      ? 'قرارات أوبك وتوترات الإمداد تشعل التضخم لدى المستوردين وتنعش خزائن المصدّرين'
      : 'فائض المعروض يضغط على ميزانيات الدول النفطية ويخفف كلفة الطاقة على الاقتصادات الصناعية',
    bodyAr: isSpike
      ? `تجاوز سعر النفط العالمي حاجز $${oilPrice.toFixed(1)} للبرميل، ما يرفع إيرادات مصدّري الطاقة ويضغط بشدة على معدلات التضخم والنمو في الدول المستوردة.${since}`
      : `تراجع سعر النفط العالمي إلى $${oilPrice.toFixed(1)} للبرميل، مما يقلص عوائد الطاقة للدول المنتجة ويمنح الاقتصادات المستوردة متنفساً ضد التضخم.${since}`,
    countryIndex: w.player,
    triggerEventId,
    choices: [
      {
        id: isSpike ? 'ack_oil_spike_buffer' : 'ack_oil_crash_reform',
        labelAr: isSpike ? 'توجيه الاحتياطيات لامتصاص التضخم وتأمين الإمداد' : 'إعادة هيكلة الإنفاق وتحفيز القطاعات غير النفطية',
        descAr: isSpike ? 'يخفف أثر صدمة الأسعار على الاستقرار الداخلي.' : 'يدعم التنويع الاقتصادي بتكلفة مالية محدودة.',
        effectsSummaryAr: isSpike ? '-0.8% تضخم · +1.5 استقرار · +0.7% دين' : '+0.2% نمو أساسي · +1.0% دين عام',
      },
      {
        id: 'ack_neutral',
        labelAr: 'مراقبة تطورات سوق الطاقة دون تدخل مباشر',
        descAr: 'ترك الميزانية تتكيف تلقائياً مع السعر العالمي.',
        effectsSummaryAr: 'توثيق في سجل السببية',
      },
    ],
  });
}

export function triggerShadowWarNewspaper(
  w: WorldState,
  kind: 'false_flag_exposed' | 'cyber_attack_on_player',
  actor: number,
  target: number,
  framed: number,
  opNameAr: string,
  triggerEventId?: number,
): void {
  if (w.player < 0) return;
  const actorName = actor >= 0 && actor < w.n ? COUNTRIES[actor].nameAr : 'جهة مجهولة';
  const targetName = target >= 0 && target < w.n ? COUNTRIES[target].nameAr : 'دولة مستهدفة';
  const framedName = framed >= 0 && framed < w.n ? COUNTRIES[framed].nameAr : 'طرف ثالث';

  if (kind === 'false_flag_exposed') {
    enqueueNewspaper(w, {
      key: `shadow_ff_exp_${actor}_${target}_${Math.floor(w.day / 90)}`,
      category: 'geopolitics',
      headlineAr: `فضيحة استخباراتية: انكشاف عملية راية كاذبة من ${actorName} ضد ${targetName}!`,
      subheadlineAr: `أدلة رقمية عالية الثقة تفنّد محاولة إلصاق الهجوم («${opNameAr}») بـ ${framedName}`,
      bodyAr: `كشفت أجهزة الاستخبارات المضادة عن البصمة الحقيقية لهجوم «${opNameAr}» الذي حاولت ${actorName} نسبته إلى ${framedName}. أدى الانكشاف إلى ارتداد دبلوماسي حاد وتصاعد التوتر الإقليمي.`,
      countryIndex: actor,
      targetIndex: target,
      triggerEventId,
      choices: [
        {
          id: 'ack_diplomatic_note',
          labelAr: 'احتواء التداعيات الدبلوماسية وإدارة الأزمة',
          descAr: 'تهدئة التصعيد وحماية الاستقرار الداخلي.',
          effectsSummaryAr: '-2 توتر عالمي · +1 استقرار',
        },
        {
          id: 'ack_readiness',
          labelAr: 'رفع الجاهزية الدفاعية والسيبرانية',
          descAr: 'تعزيز الاستعداد الميداني تحسباً لرد انتقامي.',
          effectsSummaryAr: '+12 صواريخ اعتراضية · +0.6% دين عام',
        },
      ],
    });
    return;
  }

  enqueueNewspaper(w, {
    key: `shadow_hit_${target}_${Math.floor(w.day / 90)}`,
    category: 'geopolitics',
    headlineAr: `هجوم سيبراني حرج يستهدف البنية التحتية في ${targetName}: «${opNameAr}»`,
    subheadlineAr: `تشير التحليلات الأولية إلى تورط محتمل لـ ${actorName} وسط ضباب الإسناد الرقمي`,
    bodyAr: `تعرضت شبكات حيوية في ${targetName} لعملية «${opNameAr}»، ما يضغط على النمو والميزانية والاستقرار. يُنصح بتعزيز ميزانية الأمن أو إطلاق قمر الاستطلاع لكشف المهاجمين بدقة.`,
    countryIndex: target,
    targetIndex: actor,
    triggerEventId,
    choices: [
      {
        id: 'ack_readiness',
        labelAr: 'تفعيل بروتوكول الطوارئ السيبراني والدفاعي',
        descAr: 'تعزيز الدفاعات والاستعداد الفوري.',
        effectsSummaryAr: '+12 صواريخ اعتراضية · +0.6% دين عام',
      },
      {
        id: 'ack_neutral',
        labelAr: 'متابعة التحقيق الجنائي الرقمي بصمت',
        descAr: 'تجنب التصعيد العلني حتى اكتمال الإسناد.',
        effectsSummaryAr: 'توثيق في سجل السببية',
      },
    ],
  });
}

export function triggerDeterrenceNewspaper(
  w: WorldState,
  actor: number,
  target: number,
  stage: EscalationLevel,
  stageLabelAr: string,
  triggerEventId?: number,
): boolean {
  if (w.player < 0) return false;
  const actorName = actor >= 0 && actor < w.n ? COUNTRIES[actor].nameAr : 'قوة استراتيجية';
  const targetName = target >= 0 && target < w.n ? COUNTRIES[target].nameAr : 'الخصوم الإقليميين';
  const isStandoff = stage >= 3;

  return enqueueNewspaper(w, {
    key: `det_esc_${actor}_${stage}_${Math.floor(w.day / 120)}`,
    category: 'deterrence',
    headlineAr: isStandoff
      ? `إنذار استراتيجي أحمر: ${actorName} ترفع الردع إلى «${stageLabelAr}» أمام ${targetName}!`
      : `تصعيد في سلّم الردع: ${actorName} تعلن «${stageLabelAr}» وسط توتر حاد`,
    subheadlineAr: isStandoff
      ? 'تحرّك منصات الردع الاستراتيجي يضع المنطقة والعالم على حافة المواجهة النووية'
      : 'استنزاف تقليدي متصاعد وإشارات ردع متبادلة ترفع منسوب الخطر الدولي',
    bodyAr: `وصلت أزمة التصعيد بين ${actorName} و${targetName} إلى المرحلة ${stage}/4 («${stageLabelAr}»). يمكنك فتح قناة تهدئة دبلوماسية فورية لخفض سلّم التصعيد، أو التمسك بردع حازم لتعزيز مخزونك الاستراتيجي.`,
    countryIndex: actor,
    targetIndex: target,
    triggerEventId,
    choices: [
      {
        id: 'deterrence_backchannel_deescalate',
        labelAr: 'فتح قناة تهدئة دبلوماسية وخفض سلّم التصعيد',
        descAr: 'احتواء حافة الهاوية وتبريد التوتر الدولي واستعادة الاستقرار.',
        effectsSummaryAr: '-2 مستوى تصعيد · -8 توتر عالمي · +10 علاقات · +2.5 استقرار',
      },
      {
        id: 'deterrence_hold_firm',
        labelAr: 'التمسك بخط الردع وتعزيز الجاهزية الصاروخية',
        descAr: 'رفع الاحتياطي الاستراتيجي والاعتراضيات والضغط على إنهاك الخصم.',
        effectsSummaryAr: '+8 ذخائر استراتيجية · +20 اعتراضية · +4 توتر · +1.2% دين',
      },
    ],
  });
}

export function triggerCrisisChapterNewspaper(
  w: WorldState,
  payload: {
    key: string;
    headlineAr: string;
    subheadlineAr: string;
    bodyAr: string;
    countryIndex: number;
    triggerEventId?: number;
    choices: NewspaperChoice[];
  },
): boolean {
  return enqueueNewspaper(w, {
    key: payload.key,
    category: 'crisis',
    headlineAr: payload.headlineAr,
    subheadlineAr: payload.subheadlineAr,
    bodyAr: payload.bodyAr,
    countryIndex: payload.countryIndex,
    triggerEventId: payload.triggerEventId,
    choices: payload.choices,
  });
}

export function dailyPulseTick(w: WorldState): void {
  w.economicCycleDaysInPhase++;

  // Update World Ledger baseline ranks every 90 days (quarterly) so arrows reflect real movement
  if (w.day > 0 && w.day % 90 === 0) {
    w.prevGdpRank.set(computeGdpRanks(w));
  }

  if (w.player < 0 || w.player >= w.n) return;

  // First-5-Minutes Hook: Early strategic dilemma within months 3–6 (days 95–165)
  if (
    w.day >= w.earlyDilemmaDay &&
    w.activeNewspaper === null &&
    !w.triggeredNewspaperKeys.includes('early_dilemma')
  ) {
    const d = buildEarlyDilemmaForPlayer(w);
    enqueueNewspaper(w, {
      key: 'early_dilemma',
      category: 'dilemma',
      headlineAr: d.headlineAr,
      subheadlineAr: d.subheadlineAr,
      bodyAr: d.bodyAr,
      countryIndex: w.player,
      choices: d.choices,
    });
    return;
  }

  // Superpower GDP #1 shift check (monthly-ish cadence via day % 30)
  if (w.day > 180 && w.day % 30 === 0 && w.activeNewspaper === null) {
    let topIdx = 0;
    for (let i = 1; i < w.n; i++) {
      if (w.gdpBillions[i] > w.gdpBillions[topIdx]) topIdx = i;
    }
    const usaIdx = w.index['USA'] ?? 0;
    if (topIdx !== usaIdx && !w.triggeredNewspaperKeys.includes(`superpower_gdp_${topIdx}`)) {
      const leaderName = COUNTRIES[topIdx].nameAr;
      enqueueNewspaper(w, {
        key: `superpower_gdp_${topIdx}`,
        category: 'geopolitics',
        headlineAr: `تحوّل تاريخي في الاقتصاد العالمي: ${leaderName} تتصدر الناتج المحلي عالمياً!`,
        subheadlineAr: 'إعادة رسم خريطة القوى العظمى والنفوذ التجاري الدولي',
        bodyAr: `تجاوزت ${leaderName} كافة الاقتصادات الكبرى لتصبح أكبر اقتصاد في العالم، في لحظة مفصلية تعيد تشكيل التحالفات وموازين الاقتصاد العالمي.`,
        countryIndex: topIdx,
        choices: [
          {
            id: 'ack_neutral',
            labelAr: 'إعادة تقييم التوازنات الاستراتيجية',
            descAr: 'متابعة الترتيب الجديد في سجل الدول.',
            effectsSummaryAr: 'توثيق التحوّل الدولي',
          },
        ],
      });
    }
  }
}

export function monthlyPulseTick(w: WorldState): void {
  // Crisis shock check -> sudden Recession
  const severeShock = w.globalEnergyCycle > 0.65 || w.tension >= 64 || w.wars.length >= 3;
  if (
    w.economicCycle !== 'RECESSION' &&
    w.economicCycleDaysInPhase >= 120 &&
    severeShock &&
    chance(w.rng, 0.35)
  ) {
    const reason =
      w.wars.length >= 3 || w.tension >= 64
        ? 'تصاعد الحروب والتوتر الجيوسياسي'
        : 'صدمة حادة في أسواق الطاقة العالمية';
    shiftEconomicCycle(w, 'RECESSION', reason);
    return;
  }

  // Scheduled multi-year wave transition
  if (w.day >= w.economicCycleNextShiftDay) {
    let next: EconomicCyclePhase = 'STABLE';
    let reason = 'موجة دورية للأسواق العالمية';
    if (w.economicCycle === 'BOOM') {
      next = 'STABLE';
      reason = 'تهدئة تدريجية بعد طفرة النمو';
    } else if (w.economicCycle === 'STABLE') {
      next = chance(w.rng, 0.48) ? 'BOOM' : 'SLOWDOWN';
      reason = next === 'BOOM' ? 'انتعاش التجارة والاستثمار العالمي' : 'تباطؤ الطلب الصناعي الدولي';
    } else if (w.economicCycle === 'SLOWDOWN') {
      next = chance(w.rng, 0.45) || w.tension > 48 ? 'RECESSION' : 'STABLE';
      reason = next === 'RECESSION' ? 'تفاقم التباطؤ وتراجع الثقة المالية' : 'امتصاص الضغوط وعودة التوازن';
    } else {
      next = 'STABLE';
      reason = 'بداية تعافي الاقتصاد العالمي من الركود';
    }
    shiftEconomicCycle(w, next, reason);
  }
}

export function resolveNewspaperChoice(
  w: WorldState,
  c: number,
  eventId: number,
  choiceId: string,
): boolean {
  const ev = w.activeNewspaper;
  if (!ev || ev.id !== eventId) return false;
  if (w.player >= 0 && c !== w.player) return false;
  const choice = ev.choices.find((ch) => ch.id === choiceId);
  if (!choice) return false;

  // Apply concrete deterministic effects
  switch (choiceId) {
    case 'dilemma_opec_stabilize': {
      for (let o = 0; o < w.n; o++) {
        if (o !== c && w.aiTier[o] === 1) addRelation(w, c, o, 10);
      }
      w.stability[c] = clamp(w.stability[c] + 3, 0, 100);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.4, 0, 300);
      break;
    }
    case 'dilemma_opec_cut': {
      w.debtToGdp[c] = clamp(w.debtToGdp[c] - 3.5, 0, 300);
      w.stimulus[c] = clamp(w.stimulus[c] + 1.1, 0, 5);
      w.inflation[c] = clamp(w.inflation[c] + 1.0, -2, 120);
      for (let o = 0; o < w.n; o++) {
        if (o !== c && COUNTRIES[o].bloc === 'west') addRelation(w, c, o, -8);
      }
      break;
    }
    case 'dilemma_opec_diversify': {
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + 0.35, -4, 10);
      changeCorruption(w, c, -4);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 2.0, 0, 300);
      break;
    }
    case 'dilemma_pse_diplomacy': {
      shiftGauge(w, 'recognition', 2, true);
      addRelation(w, c, w.index['USA'], 6);
      for (let o = 0; o < w.n; o++) {
        if (o !== c && (COUNTRIES[o].bloc === 'arab' || COUNTRIES[o].bloc === 'gcc')) addRelation(w, c, o, 4);
      }
      w.stability[c] = clamp(w.stability[c] - 2, 0, 100);
      break;
    }
    case 'dilemma_pse_institutions': {
      shiftGauge(w, 'institutions', 3, true);
      changeCorruption(w, c, -4);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 2.0, 0, 300);
      break;
    }
    case 'dilemma_pse_people': {
      shiftGauge(w, 'resilience', 3, true);
      w.stability[c] = clamp(w.stability[c] + 3, 0, 100);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.5, 0, 300);
      addRelation(w, c, w.index['ISR'], -4);
      break;
    }
    case 'dilemma_arms_accept': {
      const lev = computeArmsLeverage(w, c);
      if (lev.dominantSupplierId && w.index[lev.dominantSupplierId] !== undefined) {
        addRelation(w, c, w.index[lev.dominantSupplierId], 12);
      }
      w.interceptors[c] += 28;
      w.stability[c] = clamp(w.stability[c] - 2.5, 0, 100);
      break;
    }
    case 'dilemma_arms_localize': {
      const lev = computeArmsLeverage(w, c);
      if (lev.dominantSupplierId && w.index[lev.dominantSupplierId] !== undefined) {
        addRelation(w, c, w.index[lev.dominantSupplierId], -8);
      }
      w.domesticEquipmentShare[c] = clamp(w.domesticEquipmentShare[c] + 0.09, 0, 0.98);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 2.2, 0, 300);
      break;
    }
    case 'dilemma_arms_audit': {
      const lev = computeArmsLeverage(w, c);
      if (lev.dominantSupplierId && w.index[lev.dominantSupplierId] !== undefined) {
        addRelation(w, c, w.index[lev.dominantSupplierId], 5);
      }
      changeCorruption(w, c, -5);
      w.drones[c] += 20;
      break;
    }
    case 'dilemma_geo_diplomacy': {
      for (const nb of w.adjacency[c]) addRelation(w, c, nb, 9);
      adjustWorldTension(w, -6, 'newspaper_dilemma_geo_diplomacy');
      w.stability[c] = clamp(w.stability[c] + 3, 0, 100);
      break;
    }
    case 'dilemma_geo_deterrence': {
      addEquipment(w, c, 'armor', 60);
      w.missiles[c] += 35;
      adjustWorldTension(w, 5, 'newspaper_dilemma_geo_deterrence');
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.8, 0, 300);
      break;
    }
    case 'dilemma_geo_reform': {
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + 0.4, -4, 10);
      changeCorruption(w, c, -5);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 2.0, 0, 300);
      break;
    }
    case 'recession_stimulus': {
      w.stimulus[c] = clamp(w.stimulus[c] + 1.6, 0, 5);
      w.stability[c] = clamp(w.stability[c] + 3, 0, 100);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 2.4, 0, 300);
      break;
    }
    case 'recession_austerity': {
      w.debtToGdp[c] = clamp(w.debtToGdp[c] - 2.2, 0, 300);
      changeCorruption(w, c, -4);
      w.stability[c] = clamp(w.stability[c] - 2.5, 0, 100);
      break;
    }
    case 'ack_readiness': {
      w.interceptors[c] += 12;
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 0.6, 0, 300);
      break;
    }
    case 'ack_diplomatic_note': {
      adjustWorldTension(w, -2, 'newspaper_ack_diplomatic_note');
      w.stability[c] = clamp(w.stability[c] + 1, 0, 100);
      break;
    }
    case 'ack_industry_l3': {
      if (ev.countryIndex === c) {
        w.stability[c] = clamp(w.stability[c] + 3, 0, 100);
      }
      break;
    }
    case 'ack_oil_spike_buffer': {
      w.inflation[c] = clamp(w.inflation[c] - 0.8, -2, 120);
      w.stability[c] = clamp(w.stability[c] + 1.5, 0, 100);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 0.7, 0, 300);
      break;
    }
    case 'ack_oil_crash_reform': {
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + 0.2, -4, 10.5);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.0, 0, 300);
      break;
    }
    default: {
      if (choiceId.startsWith('tree:')) {
        resolveTreeEventChoice(w, choiceId);
      } else if (choiceId.startsWith('worldwar:')) {
        resolveWorldWarChoice(w, c, choiceId);
      } else if (choiceId.startsWith('warcall:')) {
        resolveWarCall(w, c, choiceId);
      } else if (choiceId.startsWith('dated:')) {
        resolveDatedCrisis(w, c, choiceId);
      } else if (choiceId.startsWith('offer:')) {
        resolveOffer(w, c, choiceId);
      } else if (choiceId.startsWith('peaceoffer:')) {
        resolvePeaceOffer(w, choiceId);
      } else if (choiceId.startsWith('ceasefire:')) {
        const [, answer, warId] = choiceId.split(':');
        if (answer === 'accept') acceptCeasefireOffer(w, Number(warId));
        else refuseCeasefireOffer(w, Number(warId));
      } else if (choiceId.startsWith('deterrence_')) {
        const opp = ev.countryIndex === c ? ev.targetIndex : ev.countryIndex;
        applyDeterrenceNewspaperChoice(w, c, opp, choiceId);
      } else if (choiceId.startsWith('crisis:')) {
        resolveCrisisChoice(w, c, choiceId);
      }
      break;
    }
  }

  w.newspaperHistory.push({
    id: ev.id,
    day: ev.day,
    category: ev.category,
    headlineAr: ev.headlineAr,
    chosenLabelAr: choice.labelAr,
  });
  if (w.newspaperHistory.length > 30) {
    w.newspaperHistory.splice(0, w.newspaperHistory.length - 30);
  }
  w.activeNewspaper = w.newspaperQueue.shift() ?? null;

  const fallbackCause =
    ev.category === 'economy'
      ? w.lastEconomicCycleEventId > 0
        ? w.lastEconomicCycleEventId
        : w.lastGlobalEnergyEventId > 0
          ? w.lastGlobalEnergyEventId
          : getCause(w, c, CAUSE_SLOT.gdp)
      : ev.category === 'war' || ev.category === 'deterrence'
        ? getCause(w, c, CAUSE_SLOT.war)
        : getCause(w, c, CAUSE_SLOT.diplomacy) ?? getCause(w, c, CAUSE_SLOT.gdp);

  const id = emitEvent(
    w,
    'newspaper_decision',
    c,
    ev.targetIndex,
    [ev.triggerEventId, fallbackCause],
    ev.id,
    choice.labelAr,
  );
  setCause(w, c, CAUSE_SLOT.gdp, id);
  setCause(w, c, CAUSE_SLOT.stability, id);
  setCause(w, c, CAUSE_SLOT.diplomacy, id);
  return true;
}

/** The player's answer to a ceasefire offer from outside the news window: it settles the question there too. */
export function answerCeasefireOffer(w: WorldState, c: number, warId: number, accept: boolean): boolean {
  if (c !== w.player || !getPendingCeasefireOffer(w, warId)) return false;
  const key = `ceasefire_${warId}`;
  if (w.activeNewspaper?.key === key) {
    return resolveNewspaperChoice(w, c, w.activeNewspaper.id, `ceasefire:${accept ? 'accept' : 'refuse'}:${warId}`);
  }
  w.newspaperQueue = w.newspaperQueue.filter((n) => n.key !== key);
  if (accept) acceptCeasefireOffer(w, warId);
  else refuseCeasefireOffer(w, warId);
  return true;
}
