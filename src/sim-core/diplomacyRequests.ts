/** Requests a nation makes of another: passage for its army, and a place in a war already running. */
import { COUNTRIES } from '../data/countries';
import { accessUntil, grantAccess } from './access';
import { canDeclareWar, startWar } from './actions';
import { emitEvent, getCause, setCause } from './causality';
import { favorsOwed, spendFavor } from './favors';
import { CAUSE_SLOT, type WorldState } from './types';
import { addRelation, findWar, hasSanctions, isAdjacent, isAllied, rel } from './util';
import { standsWith } from './warAid';

/** A host this friendly opens its land without being owed. */
export const ACCESS_RELATIONS = 45;
/** Gratitude of the nation the newcomer fights beside. */
const JOIN_RELATIONS = 15;
const MIN_JOIN_RELATIONS = 0;

type Result = { ok: true } | { ok: false; reasonAr: string };
const nameAr = (c: number) => COUNTRIES[c].nameAr;

export function accessProblem(
  w: WorldState,
  guest: number,
  host: number,
): { reasonAr: string } | { reasonAr: null; needsFavor: boolean } {
  if (host < 0 || host >= w.n || host === guest) return { reasonAr: 'دولة غير صالحة.' };
  if (isAllied(w, guest, host)) return { reasonAr: 'حليفك يسمح لقواتك أصلًا.' };
  if (findWar(w, guest, host)) return { reasonAr: 'أنت في حرب معها.' };
  if (hasSanctions(w, guest, host) || hasSanctions(w, host, guest)) return { reasonAr: 'العقوبات بينكما تمنع ذلك.' };
  if (accessUntil(w, guest, host) !== null) return { reasonAr: 'عندك إذن مرور ساري.' };
  const willing = rel(w, host, guest) >= ACCESS_RELATIONS;
  if (!willing && favorsOwed(w, guest, host) === 0) {
    return { reasonAr: `ترفض. تحتاج علاقة ${ACCESS_RELATIONS} أو فضلًا عليها.` };
  }
  return { reasonAr: null, needsFavor: !willing };
}

export function requestAccess(w: WorldState, guest: number, host: number): Result {
  const answer = accessProblem(w, guest, host);
  if (answer.reasonAr !== null) return { ok: false, reasonAr: answer.reasonAr };
  if (answer.needsFavor) spendFavor(w, guest, host);
  grantAccess(w, guest, host);
  const id = emitEvent(w, 'access_granted', host, guest, [getCause(w, guest, CAUSE_SLOT.diplomacy)], 0);
  setCause(w, guest, CAUSE_SLOT.diplomacy, id);
  return { ok: true };
}

/** Why `c` may not enter the war of `side` against `enemy`, or null. */
export function joinWarProblem(w: WorldState, c: number, side: number, enemy: number): string | null {
  const war = findWar(w, side, enemy);
  if (!war || c === side || c === enemy) return 'لا توجد حرب كهذه.';
  if (findWar(w, c, enemy)) return 'أنت في هذه الحرب أصلًا.';
  if (!canDeclareWar(w, c, enemy)) return `لا تستطيع قتال ${nameAr(enemy)}: بينكما تحالف أو إذن مرور، أو هي بعيدة عنك.`;
  if (war.attacker === side && !standsWith(w, c, side)) return `${nameAr(side)} هي المعتدية. تساند المعتدي فقط إذا كان حليفك.`;
  const near = (o: number) => COUNTRIES[o].geoRegion === COUNTRIES[c].geoRegion || isAdjacent(w, c, o) || standsWith(w, c, o);
  if (!near(side) && !near(enemy)) return 'الحرب بعيدة عن منطقتك وعن حلفائك.';
  if (rel(w, c, side) < MIN_JOIN_RELATIONS) return `علاقتك مع ${nameAr(side)} سيئة. حسّنها أولًا.`;
  return null;
}

/** Entering a war beside one of its sides. The war has a cause already, so it is no surprise attack. */
export function joinRegionalWar(w: WorldState, c: number, side: number, enemy: number): Result {
  const problem = joinWarProblem(w, c, side, enemy);
  if (problem) return { ok: false, reasonAr: problem };
  const war = startWar(w, c, enemy, [getCause(w, side, CAUSE_SLOT.war)], 0.7, true, {
    casusBelliType: 'defensiveCoalition',
    isSurpriseWar: false,
    tensionOverrideDelta: 4,
    onBehalfOf: side,
    reasonAr: `مساندة ${nameAr(side)}`,
  });
  if (!war) return { ok: false, reasonAr: 'تعذر دخول الحرب.' };
  addRelation(w, c, side, JOIN_RELATIONS);
  return { ok: true };
}
