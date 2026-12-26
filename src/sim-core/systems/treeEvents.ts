/**
 * The dated events of the tree files. Each happens once; a completed decision may change its
 * strength. The player answers events with options; AI nations take the first one.
 */
import { COUNTRIES } from '../../data/countries';
import { asHistory } from '../rivalry';
import { withTensionSource } from '../worldTension';
import { treeEffectsAr } from './treeText';
import { NATION_TREES, type TreeEffects, type TreeEvent } from '../../data/trees';
import { bringQuestionForward, triggerCrisisChapterNewspaper } from '../pulse';
import type { NewspaperChoice, WorldState } from '../types';
import { iraqDailyTick } from './iraq';
import { joinWarOrAsk } from '../callToWar';
import { treeNames } from './treeValues';
import { applyTreeEffects, relationTargets, scaleEffects } from './treeEffects';
import { conditionHolds, iranDealBroken, isoDate } from './treeRules';

/** `fired` values that are not an option index. */
const SKIPPED = -1;
const AWAITING = -2;

const INVASION = 'irq_ev_invasion';
/** Waits for the regime to change if that comes after its date. */
const WAITS_FOR_CONDITION = 'irq_ev_sanctions';

export function eventStrength(w: WorldState, c: number, event: TreeEvent): { factor: number; noFollowUp: boolean } {
  let factor = 1;
  let noFollowUp = false;
  for (const change of event.changedBy ?? []) {
    if (!w.completedFocuses[c].includes(change.decision)) continue;
    factor *= change.result.multiply ?? 1;
    noFollowUp ||= Boolean(change.result.cancelFollowUp);
  }
  return { factor, noFollowUp };
}

function strengthened(w: WorldState, c: number, event: TreeEvent, effects: TreeEffects): TreeEffects {
  const { factor, noFollowUp } = eventStrength(w, c, event);
  const kept = noFollowUp ? Object.fromEntries(Object.entries(effects).filter(([k]) => k !== 'followUp')) : effects;
  return scaleEffects(kept as TreeEffects, factor);
}

/** News for the player: a question holds the game, plain news waits under its icon. */
function announce(w: WorldState, event: TreeEvent, country: number, choices: NewspaperChoice[]): void {
  triggerCrisisChapterNewspaper(w, {
    key: `tree:${event.id}`,
    headlineAr: event.name,
    subheadlineAr: `${COUNTRIES[country].nameAr} · ${dateAr(event.date)}`,
    bodyAr: event.news,
    countryIndex: country,
    choices,
  });
  if (choices.length > 1) bringQuestionForward(w, `tree:${event.id}`);
}

