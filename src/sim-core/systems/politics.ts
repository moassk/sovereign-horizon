/**
 * MONTHLY TICK — Domestic stability, war weariness, diplomatic drift, and causal events.
 */
import { emitEvent, getCause, setCause } from '../causality';
import { getConscriptionModifiers } from '../manpower';
import { nextGaussian } from '../rng';
import { getCyberPoliticsModifiers } from '../shadowWar';
import { CAUSE_SLOT, FLAG, type WorldState } from '../types';
import { clamp, isAllied, leaderBonuses, sanctionsWeightOn } from '../util';

function setFlag(w: WorldState, c: number, bit: number, on: boolean): void {
  w.flags[c] = on ? w.flags[c] | bit : w.flags[c] & ~bit;
}

/**
 * What pushes stability this month: growth, energy, infrastructure, intelligence, security and welfare
 * add (or take, when negative); the others are what they cost.
 */
export function stabilityFactors(w: WorldState, i: number) {
  const secLevel = Math.round(clamp(w.secBudget[i], 0, 2));
  const welLevel = Math.round(clamp(w.welfareBudget[i], 0, 2));
  const inflPainMul = welLevel === 2 ? 0.65 : welLevel === 0 ? 1.2 : 1.0;
  return {
    growth: clamp(w.gdpTrendPct[i] - 1.5, -5, 5) * 2.2,
    energy: (w.energyBalance[i] / 100) * 3.5,
    infrastructure: w.infraInvestment[i] * 1.15,
    intelligence: leaderBonuses(w, i).intelBonus * 14,
    security: secLevel === 2 ? 2.0 : secLevel === 0 ? -1.5 : 0,
    welfare: welLevel === 2 ? 3.5 : welLevel === 0 ? -2.5 : 0,
    inflation: Math.max(0, w.inflation[i] - 4.5) * 0.8 * inflPainMul,
    debt: Math.max(0, w.debtToGdp[i] - 105) * 0.13,
    taxes: Math.max(0, w.taxLevel[i] - 26) * 0.9,
    war: w.warWeariness[i] * 0.35 + w.warExposure[i] * 4.0 + sanctionsWeightOn(w, i) * 2.5,
    conscription: getConscriptionModifiers(w, i).stabilityPenalty,
  };
}

export function monthlyPoliticsTick(w: WorldState): void {
  w.monthlyTicks++;

  // Global tension gently cools when few wars rage; diplomatic leaders dampen global tension slightly
  const activeWarLoad = Math.min(40, w.wars.length * 7);
  const playerTensionCool = w.player >= 0 ? leaderBonuses(w, w.player).tensionReduction * 12 : 0;
  const syncedTension = clamp(w.tension + (20 + activeWarLoad - playerTensionCool - w.tension) * 0.08, 5, 100);
  w.tension = syncedTension;
  w.worldTension = Math.round(syncedTension * 100) / 100;

  for (let i = 0; i < w.n; i++) {
    const leader = leaderBonuses(w, i);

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
    w.corruption[i] = clamp(w.corruption[i] + corruptionDelta, 0, 100);

    const prevStab = w.stability[i];
    const welMonthlyBoost = welLevel === 2 ? 0.4 : welLevel === 0 ? -0.35 : 0;

    const f = stabilityFactors(w, i);
    const targetStab = clamp(
      68 +
        f.growth +
        f.energy +
        f.infrastructure +
        f.intelligence +
        f.security +
        f.welfare -
        f.inflation -
        f.debt -
        f.taxes -
        f.war -
        f.conscription,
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
