/**
 * WEEKLY TICK — National economies with:
 *  - Interactive policy levers (Tax, Defense, Infrastructure, Debt Repayment)
 *  - Merged Domestic Finance: Administrative Corruption (0–100) + 3-Pillar Budget
 *    (Education & R&D, Security & Anti-Corruption, Social Welfare)
 *  - Global Economic Cycle modifiers (BOOM / STABLE / SLOWDOWN / RECESSION)
 *
 * Pure headless sim-core: ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { treeValue } from './systems/treeValues';
import { RESOURCES } from '../data/resources';
import type { CountryMetadata } from '../data/types';
import { BASELINE_OIL_PRICE_2000, getDefenseBlocAirUpkeepDiscount } from './blocs';
import { dayToDate } from './calendar';
import { emitEvent, getCause, setCause } from './causality';
import { getNationContentPack } from './contentPacks';
import { getDeterrenceCombatModifiers } from './deterrence';
import { getConscriptionModifiers } from './manpower';
import { getMercenaryMonthlyUpkeepB } from './mercenaries';
import { getEconomicCycleModifiers } from './pulse';
import { getCyberEconomicModifiers } from './shadowWar';
import { nextGaussian } from './rng';
import { resolveLeaderForYear, resolveMinistersForYear } from './succession';
import { importDependence, priceIndex } from './systems/market';
import {
  CAUSE_SLOT,
  FLAG,
  type BudgetPillarLevel,
  type MonthlyCashflowBreakdown,
  type PoliticalPowerBreakdown,
  type WorldState,
} from './types';
import { clamp, leaderBonuses, militaryPower, sanctionsWeightOn } from './util';

export const PP_COSTS = {
  improveRelations: 15,
  formAlliance: 45,
  breakAlliance: 25,
  imposeSanctions: 30,
  liftSanctions: 10,
  declareWar: 50,
  policyPillarShift: 15,
  policySliderShift: 5,
} as const;

const HISTORICAL_CORRUPTION_2000: Record<string, number> = {
  CAN: 16,
  GBR: 18,
  DEU: 20,
  USA: 22,
  FRA: 24,
  JPN: 25,
  ARE: 26,
  ISR: 30,
  SAU: 38,
  TUR: 54,
  CHN: 56,
  BRA: 58,
  EGY: 60,
  IRN: 62,
  IND: 64,
  RUS: 74,
  IRQ: 82,
};

/** Realistic Year-2000 baseline administrative corruption (0..100). */
export function initialCorruptionForCountry(def: CountryMetadata): number {
  const explicit = HISTORICAL_CORRUPTION_2000[def.countryId];
  if (explicit !== undefined) return explicit;
  const perCapK = def.gdpBillions / Math.max(0.1, def.populationM);
  const wealthFactor = clamp(Math.log10(perCapK + 1) * 24, 4, 42);
  const govPenalty = def.gov === 'dem' ? 0 : def.gov === 'hybrid' ? 11 : 18;
  const stabRelief = (def.stability - 50) * 0.25;
  return Math.round(clamp(68 - wealthFactor + govPenalty - stabRelief, 15, 88));
}

/** Fraction of gross tax revenue lost to administrative corruption (0 .. 0.28). */
export function corruptionTaxSkimRate(corruption: number): number {
  return (clamp(corruption, 0, 100) / 100) * 0.28;
}

/** Multiplier on infrastructure spending cost due to corruption (1.0 .. 1.35). */
export function corruptionInfraCostMul(corruption: number): number {
  return 1 + (clamp(corruption, 0, 100) / 100) * 0.35;
}

/** Multiplier on Defense Industry upgrade costs due to corruption (1.0 .. 1.30). */
export function corruptionIndustryCostMul(corruption: number): number {
  return 1 + (clamp(corruption, 0, 100) / 100) * 0.3;
}

export const PILLAR_LEVEL_LABELS_AR: Record<BudgetPillarLevel, string> = {
  0: 'منخفض',
  1: 'متوازن',
  2: 'مرتفع',
};

/** Net fiscal spending delta (% of GDP) of the 3-Pillar Budget relative to balanced (1,1,1). */
export function pillarBudgetCostDelta(w: WorldState, c: number): number {
  const edu = Math.round(clamp(w.eduBudget[c], 0, 2));
  const sec = Math.round(clamp(w.secBudget[c], 0, 2));
  const wel = Math.round(clamp(w.welfareBudget[c], 0, 2));
  const eduCost = edu === 0 ? -0.6 : edu === 2 ? 0.8 : 0;
  const secCost = sec === 0 ? -0.55 : sec === 2 ? 0.75 : 0;
  const welCost = wel === 0 ? -0.7 : wel === 2 ? 0.95 : 0;
  return eduCost + secCost + welCost;
}

