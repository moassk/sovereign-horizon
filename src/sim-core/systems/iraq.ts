/**
 * The one war where losing Baghdad changes the regime instead of ending the nation: the 2003
 * coalition war against Iraq. Every other war keeps the normal defeat rule.
 */
import { endWar } from '../actions';
import { liberateNation } from '../occupation';
import { getCountryStrategicZones, getZoneOwner } from '../theater';
import type { WorldState } from '../types';
import { findWar } from '../util';

export const COALITION = ['USA', 'GBR'];

export function coalitionWarIsOn(w: WorldState): boolean {
  if (w.treeState.fired['irq_ev_invasion'] === undefined || w.treeState.flags.includes('iraqRegimeFallen')) return false;
  return COALITION.some((id) => findWar(w, w.index[id], w.index['IRQ']));
}

/** True when everything Iraq has lost is held by the coalition it is fighting. */
export function lossesAreToCoalition(w: WorldState, c: number): boolean {
  if (c !== w.index['IRQ'] || !coalitionWarIsOn(w)) return false;
  return getCountryStrategicZones(c).every((z) => {
    const owner = getZoneOwner(w, z.id);
    return owner === c || COALITION.includes(w.ids[owner]);
  });
}

export function changeIraqRegime(w: WorldState): void {
  if (!coalitionWarIsOn(w)) return;
  const irq = w.index['IRQ'];
  w.treeState.flags.push('iraqRegimeFallen');
  w.treeState.mods = w.treeState.mods.filter((m) => m.effects.coalitionAttack === undefined);
  for (const id of COALITION) {
    const enemy = w.index[id];
    const war = findWar(w, enemy, irq);
    if (war) endWar(w, war, 'peace');
    liberateNation(w, irq, enemy);
  }
}

/** Baghdad in coalition hands brings the old regime down. */
export function iraqDailyTick(w: WorldState): void {
  if (!coalitionWarIsOn(w)) return;
  const capital = getCountryStrategicZones(w.index['IRQ'])[0];
  if (capital && COALITION.includes(w.ids[getZoneOwner(w, capital.id)])) changeIraqRegime(w);
}
