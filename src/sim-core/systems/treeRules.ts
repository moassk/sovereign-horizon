/** Which decisions of a nation's tree file may be taken today, and why not. */
import { NATION_TREES, type NationTree, type TreeDecision } from '../../data/trees';
import { dayToDate } from '../calendar';
import { palestineCondition } from '../palestineState';
import type { WorldState } from '../types';
import { findWar, rel } from '../util';

/** The date after which the Iraq crisis is over even if nothing ended it. */
const IRAQ_CRISIS_LAST_DAY = '2003-03-20';

export function isoDate(day: number): string {
  const d = dayToDate(day);
  return `${d.year}-${String(d.month + 1).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function nationTree(w: WorldState, c: number): NationTree | undefined {
  return NATION_TREES[w.ids[c]];
}

export function treeDecision(w: WorldState, c: number, id: string): TreeDecision | undefined {
  return nationTree(w, c)?.decisions.find((d) => d.id === id);
}

/** The wars a showIf may name. */
export const NAMED_WARS: Record<string, readonly [string, string]> = {
  YEM_houthi: ['SAU', 'YEM'],
  IRQ_coalition: ['USA', 'IRQ'],
};

export function namedWarIsOn(w: WorldState, name: string): boolean {
  const pair = NAMED_WARS[name];
  return Boolean(pair && findWar(w, w.index[pair[0]], w.index[pair[1]]));
}

/** The American event that decides whether the Iran nuclear deal survives. */
const DEAL_EVENT = 'usa_ev_jcpoa';

/**
 * True when Iran made the deal and America left it; undefined while the American choice is still
 * open. A player who leads the United States and never made the deal does not leave it; an AI one
 * that never made it leaves as history did.
 */
export function iranDealBroken(w: WorldState): boolean | undefined {
  if (!w.completedFocuses[w.index['IRN']]?.includes('irn_deal')) return false;
  const choice = w.treeState.fired[DEAL_EVENT];
  if (choice === 0) return true;
  if (choice === 1) return false;
  if (choice === -1) return w.player !== w.index['USA'];
  return undefined;
}

/** `c` is the nation whose tree holds the condition. */
export function conditionHolds(w: WorldState, c: number, condition: string | undefined): boolean {
  if (!condition) return true;
  if (condition.includes(' & ')) return condition.split(' & ').every((part) => conditionHolds(w, c, part));
  const palestine = palestineCondition(w, condition);
  if (palestine !== undefined) return palestine;
  const flags = w.treeState.flags;
  if (condition === 'iraq_crisis_active') {
    return !flags.includes('iraqCrisisEnded') && isoDate(w.day) <= IRAQ_CRISIS_LAST_DAY;
  }
  if (condition === 'iran_deal_broken') return iranDealBroken(w) === true;
  if (condition === 'regime:IRQ=new') return flags.includes('iraqRegimeFallen');
  if (condition === 'regime:IRQ=old') return !flags.includes('iraqRegimeFallen') && !namedWarIsOn(w, 'IRQ_coalition');
  const taken = /^(not_)?decision:(\w+)\.(\w+)$/.exec(condition);
  if (taken) {
    const done = w.completedFocuses[w.index[taken[2]]]?.includes(taken[3]) ?? false;
    return taken[1] ? !done : done;
  }
  const relation = /^relation:(\w+)>=(-?\d+)$/.exec(condition);
  if (relation) return rel(w, c, w.index[relation[1]]) >= Number(relation[2]);
  const war = /^at_war:(\w+)$/.exec(condition);
  if (war) return namedWarIsOn(w, war[1]);
  const option = /^event_option:(\w+)=(\d+)$/.exec(condition);
  if (option) return w.treeState.fired[option[1]] === Number(option[2]);
  return false;
}

/** The first day a decision may be taken, when it has one. */
export function opensOnDate(node: TreeDecision): string | undefined {
  return [node.opens, node.opensOn].filter((d) => d !== undefined).sort().at(-1);
}

export type TreeBlock =
  | { kind: 'done' | 'active' | 'open' }
  | { kind: 'rival'; id: string }
  | { kind: 'needs'; ids: string[] }
  | { kind: 'early' | 'late'; date: string }
  | { kind: 'condition'; condition: string };

/** Developer mode: the player takes decisions whatever their dates. */
const ignoresDates = (w: WorldState, c: number): boolean => w.devMode && w.devIgnoreTreeDates && c === w.player;

/** The state of a decision, ignoring whether something else is being worked on. */
export function decisionBlock(w: WorldState, c: number, node: TreeDecision): TreeBlock {
  const done = w.completedFocuses[c];
  const active = w.activeFocus[c]?.focusId;
  if (done.includes(node.id)) return { kind: 'done' };
  if (active === node.id) return { kind: 'active' };
  if (node.choiceGroup) {
    const rival = nationTree(w, c)!.decisions.find(
      (d) => d.id !== node.id && d.choiceGroup === node.choiceGroup && (done.includes(d.id) || active === d.id),
    );
    if (rival) return { kind: 'rival', id: rival.id };
  }
  const missing = (node.requires ?? []).filter((id) => !done.includes(id));
  if (missing.length > 0) return { kind: 'needs', ids: missing };
  if (node.requiresAny?.length && !node.requiresAny.some((id) => done.includes(id))) {
    return { kind: 'needs', ids: node.requiresAny };
  }
  if (!ignoresDates(w, c)) {
    const today = isoDate(w.day);
    const opens = opensOnDate(node);
    if (opens && today < opens) return { kind: 'early', date: opens };
    if (node.closes && today > node.closes) return { kind: 'late', date: node.closes };
  }
  if (!conditionHolds(w, c, node.showIf)) return { kind: 'condition', condition: node.showIf! };
  return { kind: 'open' };
}

/** The decision an AI takes next: it follows the default of a choice group, else the first listed. */
export function aiChoices(w: WorldState, c: number): string[] {
  const tree = nationTree(w, c);
  if (!tree) return [];
  const now = isoDate(w.day);
  return tree.decisions
    .filter((d) => {
      // The AI follows history: neither what did not happen, nor what did before its time.
      if (d.aiSkips || (d.history && now < d.history)) return false;
      if (d.choiceGroup) {
        const pick = tree.defaults[d.choiceGroup] ?? tree.decisions.find((o) => o.choiceGroup === d.choiceGroup)!.id;
        if (d.id !== pick) return false;
      }
      return decisionBlock(w, c, d).kind === 'open';
    })
    .map((d) => d.id);
}

/** Groups whose closing date has passed with no choice made: the default is taken for the nation. */
export function dueDefaults(w: WorldState, c: number): TreeDecision[] {
  const tree = nationTree(w, c);
  // A closing date that does not bind takes no choice away either.
  if (!tree || ignoresDates(w, c)) return [];
  const today = isoDate(w.day);
  const out: TreeDecision[] = [];
  for (const [group, id] of Object.entries(tree.defaults)) {
    const node = tree.decisions.find((d) => d.id === id);
    if (!node?.closes || today <= node.closes) continue;
    const taken = tree.decisions.some(
      (d) => d.choiceGroup === group && (w.completedFocuses[c].includes(d.id) || w.activeFocus[c]?.focusId === d.id),
    );
    // The condition is read as it stood on the last open day: the crisis flag, not the date.
    const lapsed = node.showIf === 'iraq_crisis_active' ? w.treeState.flags.includes('iraqCrisisEnded') : !conditionHolds(w, c, node.showIf);
    if (!taken && !lapsed) out.push(node);
  }
  return out;
}
