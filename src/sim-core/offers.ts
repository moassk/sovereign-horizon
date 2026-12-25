/**
 * Offers friendly AI nations bring to the player (P5.17). Each is a question in the news: nothing is
 * signed until the player accepts, and the terms are checked again when the answer comes.
 */
import { COUNTRIES } from '../data/countries';
import { accessUntil, grantAccess } from './access';
import { canFormAlliance, formAlliance } from './actions';
import { emitEvent, getCause } from './causality';
import { enqueueOffer } from './pulse';
import { chance } from './rng';
import { createResourceTrade, getResourceTradeQuote, STRATEGIC_RESOURCE_META } from './strategicResources';
import { CAUSE_SLOT, STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCES, type WorldState } from './types';
import { baselinePairRelation } from './unsc';
import { addRelation, findWar, isAdjacent, rel } from './util';
import { callAllyProblem, callAllyToWar, standsWith } from './warAid';

/** Days between two offers of any kind. */
export const OFFER_INTERVAL_DAYS = 120;
const OFFER_CHANCE = 0.5;
/** A nation that was turned down does not ask the same thing again for this long. */
export const DECLINED_DAYS = 3 * 365;
export const FRIEND_RELATIONS = 50;
const DECLINE_RELATIONS = 2;
const MIN_TRADE = 5;
const MAX_TRADE = 20;

type OfferKind = 'alliance' | 'access' | 'join' | 'buy' | 'sell';
interface Offer {
  kind: OfferKind;
  from: number;
  /** The enemy (join) or the resource index and amount (buy, sell). */
  args: number[];
  headlineAr: string;
  bodyAr: string;
  yesAr: string;
  effectAr: string;
}

/** Old enemies do not turn up with an offer, however far relations have thawed. */
const wereNoEnemies = (w: WorldState, from: number) => baselinePairRelation(from, w.player) >= 0;

const nameAr = (c: number) => COUNTRIES[c].nameAr;

function allianceOffer(from: number): Offer {
  return {
    kind: 'alliance', from, args: [],
    headlineAr: `${nameAr(from)} تعرض عليك تحالفًا`,
    bodyAr: 'الحليفان يفتحان أرضهما لقوات بعضهما، ويستطيع كل منهما أن يطلب من الآخر دخول الحرب معه.',
    yesAr: 'نوافق على التحالف',
    effectAr: 'تحالف عسكري، بلا كلفة نقاط سياسية',
  };
}

function tradeOffer(w: WorldState, from: number): Offer | null {
  const p = w.player;
  for (let r = 0; r < STRATEGIC_RESOURCE_COUNT; r++) {
    const net = (c: number) => w.resourceNet[c * STRATEGIC_RESOURCE_COUNT + r];
    for (const kind of ['buy', 'sell'] as const) {
      if (wasDeclined(w, kind, from)) continue;
      const [buyer, seller] = kind === 'buy' ? [from, p] : [p, from];
      const amount = Math.floor(Math.min(-net(buyer), net(seller) * 0.8, MAX_TRADE));
      if (amount < MIN_TRADE) continue;
      const resource = STRATEGIC_RESOURCES[r];
      const quote = getResourceTradeQuote(w, buyer, seller, resource, amount);
      if (!quote.canCreate || w.treasury[buyer] < quote.monthlyCostBillions * 6) continue;
      const what = `${amount} من ${STRATEGIC_RESOURCE_META[resource].nameAr}`;
      return {
        kind, from, args: [r, amount],
        headlineAr: kind === 'buy' ? `${nameAr(from)} تريد شراء ${what} منك` : `${nameAr(from)} تعرض بيعك ${what}`,
        bodyAr: `السعر ${quote.monthlyCostBillions} مليار في الشهر، وهو سعر السوق. تستطيع إلغاء العقد في أي وقت.`,
        yesAr: 'نوقّع العقد',
        effectAr: kind === 'buy' ? `+${quote.monthlyCostBillions} مليار شهريًا` : `-${quote.monthlyCostBillions} مليار شهريًا`,
      };
    }
  }
  return null;
}

function comesFreely(w: WorldState, from: number, enemy: number): boolean {
  const answer = callAllyProblem(w, w.player, from, enemy);
  return answer.reasonAr === null && !answer.needsFavor;
}

