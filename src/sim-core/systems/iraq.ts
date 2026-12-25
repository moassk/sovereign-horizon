/**
 * The one war where losing Baghdad changes the regime instead of ending the nation: the 2003
 * coalition war against Iraq. Every other war keeps the normal defeat rule.
 */
import { endWar } from '../actions';
import { liberateNation } from '../occupation';
import { makeSubject } from '../subjects';
import { getCountryStrategicZones, getZoneOwner } from '../theater';
import type { WorldState } from '../types';
import { findWar } from '../util';
import { treeNames } from './treeValues';

export const COALITION = ['USA', 'GBR'];
/** What the new government of Iraq begins with, at least and at most. */
const NEW_REGIME_STABILITY = 32;
const NEW_REGIME_WEARINESS = 30;

/** The two powers that launch the war, and any nation that chose to stand with them in it. */
export function coalitionNations(w: WorldState): string[] {
  const joined = w.ids.filter((id, c) => !COALITION.includes(id) && treeNames(w, c, 'canJoinWar', 'IRQ') && findWar(w, c, w.index['IRQ']));
  return [...COALITION, ...joined];
}

export function coalitionWarIsOn(w: WorldState): boolean {
  if (w.treeState.fired['irq_ev_invasion'] === undefined || w.treeState.flags.includes('iraqRegimeFallen')) return false;
  return COALITION.some((id) => findWar(w, w.index[id], w.index['IRQ']));
}

/** True when everything Iraq has lost is held by the coalition it is fighting. */
export function lossesAreToCoalition(w: WorldState, c: number): boolean {
  if (c !== w.index['IRQ'] || !coalitionWarIsOn(w)) return false;
  const coalition = coalitionNations(w);
  return getCountryStrategicZones(c).every((z) => {
    const owner = getZoneOwner(w, z.id);
    return owner === c || coalition.includes(w.ids[owner]);
  });
}

export function changeIraqRegime(w: WorldState): void {
  if (!coalitionWarIsOn(w)) return;
  const irq = w.index['IRQ'];
  w.treeState.flags.push('iraqRegimeFallen');
  w.treeState.mods = w.treeState.mods.filter((m) => m.effects.coalitionAttack === undefined);
  for (const id of coalitionNations(w)) {
    const enemy = w.index[id];
    const war = findWar(w, enemy, irq);
    if (war) endWar(w, war, 'peace');
    liberateNation(w, irq, enemy);
  }
  makeSubject(w, irq, w.index['USA']);
  // A new government starts with the relief of the war's end.
  w.stability[irq] = Math.max(w.stability[irq], NEW_REGIME_STABILITY);
  w.warWeariness[irq] = Math.min(w.warWeariness[irq], NEW_REGIME_WEARINESS);
  w.lowStabilityDays[irq] = 0;
}

/** Baghdad in coalition hands brings the old regime down. */
export function iraqDailyTick(w: WorldState): void {
  if (!coalitionWarIsOn(w)) return;
  const capital = getCountryStrategicZones(w.index['IRQ'])[0];
  if (capital && coalitionNations(w).includes(w.ids[getZoneOwner(w, capital.id)])) changeIraqRegime(w);
}
