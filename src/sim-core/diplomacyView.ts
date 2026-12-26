/** What the player can ask of one country, and why not, worked out by the same rules that decide it. */
import { accessUntil } from './access';
import { favorsOwed, votePromised } from './favors';
import { allianceProblem } from './ai/alliances';
import type { WorldState } from './types';
import { accessProblem, joinWarProblem } from './diplomacyRequests';
import { callAllyProblem, standsWith, warAidCashB, warAidProblem } from './warAid';

/** `problem` is null when the request would be granted. */
export interface RequestView {
  problem: string | null;
  needsFavor: boolean;
}

export interface DealingsView {
  isAlly: boolean;
  favorsOwedToMe: number;
  favorsIOwe: number;
  votePromised: boolean;
  /** Present while an ally is at war. */
  aid: { cashB: number; cashProblem: string | null; ammoProblem: string | null } | null;
  /** Why this country would refuse an alliance with the player; null when it would sign. */
  allianceProblem: string | null;
  accessUntilDay: number | null;
  access: RequestView;
  /** The player's wars this ally could be called into. */
  calls: (RequestView & { enemy: number })[];
  /** This country's wars the player could enter beside it. */
  joins: { enemy: number; problem: string | null }[];
}

const enemiesOf = (w: WorldState, c: number): number[] =>
  w.wars.flatMap((x) => (x.attacker === c ? [x.defender] : x.defender === c ? [x.attacker] : []));

const view = (answer: { reasonAr: string } | { reasonAr: null; needsFavor: boolean }): RequestView =>
  answer.reasonAr === null ? { problem: null, needsFavor: answer.needsFavor } : { problem: answer.reasonAr, needsFavor: false };

export function buildDealings(w: WorldState, c: number, other: number): DealingsView {
  const ally = standsWith(w, c, other);
  const theirEnemies = enemiesOf(w, other).filter((e) => e !== c);
  return {
    isAlly: ally,
    favorsOwedToMe: favorsOwed(w, c, other),
    favorsIOwe: favorsOwed(w, other, c),
    votePromised: votePromised(w, c, other),
    aid: ally && theirEnemies.length > 0
      ? { cashB: warAidCashB(w, other), cashProblem: warAidProblem(w, c, other, 'cash'), ammoProblem: warAidProblem(w, c, other, 'ammo') }
      : null,
    allianceProblem: ally ? null : allianceProblem(w, c, other),
    accessUntilDay: accessUntil(w, c, other),
    access: view(accessProblem(w, c, other)),
    calls: ally ? enemiesOf(w, c).filter((e) => e !== other).map((enemy) => ({ enemy, ...view(callAllyProblem(w, c, other, enemy)) })) : [],
    joins: theirEnemies.map((enemy) => ({ enemy, problem: joinWarProblem(w, c, other, enemy) })),
  };
}
