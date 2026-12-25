/**
 * Subject states (E2B): a nation that surrenders keeps its flag, leader, tree, economy and army, but
 * owes its overlord money and obedience until it frees itself. There are three ways out: autonomy, a
 * war of independence, and the fall of the overlord.
 */
import { COUNTRIES } from '../data/countries';
import { startWar, endWar } from './actions';
import { powerRatio } from './ai/assess';
import { joinWarOrAsk } from './callToWar';
import { emitEvent, getCause, setCause } from './causality';
import { cooldownDaysLeft, startCooldown } from './cooldowns';
import { liberateNation } from './occupation';
import { enqueueNotice } from './pulse';
import { chance } from './rng';
import { SUBJECT } from './subjectRules';
import { getNationZones, getZoneOwner } from './theater';
import {
  CAUSE_SLOT,
  type BlocState,
  type FreedomPathId,
  type PuppetRelation,
  type SubjectStateView,
  type War,
  type WorldState,
} from './types';
import { addRelation, clamp, findWar, isAllied, isAtWar, militaryPower, rel } from './util';

const nameAr = (c: number) => COUNTRIES[c].nameAr;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function subjectRelation(w: WorldState, subject: number): PuppetRelation | undefined {
  return w.puppets.find((p) => p.active && p.puppetIndex === subject);
}

export function overlordOf(w: WorldState, c: number): number | null {
  return subjectRelation(w, c)?.overlordIndex ?? null;
}

export function subjectsOf(w: WorldState, overlord: number): number[] {
  return w.puppets.filter((p) => p.active && p.overlordIndex === overlord).map((p) => p.puppetIndex);
}

export function areBound(w: WorldState, a: number, b: number): boolean {
  return w.puppets.some(
    (p) => p.active && ((p.puppetIndex === a && p.overlordIndex === b) || (p.puppetIndex === b && p.overlordIndex === a)),
  );
}

export const independenceWar = (w: WorldState, subject: number, overlord: number): War | undefined => {
  const war = findWar(w, subject, overlord);
  return war?.isIndependenceWar ? war : undefined;
};

/** A subject starts no war of its own: it only follows its overlord into one. */
export function subjectMayFight(w: WorldState, c: number, target: number): boolean {
  const overlord = overlordOf(w, c);
  return overlord === null || (target !== overlord && findWar(w, overlord, target) !== undefined);
}

/** A subject joins no alliance or defence bloc its overlord is not part of. */
export function mayJoinWithoutOverlord(w: WorldState, c: number, others: readonly number[]): boolean {
  const overlord = overlordOf(w, c);
  return overlord === null || others.includes(overlord);
}

function setAllied(w: WorldState, a: number, b: number, allied: boolean): void {
  w.alliances[a * w.n + b] = allied ? 1 : 0;
  w.alliances[b * w.n + a] = allied ? 1 : 0;
}

/** News for the player when it is a side, or lives next to one. */
function announce(w: WorldState, subject: number, overlord: number, key: string, headlineAr: string, bodyAr: string, details: string): void {
  const id = emitEvent(
    w,
    'peace_conference_finalized',
    overlord,
    subject,
    [getCause(w, subject, CAUSE_SLOT.war)],
    Math.round(subjectRelation(w, subject)?.autonomy ?? 100),
    details,
  );
  setCause(w, subject, CAUSE_SLOT.diplomacy, id);
  const p = w.player;
  if (p < 0) return;
  const near = [subject, overlord].some((c) => c === p || w.adjacency[p].includes(c));
  if (!near) return;
  enqueueNotice(w, {
    key: `${key}_${w.day}`,
    category: 'geopolitics',
    headlineAr,
    subheadlineAr: details,
    bodyAr,
    countryIndex: subject,
    targetIndex: overlord,
    triggerEventId: id,
  });
}

