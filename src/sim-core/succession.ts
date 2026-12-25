/**
 * Pure Headless Historical Leader Succession & 3 Structured Crisis Chapters (Milestone M3-B):
 *  - Deterministically reads `contentPacks.ts` to advance head-of-state and active minister
 *    transitions across 2000–2026+ for the 9 content-pack nations.
 *  - Preserves all canonical Year-2000 `portraitId` mappings (`sau_fahd`, `irq_saddam`,
 *    `egy_mubarak`, `tur_ecevit`, etc.) and relies on SVG fallback safety for unmapped portraits
 *    with zero 404 requests.
 *  - Triggers 3 structured Crisis Chapters sourced from `GLOBAL_EVENTS_2000_2026` and nation packs,
 *    with auto-pause Newspaper framing and concrete strategic tradeoffs.
 *
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { nationTree } from './systems/treeRules';
import { COUNTRIES } from '../data/countries';
import { dayToDate } from './calendar';
import { emitEvent, getCause, setCause } from './causality';
import {
  getContentPackMinistersForYear,
  getNationContentPack,
  GLOBAL_EVENTS_2000_2026,
  type GlobalEvent,
  type Leader,
  type Minister,
  type TraitModifiers,
} from './contentPacks';
import { triggerCrisisChapterNewspaper } from './pulse';
import {
  CAUSE_SLOT,
  type ActiveLeaderSummary,
  type ActiveMinisterSummary,
  type CrisisChapterId,
  type CrisisChapterStatus,
  type NewspaperChoice,
  type WorldState,
} from './types';
import { addRelation, adjustWorldTension, clamp } from './util';

/**
 * Maps content-pack portraitIds to existing optimized `.webp` filenames in
 * `public/assets/portraits/` so canonical Year-2000 leaders never lose their portraits.
 */
export const PORTRAIT_ID_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  sau_king_fahd: 'sau_fahd',
  irq_saddam_hussein: 'irq_saddam',
  egy_hosni_mubarak: 'egy_mubarak',
  tur_bulent_ecevit: 'tur_ecevit',
});

export function resolvePortraitId(portraitId: string): string {
  return PORTRAIT_ID_ALIASES[portraitId] ?? portraitId;
}

/**
 * Deterministic head-of-state resolution for a nation in a given calendar year (2000–2040).
 * Picks the active leader with the latest `startYear <= year` whose term covers `year`,
 * falling back cleanly to the latest prior leader if a post-2025/gap year occurs.
 */
export function resolveLeaderForYear(nationId: string, year: number): Leader | undefined {
  const pack = getNationContentPack(nationId);
  if (!pack || pack.leaders.length === 0) return undefined;

  const covering = pack.leaders.filter(
    (l) => year >= l.startYear && (l.endYear === null || year <= l.endYear),
  );
  if (covering.length > 0) {
    return covering.reduce((best, cur) => (cur.startYear >= best.startYear ? cur : best), covering[0]);
  }

  // Fallback for gap years (e.g., 2019 in IRQ or 2026+ in USA): pick latest leader who started <= year
  const prior = pack.leaders.filter((l) => l.startYear <= year);
  if (prior.length > 0) {
    return prior.reduce((best, cur) => (cur.startYear >= best.startYear ? cur : best), prior[0]);
  }
  return pack.leaders[0];
}

/**
 * Deterministic active ministers resolution for a nation in a given calendar year.
 */
export function resolveMinistersForYear(nationId: string, year: number): readonly Minister[] {
  const active = getContentPackMinistersForYear(nationId, year);
  if (active.length > 0) return active;
  const pack = getNationContentPack(nationId);
  if (!pack || pack.ministers.length === 0) return [];
  const prior = pack.ministers.filter((m) => m.startYear <= year);
  return prior.length > 0 ? prior.slice(-2) : pack.ministers.slice(0, 2);
}

/** Initialize Year-2000 `activeLeaderIds` for all countries. */
export function createInitialActiveLeaderIds(ids: readonly string[]): string[] {
  return ids.map((cid) => resolveLeaderForYear(cid, 2000)?.id ?? '');
}

export interface SuccessionLeadershipView {
  year: number;
  leader: ActiveLeaderSummary | null;
  ministers: ActiveMinisterSummary[];
}

