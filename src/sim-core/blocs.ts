/**
 * Pure Headless Unified Economic & Defense Blocs Voting Engine (M2.5-B).
 * ONE reusable bloc & voting engine powering both OPEC+ oil quota/price summits
 * and Defense Blocs (GCC Peninsula Shield, NATO, Eastern Axis / SCO).
 *
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { COUNTRIES } from '../data/countries';
import { emitEvent, setCause } from './causality';
import { useVotePromise, votePromised } from './favors';
import { getSatelliteBonuses } from './industry';
import { triggerOilShockNewspaper } from './pulse';
import { getInfluence } from './tradeInfluence';
import {
  CAUSE_SLOT,
  type BlocId,
  type BlocMotionType,
  type BlocState,
  type BlocVoteChoice,
  type BlocVoteRecord,
  type WorldState,
} from './types';
import { addRelation, adjustWorldTension, clamp, findWar, hasSanctions, isAllied, rel } from './util';

export const BASELINE_OIL_PRICE_2000 = 28.0;

export const BLOC_MOTION_LABELS_AR: Record<BlocMotionType, string> = {
  OIL_CUT: 'خفض الإنتاج (رفع السعر)',
  OIL_HOLD: 'تثبيت الإنتاج (استقرار السوق)',
  OIL_BOOST: 'رفع الإنتاج (تخفيف التضخم العالمي)',
  JOINT_EXERCISES: 'مناورات عسكرية مشتركة (+8% جاهزية)',
  AIR_DEFENSE_LINK: 'ربط الدفاع الجوي المشترك (-10% صيانة)',
  INVITE_MEMBER: 'دعوة عضو جديد للتكتل',
};

const MAJOR_OIL_IMPORTERS = ['USA', 'CHN', 'TUR', 'DEU', 'FRA', 'GBR', 'JPN', 'IND', 'EGY'] as const;

export function createInitialBlocs(index: Record<string, number>): BlocState[] {
  const resolveList = (ids: string[]) =>
    ids.map((id) => index[id]).filter((i): i is number => i !== undefined);

  return [
    {
      id: 'opec_plus',
      nameAr: 'منظمة أوبك+',
      kind: 'economic',
      descriptionAr: 'تكتل كبار مصدّري النفط لإدارة حصص الإنتاج وتوجيه سعر البرميل العالمي.',
      leaderIndex: index['SAU'] ?? 0,
      members: resolveList(['SAU', 'IRQ', 'IRN', 'ARE']),
      associateMembers: resolveList(['RUS']),
      collectiveDefense: false,
      nextSummitDay: 180,
      lastVoteDay: -999,
      exercisesExpiresDay: 0,
      airDefenseLinkExpiresDay: 0,
      quotaStance: 0,
    },
    {
      id: 'gcc_shield',
      nameAr: 'درع الجزيرة (مجلس التعاون)',
      kind: 'defense',
      descriptionAr: 'منظومة دفاع جماعي خليجية لحماية أمن الخليج ومنشآت الطاقة.',
      leaderIndex: index['SAU'] ?? 0,
      members: resolveList(['SAU', 'ARE']),
      associateMembers: [],
      collectiveDefense: true,
      nextSummitDay: 240,
      lastVoteDay: -999,
      exercisesExpiresDay: 0,
      airDefenseLinkExpiresDay: 0,
      quotaStance: 0,
    },
    {
      id: 'nato',
      nameAr: 'حلف شمال الأطلسي (الناتو)',
      kind: 'defense',
      descriptionAr: 'المادة الخامسة للدفاع الجماعي والردع الاستراتيجي المشترك.',
      leaderIndex: index['USA'] ?? 0,
      members: resolveList(['USA', 'TUR', 'GBR', 'FRA', 'DEU']),
      associateMembers: [],
      collectiveDefense: true,
      nextSummitDay: 270,
      lastVoteDay: -999,
      exercisesExpiresDay: 0,
      airDefenseLinkExpiresDay: 0,
      quotaStance: 0,
    },
    {
      id: 'eastern_axis',
      nameAr: 'منظمة شنغهاي / المحور الشرقي',
      kind: 'defense',
      descriptionAr: 'تكتل أمني ودفاعي أوراسي يوازن النفوذ الغربي ويعزّز الردع المشترك.',
      leaderIndex: index['RUS'] ?? 0,
      members: resolveList(['RUS', 'CHN']),
      associateMembers: [],
      collectiveDefense: true,
      nextSummitDay: 300,
      lastVoteDay: -999,
      exercisesExpiresDay: 0,
      airDefenseLinkExpiresDay: 0,
      quotaStance: 0,
    },
  ];
}

export function getBlocById(w: WorldState, blocId: BlocId): BlocState | undefined {
  return w.blocs.find((b) => b.id === blocId);
}

export function isBlocMember(bloc: BlocState, countryIndex: number): boolean {
  return bloc.members.includes(countryIndex) || bloc.associateMembers.includes(countryIndex);
}

export function getVotingMembers(bloc: BlocState): number[] {
  return [...bloc.members, ...bloc.associateMembers];
}

export function getCountryBlocs(w: WorldState, c: number): BlocState[] {
  return w.blocs.filter((b) => isBlocMember(b, c));
}

export function getDefenseBlocMembers(w: WorldState, c: number): number[] {
  const peers = new Set<number>();
  for (const b of w.blocs) {
    if (b.kind !== 'defense' || !b.collectiveDefense) continue;
    if (!b.members.includes(c)) continue;
    for (const m of b.members) {
      if (m !== c) peers.add(m);
    }
  }
  return Array.from(peers);
}

export function sharesDefenseBloc(w: WorldState, a: number, b: number): boolean {
  if (a === b || a < 0 || b < 0) return false;
  for (const bloc of w.blocs) {
    if (bloc.kind === 'defense' && bloc.collectiveDefense && bloc.members.includes(a) && bloc.members.includes(b)) {
      return true;
    }
  }
  return false;
}

/** +8% military readiness combat bonus when Joint Exercises are active in any defense bloc of `c`. */
export function getDefenseBlocReadinessBonus(w: WorldState, c: number): number {
  for (const b of w.blocs) {
    if (b.kind === 'defense' && b.members.includes(c) && b.exercisesExpiresDay > w.day) {
      return 0.08;
    }
  }
  return 0;
}

