/**
 * Pure JSON-serializable Save/Load snapshot for WorldState.
 * Restoring a save preserves PRNG state, TypedArrays, Industry/Tank & UNSC state for byte-identical continuation.
 */
import type { TankCalculatedStats, TankDesignConfig } from '../data/profiles/extendedTypes';
import type {
  ActiveFocusState,
  CausalEvent,
  SimStats,
  UnscActiveMeasure,
  UnscResolution,
  VetoProtection,
  VictoryStatus,
  War,
  WorldState,
} from './types';
import { createWorld } from './world';

export const SAVE_VERSION = 2;

export interface SerializedWorldState {
  version: number;
  savedAtIso?: string;
  seed: number;
  rngState: number;
  day: number;
  player: number;
  globalEnergyCycle: number;
  lastGlobalEnergyEventId: number;
  tension: number;
  nextWarId: number;
  nextEventId: number;
  nextResolutionId: number;
  dailyTicks: number;
  weeklyTicks: number;
  monthlyTicks: number;

  gdpBillions: number[];
  initialGdp: number[];
  debtToGdp: number[];
  inflation: number[];
  stability: number[];
  energyBalance: number[];
  budgetBalance: number[];
  taxLevel: number[];
  milSpendPct: number[];
  infraInvestment: number[];
  debtRepayment: number[];
  baseEnergyBalance: number[];
  baseGrowthPct: number[];
  baseSpending: number[];
  inflationAnchor: number[];
  stimulus: number[];
  warDamage: number[];
  warExposure: number[];
  warWeariness: number[];
  gdpTrendPct: number[];
  debtTrend: number[];
  inflationTrend: number[];
  stabilityTrend: number[];
  energyTrend: number[];
  forces: number[];
  missiles: number[];
  drones: number[];
  interceptors: number[];
  activeCommander: (string | null)[];
  industryLevel: number[];
  industryUpgradeDaysLeft: number[];
  domesticEquipmentShare: number[];
  customTank: (TankDesignConfig | null)[];
  customTankStats: (TankCalculatedStats | null)[];
  relations: number[];
  alliances: number[];
  sanctions: number[];
  wars: War[];
  unscResolutions: UnscResolution[];
  unscActiveMeasures: UnscActiveMeasure[];
  vetoProtection: (VetoProtection | null)[];
  activeFocus: (ActiveFocusState | null)[];
  completedFocuses: string[][];
  marketPrice: number[];
  marketSupplyShock: number[];
  marketShockFlag: number[];
  marketLastEvent: number[];
  flags: number[];
  lastCause: number[];
  events: CausalEvent[];
  victory: VictoryStatus;
  stats: SimStats;
}

export function exportWorldState(w: WorldState): SerializedWorldState {
  return {
    version: SAVE_VERSION,
    seed: w.seed,
    rngState: w.rng.s,
    day: w.day,
    player: w.player,
    globalEnergyCycle: w.globalEnergyCycle,
    lastGlobalEnergyEventId: w.lastGlobalEnergyEventId,
    tension: w.tension,
    nextWarId: w.nextWarId,
    nextEventId: w.nextEventId,
    nextResolutionId: w.nextResolutionId,
    dailyTicks: w.dailyTicks,
    weeklyTicks: w.weeklyTicks,
    monthlyTicks: w.monthlyTicks,

    gdpBillions: Array.from(w.gdpBillions),
    initialGdp: Array.from(w.initialGdp),
    debtToGdp: Array.from(w.debtToGdp),
    inflation: Array.from(w.inflation),
    stability: Array.from(w.stability),
    energyBalance: Array.from(w.energyBalance),
    budgetBalance: Array.from(w.budgetBalance),
    taxLevel: Array.from(w.taxLevel),
    milSpendPct: Array.from(w.milSpendPct),
    infraInvestment: Array.from(w.infraInvestment),
    debtRepayment: Array.from(w.debtRepayment),
    baseEnergyBalance: Array.from(w.baseEnergyBalance),
    baseGrowthPct: Array.from(w.baseGrowthPct),
    baseSpending: Array.from(w.baseSpending),
    inflationAnchor: Array.from(w.inflationAnchor),
    stimulus: Array.from(w.stimulus),
    warDamage: Array.from(w.warDamage),
    warExposure: Array.from(w.warExposure),
    warWeariness: Array.from(w.warWeariness),
    gdpTrendPct: Array.from(w.gdpTrendPct),
    debtTrend: Array.from(w.debtTrend),
    inflationTrend: Array.from(w.inflationTrend),
    stabilityTrend: Array.from(w.stabilityTrend),
    energyTrend: Array.from(w.energyTrend),
    forces: Array.from(w.forces),
    missiles: Array.from(w.missiles),
    drones: Array.from(w.drones),
    interceptors: Array.from(w.interceptors),
    activeCommander: w.activeCommander.slice(),
    industryLevel: Array.from(w.industryLevel),
    industryUpgradeDaysLeft: Array.from(w.industryUpgradeDaysLeft),
    domesticEquipmentShare: Array.from(w.domesticEquipmentShare),
    customTank: w.customTank.map((t) => (t ? { ...t } : null)),
    customTankStats: w.customTankStats.map((s) =>
      s ? { ...s, restrictedParts: s.restrictedParts.slice() } : null,
    ),
    relations: Array.from(w.relations),
    alliances: Array.from(w.alliances),
    sanctions: Array.from(w.sanctions),
    wars: w.wars.map((war) => ({ ...war })),
    unscResolutions: w.unscResolutions.map((r) => ({ ...r, votes: { ...r.votes } })),
    unscActiveMeasures: w.unscActiveMeasures.map((m) => ({ ...m })),
    vetoProtection: w.vetoProtection.map((v) => (v ? { ...v } : null)),
    activeFocus: w.activeFocus.map((f) => (f ? { ...f } : null)),
    completedFocuses: w.completedFocuses.map((list) => list.slice()),
    marketPrice: Array.from(w.market.price),
    marketSupplyShock: Array.from(w.market.supplyShock),
    marketShockFlag: Array.from(w.market.shockFlag),
    marketLastEvent: Array.from(w.market.lastEvent),
    flags: Array.from(w.flags),
    lastCause: Array.from(w.lastCause),
    events: w.events.slice(-600).map((e) => ({ ...e, causes: e.causes.slice() })),
    victory: { ...w.victory },
    stats: { ...w.stats },
  };
}