/** Binds `subject` to `victor`, or to the victor's own overlord. Its own subjects go free. */
export function makeSubject(w: WorldState, subject: number, victor: number): PuppetRelation | null {
  const overlord = overlordOf(w, victor) ?? victor;
  if (overlord === subject || subject < 0 || overlord < 0) return null;
  for (const s of subjectsOf(w, subject)) freeSubject(w, s, 'overlordFall');

  const current = subjectRelation(w, subject);
  if (current?.overlordIndex === overlord) {
    setAllied(w, subject, overlord, true);
    return current;
  }
  if (current) {
    current.active = false;
    setAllied(w, subject, current.overlordIndex, false);
  }
  const relation: PuppetRelation = {
    id: w.nextTreatyId++,
    overlordIndex: overlord,
    puppetIndex: subject,
    startedDay: w.day,
    active: true,
    autonomy: SUBJECT.autonomyStart,
    newsStep: 0,
    supporters: [],
  };
  w.puppets.push(relation);
  w.stats.subjectsMade++;

  // It leaves the defence blocs and alliances that stand against its overlord.
  for (const bloc of w.blocs) {
    if (bloc.kind === 'defense' && bloc.members.includes(subject) && !bloc.members.includes(overlord)) {
      bloc.members = bloc.members.filter((m) => m !== subject);
    }
  }
  for (let o = 0; o < w.n; o++) {
    if (o !== overlord && isAllied(w, subject, o) && rel(w, overlord, o) < 0) setAllied(w, subject, o, false);
  }
  const war = findWar(w, subject, overlord);
  if (war) endWar(w, war, 'peace');
  w.sanctions[overlord * w.n + subject] = 0;
  w.sanctions[subject * w.n + overlord] = 0;
  setAllied(w, subject, overlord, true);
  addRelation(w, overlord, subject, 40);
  w.milSpendPct[subject] = Math.min(w.milSpendPct[subject], SUBJECT.maxMilSpendPct);

  const mine = subject === w.player;
  announce(
    w,
    subject,
    overlord,
    `subject_${subject}`,
    mine ? `دولتك صارت تابعة لـ${nameAr(overlord)}` : `${nameAr(subject)} صارت تابعة لـ${nameAr(overlord)}`,
    mine
      ? `بقيت دولتك بعلمها وقائدها وجيشها واقتصادها. تدفع ${SUBJECT.incomeShare * 100}% من دخلها الشهري لـ${nameAr(overlord)}، ولا تعلن حربًا وحدها. تستطيع أن تتحرر برفع الحكم الذاتي، أو بحرب استقلال، أو إذا سقطت الدولة المهيمنة.`
      : `بقيت ${nameAr(subject)} دولة بحكومتها وجيشها، لكنها تتبع ${nameAr(overlord)} في الحرب وتدفع لها جزءًا من دخلها.`,
    `${nameAr(subject)} دولة تابعة`,
  );
  return relation;
}

const FREEDOM_AR: Record<FreedomPathId | 'released', string> = {
  peaceful: 'وصل الحكم الذاتي إلى نهايته واستقلت سلميًا',
  war: 'صمدت في حرب الاستقلال',
  overlordFall: 'سقطت الدولة المهيمنة فتحررت الدول التابعة لها',
  released: 'أعادت لها الدولة المهيمنة استقلالها',
};

export function freeSubject(w: WorldState, subject: number, path: FreedomPathId | 'released'): boolean {
  const relation = subjectRelation(w, subject);
  if (!relation) return false;
  const overlord = relation.overlordIndex;
  relation.active = false;
  relation.freedBy = path;
  w.stats.subjectsFreed++;
  setAllied(w, subject, overlord, false);
  liberateNation(w, subject, overlord);
  if (path === 'war') liberateNation(w, overlord, subject);
  if (path === 'released') addRelation(w, overlord, subject, SUBJECT.releaseRelations);
  announce(
    w,
    subject,
    overlord,
    `freed_${subject}`,
    subject === w.player ? 'دولتك مستقلة من جديد' : `${nameAr(subject)} تستعيد استقلالها`,
    `${FREEDOM_AR[path]}. لم تعد ${nameAr(subject)} تابعة لـ${nameAr(overlord)}.`,
    FREEDOM_AR[path],
  );
  return true;
}

/** Does the subject hold its capital and most of its own zones? */
export function holdsIndependence(w: WorldState, subject: number): boolean {
  const zones = getNationZones(w, subject);
  if (zones.length === 0 || getZoneOwner(w, zones[0].id) !== subject) return false;
  return zones.filter((z) => getZoneOwner(w, z.id) === subject).length * 2 > zones.length;
}

/** Called by endWar: how a war of independence settles the question. */
export function settleIndependenceWar(w: WorldState, war: War, outcome: 'attacker' | 'defender' | 'peace'): void {
  const relation = subjectRelation(w, war.attacker);
  if (!war.isIndependenceWar || relation?.overlordIndex !== war.defender) return;
  if (outcome === 'attacker' || (outcome === 'peace' && holdsIndependence(w, war.attacker))) {
    freeSubject(w, war.attacker, 'war');
    return;
  }
  relation.autonomy = SUBJECT.autonomyAfterLostWar;
  relation.newsStep = 0;
  setAllied(w, war.attacker, war.defender, true);
  if (outcome === 'peace') liberateNation(w, war.attacker, war.defender);
}

