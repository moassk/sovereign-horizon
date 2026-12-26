import { daysAr, MENU_STRIP_AR } from '../../i18n/ar';
import { PANELS_AR } from '../../i18n/panelsAr';
import type { CountryDetailView, CrisisView, NewspaperEvent } from '../../sim-core';
import { EQUIPMENT_DEFS } from '../../sim-core/equipment';
import { EQUIPMENT_TYPES } from '../../sim-core/types';
import { zoneCrowds } from '../crowding';
import { menuStripAlerts } from '../menuStripAlerts';
import { stockLine } from '../stockNeeds';

export type AlertId =
  | 'stability'
  | 'ceasefire'
  | 'money'
  | 'crisis'
  | 'supply'
  | 'crowded'
  | 'fuel'
  | 'power'
  | 'stock'
  | 'tree'
  | 'research'
  | 'build'
  | 'divisions'
  | 'news';

export interface Alert {
  id: AlertId;
  text: string;
  /** `danger` needs an answer soon, `warn` costs the nation something, `info` is good to know. */
  tone: 'danger' | 'warn' | 'info';
  count?: number;
}

export interface AlertInput {
  detail: CountryDetailView | null;
  newsInbox: NewspaperEvent[];
  stability: number;
  collapseDaysLeft: number | null;
  crises: readonly CrisisView[];
}

/** Every alert of the game in one list, the most urgent first. */
export function buildAlerts({ detail, newsInbox, stability, collapseDaysLeft, crises }: AlertInput): Alert[] {
  const A = MENU_STRIP_AR.alerts;
  const T = PANELS_AR.alerts;
  const base = menuStripAlerts(detail, newsInbox);
  const out: Alert[] = [];
  if (stability <= 20) {
    out.push({ id: 'stability', tone: 'danger', text: A.lowStability(stability, collapseDaysLeft), count: collapseDaysLeft ?? undefined });
  }
  if ((detail?.ceasefireOffers?.length ?? 0) > 0) out.push({ id: 'ceasefire', tone: 'danger', text: T.ceasefire });
  const money = detail?.moneyTrouble;
  if (money && money.level > 0) out.push({ id: 'money', tone: money.level > 1 ? 'danger' : 'warn', text: T.money(money.titleAr ?? '') });
  const running = crises.filter((c) => c.running);
  if (running.length > 0) out.push({ id: 'crisis', tone: 'warn', text: T.crisis(running.map((c) => c.titleAr).join('، ')), count: running.length });
  const grace = detail?.power?.graceDaysLeft ?? null;
  if (grace !== null) {
    out.push({ id: 'power', tone: 'danger', text: grace > 0 ? PANELS_AR.power.alert(daysAr(grace)) : PANELS_AR.power.alertOver, count: grace || undefined });
  }
  const fuel = detail?.fuel;
  if (fuel?.outOfFuel) out.push({ id: 'fuel', tone: 'danger', text: T.noFuel });
  else if (fuel && fuel.monthsLeft !== null && fuel.monthsLeft < 3) out.push({ id: 'fuel', tone: 'warn', text: fuel.textAr });
  if (base.lowSupply) out.push({ id: 'supply', tone: 'danger', text: A.lowSupply(base.lowSupplyCount), count: base.lowSupplyCount || undefined });
  const crowded = zoneCrowds(detail).filter((z) => z.crowded);
  if (crowded.length > 0) {
    out.push({ id: 'crowded', tone: 'warn', text: PANELS_AR.crowding.alert(crowded.map((z) => z.nameAr).join('، ')), count: crowded.length });
  }
  if (detail) {
    const short = EQUIPMENT_TYPES.filter((t) => stockLine(detail, t).missing > 0);
    if (short.length > 0) out.push({ id: 'stock', tone: 'warn', text: T.missing(short.map((t) => EQUIPMENT_DEFS[t].nameAr).join('، ')), count: short.length });
  }
  if (base.noFocus) out.push({ id: 'tree', tone: 'warn', text: A.noFocus });
  const research = detail?.research;
  if (research && research.slotsUsed < research.slots && research.items.some((i) => i.state === 'open')) {
    out.push({ id: 'research', tone: 'warn', text: T.research, count: research.slots - research.slotsUsed });
  }
  if (base.idleFactories) out.push({ id: 'build', tone: 'warn', text: A.idleFactories });
  if (base.idleDivisionIds.length > 0) {
    out.push({ id: 'divisions', tone: 'info', text: A.idleDivisions(base.idleDivisionIds.length), count: base.idleDivisionIds.length });
  }
  if (base.unreadNewsCount > 0) out.push({ id: 'news', tone: 'info', text: A.unreadNews(base.unreadNewsCount), count: base.unreadNewsCount });
  return out;
}