/** -10% air-defense upkeep discount when Air Defense Link is active in any defense bloc of `c`. */
export function getDefenseBlocAirUpkeepDiscount(w: WorldState, c: number): number {
  for (const b of w.blocs) {
    if (b.kind === 'defense' && b.members.includes(c) && b.airDefenseLinkExpiresDay > w.day) {
      return 0.1;
    }
  }
  return 0;
}

/** Collective defense deterrence score added to AI war evaluation against `target`. */
export function defenseBlocDeterrence(w: WorldState, attacker: number, target: number): number {
  let det = 0;
  for (const b of w.blocs) {
    if (b.kind !== 'defense' || !b.collectiveDefense) continue;
    if (!b.members.includes(target) || b.members.includes(attacker)) continue;
    for (const m of b.members) {
      if (m === target || m === attacker) continue;
      if (isAllied(w, m, attacker)) continue;
      det += w.aiTier[m] === 1 ? 1.55 : 0.75;
    }
  }
  return det;
}

/** Unified deterministic member vote evaluator for both OPEC+ and Defense Blocs. */
export function evaluateBlocMemberVote(
  w: WorldState,
  bloc: BlocState,
  voter: number,
  proposer: number,
  motion: BlocMotionType,
  target = -1,
  countPromises = true,
): BlocVoteChoice {
  if (voter === proposer) return 'YES';
  if (findWar(w, voter, proposer)) return 'NO';
  // A promised vote is kept, but no member is made to invite its enemy.
  const targetIsEnemy = target >= 0 && target < w.n && (findWar(w, voter, target) !== undefined || hasSanctions(w, voter, target));
  if (countPromises && !targetIsEnemy && votePromised(w, proposer, voter)) return 'YES';

  const rProp = rel(w, voter, proposer);
  const infWeight = getInfluence(w, proposer, voter) * 0.45;
  const commsBonus = getSatelliteBonuses(w, proposer).blocResponsivenessBonus * 100; // +12 vote weight with Comms Relay
  const baseDiplomatic = rProp * 0.35 + infWeight + commsBonus;

  if (bloc.kind === 'economic') {
    if (motion === 'OIL_CUT') {
      const lowPriceUrgency = (35 - w.oilPrice) * 1.9;
      const fiscalNeed = Math.max(0, w.debtToGdp[voter] - 35) * 0.28 + Math.max(0, -w.budgetBalance[voter]) * 3.0;
      const hawkBonus = w.ids[voter] === 'IRN' || w.ids[voter] === 'IRQ' ? 14 : 6;
      const score = baseDiplomatic + lowPriceUrgency + fiscalNeed + hawkBonus;
      if (score >= 12) return 'YES';
      if (score <= -14) return 'NO';
      return 'ABSTAIN';
    }
    if (motion === 'OIL_BOOST') {
      const highPriceSignal = (w.oilPrice - 27) * 1.8;
      const recessionRelief = w.economicCycle === 'RECESSION' || w.economicCycle === 'SLOWDOWN' ? 14 : 0;
      const westFriendly = w.index['USA'] !== undefined && rel(w, voter, w.index['USA']) >= 30 ? 12 : -4;
      const score = baseDiplomatic + highPriceSignal + recessionRelief + westFriendly;
      if (score >= 14) return 'YES';
      if (score <= -12) return 'NO';
      return 'ABSTAIN';
    }
    // OIL_HOLD
    const comfortBand = Math.abs(w.oilPrice - 30) < 10 ? 18 : 6;
    const score = baseDiplomatic + comfortBand;
    if (score >= 8) return 'YES';
    if (score <= -18) return 'NO';
    return 'ABSTAIN';
  }

  // Defense Blocs
  if (motion === 'JOINT_EXERCISES') {
    const score = 18 + baseDiplomatic + (w.tension - 20) * 0.35;
    if (score >= 10) return 'YES';
    if (score <= -15) return 'NO';
    return 'ABSTAIN';
  }
  if (motion === 'AIR_DEFENSE_LINK') {
    const score = 22 + baseDiplomatic;
    if (score >= 10) return 'YES';
    if (score <= -15) return 'NO';
    return 'ABSTAIN';
  }
  if (motion === 'INVITE_MEMBER') {
    if (target < 0 || target >= w.n || bloc.members.includes(target)) return 'NO';
    if (findWar(w, voter, target) || hasSanctions(w, voter, target)) return 'NO';
    const rTarget = rel(w, voter, target);
    const score = rTarget * 0.75 + baseDiplomatic * 0.65 - 8;
    if (score >= 12) return 'YES';
    if (score <= -8) return 'NO';
    return 'ABSTAIN';
  }

  return 'ABSTAIN';
}