export function independenceBlockAr(w: WorldState, subject: number): string | undefined {
  const relation = subjectRelation(w, subject);
  if (!relation) return 'دولتك ليست تابعة لأحد.';
  if (independenceWar(w, subject, relation.overlordIndex)) return 'حرب الاستقلال قائمة الآن.';
  if (w.day - relation.startedDay < SUBJECT.minDaysBound) {
    return `لا استقلال في أول سنتين. باقي ${SUBJECT.minDaysBound - (w.day - relation.startedDay)} يومًا.`;
  }
  if (relation.autonomy < SUBJECT.autonomyForWar) {
    return `تحتاج حكمًا ذاتيًا ${SUBJECT.autonomyForWar} على الأقل (الآن ${Math.floor(relation.autonomy)}).`;
  }
  return undefined;
}

export function declareIndependence(w: WorldState, subject: number): War | null {
  const relation = subjectRelation(w, subject);
  if (!relation || independenceBlockAr(w, subject)) return null;
  const overlord = relation.overlordIndex;
  setAllied(w, subject, overlord, false);
  const war = startWar(w, subject, overlord, [], 0.8, true, {
    casusBelliType: 'regimeChange',
    isIndependenceWar: true,
    reasonAr: 'حرب استقلال',
  });
  if (!war) {
    setAllied(w, subject, overlord, true);
    return null;
  }
  announce(
    w,
    subject,
    overlord,
    `independence_war_${subject}`,
    subject === w.player ? 'بدأت حرب الاستقلال' : `${nameAr(subject)} تعلن حرب الاستقلال`,
    `على ${nameAr(subject)} أن تحتفظ بعاصمتها وأغلب مناطقها سنة كاملة حتى تستقل عن ${nameAr(overlord)}.`,
    'حرب استقلال',
  );
  for (const { country } of relation.supporters ?? []) {
    if (country !== w.player && powerRatio(w, country, overlord) < SUBJECT.ai.minJoinRatio) continue;
    joinWarOrAsk(w, { member: country, caller: subject, enemy: overlord, reason: 'ally', intensity: 0.7, causeId: war.eventId });
  }
  return war;
}

/** Asks the overlord for more self-rule. It agrees when it is on good terms or has other worries. */
export function requestAutonomy(w: WorldState, subject: number): { ok: boolean; reasonAr?: string } {
  const relation = subjectRelation(w, subject);
  if (!relation) return { ok: false, reasonAr: 'دولتك ليست تابعة لأحد.' };
  const overlord = relation.overlordIndex;
  const wait = cooldownDaysLeft(w, 'autonomy', subject, overlord);
  if (wait > 0) return { ok: false, reasonAr: `طلبت الحكم الذاتي قبل فترة. حاول بعد ${wait} يومًا.` };
  const cost = SUBJECT.request.politicalPower;
  if (w.politicalPower[subject] < cost) return { ok: false, reasonAr: `تحتاج ${cost} نقطة سياسية.` };
  w.politicalPower[subject] -= cost;
  startCooldown(w, 'autonomy', subject, overlord, SUBJECT.request.cooldownDays);
  if (rel(w, subject, overlord) >= 0 || isAtWar(w, overlord) || w.stability[overlord] < 45) {
    relation.autonomy = Math.min(SUBJECT.autonomyFree, relation.autonomy + SUBJECT.request.autonomyGain);
    return { ok: true };
  }
  addRelation(w, subject, overlord, SUBJECT.request.refusalRelations);
  return { ok: false, reasonAr: `رفضت ${nameAr(overlord)} الطلب. حسّن العلاقات معها أولًا.` };
}