/** Education & R&D focus/industry speed multiplier (0.85x / 1.0x / 1.2x). */
export function educationResearchSpeedMul(w: WorldState, c: number): number {
  const edu = Math.round(clamp(w.eduBudget[c], 0, 2));
  if (edu === 0) return 0.85;
  if (edu === 2) return 1.2;
  return 1.0;
}

export const DEBT_STRESS_THRESHOLD = 100;
export const DEBT_CRISIS_THRESHOLD = 140;
export const CREDIT_REFUSAL_DEBT_THRESHOLD = 160;
const ENERGY_FISCAL_BASE_YIELD = 5.8;

/**
 * Effective annual sovereign borrowing interest rate (%).
 * Rises gently above 60% debt/GDP, accelerates past 100% (market risk premium),
 * and spikes sharply past 140% (sovereign distress).
 */
export function sovereignInterestRate(debtToGdp: number, inflation: number): number {
  const d = Math.max(0, debtToGdp);
  const inf = clamp(inflation, 0, 25);
  const baseRate = 2.0;
  const moderateSpread = Math.max(0, d - 60) * 0.02;
  const stressSpread = Math.max(0, d - DEBT_STRESS_THRESHOLD) * 0.04;
  const crisisSpread = Math.max(0, d - DEBT_CRISIS_THRESHOLD) * 0.075;
  const inflationPremium = inf * 0.1;
  return clamp(baseRate + moderateSpread + stressSpread + crisisSpread + inflationPremium, 1.5, 22);
}

/** Weekly domestic stability erosion caused by sovereign debt stress (0 when debt <= 100%). */
export function sovereignDebtStabilityDrag(debtToGdp: number): number {
  if (debtToGdp <= DEBT_STRESS_THRESHOLD) return 0;
  const stressExcess = debtToGdp - DEBT_STRESS_THRESHOLD;
  const crisisExcess = Math.max(0, debtToGdp - 150);
  return clamp(stressExcess * 0.006 + crisisExcess * 0.014, 0, 1.6);
}

/** True when sovereign debt exceeds the credit-market refusal threshold. */
export function isCreditRefused(w: WorldState, c: number): boolean {
  return w.debtToGdp[c] >= CREDIT_REFUSAL_DEBT_THRESHOLD;
}

/** True if a nation can pay a cost from liquid treasury or borrow while credit markets remain open. */
export function canAffordWithCredit(w: WorldState, c: number, costBillions: number): boolean {
  const cleanCost = Math.max(0, costBillions);
  if (cleanCost <= 0) return true;
  if (Math.max(0, w.treasury[c]) >= cleanCost) return true;
  return !isCreditRefused(w, c);
}

/** Interest bill as % of GDP. */
export function interestCost(w: WorldState, c: number): number {
  const rate = sovereignInterestRate(w.debtToGdp[c], w.inflation[c]);
  return (w.debtToGdp[c] * rate) / 100;
}

/** How far the oil price moves the budget, up or down. Less dependence on oil softens both. */
function oilPriceSwing(w: WorldState, c: number): number {
  const swing = clamp((w.oilPrice - BASELINE_OIL_PRICE_2000) / BASELINE_OIL_PRICE_2000, -0.45, 1.5);
  return swing * Math.max(0, 1 + treeValue(w, c, 'oilDependence') / 100);
}

