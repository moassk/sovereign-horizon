/** Runs the dated crises of src/data/datedCrises.ts: opens them on their day, lets the attacker decide, ends their wars. */
import { COUNTRIES } from '../data/countries';
import { DATED_CRISES, type DatedCrisis } from '../data/datedCrises';
import { canDeclareWar, endWar, startWar } from './actions';
import { assessWar } from './ai/warRisk';
import { hasTruce } from './ai/warSense';
import { emitEvent, getCause, setCause } from './causality';
import { getCountryStrategicZones, getZoneOwner } from './theater';
import { hasFallen, liberateNation } from './occupation';
import { enqueueNotice, enqueueOffer } from './pulse';
import { nextFloat } from './rng';
import { rivalTension } from './rivalry';
import { isoDate } from './systems/treeRules';
import { CAUSE_SLOT, type War, type WorldState } from './types';
import { addRelation, findWar, isAllied } from './util';

/** Days between two looks at the decision. */
const DECIDE_EVERY = 10;
const CHANCE_SWING = 0.5;
const TENSION_WEIGHT = 0.3;
const CALM_RELATIONS = 12;
/** World tension a war of limited aim adds on its first day; another war adds 8. */
const LIMITED_WAR_TENSION = 5;

const byId = new Map(DATED_CRISES.map((c) => [c.id, c]));
const nameAr = (c: number) => COUNTRIES[c].nameAr;
const sidesOf = (w: WorldState, crisis: DatedCrisis): [number, number] => [w.index[crisis.attacker], w.index[crisis.target]];

/** Both nations stand, are no allies and not bound by a fresh peace: the crisis can happen. */
function possible(w: WorldState, a: number, t: number): boolean {
  return !findWar(w, a, t) && !isAllied(w, a, t) && !hasTruce(w, a, t) && !hasFallen(w, a) && !hasFallen(w, t) && !w.puppets.some((p) => p.puppetIndex === a || (p.puppetIndex === t && p.overlordIndex === a));
}

/** The player's news: his own crisis, a neighbour's, or a friend's. */
function tell(w: WorldState, crisis: DatedCrisis, key: string, headlineAr: string, bodyAr: string): void {
  const [a, t] = sidesOf(w, crisis);
  const p = w.player;
  if (p < 0 || ![a, t].some((c) => c === p || w.adjacency[p].includes(c) || isAllied(w, p, c))) return;
  enqueueNotice(w, { key: `dated_${crisis.id}_${key}`, category: 'war', headlineAr, subheadlineAr: crisis.nameAr, bodyAr, countryIndex: a, targetIndex: t });
}

function open(w: WorldState, crisis: DatedCrisis): void {
  const [a, t] = sidesOf(w, crisis);
  w.datedCrises.done.push(crisis.id);
  // Drawn whatever happens, so that the course of the rest of the world does not depend on it.
  const luck = (nextFloat(w.rng) - 0.5) * CHANCE_SWING;
  if (!possible(w, a, t)) return;
  const now = w.relations[a * w.n + t];
  if (now > crisis.relations) addRelation(w, a, t, crisis.relations - now);
  const awake = Math.max(0, Math.min(1, crisis.awake + luck + Math.max(0, rivalTension(w) - 10) / 100 * TENSION_WEIGHT));
  w.datedCrises.open.push({ id: crisis.id, untilDay: w.day + crisis.days, awake: Math.round(awake * 1000) / 1000, nextDay: w.day + DECIDE_EVERY });
  const id = emitEvent(w, 'border_incident', a, t, [getCause(w, a, CAUSE_SLOT.diplomacy)], 0, crisis.nameAr);
  setCause(w, a, CAUSE_SLOT.diplomacy, id);
  setCause(w, t, CAUSE_SLOT.diplomacy, id);
  if (a !== w.player) return tell(w, crisis, 'open', crisis.nameAr, crisis.newsAr);
  enqueueOffer(w, {
    key: `dated:${crisis.id}`,
    headlineAr: crisis.nameAr,
    subheadlineAr: 'القرار لك',
    bodyAr: crisis.newsAr,
    countryIndex: a,
    targetIndex: t,
    triggerEventId: id,
    choices: [
      { id: `dated:war:${crisis.id}`, labelAr: 'نرد بالحرب', descAr: `حرب محدودة على ${nameAr(t)}، تنتهي خلال ${crisis.warDays} يومًا.`, effectsSummaryAr: `حرب محدودة مع ${nameAr(t)}` },
      { id: `dated:calm:${crisis.id}`, labelAr: 'نهدّئ', descAr: 'نقبل الوساطة ونبعد الجيش عن الحدود.', effectsSummaryAr: `+${CALM_RELATIONS} علاقات مع ${nameAr(t)}` },
    ],
  });
}