export function supportIndependence(w: WorldState, c: number, subject: number): { ok: boolean; reasonAr?: string } {
  const relation = subjectRelation(w, subject);
  if (!relation) return { ok: false, reasonAr: 'هذه الدولة ليست تابعة لأحد.' };
  const overlord = relation.overlordIndex;
  if (c === subject || c === overlord) return { ok: false, reasonAr: 'لا يمكنك دعم هذا الاستقلال.' };
  if (isAllied(w, c, overlord)) return { ok: false, reasonAr: `أنت حليف ${nameAr(overlord)}. أنهِ التحالف أولًا.` };
  if (overlordOf(w, c) !== null) return { ok: false, reasonAr: 'الدولة التابعة لا تدعم استقلال غيرها.' };
  relation.supporters ??= [];
  if (relation.supporters.some((s) => s.country === c)) return { ok: false, reasonAr: 'أنت تدعم استقلالها الآن.' };
  const cost = SUBJECT.support.politicalPower;
  if (w.politicalPower[c] < cost) return { ok: false, reasonAr: `تحتاج ${cost} نقطة سياسية.` };
  w.politicalPower[c] -= cost;
  relation.supporters.push({ country: c, untilDay: w.day + SUBJECT.support.days });
  addRelation(w, c, overlord, SUBJECT.support.overlordRelations);
  addRelation(w, c, subject, SUBJECT.support.subjectRelations);
  return { ok: true };
}

/** What moves autonomy this month. */
export function autonomyFactors(w: WorldState, relation: PuppetRelation): { labelAr: string; perMonth: number }[] {
  const { puppetIndex: s, overlordIndex: o } = relation;
  const m = SUBJECT.monthly;
  const own = new Set(getNationZones(w, s).map((z) => z.id));
  const garrison = w.divisions[o].filter((d) => own.has(d.zoneId)).length;
  const ratio = (a: number, b: number) => clamp(a / Math.max(0.1, b), 0, 1);
  return [
    { labelAr: 'مرور الوقت', perMonth: m.base },
    { labelAr: 'الاستقرار', perMonth: clamp((w.stability[s] - 50) / 50, 0, 1) * m.stability },
    { labelAr: 'حجم الاقتصاد مقارنة بالدولة المهيمنة', perMonth: ratio(w.gdpBillions[s], w.gdpBillions[o]) * m.gdp },
    { labelAr: 'قوة الجيش مقارنة بالدولة المهيمنة', perMonth: ratio(militaryPower(w, s), militaryPower(w, o)) * m.army },
    { labelAr: 'دعم منافسي الدولة المهيمنة', perMonth: Math.min(m.maxSupport, (relation.supporters?.length ?? 0) * m.supporter) },
    { labelAr: 'الاضطراب الداخلي', perMonth: w.stability[s] < SUBJECT.unrestBelow ? m.unrest : 0 },
    { labelAr: 'قوات الدولة المهيمنة على أرضك', perMonth: Math.max(m.maxGarrison, garrison * m.garrisonPerDivision) },
    { labelAr: 'ضغط الدولة المهيمنة', perMonth: rel(w, s, o) < -20 ? m.hostility : 0 },
  ]
    .map((f) => ({ ...f, perMonth: r2(f.perMonth) }))
    .filter((f) => f.perMonth !== 0);
}

/** Daily: a war of independence that held its ground long enough is won. */
export function dailyIndependenceTick(w: WorldState): void {
  for (const war of w.wars.slice()) {
    if (!war.isIndependenceWar || w.day - war.startDay < SUBJECT.independenceWarDays) continue;
    if (holdsIndependence(w, war.attacker)) endWar(w, war, 'peace', [war.eventId]);
  }
}

function aiSubjectAffairs(w: WorldState, relation: PuppetRelation): void {
  const { puppetIndex: s, overlordIndex: o } = relation;
  if (s !== w.player) {
    if (o !== w.player && w.politicalPower[s] >= SUBJECT.request.politicalPower) requestAutonomy(w, s);
    const ready = !independenceBlockAr(w, s) && rel(w, s, o) < 40 && w.stability[s] >= 40 && !isAtWar(w, s);
    if (ready && (isAtWar(w, o) || powerRatio(w, s, o) >= SUBJECT.ai.minStrengthRatio) && chance(w.rng, SUBJECT.ai.warChance)) {
      declareIndependence(w, s);
      return;
    }
  }
  for (let c = 0; c < w.n; c++) {
    if (c === w.player || c === s || c === o || w.aiTier[c] > 2) continue;
    if (rel(w, c, o) > SUBJECT.ai.supportRelations || rel(w, c, s) < 0 || isAllied(w, c, o)) continue;
    if (chance(w.rng, SUBJECT.ai.supportChance)) supportIndependence(w, c, s);
  }
  if (o !== w.player) {
    const costly = w.stability[o] < 30 || w.debtToGdp[o] > 130;
    const friends = rel(w, s, o) >= 70 && relation.autonomy >= 70;
    if ((costly || friends) && chance(w.rng, SUBJECT.ai.releaseChance)) freeSubject(w, s, 'released');
  }
}