export function previewBlocVotes(
  w: WorldState,
  blocId: BlocId,
  proposer: number,
  motion: BlocMotionType,
  target = -1,
): {
  votes: Record<string, BlocVoteChoice>;
  yesVotes: number;
  noVotes: number;
  abstainVotes: number;
  willPass: boolean;
} {
  const bloc = getBlocById(w, blocId);
  const votes: Record<string, BlocVoteChoice> = {};
  if (!bloc) return { votes, yesVotes: 0, noVotes: 0, abstainVotes: 0, willPass: false };

  let yesVotes = 0;
  let noVotes = 0;
  let abstainVotes = 0;
  const voters = getVotingMembers(bloc);
  for (const m of voters) {
    const choice = evaluateBlocMemberVote(w, bloc, m, proposer, motion, target);
    votes[w.ids[m]] = choice;
    if (choice === 'YES') yesVotes++;
    else if (choice === 'NO') noVotes++;
    else abstainVotes++;
  }
  const required = Math.max(1, Math.ceil(voters.length / 2));
  const willPass = yesVotes >= required && yesVotes > noVotes;
  return { votes, yesVotes, noVotes, abstainVotes, willPass };
}

export function canProposeBlocMotion(
  w: WorldState,
  proposer: number,
  blocId: BlocId,
  motion: BlocMotionType,
  target = -1,
): { ok: boolean; reasonAr?: string } {
  const bloc = getBlocById(w, blocId);
  if (!bloc) return { ok: false, reasonAr: 'التكتل غير موجود' };
  if (!isBlocMember(bloc, proposer)) {
    return { ok: false, reasonAr: 'دولتك ليست عضواً في هذا التكتل' };
  }
  if (w.day - bloc.lastVoteDay < 60 && bloc.lastVoteDay >= 0) {
    return { ok: false, reasonAr: `فترة انتظار بين التصويتات (${60 - (w.day - bloc.lastVoteDay)} يوماً متبقياً)` };
  }
  const isOilMotion = motion === 'OIL_CUT' || motion === 'OIL_HOLD' || motion === 'OIL_BOOST';
  if (bloc.kind === 'economic' && !isOilMotion) {
    return { ok: false, reasonAr: 'هذا المقترح مخصص للتكتلات الدفاعية فقط' };
  }
  if (bloc.kind === 'defense' && isOilMotion) {
    return { ok: false, reasonAr: 'مقترحات حصص النفط مخصصة لمنظمة أوبك+ فقط' };
  }
  if (motion === 'INVITE_MEMBER') {
    if (target < 0 || target >= w.n) return { ok: false, reasonAr: 'اختر دولة صالحة للدعوة' };
    if (bloc.members.includes(target)) return { ok: false, reasonAr: 'هذه الدولة عضو بالفعل في التكتل' };
    if (rel(w, proposer, target) < 10) return { ok: false, reasonAr: 'العلاقات مع الدولة المدعوة منخفضة جداً (يتطلب ≥ 10)' };
    for (const m of bloc.members) {
      if (findWar(w, m, target)) return { ok: false, reasonAr: 'الدولة المدعوة في حالة حرب مع أحد أعضاء التكتل' };
    }
  }
  return { ok: true };
}

