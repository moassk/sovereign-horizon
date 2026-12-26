/** What the trees do to soldiers: clashes on a border, foreign troops leaving, and allies who answer. */
import { endAccess } from '../access';
import { joinWarOrAsk } from '../callToWar';
import { emitEvent, getCause, setCause } from '../causality';
import { sendDivisionHome } from '../homecoming';
import { divisionTileId, getTileOwner } from '../theater';
import { CAUSE_SLOT, type WorldState } from '../types';
import { clamp, findWar, rel } from '../util';

/** The other side alone, or with how hard a completed decision makes the clash (1 = as written). */
export type BorderClash = string | { with: string; force: number };

/** Where each clash of the tree files happens. ISIS is not a nation on the map. */
const CLASH_ZONES: Record<string, readonly string[]> = { YEM: ['SAU_asir', 'SAU_jazan', 'SAU_najran'], ISIS: ['IRQ_mosul'], ISR: ['IRN_isfahan'] };
const CLASH_ORGANIZATION = 25;
const CLASH_STRENGTH = 12;

/** A short fight that costs the divisions standing there; it never starts a war. */
export function borderClash(w: WorldState, c: number, clash: BorderClash): void {
  const { with: other, force } = typeof clash === 'string' ? { with: clash, force: 1 } : clash;
  for (const div of w.divisions[c]) {
    if (!CLASH_ZONES[other]?.includes(div.zoneId)) continue;
    div.organization = Math.round(clamp(div.organization - CLASH_ORGANIZATION * force, 0, 100) * 10) / 10;
    // A clash thins a division but does not wipe it out.
    div.strength = Math.round(Math.max(Math.min(div.strength, 10), div.strength - CLASH_STRENGTH * force) * 10) / 10;
  }
  const o = w.index[other];
  if (o === undefined) return;
  const id = emitEvent(w, 'border_incident', c, o, [getCause(w, c, CAUSE_SLOT.war)], force);
  setCause(w, c, CAUSE_SLOT.war, id);
}

/** Ends the guest's guarantee and sends its divisions on the host's own land home. */
export function foreignTroopsLeave(w: WorldState, host: number, guest: number): void {
  for (const g of w.defensiveGuarantees) {
    if (g.guarantorIndex === guest && g.targetIndex === host) g.active = false;
  }
  endAccess(w, guest, host);
  if (findWar(w, host, guest)) return;
  for (const div of w.divisions[guest]) {
    if (getTileOwner(w, divisionTileId(div)) === host) sendDivisionHome(w, guest, div);
  }
  const id = emitEvent(w, 'foreign_troops_left', guest, host, [getCause(w, host, CAUSE_SLOT.diplomacy)], 0);
  setCause(w, host, CAUSE_SLOT.diplomacy, id);
}

const MAX_WILLING = 3;
const WILLING_RELATIONS = 30;

/** The closest friends of a group join the war `c` has just started. A player among them is asked. */
export function callWillingAllies(w: WorldState, c: number, inGroup: (o: number, w: WorldState) => boolean): void {
  const war = w.wars.filter((x) => x.attacker === c).at(-1);
  if (!war) return;
  const enemy = war.defender;
  const willing = w.ids
    .map((_, o) => o)
    .filter((o) => o !== c && o !== enemy && inGroup(o, w) && rel(w, o, c) >= WILLING_RELATIONS && rel(w, o, enemy) < rel(w, o, c))
    .sort((a, b) => rel(w, b, c) - rel(w, a, c) || a - b)
    .slice(0, MAX_WILLING);
  for (const member of willing) {
    joinWarOrAsk(w, { member, caller: c, enemy, reason: 'ally', intensity: 0.5, planned: true, causeId: getCause(w, c, CAUSE_SLOT.war) ?? undefined });
  }
}
