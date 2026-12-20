import type { WorldState } from './types';

/** Deterministic FNV-1a hash across all numeric SoA arrays, industry, UNSC, wars, focuses & RNG state. */
export function hashWorld(w: WorldState): string {
  let h = 0x811c9dc5;
  const mix = (bytes: Uint8Array) => {
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  const arrays: Array<ArrayBufferView> = [
    w.gdpBillions,
    w.debtToGdp,
    w.inflation,
    w.stability,
    w.energyBalance,
    w.budgetBalance,
    w.gdpTrendPct,
    w.inflationAnchor,
    w.taxLevel,
    w.milSpendPct,
    w.infraInvestment,
    w.debtRepayment,
    w.forces,
    w.missiles,
    w.drones,
    w.interceptors,
    w.industryLevel,
    w.industryUpgradeDaysLeft,
    w.domesticEquipmentShare,
    w.relations,
    w.alliances,
    w.sanctions,
    w.market.price,
  ];
  for (const arr of arrays) {
    mix(new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength));
  }
  const meta = Float64Array.from([
    w.day,
    w.player,
    w.rng.s,
    w.globalEnergyCycle,
    w.tension,
    w.nextEventId,
    w.nextWarId,
    w.nextResolutionId,
    w.wars.length,
    w.unscActiveMeasures.length,
    w.unscResolutions.length,
    w.stats.focusesCompleted,
    w.stats.industryUpgrades,
    w.dailyTicks,
    w.weeklyTicks,
    w.monthlyTicks,
  ]);
  mix(new Uint8Array(meta.buffer, meta.byteOffset, meta.byteLength));
  return h.toString(16).padStart(8, '0');
}
