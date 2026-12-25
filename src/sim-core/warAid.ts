/**
 * Helping an ally at war, and asking for the favor back (P5.16). Aid is a real transfer: what the
 * ally receives leaves the giver's treasury or stores.
 */
import { COUNTRIES } from '../data/countries';
import { canDeclareWar } from './actions';
import { sharesDefenseBloc } from './blocs';
import { joinWarOrAsk } from './callToWar';
import { emitEvent, getCause, setCause } from './causality';
import { daysUntilNextAid, addFavor, favorsOwed, promiseVote, spendFavor, votePromised } from './favors';
import { CAUSE_SLOT, type AidKind, type WorldState } from './types';
import { addRelation, clamp, findWar, isAllied, isAtWar, rel } from './util';

/** Cash aid: this share of the ally's economy, within limits (billions). */
const AID_GDP_SHARE = 0.01;
const MIN_AID_B = 0.2;
const MAX_AID_B = 5;
export const AID_MISSILES = 20;
export const AID_INTERCEPTORS = 15;
const AID_RELATIONS = 6;
/** An ally this close answers a call to war without being owed. */
export const JOIN_FREELY_RELATIONS = 70;

type Result = { ok: true; usedFavor?: boolean } | { ok: false; reasonAr: string };
const fail = (reasonAr: string): { ok: false; reasonAr: string } => ({ ok: false, reasonAr });

/** Allies by treaty or by a shared defence bloc. */
export function standsWith(w: WorldState, a: number, b: number): boolean {
  return isAllied(w, a, b) || sharesDefenseBloc(w, a, b);
}

export function warAidCashB(w: WorldState, receiver: number): number {
  return Math.round(clamp(w.gdpBillions[receiver] * AID_GDP_SHARE, MIN_AID_B, MAX_AID_B) * 100) / 100;
}

/** Why aid cannot be sent now, or null. */
export function warAidProblem(w: WorldState, giver: number, receiver: number, kind: AidKind): string | null {
  if (receiver < 0 || receiver >= w.n || receiver === giver) return 'دولة غير صالحة.';
  if (!standsWith(w, giver, receiver)) return 'المساعدة الحربية للحلفاء فقط.';
  if (!isAtWar(w, receiver)) return 'حليفك ليس في حرب الآن.';
  if (findWar(w, giver, receiver)) return 'أنت في حرب معها.';
  const wait = daysUntilNextAid(w, giver, receiver);
  if (wait > 0) return `أرسلت مساعدة قبل فترة قصيرة. انتظر ${wait} يومًا.`;
  if (kind === 'cash') {
    return w.treasury[giver] < warAidCashB(w, receiver) ? `الخزينة لا تكفي (المطلوب ${warAidCashB(w, receiver)} مليار).` : null;
  }
  return w.missiles[giver] < AID_MISSILES || w.interceptors[giver] < AID_INTERCEPTORS
    ? `المخزون لا يكفي (المطلوب ${AID_MISSILES} صاروخًا و${AID_INTERCEPTORS} اعتراضيًا).`
    : null;
}

export function sendWarAid(w: WorldState, giver: number, receiver: number, kind: AidKind): Result {
  const problem = warAidProblem(w, giver, receiver, kind);
  if (problem) return fail(problem);
  let sent: number;
  if (kind === 'cash') {
    sent = warAidCashB(w, receiver);
    w.treasury[giver] = Math.round((w.treasury[giver] - sent) * 100) / 100;
    w.treasury[receiver] = Math.round((w.treasury[receiver] + sent) * 100) / 100;
  } else {
    sent = AID_MISSILES;
    w.missiles[giver] -= AID_MISSILES;
    w.missiles[receiver] += AID_MISSILES;
    w.interceptors[giver] -= AID_INTERCEPTORS;
    w.interceptors[receiver] += AID_INTERCEPTORS;
  }
  addFavor(w, giver, receiver);
  addRelation(w, giver, receiver, AID_RELATIONS);
  const id = emitEvent(w, 'war_aid_sent', giver, receiver, [getCause(w, receiver, CAUSE_SLOT.war)], sent, kind);
  setCause(w, giver, CAUSE_SLOT.diplomacy, id);
  return { ok: true };
}

/** Why an ally would not come, or null; `needsFavor` when only a favor brings it. */
export function callAllyProblem(
  w: WorldState,
  caller: number,
  ally: number,
  enemy: number,
): { reasonAr: string } | { reasonAr: null; needsFavor: boolean } {
  if (!standsWith(w, caller, ally)) return { reasonAr: 'تستطيع نداء حلفائك فقط.' };
  if (!findWar(w, caller, enemy)) return { reasonAr: 'لست في حرب مع هذه الدولة.' };
  if (findWar(w, ally, enemy)) return { reasonAr: `${COUNTRIES[ally].nameAr} في هذه الحرب أصلًا.` };
  if (!canDeclareWar(w, ally, enemy)) return { reasonAr: `${COUNTRIES[ally].nameAr} لا تستطيع قتال ${COUNTRIES[enemy].nameAr}: بينهما تحالف أو ما يمنع الحرب.` };
  const willing = rel(w, ally, caller) >= JOIN_FREELY_RELATIONS && rel(w, ally, enemy) < rel(w, ally, caller) - 40;
  if (!willing && favorsOwed(w, caller, ally) === 0) {
    return { reasonAr: `لا تريد الدخول. تحتاج علاقة ${JOIN_FREELY_RELATIONS} أو فضلًا عليها.` };
  }
  return { reasonAr: null, needsFavor: !willing };
}

/** Calls an AI ally into a running war. A favor is spent only if it was needed and the ally came. */
export function callAllyToWar(w: WorldState, caller: number, ally: number, enemy: number): Result {
  const answer = callAllyProblem(w, caller, ally, enemy);
  if (answer.reasonAr !== null) return fail(answer.reasonAr);
  const causeId = getCause(w, caller, CAUSE_SLOT.war) ?? undefined;
  const joined = joinWarOrAsk(w, { member: ally, caller, enemy, reason: 'ally', intensity: 0.6, causeId });
  if (!joined) return fail(`${COUNTRIES[ally].nameAr} لم تدخل الحرب.`);
  if (answer.needsFavor) spendFavor(w, caller, ally);
  return { ok: true, usedFavor: answer.needsFavor };
}

export function askForVote(w: WorldState, creditor: number, debtor: number): Result {
  if (votePromised(w, creditor, debtor)) return fail('وعدتك بصوتها من قبل.');
  return promiseVote(w, creditor, debtor) ? { ok: true } : fail('ليس لك فضل عليها.');
}