export function getActiveLeadershipView(w: WorldState, c: number): SuccessionLeadershipView {
  const year = dayToDate(w.day).year;
  if (c < 0 || c >= w.n) return { year, leader: null, ministers: [] };

  const cid = w.ids[c];
  const pack = getNationContentPack(cid);
  if (!pack) return { year, leader: null, ministers: [] };

  const storedId = w.activeLeaderIds[c];
  const leaderObj =
    (storedId ? pack.leaders.find((l) => l.id === storedId) : undefined) ??
    resolveLeaderForYear(cid, year);

  const leader: ActiveLeaderSummary | null = leaderObj
    ? {
        id: leaderObj.id,
        nameAr: leaderObj.name,
        titleAr: leaderObj.title,
        portraitId: resolvePortraitId(leaderObj.portraitId),
        startYear: leaderObj.startYear,
        endYear: leaderObj.endYear,
        traitNamesAr: leaderObj.traits.map((t) => t.name),
      }
    : null;

  const ministers: ActiveMinisterSummary[] = resolveMinistersForYear(cid, year).map((m) => ({
    id: m.id,
    nameAr: m.name,
    roleAr: m.role,
    portraitId: resolvePortraitId(m.portraitId),
  }));

  return { year, leader, ministers };
}

/**
 * Bounded trait bonus deltas contributed by the current post-2000 successor leader
 * and active ministers from `contentPacks.ts` (merged into `leaderBonuses`).
 */
export interface SuccessionTraitDeltas {
  stabilityMonthly: number;
  gdpGrowthPct: number;
  diplomacyBonus: number;
  defenseEfficiency: number;
  domesticIndustryBonus: number;
  intelBonus: number;
  upkeepDiscount: number;
}

function accumulateTraitModifiers(acc: SuccessionTraitDeltas, mod: TraitModifiers, weight: number): void {
  if (mod.stability) acc.stabilityMonthly += mod.stability * 1.2 * weight;
  if (mod.investmentRate) acc.gdpGrowthPct += mod.investmentRate * 1.4 * weight;
  if (mod.diplomaticInfluence) acc.diplomacyBonus += mod.diplomaticInfluence * 0.45 * weight;
  if (mod.strategicDeterrence) acc.defenseEfficiency += mod.strategicDeterrence * 0.35 * weight;
  if (mod.techLocalization) acc.domesticIndustryBonus += mod.techLocalization * 0.4 * weight;
  if (mod.intelligenceEfficiency) acc.intelBonus += mod.intelligenceEfficiency * 0.35 * weight;
  if (mod.defenseBudgetCost) acc.upkeepDiscount -= mod.defenseBudgetCost * weight;
}

/** True once someone other than the year-2000 head of state leads the nation. */
export function hasNewHeadOfState(w: WorldState, c: number): boolean {
  const current = w.activeLeaderIds[c];
  return Boolean(current) && current !== resolveLeaderForYear(w.ids[c], 2000)?.id;
}

export function getSuccessionTraitDeltas(w: WorldState, c: number): SuccessionTraitDeltas {
  const out: SuccessionTraitDeltas = {
    stabilityMonthly: 0,
    gdpGrowthPct: 0,
    diplomacyBonus: 0,
    defenseEfficiency: 0,
    domesticIndustryBonus: 0,
    intelBonus: 0,
    upkeepDiscount: 0,
  };
  const year = dayToDate(w.day).year;
  // Year 2000 baseline already uses profile.politicalLeaders; apply incremental content-pack deltas after transitions or from ministers
  const cid = w.ids[c];
  const pack = getNationContentPack(cid);
  if (!pack) return out;

  const storedId = w.activeLeaderIds[c];
  const leader =
    (storedId ? pack.leaders.find((l) => l.id === storedId) : undefined) ??
    resolveLeaderForYear(cid, year);

  if (leader && leader.startYear > 2000) {
    for (const tr of leader.traits) {
      accumulateTraitModifiers(out, tr.modifiers, 0.5);
    }
  }
  const ministers = resolveMinistersForYear(cid, year);
  for (const m of ministers) {
    if (m.startYear > 2000) {
      for (const tr of m.traits) {
        accumulateTraitModifiers(out, tr.modifiers, 0.25);
      }
    }
  }

  out.stabilityMonthly = clamp(out.stabilityMonthly, -0.4, 0.45);
  out.gdpGrowthPct = clamp(out.gdpGrowthPct, -0.4, 0.65);
  out.diplomacyBonus = clamp(out.diplomacyBonus, 0, 0.2);
  out.defenseEfficiency = clamp(out.defenseEfficiency, 0, 0.18);
  out.domesticIndustryBonus = clamp(out.domesticIndustryBonus, 0, 0.16);
  out.intelBonus = clamp(out.intelBonus, 0, 0.15);
  out.upkeepDiscount = clamp(out.upkeepDiscount, -0.1, 0.1);
  return out;
}

/* ============================================================================
 * 3 STRUCTURED CRISIS CHAPTERS SOURCED FROM `contentPacks.ts`
 * ============================================================================ */