export function importWorldState(data: SerializedWorldState): WorldState {
  if (!data || data.version !== SAVE_VERSION) {
    throw new Error('ملف الحفظ غير متوافق مع هذا الإصدار.');
  }
  const w = createWorld(data.seed);
  if (data.gdpBillions.length !== w.n) {
    throw new Error('بيانات الدول في ملف الحفظ غير مطابقة.');
  }

  w.rng.s = data.rngState >>> 0;
  w.day = data.day;
  w.player = data.player;
  w.globalEnergyCycle = data.globalEnergyCycle;
  w.lastGlobalEnergyEventId = data.lastGlobalEnergyEventId;
  w.tension = data.tension;
  w.nextWarId = data.nextWarId;
  w.nextEventId = data.nextEventId;
  w.nextResolutionId = data.nextResolutionId ?? 1;
  w.dailyTicks = data.dailyTicks;
  w.weeklyTicks = data.weeklyTicks;
  w.monthlyTicks = data.monthlyTicks;

  w.gdpBillions.set(data.gdpBillions);
  w.initialGdp.set(data.initialGdp);
  w.debtToGdp.set(data.debtToGdp);
  w.inflation.set(data.inflation);
  w.stability.set(data.stability);
  w.energyBalance.set(data.energyBalance);
  w.budgetBalance.set(data.budgetBalance);
  w.taxLevel.set(data.taxLevel);
  w.milSpendPct.set(data.milSpendPct);
  w.infraInvestment.set(data.infraInvestment);
  w.debtRepayment.set(data.debtRepayment);
  w.baseEnergyBalance.set(data.baseEnergyBalance);
  w.baseGrowthPct.set(data.baseGrowthPct);
  w.baseSpending.set(data.baseSpending);
  w.inflationAnchor.set(data.inflationAnchor);
  w.stimulus.set(data.stimulus);
  w.warDamage.set(data.warDamage);
  w.warExposure.set(data.warExposure);
  w.warWeariness.set(data.warWeariness);
  w.gdpTrendPct.set(data.gdpTrendPct);
  w.debtTrend.set(data.debtTrend);
  w.inflationTrend.set(data.inflationTrend);
  w.stabilityTrend.set(data.stabilityTrend);
  w.energyTrend.set(data.energyTrend);
  w.forces.set(data.forces);
  w.missiles.set(data.missiles);
  w.drones.set(data.drones);
  w.interceptors.set(data.interceptors);
  w.activeCommander = data.activeCommander.slice();
  if (data.industryLevel) w.industryLevel.set(data.industryLevel);
  if (data.industryUpgradeDaysLeft) w.industryUpgradeDaysLeft.set(data.industryUpgradeDaysLeft);
  if (data.domesticEquipmentShare) w.domesticEquipmentShare.set(data.domesticEquipmentShare);
  if (data.customTank) w.customTank = data.customTank.map((t) => (t ? { ...t } : null));
  if (data.customTankStats) {
    w.customTankStats = data.customTankStats.map((s) =>
      s ? { ...s, restrictedParts: s.restrictedParts.slice() } : null,
    );
  }
  w.relations.set(data.relations);
  w.alliances.set(data.alliances);
  w.sanctions.set(data.sanctions);
  w.wars = data.wars.map((war) => ({ ...war }));
  w.unscResolutions = (data.unscResolutions ?? []).map((r) => ({ ...r, votes: { ...r.votes } }));
  w.unscActiveMeasures = (data.unscActiveMeasures ?? []).map((m) => ({ ...m }));
  w.vetoProtection = (data.vetoProtection ?? Array.from({ length: w.n }, () => null)).map((v) =>
    v ? { ...v } : null,
  );
  w.activeFocus = data.activeFocus.map((f) => (f ? { ...f } : null));
  w.completedFocuses = data.completedFocuses.map((list) => list.slice());
  w.market.price.set(data.marketPrice);
  w.market.supplyShock.set(data.marketSupplyShock);
  w.market.shockFlag.set(data.marketShockFlag);
  w.market.lastEvent.set(data.marketLastEvent);
  w.flags.set(data.flags);
  w.lastCause.set(data.lastCause);
  w.events = data.events.map((e) => ({ ...e, causes: e.causes.slice() }));
  w.victory = { ...data.victory };
  w.stats = { ...data.stats };
  w.commands = [];
  return w;
}
