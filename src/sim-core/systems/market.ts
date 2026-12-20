import { RESOURCES } from '../../data/resources';
import { emitEvent } from '../causality';
import { nextGaussian } from '../rng';
import type { WorldState } from '../types';
import { clamp } from '../util';

export function priceIndex(w: WorldState, r: number): number {
  return w.market.price[r] / w.market.basePrice[r];
}

export function importDependence(w: WorldState, r: number, c: number): number {
  const i = r * w.n + c;
  const cons = w.market.consShare[i];
  const prod = w.market.prodShare[i];
  return cons > 1e-9 ? clamp((cons - prod) / cons, 0, 1) : 0;
}

export function marketTick(w: WorldState): void {
  const m = w.market;
  let worldGdp = 0;
  for (let c = 0; c < w.n; c++) worldGdp += w.gdpBillions[c];
  const demandRatio = clamp(Math.pow(worldGdp / Math.max(1, m.worldGdp0), 0.25), 0.75, 1.45);

  RESOURCES.forEach((r, ri) => {
    let disruption = 0;
    let mainDisrupter = -1;
    let bestShare = 0;
    for (let c = 0; c < w.n; c++) {
      const share = m.prodShare[ri * w.n + c];
      if (share <= 0) continue;
      const loss = clamp(w.warExposure[c] * 0.22 + w.warDamage[c] * 1.4, 0, 0.75);
      disruption += share * loss;
      if (loss > 0.05 && share > bestShare) {
        bestShare = share;
        mainDisrupter = c;
      }
    }

    m.supplyShock[ri] = clamp(m.supplyShock[ri] * 0.93 + nextGaussian(w.rng) * 0.025, -0.25, 0.35);
    const supply = clamp(1 - disruption - m.supplyShock[ri], 0.45, 1.35);
    const targetRatio = clamp(Math.pow(demandRatio / supply, r.elasticity * 0.45), 0.55, 2.35);
    const target = r.basePrice * targetRatio;
    m.price[ri] = clamp(m.price[ri] + (target - m.price[ri]) * 0.12, r.basePrice * 0.45, r.basePrice * 2.8);

    const ratio = m.price[ri] / r.basePrice;
    if (!m.shockFlag[ri] && ratio > 1.42) {
      m.shockFlag[ri] = 1;
      m.lastEvent[ri] = emitEvent(w, 'price_shock', mainDisrupter, -1, [], Math.round(ratio * 100), r.nameAr);
    } else if (m.shockFlag[ri] && ratio < 1.18) {
      m.shockFlag[ri] = 0;
    }
  });
}