/** Primary + interest fiscal balance as % of GDP (positive = surplus, negative = deficit). */
export function computeBudget(w: WorldState, c: number): number {
  const leader = leaderBonuses(w, c);
  const cycleMod = getEconomicCycleModifiers(w.economicCycle);
  const skimRate = corruptionTaxSkimRate(w.corruption[c]);
  const infraMul = corruptionInfraCostMul(w.corruption[c]);

  const oilRatioBonus = oilPriceSwing(w, c);
  const energyRev =
    Math.max(0, w.energyBalance[c] / 100) *
    (ENERGY_FISCAL_BASE_YIELD + w.globalEnergyCycle * 1.4 + oilRatioBonus * 2.6) *
    (1 + leader.energyIncomeBonus) *
    (1 + treeValue(w, c, 'oilIncome') / 100);
  const grossTaxRev = w.taxLevel[c] * (1 + leader.taxIncomeBonus) * cycleMod.taxYieldMul * (1 + treeValue(w, c, 'taxIncome') / 100);
  const taxRev = grossTaxRev * (1 - skimRate);
  const tradeRev = leader.tradeIncomeBonus * 10 + (w.investmentIncomePct ? w.investmentIncomePct[c] : 0);
  const sanctionHit = sanctionsWeightOn(w, c) * 0.06;
  const conscription = getConscriptionModifiers(w, c);
  const revenue = (taxRev + energyRev + tradeRev) * (1 - 0.45 * w.warDamage[c] - sanctionHit) * conscription.incomeMul;

  const airLinkDiscount = getDefenseBlocAirUpkeepDiscount(w, c) * 0.35;
  const totalDefDiscount = clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount + airLinkDiscount, -0.2, 0.4);
  const effMilSpend = w.milSpendPct[c] * (1 - totalDefDiscount);
  const effBaseSpend = w.baseSpending[c] * (1 - clamp(leader.adminEfficiency * 0.5, 0, 0.2));
  const effInfraSpend = w.infraInvestment[c] * infraMul;
  const pillarDelta = pillarBudgetCostDelta(w, c);
  const cyber = getCyberEconomicModifiers(w, c);
  const detUpkeep = w.deterrenceDoctrine ? getDeterrenceCombatModifiers(w, c).fiscalUpkeepPct : 0;

  const spending =
    effBaseSpend +
    effMilSpend +
    effInfraSpend +
    pillarDelta +
    cyber.budgetDrag +
    detUpkeep +
    w.stimulus[c] +
    w.warExposure[c] * 1.6 +
    interestCost(w, c);
  return revenue - spending;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Pure deterministic monthly (30-day) cashflow breakdown in USD Billions.
 * Splits monthly expenses into military upkeep, investments, and domestic spending.
 */
export function computeCashflow(w: WorldState, c: number): MonthlyCashflowBreakdown {
  const leader = leaderBonuses(w, c);
  const cycleMod = getEconomicCycleModifiers(w.economicCycle);
  const skimRate = corruptionTaxSkimRate(w.corruption[c]);
  const infraMul = corruptionInfraCostMul(w.corruption[c]);

  const oilRatioBonus = oilPriceSwing(w, c);
  const energyRev =
    Math.max(0, w.energyBalance[c] / 100) *
    (ENERGY_FISCAL_BASE_YIELD + w.globalEnergyCycle * 1.4 + oilRatioBonus * 2.6) *
    (1 + leader.energyIncomeBonus) *
    (1 + treeValue(w, c, 'oilIncome') / 100);
  const grossTaxRev = w.taxLevel[c] * (1 + leader.taxIncomeBonus) * cycleMod.taxYieldMul * (1 + treeValue(w, c, 'taxIncome') / 100);
  const taxRev = grossTaxRev * (1 - skimRate);
  const tradeRev = leader.tradeIncomeBonus * 10 + (w.investmentIncomePct ? w.investmentIncomePct[c] : 0);
  const sanctionHit = sanctionsWeightOn(w, c) * 0.06;
  const conscription = getConscriptionModifiers(w, c);
  const revenuePct = Math.max(
    0,
    (taxRev + energyRev + tradeRev) * (1 - 0.45 * w.warDamage[c] - sanctionHit) * conscription.incomeMul,
  );

  const airLinkDiscount = getDefenseBlocAirUpkeepDiscount(w, c) * 0.35;
  const totalDefDiscount = clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount + airLinkDiscount, -0.2, 0.4);
  const effMilSpend = w.milSpendPct[c] * (1 - totalDefDiscount);
  const detUpkeep = w.deterrenceDoctrine ? getDeterrenceCombatModifiers(w, c).fiscalUpkeepPct : 0;
  const milPct = Math.max(0, effMilSpend + detUpkeep + w.warExposure[c] * 1.6);

  const effInfraSpend = w.infraInvestment[c] * infraMul;
  const investPct = Math.max(0, effInfraSpend + w.debtRepayment[c] * 0.45);

  const effBaseSpend = w.baseSpending[c] * (1 - clamp(leader.adminEfficiency * 0.5, 0, 0.2));
  const pillarDelta = pillarBudgetCostDelta(w, c);
  const cyber = getCyberEconomicModifiers(w, c);
  const domesticPct = Math.max(
    0,
    effBaseSpend + pillarDelta + cyber.budgetDrag + w.stimulus[c] + interestCost(w, c),
  );

  // Convert annual % of GDP into monthly (30-day) USD Billions
  const monthlyGdpScale = w.gdpBillions[c] / 1200;
  const mercUpkeep = getMercenaryMonthlyUpkeepB(w, c);
  const income = r2(revenuePct * monthlyGdpScale);
  const military = r2(milPct * monthlyGdpScale + mercUpkeep);
  const investments = r2(investPct * monthlyGdpScale);
  const domestic = r2(domesticPct * monthlyGdpScale);
  const expenses = r2(military + investments + domestic);
  const net = r2(income - expenses);
  return { income, expenses, military, investments, domestic, net };
}