export interface CrisisChapterDef {
  id: CrisisChapterId;
  chapterNumber: 1 | 2 | 3;
  titleAr: string;
  eraLabelAr: string;
  triggerYear: number;
  triggerDay: number;
  sourceEventId: string;
  choices: NewspaperChoice[];
}

function findGlobalEvent(id: string): GlobalEvent | undefined {
  return GLOBAL_EVENTS_2000_2026.find((ev) => ev.id === id);
}

export const CRISIS_CHAPTER_DEFS: readonly CrisisChapterDef[] = Object.freeze([
  {
    id: 'chapter_1_millennium_shock',
    chapterNumber: 1,
    titleAr: 'الفصل الأول: تحولات ما بعد 2001 وممرات الطاقة',
    eraLabelAr: '2001 – 2005',
    triggerYear: 2003,
    triggerDay: 1095,
    sourceEventId: 'glb_02_sept11_iraq',
    choices: [
      {
        id: 'crisis_ch1_contain',
        labelAr: 'احتواء إقليمي وتأمين خطوط الإمداد والردع',
        descAr: 'رفع الجاهزية الدفاعية وتحصين ممرات الطاقة والمخزون الاستراتيجي مع قبول توتر إقليمي أعلى.',
        effectsSummaryAr: '+12 ذخائر استراتيجية · +20 اعتراضية · +6 توتر · +1.4% دين',
      },
      {
        id: 'crisis_ch1_diplomacy',
        labelAr: 'تسوية متعددة الأطراف ومبادرة خفض التصعيد',
        descAr: 'فتح قنوات دبلوماسية إقليمية لاحتواء الصدمة الأمنية وحماية الاستقرار الداخلي.',
        effectsSummaryAr: '+4 استقرار · -6 توتر عالمي · +7 علاقات مع الجيران',
      },
    ],
  },
  {
    id: 'chapter_2_financial_upheaval',
    chapterNumber: 2,
    titleAr: 'الفصل الثاني: الأزمة المالية العالمية والتحولات الإقليمية',
    eraLabelAr: '2008 – 2012',
    triggerYear: 2008,
    triggerDay: 2920,
    sourceEventId: 'glb_04_gfc_2008',
    choices: [
      {
        id: 'crisis_ch2_stimulus',
        labelAr: 'تحفيز مالي واسع وحماية السيولة والاستقرار',
        descAr: 'ضخ حزمة سيادية تحفظ النمو والاستقرار الاجتماعي على حساب زيادة مدروسة في الدين العام.',
        effectsSummaryAr: '+1.8 تحفيز نمو · +4.5 استقرار · +2.4% دين عام',
      },
      {
        id: 'crisis_ch2_restructure',
        labelAr: 'إعادة هيكلة اقتصادية وانضباط مالي صارم',
        descAr: 'تقليص الهدر والفساد الإداري وحماية الملاءة السيادية مع ضغط مؤقت على الشارع.',
        effectsSummaryAr: '-2.8% دين عام · -5 فساد إداري · +0.25% نمو أساسي · -2.5 استقرار',
      },
    ],
  },
  {
    id: 'chapter_3_multipolar_deterrence',
    chapterNumber: 3,
    titleAr: 'الفصل الثالث: نظام متعدد الأقطاب وأزمة الطاقة والممرات',
    eraLabelAr: '2020 – 2026',
    triggerYear: 2022,
    triggerDay: 8030,
    sourceEventId: 'glb_10_ukraine_sanctions',
    choices: [
      {
        id: 'crisis_ch3_balance',
        labelAr: 'موازنة الأسواق وتوسيع الشراكات متعددة الأقطاب',
        descAr: 'توجيه تدفقات الطاقة والتجارة بمرونة استراتيجية لرفع النفوذ والعوائد مع تعزيز الصناعة.',
        effectsSummaryAr: '+0.35% نمو أساسي · +8 علاقات مع القوى الكبرى · +8% تصنيع محلي',
      },
      {
        id: 'crisis_ch3_deterrence',
        labelAr: 'التمسك بالردع الاستراتيجي وتوطين الذخائر والممرات',
        descAr: 'تعبئة شاملة لمنظومة الردع والذخائر الدقيقة لتثبيت خطوطك الحمراء في النظام الدولي الجديد.',
        effectsSummaryAr: '+16 ذخائر استراتيجية · +25 صواريخ · +1.8% دين · +5 توتر',
      },
    ],
  },
]);

/** The dates of the tree events that tell the same happening as each scripted chapter. */
const CHAPTER_EVENT_DATES: Record<1 | 2 | 3, readonly string[]> = {
  1: ['2001-09-11', '2003-03-20'],
  2: ['2008-09-15', '2008-10-15'],
  3: ['2022-02-24'],
};