/** The most useful thing `from` can offer now. */
function bestOffer(w: WorldState, from: number): Offer | null {
  const p = w.player;
  const enemies = w.wars.flatMap((x) => (x.attacker === p ? [x.defender] : x.defender === p ? [x.attacker] : []));
  for (const enemy of enemies) {
    if (!wasDeclined(w, 'join', from) && standsWith(w, p, from) && comesFreely(w, from, enemy)) {
      return {
        kind: 'join', from, args: [enemy],
        headlineAr: `${nameAr(from)} تعرض دخول الحرب معك ضد ${nameAr(enemy)}`,
        bodyAr: 'حليفك مستعد للقتال إلى جانبك بلا مقابل.',
        yesAr: 'نقبل مساعدتها',
        effectAr: `${nameAr(from)} تدخل الحرب`,
      };
    }
    if (!wasDeclined(w, 'access', from) && isAdjacent(w, from, enemy) && !standsWith(w, p, from) && accessUntil(w, p, from) === null) {
      return {
        kind: 'access', from, args: [],
        headlineAr: `${nameAr(from)} تفتح أرضها لقواتك`,
        bodyAr: `تستطيع فرقك المرور والوقوف فيها سنة كاملة، وهي جارة ${nameAr(enemy)}.`,
        yesAr: 'نقبل الإذن',
        effectAr: 'إذن مرور سنة',
      };
    }
  }
  if (!wasDeclined(w, 'alliance', from) && rel(w, from, p) >= FRIEND_RELATIONS + 10 && canFormAlliance(w, p, from)) return allianceOffer(from);
  return tradeOffer(w, from);
}

function wasDeclined(w: WorldState, kind: OfferKind, from: number): boolean {
  const day = w.declinedOffers[`${kind}:${from}`];
  return day !== undefined && w.day - day < DECLINED_DAYS;
}

function present(w: WorldState, offer: Offer): boolean {
  if (wasDeclined(w, offer.kind, offer.from)) return false;
  // One question at a time.
  if ([w.activeNewspaper, ...w.newspaperQueue].some((n) => n?.key.startsWith('offer:'))) return false;
  const id = [offer.kind, offer.from, ...offer.args].join(':');
  w.lastOfferDay = w.day;
  return enqueueOffer(w, {
    key: `offer:${offer.kind}:${offer.from}`,
    headlineAr: offer.headlineAr,
    subheadlineAr: `عرض من دولة صديقة: علاقتكما ${Math.round(rel(w, offer.from, w.player))}`,
    bodyAr: offer.bodyAr,
    countryIndex: offer.from,
    targetIndex: w.player,
    choices: [
      { id: `offer:accept:${id}`, labelAr: offer.yesAr, descAr: offer.bodyAr, effectsSummaryAr: offer.effectAr },
      { id: `offer:decline:${id}`, labelAr: 'نعتذر', descAr: 'لا يتغير شيء بيننا تقريبًا.', effectsSummaryAr: `علاقات -${DECLINE_RELATIONS}` },
    ],
  });
}

/** An AI nation that wants the player as an ally asks; it never signs for the player. */
export function offerAllianceToPlayer(w: WorldState, from: number): boolean {
  if (w.day - w.lastOfferDay < OFFER_INTERVAL_DAYS || !wereNoEnemies(w, from) || !canFormAlliance(w, from, w.player)) return false;
  return present(w, allianceOffer(from));
}

export function monthlyOffersTick(w: WorldState): void {
  const p = w.player;
  if (p < 0 || w.day - w.lastOfferDay < OFFER_INTERVAL_DAYS || !chance(w.rng, OFFER_CHANCE)) return;
  const friends = w.ids
    .map((_, o) => o)
    .filter((o) => o !== p && w.aiTier[o] <= 2 && rel(w, o, p) >= FRIEND_RELATIONS && wereNoEnemies(w, o) && !findWar(w, o, p))
    .sort((a, b) => rel(w, b, p) - rel(w, a, p) || a - b);
  for (const from of friends) {
    const offer = bestOffer(w, from);
    if (offer && present(w, offer)) return;
  }
}

/** The player's answer. Terms that no longer hold are refused with the reason. */
export function resolveOffer(w: WorldState, c: number, choiceId: string): void {
  const [, answer, kind, fromId, first, second] = choiceId.split(':');
  const from = Number(fromId);
  if (answer !== 'accept') {
    w.declinedOffers[`${kind}:${from}`] = w.day;
    addRelation(w, c, from, -DECLINE_RELATIONS);
    return;
  }
  let ok = false;
  if (kind === 'alliance') ok = formAlliance(w, from, c, [getCause(w, c, CAUSE_SLOT.diplomacy)]);
  else if (kind === 'join') ok = callAllyToWar(w, c, from, Number(first)).ok;
  else if (kind === 'access') {
    ok = !findWar(w, c, from);
    if (ok) {
      grantAccess(w, c, from);
      emitEvent(w, 'access_granted', from, c, [getCause(w, c, CAUSE_SLOT.war)], 0);
    }
  } else {
    const [buyer, seller] = kind === 'buy' ? [from, c] : [c, from];
    ok = createResourceTrade(w, buyer, seller, STRATEGIC_RESOURCES[Number(first)], Number(second)) !== null;
  }
  if (!ok) {
    w.lastCommandError = {
      code: 'OFFER_EXPIRED',
      messageAr: `تغيّرت الظروف ولم يعد عرض ${nameAr(from)} قائمًا.`,
      day: w.day,
      countryIndex: c,
    };
  }
}