export function syncCashflow(w: WorldState, c: number): MonthlyCashflowBreakdown {
  const cf = computeCashflow(w, c);
  w.monthlyIncome[c] = cf.income;
  w.monthlyExpenses[c] = cf.expenses;
  w.monthlyNet[c] = cf.net;
  return cf;
}

/** Deterministic 30-day treasury settlement across all nations (mercenary upkeep is settled separately with bankruptcy check). */
export function settleMonthlyTreasuryTick(w: WorldState): void {
  for (let i = 0; i < w.n; i++) {
    const cf = syncCashflow(w, i);
    const mercUpkeep = getMercenaryMonthlyUpkeepB(w, i);
    const nationalNet = r2(cf.net + mercUpkeep);
    if (isCreditRefused(w, i) && w.treasury[i] + nationalNet < 0) {
      w.treasury[i] = r2(Math.min(w.treasury[i], 0));
      continue;
    }
    w.treasury[i] = r2(clamp(w.treasury[i] + nationalNet, -500, 100_000));
  }
}

/**
 * Why an order of this price cannot be paid for: the treasury does not cover it and markets
 * will not lend. Every paid order checks this before delivering anything; null means payable.
 */
export function creditBlockReason(w: WorldState, c: number, costBillions: number): string | null {
  if (Math.max(0, w.treasury[c]) >= costBillions || !isCreditRefused(w, c)) return null;
  return `الخزينة لا تكفي (المطلوب ${r2(costBillions)} مليار $) والأسواق ترفض الإقراض لأن الدين بلغ ${Math.round(w.debtToGdp[c])}% (الحد ${CREDIT_REFUSAL_DEBT_THRESHOLD}%).`;
}

/**
 * Pays a strategic cost from liquid treasury first; any shortfall falls back proportionally to sovereign debt
 * unless the nation is shut out of credit markets (>= CREDIT_REFUSAL_DEBT_THRESHOLD).
 */
export function spendTreasuryOrDebt(
  w: WorldState,
  c: number,
  costBillions: number,
  fallbackDebtPct: number,
): { paidFromTreasury: number; debtAddedPct: number; creditRefused: boolean } {
  const cleanCost = Math.max(0, costBillions);
  const avail = Math.max(0, w.treasury[c]);
  if (cleanCost <= 0) return { paidFromTreasury: 0, debtAddedPct: 0, creditRefused: false };
  if (avail >= cleanCost) {
    w.treasury[c] = r2(w.treasury[c] - cleanCost);
    return { paidFromTreasury: r2(cleanCost), debtAddedPct: 0, creditRefused: false };
  }
  if (isCreditRefused(w, c)) {
    if (c === w.player) {
      w.lastCommandError = {
        countryIndex: c,
        code: 'CREDIT_REFUSED',
        messageAr: `رفضت الأسواق الائتمانية الإقراض لأن الدين السيادي بلغ ${Math.round(w.debtToGdp[c])}% (الحد الأقصى ${CREDIT_REFUSAL_DEBT_THRESHOLD}%).`,
        day: w.day,
      };
    }
    return { paidFromTreasury: 0, debtAddedPct: 0, creditRefused: true };
  }
  const paid = avail;
  const unpaidRatio = (cleanCost - paid) / cleanCost;
  const debtAddedPct = r2(fallbackDebtPct * unpaidRatio);
  w.treasury[c] = r2(w.treasury[c] - paid);
  w.debtToGdp[c] = clamp(w.debtToGdp[c] + debtAddedPct, 0, 300);
  return { paidFromTreasury: r2(paid), debtAddedPct, creditRefused: false };
}

/**
 * Pure deterministic daily Political Power breakdown:
 *  economy + military + active leader/ministers traits + completed focus tree bonuses.
 */
