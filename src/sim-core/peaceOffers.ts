/**
 * Peace that somebody else asks the player for. No war of the player ends because an AI nation wants it
 * to: the player gets a question in the news, and only a yes stops the war.
 */
import { COUNTRIES } from '../data/countries';
import { endWar } from './actions';
import { startCooldown } from './cooldowns';
import { enqueueWarCall } from './pulse';
import type { War, WorldState } from './types';

/** After a no, the same enemy does not ask again for this long. */
export const REFUSED_PEACE_DAYS = 90;

const keyOf = (warId: number) => `peaceoffer:${warId}`;

export const isPlayersWar = (w: WorldState, war: War): boolean => w.player >= 0 && (war.attacker === w.player || war.defender === w.player);

/** Asks the player. False when the question is on the desk already. `reasonAr` replaces the usual opening. */
export function offerPeaceToPlayer(w: WorldState, war: War, reasonAr?: string): boolean {
  if (!isPlayersWar(w, war) || w.peaceOffers.some((o) => o.warId === war.id)) return false;
  const from = war.attacker === w.player ? war.defender : war.attacker;
  const nameAr = COUNTRIES[from].nameAr;
  w.peaceOffers.push({ warId: war.id, from, day: w.day });
  const days = w.day - war.startDay;
  enqueueWarCall(w, {
    // A refused offer may come again later, as fresh news.
    key: `${keyOf(war.id)}:${w.day}`,
    headlineAr: `${nameAr} تعرض السلام`,
    subheadlineAr: `بعد ${days} يومًا من الحرب`,
    bodyAr: `${reasonAr ?? `أرسلت ${nameAr} وسيطًا يطلب إنهاء الحرب معك.`} إذا قبلت توقف القتال فورًا. وإذا رفضت استمرت الحرب كما هي.`,
    countryIndex: from,
    targetIndex: w.player,
    triggerEventId: war.eventId,
    choices: [
      { id: `peaceoffer:accept:${war.id}`, labelAr: 'نقبل السلام', descAr: 'يعود الجنود من الجبهة.', effectsSummaryAr: 'تنتهي الحرب' },
      { id: `peaceoffer:refuse:${war.id}`, labelAr: 'نرفض ونكمل الحرب', descAr: `لن تعرض ${nameAr} السلام مرة أخرى قبل ${REFUSED_PEACE_DAYS} يومًا.`, effectsSummaryAr: 'تستمر الحرب' },
    ],
  });
  return true;
}

/** The player's answer. */
export function resolvePeaceOffer(w: WorldState, choiceId: string): void {
  const [, answer, id] = choiceId.split(':');
  const offer = w.peaceOffers.find((o) => o.warId === Number(id));
  const war = w.wars.find((x) => x.id === Number(id));
  w.peaceOffers = w.peaceOffers.filter((o) => o.warId !== Number(id));
  if (!offer || !war) return;
  if (answer === 'accept') endWar(w, war, 'peace', [war.eventId]);
  else startCooldown(w, 'peace', offer.from, w.player, REFUSED_PEACE_DAYS);
}

/** The war ended another way: its question leaves the player's desk. */
export function withdrawPeaceOffer(w: WorldState, warId: number): void {
  if (!w.peaceOffers.some((o) => o.warId === warId)) return;
  w.peaceOffers = w.peaceOffers.filter((o) => o.warId !== warId);
  const mine = (key: string | undefined) => key?.startsWith(`${keyOf(warId)}:`) ?? false;
  w.newspaperQueue = w.newspaperQueue.filter((n) => !mine(n.key));
  if (mine(w.activeNewspaper?.key)) w.activeNewspaper = w.newspaperQueue.shift() ?? null;
}
