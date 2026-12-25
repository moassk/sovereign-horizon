/**
 * TIER 1 AI — Utility AI for the 15 major powers.
 * Monthly evaluation of economy policies, alliances, sanctions, rearmament, focus decisions, and war/peace.
 */
import { aiChoices, nationTree } from '../systems/treeRules';
import { getCountryProfile } from '../../data/profiles';
import * as act from '../actions';
import { emitEvent, getCause } from '../causality';
import {
  canAiDeclareWar,
  executeAiWarStep,
  reviewAiJustifications,
  getAiJustifyMinWorldTension,
  pickBestCasusBelliTypeForAi,
} from '../diplomacyWar';
import { decideSeizedNations } from '../occupation';
import { offerAllianceToPlayer } from '../offers';
import { chance, nextGaussian } from '../rng';
import { CAUSE_SLOT, FLAG, GOV, type WorldState } from '../types';
import { hasSanctions, isAllied, rel } from '../util';
import { aiAllies } from './allyAi';
import { deterrence, enemiesAtWar, myFront, powerRatio, startedBy, threat, warTargets } from './assess';
import { getNemesisAiModifiers } from './nemesis';
import { assessWar, warStillWorthIt } from './warRisk';
import { aiWarMakesSense } from './warSense';

/** Beyond this, being stronger makes a war no more tempting. */
const MAX_ADVANTAGE_COUNTED = 7;

interface Option {
  score: number;
  run: () => void;
}