function goToWar(w: WorldState, crisis: DatedCrisis): boolean {
  const [a, t] = sidesOf(w, crisis);
  if (!canDeclareWar(w, a, t)) return false;
  const first = w.nextWarId;
  if (!startWar(w, a, t, [], 0.8, false, { casusBelliType: 'borderDispute', reasonAr: crisis.reasonAr, tensionOverrideDelta: LIMITED_WAR_TENSION })) return false;
  // Whoever came to help the same day fights the same limited war.
  for (const war of w.wars) if (war.id >= first) war.limitedUntilDay = w.day + crisis.warDays;
  close(w, crisis.id);
  tell(w, crisis, 'war', `الحرب بين ${nameAr(a)} و${nameAr(t)}`, `${crisis.newsAr} ثم بدأ القتال.`);
  return true;
}

function calm(w: WorldState, crisis: DatedCrisis): void {
  const [a, t] = sidesOf(w, crisis);
  close(w, crisis.id);
  addRelation(w, a, t, CALM_RELATIONS);
  emitEvent(w, 'crisis_deescalated', a, t, [getCause(w, a, CAUSE_SLOT.diplomacy)], CALM_RELATIONS, crisis.nameAr);
  tell(w, crisis, 'calm', `تهدئة بين ${nameAr(a)} و${nameAr(t)}`, crisis.calmAr);
}

const close = (w: WorldState, id: string): void => {
  w.datedCrises.open = w.datedCrises.open.filter((o) => o.id !== id);
};

/** How far an open crisis has woken up the hostility between two nations, 0..1 (read by rivalry.ts). */
export function crisisAwake(w: WorldState, a: number, b: number): number {
  for (const o of w.datedCrises?.open ?? []) {
    const crisis = byId.get(o.id)!;
    const [x, y] = [w.index[crisis.attacker], w.index[crisis.target]];
    if ((x === a && y === b) || (x === b && y === a)) return o.awake;
  }
  return 0;
}

export function dailyDatedCrisesTick(w: WorldState): void {
  if (w.campaignMode !== 'sandbox') {
    const today = isoDate(w.day);
    for (const crisis of DATED_CRISES) if (crisis.date === today && !w.datedCrises.done.includes(crisis.id)) open(w, crisis);
  }
  for (const o of [...w.datedCrises.open]) {
    const crisis = byId.get(o.id)!;
    const [a, t] = sidesOf(w, crisis);
    if (findWar(w, a, t)) close(w, crisis.id);
    else if (w.day >= o.untilDay || !possible(w, a, t)) calm(w, crisis);
    else if (a !== w.player && w.day >= o.nextDay) {
      o.nextDay = w.day + DECIDE_EVERY;
      // The same judgement as for any other war.
      const risk = assessWar(w, a, t);
      if (risk.go) goToWar(w, crisis);
    }
  }
  for (const war of [...w.wars]) if (war.limitedUntilDay !== undefined && w.day >= war.limitedUntilDay) endLimitedWar(w, war);
}

/** A war with a limited aim stops: the soldiers go home and the land goes back. */
export function endLimitedWar(w: WorldState, war: War): void {
  const { attacker: a, defender: d } = war;
  const fell = [d, a].find((c) => getZoneOwner(w, getCountryStrategicZones(c)[0]?.id ?? '') !== c);
  endWar(w, war, fell === d ? 'attacker' : fell === a ? 'defender' : 'peace', [war.eventId]);
  liberateNation(w, d, a);
  liberateNation(w, a, d);
}

/** The answer of a player who leads the attacker. */
export function resolveDatedCrisis(w: WorldState, c: number, choiceId: string): void {
  const [, answer, id] = choiceId.split(':');
  const crisis = byId.get(id);
  if (!crisis || w.index[crisis.attacker] !== c || !w.datedCrises.open.some((o) => o.id === id)) return;
  if (answer !== 'war' || !goToWar(w, crisis)) calm(w, crisis);
}
