/** How a major AI power treats its allies in wartime: it sends aid, and collects on aid it gave. */
import { favorsOwed } from '../favors';
import type { WorldState } from '../types';
import { isAtWar } from '../util';
import { callAllyToWar, sendWarAid, standsWith, warAidCashB } from '../warAid';
import { MAX_DEBT_PCT, myFront } from './assess';

/** Aid leaves this many times its size in the treasury. */
const AID_CASH_FACTOR = 8;
/** The front (−100..100) below which a nation asks for help. */
const LOSING_FRONT = -15;

export function aiAllies(w: WorldState, c: number, enemies: number[]): void {
  const allies = w.ids.map((_, o) => o).filter((o) => o !== c && standsWith(w, c, o));
  if (enemies.length === 0) {
    if (w.debtToGdp[c] > MAX_DEBT_PCT) return;
    const inNeed = allies.filter((o) => isAtWar(w, o) && w.treasury[c] >= warAidCashB(w, o) * AID_CASH_FACTOR);
    inNeed.some((o) => sendWarAid(w, c, o, 'cash').ok);
    return;
  }
  for (const enemy of enemies) {
    if (myFront(w, c, enemy) > LOSING_FRONT) continue;
    // The player is asked once per war (see callToWar.ts); an AI ally comes only to settle a debt.
    const debtors = allies.filter((o) => o === w.player || favorsOwed(w, c, o) > 0);
    if (debtors.some((o) => callAllyToWar(w, c, o, enemy).ok)) return;
  }
}