export function computePoliticalPowerBreakdown(w: WorldState, c: number): PoliticalPowerBreakdown {
  const economy = r2(
    clamp(
      0.35 +
        Math.log10(Math.max(10, w.gdpBillions[c])) * 0.22 +
        clamp((w.stability[c] - 50) * 0.008, -0.3, 0.35),
      0.15,
      1.65,
    ),
  );

  const mil = militaryPower(w, c);
  const military = r2(clamp(Math.log10(Math.max(1, mil) + 1) * 0.28, 0.05, 0.95));

  const lb = leaderBonuses(w, c);
  let leaderScore = (lb.adminEfficiency + lb.diplomacyBonus) * 1.1 + lb.stabilityMonthly * 0.35;
  const year = dayToDate(w.day).year;
  const cid = w.ids[c];
  const pack = getNationContentPack(cid);
  if (pack) {
    const storedId = w.activeLeaderIds?.[c];
    const activeLeader =
      (storedId ? pack.leaders.find((l) => l.id === storedId) : undefined) ??
      resolveLeaderForYear(cid, year);
    if (activeLeader) {
      for (const tr of activeLeader.traits) {
        const m = tr.modifiers;
        leaderScore +=
          (m.politicalPowerChange ?? 0) * 1.2 +
          (m.bureaucraticEfficiency ?? 0) * 0.8 +
          (m.diplomaticInfluence ?? 0) * 0.45 +
          (m.internationalStanding ?? 0) * 0.35;
      }
    }
    const ministers = resolveMinistersForYear(cid, year);
    for (const min of ministers) {
      for (const tr of min.traits) {
        const m = tr.modifiers;
        leaderScore +=
          (m.politicalPowerChange ?? 0) * 0.6 +
          (m.bureaucraticEfficiency ?? 0) * 0.45 +
          (m.diplomaticInfluence ?? 0) * 0.25;
      }
    }
  }
  const leaders = r2(clamp(leaderScore, -0.35, 1.35));

  const done = w.completedFocuses[c] ?? [];
  let focusScore = done.length * 0.08;
  if (pack && done.length > 0) {
    for (const fid of done) {
      const dn = pack.decisionTree.find((n) => n.id === fid);
      if (dn) {
        focusScore +=
          (dn.effects.politicalPowerChange ?? 0) * 1.1 +
          (dn.effects.bureaucraticEfficiency ?? 0) * 0.55 +
          (dn.effects.diplomaticInfluence ?? 0) * 0.25;
      }
    }
  }
  const focusTree = r2(clamp(focusScore, 0, 1.8));
  const total = r2(clamp(economy + military + leaders + focusTree, 0.2, 6.0));
  return { economy, military, leaders, focusTree, total };
}

function computeBudgetAndCashflowCore(
  w: WorldState,
  c: number,
  leader: ReturnType<typeof leaderBonuses>,
  cycleMod: ReturnType<typeof getEconomicCycleModifiers>,
  sanctionWeight: number,
  cyber: ReturnType<typeof getCyberEconomicModifiers>,
): { budgetBalance: number; cashflow: MonthlyCashflowBreakdown } {
  const skimRate = corruptionTaxSkimRate(w.corruption[c]);
  const infraMul = corruptionInfraCostMul(w.corruption[c]);

  const oilRatioBonus = oilPriceSwing(w, c);
  const energyRev =
    Math.max(0, w.energyBalance[c] / 100) *
    (ENERGY_FISCAL_BASE_YIELD + w.globalEnergyCycle * 1.4 + oilRatioBonus * 2.6) *
    (1 + leader.energyIncomeBonus) *
    (1 + treeValue(w, c, 'oilIncome') / 100);
  const grossTaxRev = w.taxLevel[c] * (1 + leader.taxIncomeBonus) * cycleMod.taxYieldMul * (1 + treeValue(w, c, 'taxIncome') / 100);
  const taxRev = grossTaxRev * (1 - skimRate);
  const tradeRev = leader.tradeIncomeBonus * 10 + (w.investmentIncomePct ? w.investmentIncomePct[c] : 0);
  const sanctionHit = sanctionWeight * 0.06;
  const conscription = getConscriptionModifiers(w, c);
  const revenue = (taxRev + energyRev + tradeRev) * (1 - 0.45 * w.warDamage[c] - sanctionHit) * conscription.incomeMul;

  const airLinkDiscount = getDefenseBlocAirUpkeepDiscount(w, c) * 0.35;
  const totalDefDiscount = clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount + airLinkDiscount, -0.2, 0.4);
  const effMilSpend = w.milSpendPct[c] * (1 - totalDefDiscount);
  const effBaseSpend = w.baseSpending[c] * (1 - clamp(leader.adminEfficiency * 0.5, 0, 0.2));
  const effInfraSpend = w.infraInvestment[c] * infraMul;
  const pillarDelta = pillarBudgetCostDelta(w, c);
  const detUpkeep = w.deterrenceDoctrine ? getDeterrenceCombatModifiers(w, c).fiscalUpkeepPct : 0;
  const interest = interestCost(w, c);

  const spending =
    effBaseSpend +
    effMilSpend +
    effInfraSpend +
    pillarDelta +
    cyber.budgetDrag +
    detUpkeep +
    w.stimulus[c] +
    w.warExposure[c] * 1.6 +
    interest;

  const revenuePct = Math.max(0, revenue);
  const milPct = Math.max(0, effMilSpend + detUpkeep + w.warExposure[c] * 1.6);
  const investPct = Math.max(0, effInfraSpend + w.debtRepayment[c] * 0.45);
  const domesticPct = Math.max(0, effBaseSpend + pillarDelta + cyber.budgetDrag + w.stimulus[c] + interest);

  const monthlyGdpScale = w.gdpBillions[c] / 1200;
  const mercUpkeep = getMercenaryMonthlyUpkeepB(w, c);
  const income = r2(revenuePct * monthlyGdpScale);
  const military = r2(milPct * monthlyGdpScale + mercUpkeep);
  const investments = r2(investPct * monthlyGdpScale);
  const domestic = r2(domesticPct * monthlyGdpScale);
  const expenses = r2(military + investments + domestic);
  const net = r2(income - expenses);

  return {
    budgetBalance: revenue - spending,
    cashflow: { income, expenses, military, investments, domestic, net },
  };
}

