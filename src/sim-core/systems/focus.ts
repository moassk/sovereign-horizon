/**
 * DAILY TICK — Focus Tree progression & completion effects + CausalEvent emission.
 */
import { COUNTRIES } from '../../data/countries';
import { FORCE_PACKAGE_COUNT, FP_INDEX } from '../../data/forcePackages';
import { getFocusNode, type DefenseIndustryLevel } from '../../data/profiles';
import type { ForcePackageId } from '../../data/types';
import { emitEvent, setCause } from '../causality';
import { educationResearchSpeedMul } from '../economy';
import { promoteIndustryLevel, unlockSatellite } from '../industry';
import { CAUSE_SLOT, type WorldState } from '../types';
import { addRelation, clamp } from '../util';

export function dailyFocusTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    const active = w.activeFocus[c];
    if (!active) continue;
    active.daysDone += educationResearchSpeedMul(w, c);
    if (active.daysDone < active.durationDays) continue;

    // Focus completed!
    w.activeFocus[c] = null;
    if (!w.completedFocuses[c].includes(active.focusId)) {
      w.completedFocuses[c].push(active.focusId);
    }
    w.stats.focusesCompleted++;

    const node = getFocusNode(w.ids[c], active.focusId);
    if (!node) continue;

    const fx = node.effects;
    if (fx.baseGrowthDelta) w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + fx.baseGrowthDelta, -4, 10);
    if (fx.gdpPctBoost) w.gdpBillions[c] = clamp(w.gdpBillions[c] * (1 + fx.gdpPctBoost), 0.2, 250_000);
    if (fx.debtDelta) w.debtToGdp[c] = clamp(w.debtToGdp[c] + fx.debtDelta, 0, 300);
    if (fx.inflationDelta) w.inflation[c] = clamp(w.inflation[c] + fx.inflationDelta, -2, 120);
    if (fx.stabilityDelta) w.stability[c] = clamp(w.stability[c] + fx.stabilityDelta, 0, 100);
    if (fx.energyDelta) {
      w.baseEnergyBalance[c] = clamp(w.baseEnergyBalance[c] + fx.energyDelta, -100, 100);
      w.energyBalance[c] = clamp(w.energyBalance[c] + fx.energyDelta, -100, 100);
    }
    if (fx.milSpendDelta) w.milSpendPct[c] = clamp(w.milSpendPct[c] + fx.milSpendDelta, 0.5, 15);
    if (fx.missilesAdd) w.missiles[c] += fx.missilesAdd;
    if (fx.dronesAdd) w.drones[c] += fx.dronesAdd;
    if (fx.interceptorsAdd) w.interceptors[c] += fx.interceptorsAdd;

    if (fx.forceAdds) {
      for (const [pkgId, add] of Object.entries(fx.forceAdds) as Array<[ForcePackageId, number]>) {
        const k = FP_INDEX[pkgId];
        if (k !== undefined && add > 0) {
          w.forces[c * FORCE_PACKAGE_COUNT + k] += add;
        }
      }
    }

    if (fx.relationsScope && fx.relationsDelta) {
      const delta = fx.relationsDelta;
      if (fx.relationsScope === 'neighbors') {
        for (const nb of w.adjacency[c]) addRelation(w, c, nb, delta);
      } else {
        for (let o = 0; o < w.n; o++) {
          if (o === c) continue;
          const other = COUNTRIES[o];
          if (fx.relationsScope === 'gcc' && other.bloc === 'gcc') addRelation(w, c, o, delta);
          else if (fx.relationsScope === 'west' && other.bloc === 'west') addRelation(w, c, o, delta);
          else if (fx.relationsScope === 'major' && other.aiTier === 1) addRelation(w, c, o, delta);
        }
      }
    }

    const id = emitEvent(w, 'focus_completed', c, -1, [], w.completedFocuses[c].length, node.nameAr);
    setCause(w, c, CAUSE_SLOT.focus, id);
    if (fx.baseGrowthDelta || fx.gdpPctBoost) setCause(w, c, CAUSE_SLOT.gdp, id);
    if (fx.stabilityDelta) setCause(w, c, CAUSE_SLOT.stability, id);

    // Defense Industry upgrades from Focus Tree
    if (fx.unlockIndustryLevel !== undefined && w.industryLevel[c] < fx.unlockIndustryLevel) {
      promoteIndustryLevel(w, c, fx.unlockIndustryLevel, [id]);
    } else if (fx.industryLevelUp && w.industryLevel[c] < 3) {
      promoteIndustryLevel(w, c, (w.industryLevel[c] + 1) as DefenseIndustryLevel, [id]);
    }

    // Tech-Tree Orbital Satellite unlocks (M3-A)
    if (fx.unlockSatellite) {
      unlockSatellite(w, c, fx.unlockSatellite, [id]);
    }
  }
}