/** A chapter is left out when the player's tree file already has an event for that happening. */
function toldByTree(w: WorldState, c: number, chapter: 1 | 2 | 3): boolean {
  return Boolean(nationTree(w, c)?.events.some((e) => CHAPTER_EVENT_DATES[chapter].includes(e.date)));
}

export function getCrisisChapterStatuses(w: WorldState): CrisisChapterStatus[] {
  return CRISIS_CHAPTER_DEFS.map((ch) => {
    const chosenLabelAr = w.crisisChaptersResolved[ch.id];
    const isResolved = chosenLabelAr !== undefined;
    const isActive = w.activeNewspaper?.key === ch.id;
    const isTriggered = w.crisisChaptersTriggered.includes(ch.id);
    return {
      id: ch.id,
      chapterNumber: ch.chapterNumber,
      titleAr: ch.titleAr,
      eraLabelAr: ch.eraLabelAr,
      triggerYear: ch.triggerYear,
      sourceEventId: ch.sourceEventId,
      state: isResolved ? 'resolved' : isActive || isTriggered ? 'active' : 'upcoming',
      chosenLabelAr,
    };
  });
}

/**
 * Triggers a specific Crisis Chapter from `contentPacks.ts` into the Newspaper modal
 * (auto-pausing in UI) and emits a `crisis_chapter_triggered` CausalEvent.
 */
export function triggerCrisisChapter(w: WorldState, chapterId: CrisisChapterId): boolean {
  if (w.player < 0 || w.player >= w.n) return false;
  if (w.crisisChaptersTriggered.includes(chapterId)) return false;

  const def = CRISIS_CHAPTER_DEFS.find((c) => c.id === chapterId);
  if (!def) return false;

  const globalEv = findGlobalEvent(def.sourceEventId);
  const playerPack = getNationContentPack(w.ids[w.player]);
  // A nation with a tree file has its own dated events there.
  const nationEvent = nationTree(w, w.player) ? undefined : playerPack?.events[def.chapterNumber - 1];
  const playerName = COUNTRIES[w.player].nameAr;

  const headlineAr = globalEv
    ? `${def.titleAr} — ${globalEv.title}`
    : def.titleAr;
  const subheadlineAr = globalEv
    ? globalEv.headline
    : `منعطف تاريخي حاسم يختبر استراتيجية ${playerName}`;
  const nationFlavor = nationEvent
    ? ` في السياق الوطني لـ ${playerName}: «${nationEvent.headline}».`
    : '';
  const bodyAr = `${globalEv ? `${globalEv.title}: ${globalEv.headline}.` : def.titleAr}${nationFlavor} تتطلب هذه المرحلة اختياراً استراتيجياً حاسماً يحدد مسار اقتصادك وردعك وتحالفاتك لسنوات قادمة.`;

  const shown = triggerCrisisChapterNewspaper(w, {
    key: def.id,
    headlineAr,
    subheadlineAr,
    bodyAr,
    countryIndex: w.player,
    choices: def.choices,
  });

  if (!shown) return false;

  w.crisisChaptersTriggered.push(def.id);
  const evId = emitEvent(
    w,
    'crisis_chapter_triggered',
    w.player,
    -1,
    [getCause(w, w.player, CAUSE_SLOT.diplomacy)],
    def.chapterNumber,
    def.titleAr,
  );
  setCause(w, w.player, CAUSE_SLOT.diplomacy, evId);
  const shownNews = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key === def.id);
  if (shownNews) shownNews.triggerEventId = evId;
  return true;
}

/**
 * Applies strategic effects of a Crisis Chapter choice chosen in `NewspaperModal`.
 */