/** Proposes and resolves a unified bloc vote (OPEC+ or Defense Bloc). */
export function proposeBlocMotion(
  w: WorldState,
  proposer: number,
  blocId: BlocId,
  motion: BlocMotionType,
  target = -1,
): BlocVoteRecord | null {
  const check = canProposeBlocMotion(w, proposer, blocId, motion, target);
  if (!check.ok) return null;
  const bloc = getBlocById(w, blocId)!;
  const tally = previewBlocVotes(w, blocId, proposer, motion, target);
  for (const voter of getVotingMembers(bloc)) {
    if (tally.votes[w.ids[voter]] !== 'YES' || !votePromised(w, proposer, voter)) continue;
    if (evaluateBlocMemberVote(w, bloc, voter, proposer, motion, target, false) !== 'YES') useVotePromise(w, proposer, voter);
  }

  bloc.lastVoteDay = w.day;
  if (bloc.kind === 'economic') {
    bloc.nextSummitDay = Math.max(bloc.nextSummitDay, w.day + 180);
  }

  let summaryAr = `${bloc.nameAr}: ${BLOC_MOTION_LABELS_AR[motion]}`;
  if (motion === 'INVITE_MEMBER' && target >= 0 && target < w.n) {
    summaryAr = `${bloc.nameAr}: دعوة ${COUNTRIES[target].nameAr}`;
  }

  if (tally.willPass) {
    w.stats.blocVotesPassed++;
    if (bloc.kind === 'economic') {
      applyOpecVoteOutcome(w, bloc, proposer, motion);
    } else {
      applyDefenseBlocVoteOutcome(w, bloc, proposer, motion, target);
    }
  }

  const record: BlocVoteRecord = {
    id: w.nextBlocVoteId++,
    day: w.day,
    blocId,
    proposerIndex: proposer,
    motion,
    targetIndex: target,
    status: tally.willPass ? 'passed' : 'rejected',
    yesVotes: tally.yesVotes,
    noVotes: tally.noVotes,
    abstainVotes: tally.abstainVotes,
    votes: tally.votes,
    summaryAr,
  };
  w.blocVotes.push(record);
  if (w.blocVotes.length > 30) w.blocVotes.splice(0, w.blocVotes.length - 30);
  return record;
}