export function refreshDailyPoliticalPowerGain(w: WorldState): void {
  for (let i = 0; i < w.n; i++) {
    w.dailyPoliticalPowerGain[i] = computePoliticalPowerBreakdown(w, i).total;
  }
}

export function dailyPoliticalPowerTick(w: WorldState): void {
  for (let i = 0; i < w.n; i++) {
    w.politicalPower[i] = r2(clamp(w.politicalPower[i] + w.dailyPoliticalPowerGain[i], 0, 2000));
  }
}

export function initializeTreasuryAndPoliticalPower(
  w: WorldState,
  resetTreasury = true,
  resetPoliticalPower = true,
): void {
  for (let i = 0; i < w.n; i++) {
    syncCashflow(w, i);
    if (resetTreasury) {
      w.treasury[i] = r2(clamp(w.gdpBillions[i] * 0.08, 1.5, 500));
    }
    const pp = computePoliticalPowerBreakdown(w, i);
    w.dailyPoliticalPowerGain[i] = pp.total;
    if (resetPoliticalPower) {
      w.politicalPower[i] = 100;
    }
  }
}

function setFlag(w: WorldState, c: number, bit: number, on: boolean): void {
  w.flags[c] = on ? w.flags[c] | bit : w.flags[c] & ~bit;
}