export function applyCrisisChapterChoice(
  w: WorldState,
  c: number,
  chapterKey: string,
  choiceId: string,
  chosenLabelAr: string,
): boolean {
  const def = CRISIS_CHAPTER_DEFS.find((ch) => ch.id === chapterKey);
  if (!def) return false;

  switch (choiceId) {
    case 'crisis_ch1_contain': {
      w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + 12, 0, 100);
      w.interceptors[c] += 20;
      adjustWorldTension(w, 6, 'crisis_ch1_contain');
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.4, 0, 300);
      w.opecOilModifier = clamp(w.opecOilModifier + 0.06, -0.35, 0.45);
      break;
    }
    case 'crisis_ch1_diplomacy': {
      w.stability[c] = clamp(w.stability[c] + 4, 0, 100);
      adjustWorldTension(w, -6, 'crisis_ch1_diplomacy');
      for (const nb of w.adjacency[c]) addRelation(w, c, nb, 7);
      break;
    }
    case 'crisis_ch2_stimulus': {
      w.stimulus[c] = clamp(w.stimulus[c] + 1.8, 0, 5);
      w.stability[c] = clamp(w.stability[c] + 4.5, 0, 100);
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 2.4, 0, 300);
      break;
    }
    case 'crisis_ch2_restructure': {
      w.debtToGdp[c] = clamp(w.debtToGdp[c] - 2.8, 0, 300);
      w.corruption[c] = clamp(w.corruption[c] - 5, 0, 100);
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + 0.25, -4, 10.5);
      w.stability[c] = clamp(w.stability[c] - 2.5, 0, 100);
      break;
    }
    case 'crisis_ch3_balance': {
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + 0.35, -4, 10.5);
      w.domesticEquipmentShare[c] = clamp(w.domesticEquipmentShare[c] + 0.08, 0, 0.98);
      for (let o = 0; o < w.n; o++) {
        if (o !== c && w.aiTier[o] === 1) addRelation(w, c, o, 8);
      }
      break;
    }
    case 'crisis_ch3_deterrence': {
      w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + 16, 0, 100);
      w.missiles[c] += 25;
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + 1.8, 0, 300);
      adjustWorldTension(w, 5, 'crisis_ch3_deterrence');
      break;
    }
    default:
      return false;
  }

  w.crisisChaptersResolved[def.id] = chosenLabelAr;
  w.stats.crisisChaptersResolved++;
  return true;
}

/** Puts a new head of state in office. */
function installLeader(w: WorldState, c: number, leader: Leader): void {
  if (w.activeLeaderIds[c] === leader.id) return;
  w.activeLeaderIds[c] = leader.id;
  w.stats.leaderTransitions++;
  const id = emitEvent(w, 'leader_succession', c, -1, [], dayToDate(w.day).year, `${leader.name} (${leader.title})`);
  setCause(w, c, CAUSE_SLOT.stability, id);
}

/** A tree event names the new leader by the last part of the id, as in "abdullah". */
const leaderNamed = (w: WorldState, c: number, name: string): Leader | undefined =>
  getNationContentPack(w.ids[c])?.leaders.find((l) => l.id.endsWith(`_${name}`));

export function installLeaderByName(w: WorldState, c: number, name: string): void {
  const leader = leaderNamed(w, c, name);
  if (leader) installLeader(w, c, leader);
}

/** True while a dated tree event will bring this leader in: the yearly change must not come first. */
function awaitsItsEvent(w: WorldState, c: number, leader: Leader): boolean {
  return Boolean(
    nationTree(w, c)?.events.some(
      (e) =>
        typeof e.effects?.leader === 'string' &&
        w.treeState.fired[e.id] === undefined &&
        leaderNamed(w, c, e.effects.leader)?.id === leader.id,
    ),
  );
}

/**
 * Monthly Succession & Crisis Chapters tick:
 * 1) On calendar year rollover, advances historical leaders across all 9 content-pack nations.
 * 2) Evaluates and triggers the 3 structured Crisis Chapters for the player when their era arrives.
 */
export function monthlySuccessionTick(w: WorldState): void {
  const year = dayToDate(w.day).year;

  // 1. Historical leader transitions across 2000–2026+
  if (year > w.lastSuccessionYear) {
    w.lastSuccessionYear = year;
    for (let c = 0; c < w.n; c++) {
      const nextLeader = resolveLeaderForYear(w.ids[c], year);
      if (nextLeader && !awaitsItsEvent(w, c, nextLeader)) installLeader(w, c, nextLeader);
    }
  }

  // 2. Structured Crisis Chapters (historical player campaigns only, never colliding with active newspaper)
  if (w.campaignMode === 'sandbox') return;
  if (w.player < 0 || w.player >= w.n || w.activeNewspaper !== null) return;

  for (const ch of CRISIS_CHAPTER_DEFS) {
    if (w.crisisChaptersTriggered.includes(ch.id) || toldByTree(w, w.player, ch.chapterNumber)) continue;
    const earlyCond =
      (ch.chapterNumber === 1 && w.day >= 730 && w.tension >= 58) ||
      (ch.chapterNumber === 2 && w.day >= 1825 && w.economicCycle === 'RECESSION') ||
      (ch.chapterNumber === 3 && w.day >= 4380 && w.escalationLevel[w.player] >= 2);
    if (w.day >= ch.triggerDay || year >= ch.triggerYear || earlyCond) {
      triggerCrisisChapter(w, ch.id);
      break;
    }
  }
}