function applyOpecVoteOutcome(
  w: WorldState,
  bloc: BlocState,
  proposer: number,
  motion: BlocMotionType,
): void {
  const members = getVotingMembers(bloc);
  if (motion === 'OIL_CUT') {
    bloc.quotaStance = -1;
    w.opecOilModifier = clamp(w.opecOilModifier + 0.28, -0.35, 0.55);
    w.oilPrice = clamp(Math.round(w.oilPrice * 1.19 * 10) / 10, 14, 95);
    w.market.price[0] = w.oilPrice;

    // Boost oil exporters' fiscal cushion & growth stimulus
    for (const m of members) {
      w.debtToGdp[m] = clamp(w.debtToGdp[m] - 1.4, 0, 300);
      w.stimulus[m] = clamp(w.stimulus[m] + 0.45, 0, 5);
    }
    // Pressure oil importers' inflation, growth & diplomatic relations
    for (const impId of MAJOR_OIL_IMPORTERS) {
      const impIdx = w.index[impId];
      if (impIdx === undefined || members.includes(impIdx)) continue;
      if (w.energyBalance[impIdx] < 10) {
        w.inflation[impIdx] = clamp(w.inflation[impIdx] + 0.9, -2, 120);
        w.gdpTrendPct[impIdx] = clamp(w.gdpTrendPct[impIdx] - 0.35, -14, 12);
        addRelation(w, proposer, impIdx, -7);
      }
    }
    adjustWorldTension(w, 3, 'opec_oil_cut');
  } else if (motion === 'OIL_BOOST') {
    bloc.quotaStance = 1;
    w.opecOilModifier = clamp(w.opecOilModifier - 0.24, -0.35, 0.55);
    w.oilPrice = clamp(Math.round(w.oilPrice * 0.85 * 10) / 10, 14, 95);
    w.market.price[0] = w.oilPrice;

    for (const impId of MAJOR_OIL_IMPORTERS) {
      const impIdx = w.index[impId];
      if (impIdx === undefined || members.includes(impIdx)) continue;
      if (w.energyBalance[impIdx] < 10) {
        w.inflation[impIdx] = clamp(w.inflation[impIdx] - 0.65, -2, 120);
        addRelation(w, proposer, impIdx, 7);
      }
    }
    adjustWorldTension(w, -2, 'opec_oil_boost');
  } else {
    bloc.quotaStance = 0;
    w.opecOilModifier *= 0.45;
    for (const impId of MAJOR_OIL_IMPORTERS) {
      const impIdx = w.index[impId];
      if (impIdx !== undefined && !members.includes(impIdx)) {
        addRelation(w, proposer, impIdx, 2);
      }
    }
  }

  const evId = emitEvent(
    w,
    'opec_vote_passed',
    proposer,
    -1,
    [],
    w.oilPrice,
    `${BLOC_MOTION_LABELS_AR[motion]} · سعر النفط $${w.oilPrice.toFixed(1)}/برميل`,
  );
  setCause(w, proposer, CAUSE_SLOT.energy, evId);
  w.lastGlobalEnergyEventId = evId;

  checkExtremeOilShock(w, evId);
}

