/**
 * MONTHLY TICK — Domestic stability, war weariness, diplomatic drift, and causal events.
 */
import { emitEvent, getCause, setCause } from '../causality';
import { nextGaussian } from '../rng';
import { CAUSE_SLOT, FLAG, type WorldState } from '../types';
import { clamp, isAllied, leaderBonuses, sanctionsWeightOn } from '../util';

function setFlag(w: WorldState, c: number, bit: number, on: boolean): void {
  w.flags[c] = on ? w.flags[c] | bit : w.flags[c] & ~bit;
}

export function monthlyPoliticsTick(w: WorldState): void {
  w.monthlyTicks++;

  // Global tension gently cools when few wars rage; diplomatic leaders dampen global tension slightly
  const activeWarLoad = Math.min(40, w.wars.length * 7);
  const playerTensionCool = w.player >= 0 ? leaderBonuses(w, w.player).tensionReduction * 12 : 0;
  w.tension = clamp(w.tension + (20 + activeWarLoad - playerTensionCool - w.tension) * 0.08, 5, 100);

  for (let i = 0; i < w.n; i++) {
    const leader = leaderBonuses(w, i);
    const sanctionWeight = sanctionsWeightOn(w, i);

    // War weariness builds during war and cools in peace
    if (w.warExposure[i] > 0) {
      w.warWeariness[i] = clamp(w.warWeariness[i] + w.warExposure[i] * 2.2, 0, 100);
    } else {
      w.warWeariness[i] = Math.max(0, w.warWeariness[i] - 2.4);
    }

    const prevStab = w.stability[i];
    const inflPenalty = Math.max(0, w.inflation[i] - 4.5) * 0.8;
    const debtPenalty = Math.max(0, w.debtToGdp[i] - 105) * 0.13;
    const taxPenalty = Math.max(0, w.taxLevel[i] - 26) * 0.9;
    const infraBonus = w.infraInvestment[i] * 1.15;
    const growthBonus = clamp(w.gdpTrendPct[i] - 1.5, -5, 5) * 2.2;
    const energyBonus = (w.energyBalance[i] / 100) * 3.5;
    const warPenalty = w.warWeariness[i] * 0.35 + w.warExposure[i] * 4.0 + sanctionWeight * 2.5;

    const intelStabBoost = leader.intelBonus * 14;
    const targetStab = clamp(
      68 + growthBonus + energyBonus + infraBonus + intelStabBoost - inflPenalty - debtPenalty - taxPenalty - warPenalty,
      10,
      95,
    );

    w.stability[i] = clamp(
      prevStab + (targetStab - prevStab) * 0.12 + leader.stabilityMonthly + nextGaussian(w.rng) * 0.75,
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
