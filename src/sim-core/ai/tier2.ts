/**
 * TIER 2 AI — Rule-based logic for the 40 regional powers.
 */
import * as act from '../actions';
import { getCause } from '../causality';
import { canAiDeclareWar, executeAiWarStep, reviewAiJustifications } from '../diplomacyWar';
import { offerAllianceToPlayer } from '../offers';
import { chance } from '../rng';
import { CAUSE_SLOT, FLAG, type WorldState } from '../types';
import { hasSanctions, rel } from '../util';
import { deterrence, enemiesAtWar, myFront, powerRatio, startedBy, threat } from './assess';
import { warStillWorthIt } from './warRisk';
import { getNemesisAiModifiers } from './nemesis';
import { aiWarMakesSense } from './warSense';

export function tier2Decide(w: WorldState, c: number): void {
  const enemies = enemiesAtWar(w, c);
  const sandbox = w.campaignMode === 'sandbox';

  // Fiscal stabilization
  if (w.debtToGdp[c] > 105 && w.budgetBalance[c] < -2.5 && chance(w.rng, 0.45)) {
    act.setPolicies(
      w,
      c,
      {
        taxLevel: Math.min(32, w.taxLevel[c] + 0.7),
        debtRepayment: Math.min(3.0, w.debtRepayment[c] + 0.4),
      },
      false,
    );
  } else if (w.stability[c] < 40 && w.debtToGdp[c] < 95 && chance(w.rng, 0.4)) {
    act.setPolicies(w, c, { infraInvestment: Math.min(3.8, w.infraInvestment[c] + 0.4) }, false);
    w.stimulus[c] = Math.min(2.0, w.stimulus[c] + 0.7);
  }

  reviewAiJustifications(w, c);

  // Peace when losing or exhausted
  for (const e of enemies) {
    const losing = myFront(w, c, e) < -15;
    const pointless = startedBy(w, c, e) && !warStillWorthIt(w, c, e);
    if ((losing || pointless || w.warWeariness[c] > 38 || w.missiles[c] < 3) && chance(w.rng, 0.35)) {
      act.proposePeace(w, c, e, [getCause(w, c, CAUSE_SLOT.stability)]);
    }
  }

  // Rearm if threatened or designated Nemesis
  const nemSelf = getNemesisAiModifiers(w, c, w.player);
  if ((threat(w, c) > 0.75 || nemSelf.isNemesis) && w.milSpendPct[c] < 8 && chance(w.rng, 0.28 + nemSelf.defenseBias * 0.4)) {
    act.setPolicies(w, c, { milSpendPct: w.milSpendPct[c] + 0.25 }, false);
  }

  // Regional alliances & sanctions
  for (const nb of w.adjacency[c]) {
    const r = rel(w, c, nb);
    if (r >= (sandbox ? 46 : 58) && act.canFormAlliance(w, c, nb) && chance(w.rng, sandbox ? 0.2 : 0.12)) {
      if (nb === w.player) offerAllianceToPlayer(w, c);
      else act.formAlliance(w, c, nb);
      break;
    }
    if (r < (sandbox ? -55 : -68) && !hasSanctions(w, c, nb) && chance(w.rng, sandbox ? 0.1 : 0.06)) {
      act.imposeSanctions(w, c, nb);
      break;
    }
  }

  // Opportunistic regional war (strict guards)
  if (enemies.length === 0 && w.stability[c] > (sandbox ? 40 : 48) && !(w.flags[c] & FLAG.debtStress)) {
    const justified = w.adjacency[c].find((t) => canAiDeclareWar(w, c, t) && aiWarMakesSense(w, c, t) && powerRatio(w, c, t) > 1.5);
    if (justified !== undefined) {
      executeAiWarStep(w, c, justified, 0.65);
      return;
    }
    for (const t of w.adjacency[c]) {
      if (
        rel(w, c, t) < (sandbox ? -55 : -74) &&
        powerRatio(w, c, t) > (sandbox ? 1.85 : 2.3) &&
        deterrence(w, c, t) < 1 &&
        act.canDeclareWar(w, c, t) &&
        aiWarMakesSense(w, c, t) &&
        chance(w.rng, sandbox ? 0.075 : 0.035)
      ) {
        // The same steps as the player: justify first, declare once the casus belli is ready.
        executeAiWarStep(w, c, t, 0.65);
        break;
      }
    }
  }
}