export function weeklyEconomyTick(w: WorldState): void {
  w.weeklyTicks++;

  const prevCycle = w.globalEnergyCycle;
  w.globalEnergyCycle = clamp(w.globalEnergyCycle * 0.94 + nextGaussian(w.rng) * 0.13, -1, 1);
  if (prevCycle <= 0.55 && w.globalEnergyCycle > 0.55) {
    w.lastGlobalEnergyEventId = emitEvent(w, 'energy_shock', -1, -1, [], w.globalEnergyCycle * 100);
  }

  const cycleMod = getEconomicCycleModifiers(w.economicCycle);

  for (let i = 0; i < w.n; i++) {
    const leader = leaderBonuses(w, i);
    const sanctionWeight = sanctionsWeightOn(w, i);

    // 1. Energy balance dynamics
    const prevEnergy = w.energyBalance[i];
    const targetEnergy = w.baseEnergyBalance[i] + leader.energyBonus + w.globalEnergyCycle * 5;
    w.energyBalance[i] = clamp(
      prevEnergy + (targetEnergy - prevEnergy) * 0.08 + nextGaussian(w.rng) * 0.5,
      -100,
      100,
    );
    w.energyTrend[i] = w.energyBalance[i] - prevEnergy;

    // 2. Resource price pressure
    let cpiShock = 0;
    let exportGain = 0;
    const priceCauses: Array<number | null> = [];
    for (let ri = 0; ri < RESOURCES.length; ri++) {
      const r = RESOURCES[ri];
      const dev = priceIndex(w, ri) - 1;
      const dep = importDependence(w, ri, i);
      cpiShock += r.cpiWeight * dep * dev;
      exportGain += (w.market.prodShare[ri * w.n + i] * r.worldMarketB * dev) / Math.max(1, w.gdpBillions[i]);
      if (w.market.shockFlag[ri] && dep > 0.3 && w.market.lastEvent[ri] > 0) {
        priceCauses.push(w.market.lastEvent[ri]);
      }
    }

    // 3. Policy, 3-Pillar Budget, Corruption & Economic Cycle growth tradeoffs
    const taxDrag = (w.taxLevel[i] - 20) * 0.08;
    const infraBoost = w.infraInvestment[i] * 0.42;
    const repayDrag = w.debtRepayment[i] * 0.18;
    const eduLevel = Math.round(clamp(w.eduBudget[i], 0, 2));
    const eduGrowthBoost = eduLevel === 2 ? 0.55 : eduLevel === 0 ? -0.35 : 0;
    const corruptionDrag = Math.max(0, w.corruption[i] - 40) * 0.012;

    const energyNorm = w.energyBalance[i] / 100;
    const energyGrowthImpact = energyNorm * w.globalEnergyCycle * 1.2 + clamp(exportGain * 16, -2.5, 3.2);
    const inflDrag = Math.max(0, w.inflation[i] - 5) * 0.09;
    const debtDrag = Math.max(0, w.debtToGdp[i] - 115) * 0.02;
    const stabDrag = Math.max(0, 50 - w.stability[i]) * 0.05;
    const warDrag = w.warExposure[i] * 2.2 + w.warDamage[i] * 22;
    const sanctionDrag = sanctionWeight * 0.95;
    const cyberMod = getCyberEconomicModifiers(w, i);

    const traitGrowthBoost =
      leader.gdpGrowthPct +
      leader.investmentBonus * 4.5 +
      leader.researchBonus * 3.0 +
      leader.tradeIncomeBonus * 3.0 +
      leader.adminEfficiency * 2.2;

    const targetGrowth =
      w.baseGrowthPct[i] +
      traitGrowthBoost +
      infraBoost +
      eduGrowthBoost +
      cycleMod.growthDelta +
      w.stimulus[i] * 0.5 +
      energyGrowthImpact -
      taxDrag -
      repayDrag -
      corruptionDrag -
      inflDrag -
      debtDrag -
      stabDrag -
      warDrag -
      sanctionDrag -
      cyberMod.growthDrag -
      Math.max(0, cpiShock) * 3.2 +
      nextGaussian(w.rng) * 0.4;

    const annualizedGrowth = clamp(w.gdpTrendPct[i] + (targetGrowth - w.gdpTrendPct[i]) * 0.15, -14, 12);
    w.gdpTrendPct[i] = annualizedGrowth;

    const nextGdp = w.gdpBillions[i] * (1 + annualizedGrowth / 5200);
    w.gdpBillions[i] = clamp(nextGdp, 0.2, 250_000);

    // 4. Inflation dynamics (deficit + infrastructure overheating + energy/import shock + economic cycle + war)
    const prevInfl = w.inflation[i];
    w.inflationAnchor[i] += (2.6 - w.inflationAnchor[i]) * 0.0065;
    const deficitPressure = Math.max(0, -w.budgetBalance[i] - 3.5) * 0.42;
    const infraHeat = Math.max(0, w.infraInvestment[i] - 3) * 0.45;
    const energyInfl = Math.max(0, -energyNorm) * Math.max(0, w.globalEnergyCycle) * 2.4;
    const inflTarget =
      w.inflationAnchor[i] +
      cycleMod.inflationDelta +
      energyInfl +
      clamp(cpiShock * 9.5, -2.5, 5.5) +
      deficitPressure * (1 - clamp(leader.adminEfficiency, 0, 0.25)) +
      infraHeat +
      w.warExposure[i] * 3.0 +
      sanctionWeight * 1.4 +
      cyberMod.inflationPush -
      w.debtRepayment[i] * 0.15;

    w.inflation[i] = clamp(
      prevInfl + (inflTarget - prevInfl) * 0.09 + nextGaussian(w.rng) * 0.16,
      -2,
      120,
    );
    w.inflationTrend[i] = w.inflation[i] - prevInfl;

    // 5. Budget & Debt-to-GDP dynamics
    const fiscal = computeBudgetAndCashflowCore(w, i, leader, cycleMod, sanctionWeight, cyberMod);
    w.budgetBalance[i] = fiscal.budgetBalance;
    w.monthlyIncome[i] = fiscal.cashflow.income;
    w.monthlyExpenses[i] = fiscal.cashflow.expenses;
    w.monthlyNet[i] = fiscal.cashflow.net;
    const prevDebt = w.debtToGdp[i];
    const nominalGrowth = annualizedGrowth + Math.min(w.inflation[i], 15) * 0.6;
    const effectiveRepay = w.debtRepayment[i] * (w.budgetBalance[i] > -2 ? 1.0 : 0.45);
    const annualDebtDelta =
      -w.budgetBalance[i] - effectiveRepay - (prevDebt * nominalGrowth) / 100;
    w.debtToGdp[i] = clamp(prevDebt + annualDebtDelta / 52 + nextGaussian(w.rng) * 0.06, 0, 300);
    w.debtTrend[i] = w.debtToGdp[i] - prevDebt;

    // High sovereign debt erodes domestic stability; credit refusal blocks further deficit stimulus
    const debtStabDrag = sovereignDebtStabilityDrag(w.debtToGdp[i]);
    if (debtStabDrag > 0) {
      w.stability[i] = clamp(w.stability[i] - debtStabDrag, 0, 100);
    }
    if (isCreditRefused(w, i)) {
      w.stimulus[i] = 0;
    }

    w.stimulus[i] *= 0.96;
    w.warDamage[i] = clamp(w.warDamage[i] * 0.992, 0, 0.45);

    // 6. Structured CausalEvents on economic & corruption threshold crossings
    const fl = w.flags[i];
    const warCause = getCause(w, i, CAUSE_SLOT.war);
    const energyCause =
      w.energyBalance[i] < -15 && w.lastGlobalEnergyEventId > 0 ? w.lastGlobalEnergyEventId : null;
    const cycleCause = w.lastEconomicCycleEventId > 0 ? w.lastEconomicCycleEventId : null;

    if (!(fl & FLAG.highCorruption) && w.corruption[i] >= 60) {
      setFlag(w, i, FLAG.highCorruption, true);
      const skimPct = Math.round(corruptionTaxSkimRate(w.corruption[i]) * 100);
      const id = emitEvent(
        w,
        'corruption_drain',
        i,
        -1,
        [],
        skimPct,
        `استنزاف ${skimPct}% من إيرادات الضرائب ورفع كلفة المشاريع`,
      );
      setCause(w, i, CAUSE_SLOT.debt, id);
    } else if (fl & FLAG.highCorruption && w.corruption[i] <= 48) {
      setFlag(w, i, FLAG.highCorruption, false);
    }

    if (!(fl & FLAG.highInflation) && w.inflation[i] >= 12) {
      setFlag(w, i, FLAG.highInflation, true);
      const boomCause = w.economicCycle === 'BOOM' ? cycleCause : null;
      const id = emitEvent(
        w,
        'inflation_spike',
        i,
        -1,
        [energyCause, warCause, boomCause, ...priceCauses],
        w.inflation[i],
      );
      setCause(w, i, CAUSE_SLOT.inflation, id);
    } else if (fl & FLAG.highInflation && w.inflation[i] <= 7.5) {
      setFlag(w, i, FLAG.highInflation, false);
      const id = emitEvent(w, 'inflation_cooled', i, -1, [getCause(w, i, CAUSE_SLOT.inflation)], w.inflation[i]);
      setCause(w, i, CAUSE_SLOT.inflation, id);
    }

    if (!(fl & FLAG.debtStress) && w.debtToGdp[i] >= 120) {
      setFlag(w, i, FLAG.debtStress, true);
      const recCause = w.economicCycle === 'RECESSION' ? cycleCause : null;
      const id = emitEvent(
        w,
        'debt_stress',
        i,
        -1,
        [getCause(w, i, CAUSE_SLOT.gdp), getCause(w, i, CAUSE_SLOT.debt), warCause, recCause],
        w.debtToGdp[i],
      );
      setCause(w, i, CAUSE_SLOT.debt, id);
    } else if (fl & FLAG.debtStress && w.debtToGdp[i] <= 105) {
      setFlag(w, i, FLAG.debtStress, false);
    }

    if (!(fl & FLAG.contraction) && w.gdpTrendPct[i] <= -0.5) {
      setFlag(w, i, FLAG.contraction, true);
      const downturnCause =
        w.economicCycle === 'RECESSION' || w.economicCycle === 'SLOWDOWN' ? cycleCause : null;
      const id = emitEvent(
        w,
        'gdp_contraction',
        i,
        -1,
        [
          warCause,
          downturnCause,
          getCause(w, i, CAUSE_SLOT.inflation),
          getCause(w, i, CAUSE_SLOT.debt),
          energyCause,
          ...priceCauses,
        ],
        w.gdpTrendPct[i],
      );
      setCause(w, i, CAUSE_SLOT.gdp, id);
    } else if (fl & FLAG.contraction && w.gdpTrendPct[i] >= 0.6) {
      setFlag(w, i, FLAG.contraction, false);
    }

    if (!(fl & FLAG.expansion) && w.gdpTrendPct[i] >= 5.2) {
      setFlag(w, i, FLAG.expansion, true);
      const boomCause = w.economicCycle === 'BOOM' ? cycleCause : null;
      const id = emitEvent(
        w,
        'gdp_expansion',
        i,
        -1,
        [getCause(w, i, CAUSE_SLOT.focus), boomCause],
        w.gdpTrendPct[i],
      );
      setCause(w, i, CAUSE_SLOT.gdp, id);
    } else if (fl & FLAG.expansion && w.gdpTrendPct[i] <= 3.6) {
      setFlag(w, i, FLAG.expansion, false);
    }
  }
}