const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const dateAr = (iso: string): string => {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day} ${MONTHS_AR[month - 1]} ${year}`;
};

/** The news tells what happened; what it changes stands apart from it, on the answer. */
function choice(w: WorldState, c: number, event: TreeEvent, index: number, label: string): NewspaperChoice {
  const effects = (event.options ? event.options[index]?.effects : index === 0 ? event.effects : undefined) ?? {};
  const effectAr = [treeEffectsAr(w, strengthened(w, c, event, effects)), event.note].filter(Boolean).join(' · ');
  return {
    id: `tree:${event.id}:${index}`,
    labelAr: label,
    descAr: event.options || event.id === INVASION ? 'يسري أثره اليوم.' : 'خبر للعلم.',
    effectsSummaryAr: effectAr || 'لا أثر مباشر',
  };
}

/** Nations that decided to support the war: the player is asked, AI nations support it without soldiers. */
function askSupporters(w: WorldState, irq: number): void {
  if (w.player < 0 || !treeNames(w, w.player, 'canJoinWar', 'IRQ')) return;
  joinWarOrAsk(w, { member: w.player, caller: w.index['USA'], enemy: irq, reason: 'coalition', intensity: 0.7 });
}

function launchInvasion(w: WorldState, irq: number, event: TreeEvent): void {
  const { factor } = eventStrength(w, irq, event);
  applyTreeEffects(w, irq, event.effects ?? {});
  askSupporters(w, irq);
  if (factor <= 1) return;
  for (const id of ['USA', 'GBR']) {
    w.treeState.mods.push({
      nation: w.index[id],
      effects: { coalitionAttack: Math.round((factor - 1) * 100) },
      from: w.day,
      until: -1,
      started: true,
    });
  }
}

/** What is left of `next` once `done` of the same change was applied: the stronger counts once. */
function beyond(next: number, done: number): number {
  if (next * done <= 0) return next;
  return Math.sign(next) * Math.max(0, Math.abs(next) - Math.abs(done));
}

const stronger = (a: number, b: number): number => (Math.abs(b) > Math.abs(a) ? b : a);

/**
 * One happening can stand in several nations' files under the same date. World tension, the oil
 * price and the relations of one pair of nations move once for it, as far as the strongest entry
 * says: this drops from `effects` what the other entries of that date have already applied.
 * `tensionBefore` is what a choice that lapsed to its default the same day has added (see
 * dailyFocusTick).
 */
function unshared(w: WorldState, c: number, event: TreeEvent, effects: TreeEffects, tensionBefore: number): TreeEffects {
  let tension = tensionBefore;
  let oil = 0;
  const pairs = new Map<number, number>();
  const pair = (a: number, b: number) => (a < b ? a * w.n + b : b * w.n + a);
  for (const tree of Object.values(NATION_TREES)) {
    const actor = w.index[tree.nation];
    for (const other of tree.events) {
      const fired = w.treeState.fired[other.id];
      if (other.date !== event.date || other.id === event.id || fired === undefined || fired < 0) continue;
      const done = strengthened(w, actor, other, (other.options ? other.options[fired].effects : other.effects) ?? {});
      if (typeof done.worldTension === 'number') tension = stronger(tension, done.worldTension);
      if (typeof done.oilPrice === 'number') oil = stronger(oil, done.oilPrice);
      for (const [who, delta] of Object.entries((done.relations ?? {}) as Record<string, number>)) {
        for (const o of relationTargets(w, actor, who)) pairs.set(pair(actor, o), stronger(pairs.get(pair(actor, o)) ?? 0, delta));
      }
    }
  }
  const out: TreeEffects = { ...effects };
  if (typeof out.worldTension === 'number') out.worldTension = beyond(out.worldTension, tension);
  if (typeof out.oilPrice === 'number') out.oilPrice = beyond(out.oilPrice, oil);
  if (out.relations && pairs.size > 0) {
    const left: Record<string, number> = {};
    for (const [who, delta] of Object.entries(out.relations as Record<string, number>)) {
      for (const o of relationTargets(w, c, who)) left[w.ids[o]] = (left[w.ids[o]] ?? 0) + delta;
    }
    for (const id of Object.keys(left)) left[id] = beyond(left[id], pairs.get(pair(c, w.index[id])) ?? 0);
    out.relations = left;
  }
  return out;
}

function fire(w: WorldState, c: number, event: TreeEvent, tensionBefore: number): void {
  withTensionSource({ actor: c, textAr: event.name }, () => asHistory(w, () => happen(w, c, event, tensionBefore)));
}

function happen(w: WorldState, c: number, event: TreeEvent, tensionBefore: number): void {
  if (w.ids[c] === 'PSE') w.palestine.log[event.id] = w.day;
  const { factor } = eventStrength(w, c, event);
  if (event.options) {
    if (c === w.player) {
      w.treeState.fired[event.id] = AWAITING;
      announce(w, event, c, event.options.map((o, i) => choice(w, c, event, i, o.name)));
    } else {
      w.treeState.fired[event.id] = 0;
      applyTreeEffects(w, c, unshared(w, c, event, strengthened(w, c, event, event.options[0].effects), tensionBefore));
    }
    return;
  }
  w.treeState.fired[event.id] = 0;
  if (factor === 0) return;
  if (event.id === INVASION) {
    // A player who leads the United States decides whether the war happens.
    if (w.player === w.index['USA']) {
      w.treeState.fired[event.id] = AWAITING;
      announce(w, event, w.player, [choice(w, c, event, 0, 'نبدأ الحرب'), choice(w, c, event, 1, 'لا نغزو')]);
      return;
    }
    launchInvasion(w, c, event);
  } else {
    applyTreeEffects(w, c, unshared(w, c, event, strengthened(w, c, event, event.effects ?? {}), tensionBefore));
  }
  if (c === w.player) announce(w, event, c, [choice(w, c, event, 0, 'علمنا')]);
}

/** The player's answer to a tree event. */
export function resolveTreeEventChoice(w: WorldState, choiceId: string): void {
  const [, eventId, index] = choiceId.split(':');
  if (w.treeState.fired[eventId] !== AWAITING) return;
  for (const tree of Object.values(NATION_TREES)) {
    const event = tree.events.find((e) => e.id === eventId);
    if (!event) continue;
    const c = w.index[tree.nation];
    const i = Number(index);
    w.treeState.fired[eventId] = i;
    const options = event.options;
    if (options) withTensionSource({ actor: c, textAr: event.name }, () => asHistory(w, () => applyTreeEffects(w, c, unshared(w, c, event, strengthened(w, c, event, options[i].effects), 0))));
    else if (eventId === INVASION) {
      if (i === 0) asHistory(w, () => launchInvasion(w, c, event));
      else w.treeState.flags.push('iraqCrisisEnded');
    }
    // Events that waited for this answer happen on the same day.
    fireDue(w, 0, true);
    return;
  }
}

/** True while an event must wait for another nation's answer before it can be judged. */
function undecided(w: WorldState, event: TreeEvent): boolean {
  return event.showIf === 'iran_deal_broken' && iranDealBroken(w) === undefined;
}

/** Fires every event whose date has come; `onlyWaiting` limits it to those that waited for an answer. */
function fireDue(w: WorldState, tensionBefore: number, onlyWaiting = false): void {
  const today = isoDate(w.day);
  for (const tree of Object.values(NATION_TREES)) {
    const c = w.index[tree.nation];
    if (c === undefined) continue;
    for (const event of tree.events) {
      if (onlyWaiting && event.showIf !== 'iran_deal_broken') continue;
      if (w.treeState.fired[event.id] !== undefined || today < event.date || undecided(w, event)) continue;
      // The crisis lasts through the invasion's own day.
      if (conditionHolds(w, c, event.showIf)) fire(w, c, event, tensionBefore);
      else if (event.id !== WAITS_FOR_CONDITION) w.treeState.fired[event.id] = SKIPPED;
    }
  }
}

/** Developer mode: the event happens today, whatever its date and condition. False when it already did. */
export function fireTreeEventNow(w: WorldState, eventId: string): boolean {
  const before = w.treeState.fired[eventId];
  if (before !== undefined && before !== SKIPPED) return false;
  for (const tree of Object.values(NATION_TREES)) {
    const event = tree.events.find((e) => e.id === eventId);
    const c = w.index[tree.nation];
    if (!event || c === undefined) continue;
    fire(w, c, event, 0);
    return true;
  }
  return false;
}

/** Events of a nation dated before today that never happened will not happen any more. */
export function skipPastTreeEvents(w: WorldState, nation: string): void {
  const today = isoDate(w.day);
  for (const e of NATION_TREES[nation]?.events ?? []) if (e.date < today) w.treeState.fired[e.id] ??= SKIPPED;
}

export function treeEventsDailyTick(w: WorldState, tensionBefore = 0): void {
  fireDue(w, tensionBefore);
  // The American choice may have been made in this very pass, after Iran's file was read.
  fireDue(w, tensionBefore, true);
  iraqDailyTick(w);
}
