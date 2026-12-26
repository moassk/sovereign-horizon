/**
 * MONTHLY TICK — Domestic stability, war weariness, diplomatic drift, and causal events.
 */
import { worldAtWar } from '../worldTension';
import { changeCorruption } from '../corruption';
import { researchValue } from '../researchValues';
import { emitEvent, getCause, setCause } from '../causality';
import { debtBurden } from '../economy';
import { getConscriptionModifiers } from '../manpower';
import { nextGaussian } from '../rng';
import { getCyberPoliticsModifiers } from '../shadowWar';
import { driftWorldTension } from '../rivalry';
import { moneyStabilityPenalty } from '../moneyTrouble';
import { CAUSE_SLOT, FLAG, type WorldState } from '../types';
import { clamp, isAllied, leaderBonuses, sanctionsWeightOn } from '../util';

function setFlag(w: WorldState, c: number, bit: number, on: boolean): void {
  w.flags[c] = on ? w.flags[c] | bit : w.flags[c] & ~bit;
}

export function monthlyPoliticsTick(w: WorldState): void {
  w.monthlyTicks++;

  // Wars pull world tension towards their own level; without any it only falls (monthlyDiplomacyWarTick).
  w.tensionRoutine = 0;
  if (worldAtWar(w)) {
    const playerTensionCool = w.player >= 0 ? leaderBonuses(w, w.player).tensionReduction * 12 : 0;
    const activeWarLoad = Math.min(40, w.wars.length * 7);
    driftWorldTension(w, clamp(w.worldTension + (20 + activeWarLoad - playerTensionCool - w.worldTension) * 0.08, 5, 100), 'war_drift');
  }

  for (let i = 0; i < w.n; i++) {
    const leader = leaderBonuses(w, i);
    const sanctionWeight = sanctionsWeightOn(w, i);

    const cyberPol = getCyberPoliticsModifiers(w, i);

    // War weariness builds during war and cools in peace
    if (w.warExposure[i] > 0) {
      w.warWeariness[i] = clamp(w.warWeariness[i] + w.warExposure[i] * 2.2 + cyberPol.monthlyWearinessPush, 0, 100);
    } else {
      w.warWeariness[i] = clamp(Math.max(0, w.warWeariness[i] - 2.4) + cyberPol.monthlyWearinessPush * 0.3, 0, 100);
    }

    const secLevel = Math.round(clamp(w.secBudget[i], 0, 2));
    const welLevel = Math.round(clamp(w.welfareBudget[i], 0, 2));

    // Security & Anti-Corruption pillar governs monthly administrative corruption drift
    const corruptionDelta = secLevel === 2 ? -0.75 : secLevel === 0 ? 0.45 : -0.05;
    changeCorruption(w, i, corruptionDelta);

    const prevStab = w.stability[i];
    const inflPainMul = welLevel === 2 ? 0.65 : welLevel === 0 ? 1.2 : 1.0;
    const inflPenalty = Math.max(0, w.inflation[i] - 4.5) * 0.8 * inflPainMul;
    const debtPenalty = Math.max(0, debtBurden(w, i) - 105) * 0.13;
    const taxPenalty = Math.max(0, w.taxLevel[i] - 26) * 0.9;
    const infraBonus = w.infraInvestment[i] * 1.15;
    const growthBonus = clamp(w.gdpTrendPct[i] - 1.5, -5, 5) * 2.2;
    const energyBonus = (w.energyBalance[i] / 100) * 3.5;
    const warPenalty = w.warWeariness[i] * 0.35 + w.warExposure[i] * 4.0 + sanctionWeight * 2.5;
    const secStabBonus = secLevel === 2 ? 2.0 : secLevel === 0 ? -1.5 : 0;
    const welStabBonus = welLevel === 2 ? 3.5 : welLevel === 0 ? -2.5 : 0;
    const welMonthlyBoost = welLevel === 2 ? 0.4 : welLevel === 0 ? -0.35 : 0;

    const intelStabBoost = leader.intelBonus * 14;
    const conscriptionStabPenalty = getConscriptionModifiers(w, i).stabilityPenalty;
    const targetStab = clamp(
      68 +
        growthBonus +
        energyBonus +
        infraBonus +
        intelStabBoost +
        secStabBonus +
        welStabBonus +
        researchValue(w, i, 'stability') -
        inflPenalty -
        debtPenalty -
        taxPenalty -
        warPenalty -
        conscriptionStabPenalty -
        moneyStabilityPenalty(w, i),
      0,
      95,
    );

    w.stability[i] = clamp(
      prevStab +
        (targetStab - prevStab) * 0.12 +
        leader.stabilityMonthly +
        welMonthlyBoost -
        cyberPol.monthlyStabilityDrag +
        nextGaussian(w.rng) * 0.75,
      0,
      100,
    );
    w.stabilityTrend[i] = w.stability[i] - prevStab;

    // Gentle diplomatic mean-reversion toward baseRelations (unless allied or at war)
    const row = i * w.n;
    for (let j = i + 1; j < w.n; j++) {
      const idxA = row + j;
      const idxB = j * w.n + i;
      const target = isAllied(w, i, j) ? Math.max(60, w.baseRelations[idxA]) : w.baseRelations[idxA];
      const next = w.relations[idxA] + (target - w.relations[idxA]) * 0.015;
      w.relations[idxA] = next;
      w.relations[idxB] = next;
    }

    // CausalEvents for stability crossings
    const fl = w.flags[i];
    if (!(fl & FLAG.lowStability) && w.stability[i] <= 40) {
      setFlag(w, i, FLAG.lowStability, true);
      const id = emitEvent(
        w,
        'stability_drop',
        i,
        -1,
        [
          getCause(w, i, CAUSE_SLOT.war),
          getCause(w, i, CAUSE_SLOT.inflation),
          getCause(w, i, CAUSE_SLOT.gdp),
          getCause(w, i, CAUSE_SLOT.debt),
        ],
        w.stability[i],
      );
      setCause(w, i, CAUSE_SLOT.stability, id);
    } else if (fl & FLAG.lowStability && w.stability[i] >= 50) {
      setFlag(w, i, FLAG.lowStability, false);
      const id = emitEvent(
        w,
        'stability_recovery',
        i,
        -1,
        [getCause(w, i, CAUSE_SLOT.gdp), getCause(w, i, CAUSE_SLOT.focus)],
        w.stability[i],
      );
      setCause(w, i, CAUSE_SLOT.stability, id);
    }
  }
}