function applyDefenseBlocVoteOutcome(
  w: WorldState,
  bloc: BlocState,
  proposer: number,
  motion: BlocMotionType,
  target: number,
): void {
  if (motion === 'JOINT_EXERCISES') {
    bloc.exercisesExpiresDay = Math.max(bloc.exercisesExpiresDay, w.day + 365);
    for (const m of bloc.members) {
      w.debtToGdp[m] = clamp(w.debtToGdp[m] + 0.35, 0, 300);
      if (m !== proposer) addRelation(w, proposer, m, 5);
    }
    const evId = emitEvent(
      w,
      'bloc_vote_passed',
      proposer,
      -1,
      [],
      8,
      `${bloc.nameAr}: مناورات مشتركة (+8% جاهزية لمدة عام)`,
    );
    setCause(w, proposer, CAUSE_SLOT.war, evId);
  } else if (motion === 'AIR_DEFENSE_LINK') {
    bloc.airDefenseLinkExpiresDay = Math.max(bloc.airDefenseLinkExpiresDay, w.day + 730);
    for (const m of bloc.members) {
      w.interceptors[m] += 18;
      if (m !== proposer) addRelation(w, proposer, m, 4);
    }
    const evId = emitEvent(
      w,
      'bloc_vote_passed',
      proposer,
      -1,
      [],
      10,
      `${bloc.nameAr}: ربط الدفاع الجوي المشترك (-10% كلفة صيانة)`,
    );
    setCause(w, proposer, CAUSE_SLOT.war, evId);
  } else if (motion === 'INVITE_MEMBER' && target >= 0 && target < w.n && !bloc.members.includes(target)) {
    bloc.members.push(target);
    for (const m of bloc.members) {
      if (m !== target) {
        addRelation(w, m, target, 12);
        w.alliances[m * w.n + target] = 1;
        w.alliances[target * w.n + m] = 1;
      }
    }
    const evId = emitEvent(
      w,
      'bloc_vote_passed',
      proposer,
      target,
      [],
      bloc.members.length,
      `${bloc.nameAr}: انضمام ${COUNTRIES[target].nameAr} رسمياً للتكتل`,
    );
    setCause(w, target, CAUSE_SLOT.diplomacy, evId);
  }
}

/** Outside this band the price is a shock; inside it, the price is what the next shock is measured from. */
const OIL_SHOCK_HIGH = 46;
const OIL_SHOCK_LOW = 16.5;
const OIL_NORMAL: readonly [number, number] = [20, 40];
const OIL_SHOCK_MIN_CHANGE = 0.15;
const OIL_NEWS_INTERVAL_DAYS = 365;

/** What moved the price, in one plain phrase. */
function oilShockCauseAr(w: WorldState, spike: boolean): string {
  if (spike) {
    const exporter = w.wars
      .flatMap((war) => [war.attacker, war.defender])
      .filter((c) => w.energyBalance[c] >= 40)
      .sort((a, b) => w.gdpBillions[b] - w.gdpBillions[a] || a - b)[0];
    if (exporter !== undefined) return `الحرب في ${COUNTRIES[exporter].nameAr} تقلل المعروض من النفط`;
    if (w.opecOilModifier > 0.03) return 'أوبك خفضت الإنتاج';
    return w.economicCycle === 'BOOM' ? 'نمو الاقتصاد العالمي يرفع الطلب على النفط' : 'الطلب على النفط أكبر من المعروض';
  }
  if (w.opecOilModifier < -0.03) return 'أوبك زادت الإنتاج';
  return w.economicCycle === 'RECESSION' || w.economicCycle === 'SLOWDOWN'
    ? 'تباطؤ الاقتصاد العالمي يقلل الطلب على النفط'
    : 'المعروض من النفط أكبر من الطلب';
}

/** Tells of an oil shock once: again only after the price was normal, or moved well past the last shock. */
function checkExtremeOilShock(w: WorldState, causeId: number | null): void {
  const price = w.oilPrice;
  if (w.lastOilNewsPrice === 0 || (price >= OIL_NORMAL[0] && price <= OIL_NORMAL[1])) {
    w.lastOilNewsPrice = price;
    return;
  }
  if (price < OIL_SHOCK_HIGH && price > OIL_SHOCK_LOW) return;
  const before = w.lastOilNewsPrice;
  const spike = price >= OIL_SHOCK_HIGH;
  // The same shock going on, or easing, is not news.
  if (spike ? price < before * (1 + OIL_SHOCK_MIN_CHANGE) : price > before * (1 - OIL_SHOCK_MIN_CHANGE)) return;
  if (w.day - w.lastOilNewsDay < OIL_NEWS_INTERVAL_DAYS) return;
  w.lastOilNewsDay = w.day;
  w.lastOilNewsPrice = price;
  const id = emitEvent(
    w,
    'oil_price_shock',
    -1,
    -1,
    causeId ? [causeId] : [],
    price,
    `${spike ? 'قفزة' : 'هبوط'} في سعر النفط من $${before.toFixed(1)} إلى $${price.toFixed(1)} للبرميل`,
  );
  triggerOilShockNewspaper(w, price, before, oilShockCauseAr(w, spike), id);
}