export function monthlySubjectsTick(w: WorldState): void {
  for (const relation of w.puppets.slice()) {
    if (!relation.active) continue;
    const { puppetIndex: s, overlordIndex: o } = relation;
    relation.supporters = (relation.supporters ?? []).filter((x) => x.untilDay > w.day);
    if (w.stability[o] < SUBJECT.overlordCollapseBelow) {
      freeSubject(w, s, 'overlordFall');
      continue;
    }
    if (independenceWar(w, s, o)) continue;

    const tribute = r2(clamp(w.monthlyIncome[s] * SUBJECT.incomeShare, 0, Math.max(0, w.treasury[s])));
    w.treasury[s] = r2(w.treasury[s] - tribute);
    w.treasury[o] = r2(w.treasury[o] + tribute);
    w.milSpendPct[s] = Math.min(w.milSpendPct[s], SUBJECT.maxMilSpendPct);
    setAllied(w, s, o, true);

    const change = autonomyFactors(w, relation).reduce((sum, f) => sum + f.perMonth, 0);
    relation.autonomy = r2(clamp(relation.autonomy + change, 0, SUBJECT.autonomyFree));
    if (relation.autonomy >= SUBJECT.autonomyFree && w.day - relation.startedDay >= SUBJECT.minDaysBound) {
      freeSubject(w, s, 'peaceful');
      continue;
    }
    const step = SUBJECT.newsSteps.filter((x) => relation.autonomy >= x).at(-1) ?? 0;
    if (step > (relation.newsStep ?? 0)) {
      relation.newsStep = step;
      if (s === w.player || o === w.player) {
        const mayRise = step === SUBJECT.autonomyForWar ? ' تستطيع الآن إعلان حرب الاستقلال.' : '';
        announce(
          w,
          s,
          o,
          `autonomy_${s}_${step}`,
          `الحكم الذاتي لـ${nameAr(s)} وصل إلى ${step}`,
          `عند ${SUBJECT.autonomyFree} تستقل ${nameAr(s)} سلميًا عن ${nameAr(o)}.${s === w.player ? mayRise : ''}`,
          `الحكم الذاتي ${step} من ${SUBJECT.autonomyFree}`,
        );
      }
    }
    aiSubjectAffairs(w, relation);
  }
}

const TERMS_AR = [
  `تدفع ${SUBJECT.incomeShare * 100}% من دخلها الشهري للدولة المهيمنة`,
  `الإنفاق العسكري لا يتجاوز ${SUBJECT.maxMilSpendPct}% من الناتج`,
  'للدولة المهيمنة أن تحرك قواتها وتبقيها على أرضها',
  'لا تعلن حربًا وحدها ولا تنضم إلى تكتل ليست فيه الدولة المهيمنة',
  'تُستدعى إلى حروب الدفاع عن الدولة المهيمنة',
];

export function buildSubjectStates(w: WorldState): SubjectStateView[] {
  return w.puppets
    .filter((p) => p.active)
    .map((p) => {
      const warBlock = independenceBlockAr(w, p.puppetIndex);
      const early = w.day - p.startedDay < SUBJECT.minDaysBound;
      return {
        subjectIndex: p.puppetIndex,
        overlordIndex: p.overlordIndex,
        startedDay: p.startedDay,
        autonomy: p.autonomy,
        terms: { incomeSharePct: SUBJECT.incomeShare * 100, maxMilSpendPct: SUBJECT.maxMilSpendPct, textAr: TERMS_AR },
        factors: autonomyFactors(w, p),
        freedomPaths: [
          {
            id: 'peaceful' as const,
            available: !early && p.autonomy >= SUBJECT.autonomyFree,
            reasonAr: early
              ? `بعد سنتين من التبعية وحكم ذاتي ${SUBJECT.autonomyFree}`
              : `الحكم الذاتي ${Math.floor(p.autonomy)} من ${SUBJECT.autonomyFree}`,
          },
          { id: 'war' as const, available: !warBlock, ...(warBlock ? { reasonAr: warBlock } : {}) },
          { id: 'overlordFall' as const, available: false, reasonAr: `إذا سقطت ${nameAr(p.overlordIndex)} أو صارت تابعة` },
        ],
      };
    });
}

export const blocAccepts = (w: WorldState, bloc: BlocState, c: number): boolean =>
  bloc.kind !== 'defense' || mayJoinWithoutOverlord(w, c, bloc.members);