export function tier1Decide(w: WorldState, c: number): void {
  decideSeizedNations(w, c);

  // Automatically pick an eligible focus tree decision if idle
  if (w.activeFocus[c] === null && chance(w.rng, 0.55)) {
    const profile = getCountryProfile(w.ids[c]);
    const ids = nationTree(w, c)
      ? [...aiChoices(w, c), ...profile.focusTree.map((f) => f.id).filter((id) => id.startsWith('sat_'))]
      : profile.focusTree.map((f) => f.id);
    const available = ids.filter((id) => act.canStartFocus(w, c, id));
    if (available.length > 0) {
      const idx = Math.floor(Math.abs(nextGaussian(w.rng)) * available.length) % available.length;
      act.startFocus(w, c, available[idx]);
    }
  }

  const options: Option[] = [];
  const sandbox = w.campaignMode === 'sandbox';
  const debtPressure = Math.max(0, w.debtToGdp[c] - 90) / 55 + Math.max(0, -w.budgetBalance[c] - 3) / 6;
  const th = threat(w, c);
  const nemSelf = getNemesisAiModifiers(w, c, w.player);
  const noise = () => nextGaussian(w.rng) * 0.06;
  const enemies = enemiesAtWar(w, c);
  aiAllies(w, c, enemies);

  // 1. Rearm / defense spending adjustment
  options.push({
    score: th * 0.55 + nemSelf.defenseBias + (enemies.length > 0 ? 0.45 : 0) - debtPressure * 0.4 - 0.12 + noise(),
    run: () => {
      act.setPolicies(w, c, { milSpendPct: w.milSpendPct[c] + 0.35 }, false);
      emitEvent(w, 'ai_policy_stabilize', c, -1, [getCause(w, c, CAUSE_SLOT.war)], w.milSpendPct[c]);
    },
  });

  // 2. Fiscal consolidation (raise tax / debt repayment, trim infra)
  options.push({
    score: debtPressure * 0.72 - (w.stability[c] < 45 ? 0.3 : 0) - 0.1 + noise(),
    run: () => {
      act.setPolicies(
        w,
        c,
        {
          taxLevel: Math.min(34, w.taxLevel[c] + 0.8),
          debtRepayment: Math.min(3.5, w.debtRepayment[c] + 0.5),
          infraInvestment: Math.max(0.8, w.infraInvestment[c] - 0.3),
        },
        false,
      );
      emitEvent(w, 'ai_policy_stabilize', c, -1, [getCause(w, c, CAUSE_SLOT.debt)], w.debtToGdp[c]);
    },
  });

  // 3. Growth & stability investment (raise infra, modest stimulus)
  options.push({
    score:
      Math.max(0, 2.0 - w.gdpTrendPct[c]) / 3 +
      Math.max(0, 55 - w.stability[c]) / 55 -
      debtPressure * 0.55 +
      noise(),
    run: () => {
      act.setPolicies(
        w,
        c,
        {
          infraInvestment: Math.min(4.5, w.infraInvestment[c] + 0.5),
          taxLevel: Math.max(14, w.taxLevel[c] - 0.5),
        },
        false,
      );
      w.stimulus[c] = Math.min(2.5, w.stimulus[c] + 0.9);
      emitEvent(w, 'ai_policy_stabilize', c, -1, [getCause(w, c, CAUSE_SLOT.gdp)], w.gdpTrendPct[c]);
    },
  });

  reviewAiJustifications(w, c);

  // 4. Peace negotiation when exhausted or losing
  for (const e of enemies) {
    const front = myFront(w, c, e);
    options.push({
      score:
        -0.25 +
        w.warWeariness[c] / 55 +
        (front < -15 ? 0.45 : 0) +
        (w.missiles[c] < 5 ? 0.35 : 0) -
        (front > 20 ? 0.55 : 0) +
        (startedBy(w, c, e) && !warStillWorthIt(w, c, e) ? 0.6 : 0) +
        noise(),
      run: () => {
        act.proposePeace(w, c, e, [getCause(w, c, CAUSE_SLOT.stability)]);
      },
    });
  }

  // 5. Diplomacy: improve relations, form alliance, or impose sanctions on hostile rivals
  let bestDip = -1;
  let bestDipScore = -Infinity;
  let bestAlly = -1;
  let bestAllyScore = -Infinity;
  let bestSanction = -1;
  let bestSanctionScore = -Infinity;

  const pool = new Set<number>(w.adjacency[c]);
  for (let o = 0; o < w.n; o++) {
    if (w.aiTier[o] === 1 && o !== c) pool.add(o);
  }
  for (const o of pool) {
    const r = rel(w, c, o);
    if (r > -55 && r < 40) {
      const s = 0.16 + (40 - r) / 300 + (w.aiTier[o] === 1 ? 0.05 : 0);
      if (s > bestDipScore) [bestDipScore, bestDip] = [s, o];
    }
    if (act.canFormAlliance(w, c, o) && r >= (sandbox ? 42 : 52)) {
      const s = 0.22 + (r - (sandbox ? 42 : 52)) / 140 + th * 0.15;
      if (s > bestAllyScore) [bestAllyScore, bestAlly] = [s, o];
    }
    if (r < -55 && !hasSanctions(w, c, o) && !isAllied(w, c, o)) {
      const nemMod = getNemesisAiModifiers(w, c, o);
      const s = 0.12 + (-r - 55) / 140 + (w.warExposure[o] > 0 ? 0.18 : 0) + nemMod.sanctionBias;
      if (s > bestSanctionScore) [bestSanctionScore, bestSanction] = [s, o];
    }
  }

  if (bestDip >= 0) {
    const t = bestDip;
    options.push({ score: bestDipScore + noise(), run: () => act.improveRelations(w, c, t) });
  }
  if (bestAlly >= 0) {
    const t = bestAlly;
    options.push({ score: bestAllyScore + noise(), run: () => (t === w.player ? offerAllianceToPlayer(w, c) : act.formAlliance(w, c, t)) });
  }
  if (bestSanction >= 0) {
    const t = bestSanction;
    options.push({ score: bestSanctionScore + noise(), run: () => act.imposeSanctions(w, c, t) });
  }

  // 6. War evaluation — P2.9: AI declares war only with enough world tension AND a valid Casus Belli
  if (enemies.length === 0 && w.stability[c] > (sandbox ? 38 : 45) && !(w.flags[c] & FLAG.debtStress)) {
    const relCutoff = sandbox ? -45 : -62;
    const canJustifyNow =
      w.worldTension >= getAiJustifyMinWorldTension(w) &&
      !w.casusBellis.some((cb) => cb.attackerIndex === c && cb.status === 'justifying');

    for (const t of warTargets(w, c, relCutoff)) {
      if (!act.canDeclareWar(w, c, t) || !aiWarMakesSense(w, c, t)) continue;
      const readyToDeclare = canAiDeclareWar(w, c, t);
      const canStartJustify = !readyToDeclare && canJustifyNow && pickBestCasusBelliTypeForAi(w, c, t) !== null;
      if (!readyToDeclare && !canStartJustify) continue;

      const nemMod = getNemesisAiModifiers(w, c, t);
      const score =
        -0.98 +
        (sandbox ? 0.22 : 0) +
        (readyToDeclare ? 0.18 : -0.06) +
        (Math.min(MAX_ADVANTAGE_COUNTED, powerRatio(w, c, t)) - 1.85) * 0.28 +
        (-rel(w, c, t) - Math.abs(relCutoff)) / 100 +
        w.tension / 260 -
        w.warWeariness[c] / 75 -
        (w.gov[c] === GOV.dem ? 0.38 : 0) -
        // The assessment already counts the target's helpers; only a war it rejects is held back by them.
        (!assessWar(w, c, t).go && deterrence(w, c, t) > 1 ? 0.65 : 0) +
        nemMod.warBias +
        noise();
      options.push({
        score,
        run: () => {
          executeAiWarStep(w, c, t);
        },
      });
    }
  }

  let best: Option | null = null;
  for (const o of options) {
    if (!best || o.score > best.score) best = o;
  }
  if (best && best.score > 0.15) best.run();
}