/**
 * Weekly sync of the authoritative Global Oil Price index (~$28/bbl in 2000)
 * integrating Market demand/war disruptions, Economic Cycle, Global Energy Cycle, and OPEC+ quota modifier.
 */
export function weeklyOilPriceSync(w: WorldState): void {
  // OPEC quota modifier decays gently over time toward 0
  w.opecOilModifier *= 0.988;

  const cycleMul =
    w.economicCycle === 'BOOM'
      ? 1.1
      : w.economicCycle === 'SLOWDOWN'
        ? 0.93
        : w.economicCycle === 'RECESSION'
          ? 0.84
          : 1.0;

  // Market engine already computed w.market.price[0] from GDP demand & producer war disruptions
  const marketRaw = w.market.price[0];
  const opecTarget = marketRaw * cycleMul * (1 + w.opecOilModifier + w.globalEnergyCycle * 0.08);
  const blended = clamp(w.oilPrice + (opecTarget - w.oilPrice) * 0.22, 14, 95);

  w.oilPrice = Math.round(blended * 10) / 10;
  w.market.price[0] = w.oilPrice;

  checkExtremeOilShock(w, w.lastGlobalEnergyEventId > 0 ? w.lastGlobalEnergyEventId : null);
}

/** Monthly periodic OPEC+ summit scheduler & defense bloc maintenance. */
export function monthlyBlocsTick(w: WorldState): void {
  const opec = getBlocById(w, 'opec_plus');
  if (opec && w.day >= opec.nextSummitDay) {
    // Choose a summit chair (prefer leader if AI, or another voting member if player hasn't called an emergency vote)
    const chair =
      opec.leaderIndex !== w.player
        ? opec.leaderIndex
        : (opec.members.find((m) => m !== w.player) ?? opec.leaderIndex);

    let motion: BlocMotionType = 'OIL_HOLD';
    if (w.oilPrice < 24 || (w.economicCycle === 'RECESSION' && w.oilPrice < 29)) {
      motion = 'OIL_CUT';
    } else if (w.oilPrice > 41) {
      motion = 'OIL_BOOST';
    }

    if (w.day - opec.lastVoteDay >= 90) {
      proposeBlocMotion(w, chair, 'opec_plus', motion);
    }
    opec.nextSummitDay = w.day + 180;
  }
}

/**
 * Triggers Defense Bloc Collective Defense response when `attacker` declares war on `defender`.
 * Returns list of fellow defense bloc members that responded.
 */
export function triggerCollectiveDefense(
  w: WorldState,
  attacker: number,
  defender: number,
  warEventId: number,
  joinDefensiveWar: (member: number, attacker: number, causeId: number) => void,
): number[] {
  const responders: number[] = [];
  for (const bloc of w.blocs) {
    if (bloc.kind !== 'defense' || !bloc.collectiveDefense) continue;
    if (!bloc.members.includes(defender) || bloc.members.includes(attacker)) continue;

    for (const member of bloc.members) {
      if (member === defender || member === attacker) continue;
      if (isAllied(w, member, attacker)) continue;

      // The player is asked first; the sanctions and the aid follow only with a yes.
      if (member === w.player) {
        if (!findWar(w, member, attacker)) joinDefensiveWar(member, attacker, warEventId);
        continue;
      }

      responders.push(member);
      addRelation(w, member, attacker, -42);
      w.sanctions[member * w.n + attacker] = 1;
      w.interceptors[defender] += 18;
      w.missiles[defender] += 10;

      const evId = emitEvent(
        w,
        'bloc_collective_defense',
        member,
        attacker,
        [warEventId],
        defender,
        `تفعيل الدفاع الجماعي لـ «${bloc.nameAr}» دعماً لـ ${COUNTRIES[defender].nameAr}`,
      );
      setCause(w, attacker, CAUSE_SLOT.war, evId);

      // Join defensive war if not already overstretched
      const memberWars = w.wars.filter((war) => war.attacker === member || war.defender === member).length;
      if (memberWars < 2 && !findWar(w, member, attacker)) {
        joinDefensiveWar(member, attacker, evId);
      }
    }
  }
  return responders;
}
