/**
 * The dated events of the tree files. Each happens once; a completed decision may change its
 * strength. The player answers events with options; AI nations take the first one.
 */
import { NATION_TREES, type TreeEffects, type TreeEvent } from '../../data/trees';
import { bringQuestionForward, triggerCrisisChapterNewspaper } from '../pulse';
import type { NewspaperChoice, WorldState } from '../types';
import { iraqDailyTick } from './iraq';
import { joinWarOrAsk } from '../callToWar';
import { treeNames } from './treeValues';
import { applyTreeEffects, scaleEffects } from './treeEffects';
import { conditionHolds, isoDate } from './treeRules';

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
    subheadlineAr: event.text,
    bodyAr: event.text,
    countryIndex: country,
    choices,
  });
  if (choices.length > 1) bringQuestionForward(w, `tree:${event.id}`);
}

const choice = (event: TreeEvent, index: number, label: string): NewspaperChoice => ({
  id: `tree:${event.id}:${index}`,
  labelAr: label,
  descAr: event.text,
  effectsSummaryAr: event.text,
});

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

/**
 * One happening can stand in several nations' files. The world is shaken by it once, as hard as the
 * strongest entry says: `shaken` holds the tension already added today for each event date.
 */
function sharedTension(event: TreeEvent, effects: TreeEffects, shaken: Map<string, number>): TreeEffects {
  const tension = effects.worldTension;
  if (typeof tension !== 'number' || tension <= 0) return effects;
  const already = shaken.get(event.date) ?? 0;
  shaken.set(event.date, Math.max(already, tension));
  return { ...effects, worldTension: Math.max(0, tension - already) };
}

function fire(w: WorldState, c: number, event: TreeEvent, shaken: Map<string, number>): void {
  const { factor } = eventStrength(w, c, event);
  if (event.options) {
    if (c === w.player) {
      w.treeState.fired[event.id] = AWAITING;
      announce(w, event, c, event.options.map((o, i) => choice(event, i, o.name)));
    } else {
      w.treeState.fired[event.id] = 0;
      applyTreeEffects(w, c, sharedTension(event, strengthened(w, c, event, event.options[0].effects), shaken));
    }
    return;
  }
  w.treeState.fired[event.id] = 0;
  if (factor === 0) return;
  if (event.id === INVASION) {
    // A player who leads the United States decides whether the war happens.
    if (w.player === w.index['USA']) {
      w.treeState.fired[event.id] = AWAITING;
      announce(w, event, w.player, [choice(event, 0, 'نبدأ الحرب'), choice(event, 1, 'لا نغزو')]);
      return;
    }
    launchInvasion(w, c, event);
  } else {
    applyTreeEffects(w, c, sharedTension(event, strengthened(w, c, event, event.effects ?? {}), shaken));
  }
  if (c === w.player) announce(w, event, c, [choice(event, 0, 'علمنا')]);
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
    if (event.options) applyTreeEffects(w, c, strengthened(w, c, event, event.options[i].effects));
    else if (eventId === INVASION) {
      if (i === 0) launchInvasion(w, c, event);
      else w.treeState.flags.push('iraqCrisisEnded');
    }
    return;
  }
}

export function treeEventsDailyTick(w: WorldState): void {
  const today = isoDate(w.day);
  const shaken = new Map<string, number>();
  for (const tree of Object.values(NATION_TREES)) {
    const c = w.index[tree.nation];
    if (c === undefined) continue;
    for (const event of tree.events) {
      if (w.treeState.fired[event.id] !== undefined || today < event.date) continue;
      // The crisis lasts through the invasion's own day.
      if (conditionHolds(w, c, event.showIf)) fire(w, c, event, shaken);
      else if (event.id !== WAITS_FOR_CONDITION) w.treeState.fired[event.id] = SKIPPED;
    }
  }
  iraqDailyTick(w);
}
