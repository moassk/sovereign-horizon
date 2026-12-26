/**
 * WEEKLY TICK — National economies with:
 *  - Interactive policy levers (Tax, Defense, Infrastructure, Debt Repayment)
 *  - Merged Domestic Finance: Administrative Corruption (0–100) + 3-Pillar Budget
 *    (Education & R&D, Security & Anti-Corruption, Social Welfare)
 *  - Global Economic Cycle modifiers (BOOM / STABLE / SLOWDOWN / RECESSION)
 *
 * Pure headless sim-core: ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { plantUpkeepB } from './plants';
import { occupationGrowthDrag, occupationIncomeMul } from './palestineState';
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
  type ForceUpkeep,
  type MonthlyCashflowBreakdown,
  type PoliticalPowerBreakdown,
  type WorldState,
} from './types';
import { contractFlows } from './strategicResources';
import { moneyInterestPoints, moneyLevel } from './moneyTrouble';
import { forceUpkeep } from './upkeep';
import { clamp, leaderBonuses, militaryPower, sanctionsWeightOn, treasuryFloor } from './util';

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

/** Income per person, in USD thousands, between which lenders begin and finish trusting a nation as a rich one. */
const TRUSTED_INCOME_K = [12, 24] as const;
/** A rich nation carries its debt as if it were this share of it: it borrows at home and cheaply. */
const TRUSTED_DEBT_SHARE = 0.6;

/** How heavy a debt of `debtPct` feels for this nation: less than its size for a rich one. */
export function debtBurden(w: WorldState, c: number, debtPct = w.debtToGdp[c]): number {
  const incomeK = w.gdpBillions[c] / Math.max(0.05, w.populationM[c]);
  const trust = clamp((incomeK - TRUSTED_INCOME_K[0]) / (TRUSTED_INCOME_K[1] - TRUSTED_INCOME_K[0]), 0, 1);
  return debtPct * (1 - (1 - TRUSTED_DEBT_SHARE) * trust);
}

/** The debt, in percent of GDP, at which markets stop lending to this nation. */
export const creditLimitPct = (w: WorldState, c: number): number =>
  Math.min(290, Math.round((CREDIT_REFUSAL_DEBT_THRESHOLD * 100) / Math.max(1, debtBurden(w, c, 100))));

/** Weekly domestic stability erosion caused by sovereign debt stress (0 when debt <= 100%). */
export function sovereignDebtStabilityDrag(debtToGdp: number): number {
  if (debtToGdp <= DEBT_STRESS_THRESHOLD) return 0;
  const stressExcess = debtToGdp - DEBT_STRESS_THRESHOLD;
  const crisisExcess = Math.max(0, debtToGdp - 150);
  return clamp(stressExcess * 0.006 + crisisExcess * 0.014, 0, 1.6);
}

/** True when sovereign debt exceeds the credit-market refusal threshold. */
export function isCreditRefused(w: WorldState, c: number): boolean {
  return w.debtToGdp[c] >= creditLimitPct(w, c);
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
  const rate = sovereignInterestRate(debtBurden(w, c), w.inflation[c]) + moneyInterestPoints(w, c);
  return (w.debtToGdp[c] * rate) / 100;
}

/** How far the oil price moves the budget, up or down. Less dependence on oil softens both. */
function oilPriceSwing(w: WorldState, c: number): number {
  const swing = clamp((w.oilPrice - BASELINE_OIL_PRICE_2000) / BASELINE_OIL_PRICE_2000, -0.45, 1.5);
  return swing * Math.max(0, 1 + treeValue(w, c, 'oilDependence') / 100);
}

const bookkeeping = (w: WorldState, c: number) =>
  computeBudgetAndCashflowCore(
    w, c, leaderBonuses(w, c), getEconomicCycleModifiers(w.economicCycle), sanctionsWeightOn(w, c), getCyberEconomicModifiers(w, c),
  );

/** Primary + interest fiscal balance as % of GDP (positive = surplus, negative = deficit). */
export function computeBudget(w: WorldState, c: number): number {
  return bookkeeping(w, c).budgetBalance;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Cash is kept to ten thousand dollars: in the smallest nations a whole month is less than ten million. */
const cash = (v: number) => Math.round(v * 1e5) / 1e5;

/**
 * Monthly (30-day) cashflow at today's settings, in USD Billions, with resource contracts and the
 * upkeep of an army larger than its budget.
 */
export function computeCashflow(w: WorldState, c: number): MonthlyCashflowBreakdown {
  return bookkeeping(w, c).cashflow;
}

/** What the forces cost and who pays: the military budget first, the treasury for the rest. */
export function computeForceUpkeep(w: WorldState, c: number): ForceUpkeep {
  const { extraB, budgetB } = bookkeeping(w, c);
  return { ...forceUpkeep(w, c), budgetB: r2(budgetB), extraB: r2(extraB) };
}

export function syncCashflow(w: WorldState, c: number): MonthlyCashflowBreakdown {
  const cf = computeCashflow(w, c);
  w.monthlyIncome[c] = cf.income;
  w.monthlyExpenses[c] = cf.expenses;
  w.monthlyNet[c] = cf.net;
  return cf;
}

/** The part of a month's balance settled here: mercenaries and resource contracts have their own day. */
function nationalNet(w: WorldState, c: number, cf: MonthlyCashflowBreakdown): number {
  return cf.net + getMercenaryMonthlyUpkeepB(w, c) - (cf.contractsNet ?? 0);
}

/** Adds today to the player's month, so that a tax raised for one day brings one day of it. */
export function dailyCashAccrualTick(w: WorldState): void {
  const p = w.player;
  if (p < 0) return;
  if (w.cashAccrual.country !== p) w.cashAccrual = { country: p, days: 0, netB: 0 };
  w.cashAccrual.days++;
  w.cashAccrual.netB += nationalNet(w, p, computeCashflow(w, p)) / 30;
}

/** Deterministic 30-day treasury settlement across all nations. */
export function settleMonthlyTreasuryTick(w: WorldState): void {
  for (let i = 0; i < w.n; i++) {
    let net = nationalNet(w, i, syncCashflow(w, i));
    const { country, days, netB } = w.cashAccrual;
    if (i === country && i === w.player && days > 0) {
      net = (netB * 30) / days;
      w.cashAccrual = { country, days: 0, netB: 0 };
    }
    const before = w.treasury[i];
    const after = clamp(before + net, treasuryFloor(w, i), 100_000);
    const newShortfall = Math.max(0, Math.min(-net, -after));
    // Bonds, or arrears once nobody lends, cover the month. A deep overdraft is left to the government.
    if (newShortfall > 0 && (isCreditRefused(w, i) || moneyLevel(w, i) < 2)) {
      w.debtToGdp[i] = clamp(w.debtToGdp[i] + (newShortfall / Math.max(0.1, w.gdpBillions[i])) * 100, 0, 300);
      w.treasury[i] = cash(Math.min(before, 0));
      continue;
    }
    w.treasury[i] = cash(after);
  }
}

/**
 * Why an order of this price cannot be paid for: the treasury does not cover it and markets
 * will not lend. Every paid order checks this before delivering anything; null means payable.
 */
export function creditBlockReason(w: WorldState, c: number, costBillions: number): string | null {
  if (Math.max(0, w.treasury[c]) >= costBillions || !isCreditRefused(w, c)) return null;
  return `الخزينة لا تكفي (المطلوب ${r2(costBillions)} مليار $) والأسواق ترفض الإقراض لأن الدين بلغ ${Math.round(w.debtToGdp[c])}% (الحد ${creditLimitPct(w, c)}%).`;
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
        messageAr: `رفضت الأسواق الائتمانية الإقراض لأن الدين السيادي بلغ ${Math.round(w.debtToGdp[c])}% (الحد الأقصى ${creditLimitPct(w, c)}%).`,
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
export function computePoliticalPowerBreakdown(w: WorldState, c: number, mil = militaryPower(w, c)): PoliticalPowerBreakdown {
  const economy = r2(
    clamp(
      0.35 +
        Math.log10(Math.max(10, w.gdpBillions[c])) * 0.22 +
        clamp((w.stability[c] - 50) * 0.008, -0.3, 0.35),
      0.15,
      1.65,
    ),
  );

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
): { budgetBalance: number; cashflow: MonthlyCashflowBreakdown; budgetB: number; extraB: number } {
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
  const revenue =
    (taxRev + energyRev + tradeRev) * (1 - 0.45 * w.warDamage[c] - sanctionHit) * conscription.incomeMul * occupationIncomeMul(w, c);

  const airLinkDiscount = getDefenseBlocAirUpkeepDiscount(w, c) * 0.35;
  const totalDefDiscount = clamp(leader.defenseEfficiency + leader.armyUpkeepDiscount + airLinkDiscount, -0.2, 0.4);
  const effMilSpend = w.milSpendPct[c] * (1 - totalDefDiscount);
  const effBaseSpend = w.baseSpending[c] * (1 - clamp(leader.adminEfficiency * 0.5, 0, 0.2));
  const effInfraSpend = w.infraInvestment[c] * infraMul;
  const pillarDelta = pillarBudgetCostDelta(w, c);
  const detUpkeep = w.deterrenceDoctrine ? getDeterrenceCombatModifiers(w, c).fiscalUpkeepPct : 0;
  const interest = interestCost(w, c);
  const monthlyGdpScale = w.gdpBillions[c] / 1200;

  const budgetB = (effMilSpend + detUpkeep) * monthlyGdpScale;
  const extraB = Math.max(0, forceUpkeep(w, c).totalB - budgetB);

  const plantsB = plantUpkeepB(w, c);

  const spending =
    effBaseSpend +
    plantsB / monthlyGdpScale +
    effMilSpend +
    extraB / monthlyGdpScale +
    effInfraSpend +
    pillarDelta +
    cyber.budgetDrag +
    detUpkeep +
    w.stimulus[c] +
    w.warExposure[c] * 1.6 +
    interest;

  const revenuePct = Math.max(0, revenue);
  const milPct = Math.max(0, effMilSpend + detUpkeep + w.warExposure[c] * 1.6);
  const investPct = Math.max(0, effInfraSpend + w.debtRepayment[c]);
  const domesticPct = Math.max(0, effBaseSpend + pillarDelta + cyber.budgetDrag + w.stimulus[c] + interest);

  const mercUpkeep = getMercenaryMonthlyUpkeepB(w, c);
  const contracts = contractFlows(w, c);
  const income = cash(revenuePct * monthlyGdpScale + contracts.salesB);
  const military = cash(milPct * monthlyGdpScale + mercUpkeep + extraB);
  const investments = cash(investPct * monthlyGdpScale);
  const domestic = cash(domesticPct * monthlyGdpScale + contracts.purchasesB + plantsB);
  const expenses = cash(military + investments + domestic);
  const net = cash(income - expenses);

  return {
    budgetBalance: revenue - spending,
    cashflow: {
      income, expenses, military, investments, domestic, net,
      contractsNet: r2(contracts.salesB - contracts.purchasesB),
      upkeepExtra: r2(extraB),
      powerPlants: Math.round(plantsB * 1000) / 1000,
    },
    budgetB,
    extraB,
  };
}

/** `milPowers` saves the work when the caller has just counted them. */
export function refreshDailyPoliticalPowerGain(w: WorldState, milPowers?: Float64Array): void {
  for (let i = 0; i < w.n; i++) {
    w.dailyPoliticalPowerGain[i] = computePoliticalPowerBreakdown(w, i, milPowers?.[i]).total;
  }
}

export const MAX_POLITICAL_POWER = 2000;
/** Above this a government that saves instead of deciding gains less each day, down to nothing at the ceiling. */
export const EASY_POLITICAL_POWER = 1000;

/** 0..1: the part of the daily gain that is kept with this much already saved. */
export const savingShare = (saved: number): number =>
  Math.min(1, Math.max(0, (MAX_POLITICAL_POWER - saved) / (MAX_POLITICAL_POWER - EASY_POLITICAL_POWER)));

export function dailyPoliticalPowerTick(w: WorldState): void {
  for (let i = 0; i < w.n; i++) {
    const gain = w.dailyPoliticalPowerGain[i];
    w.politicalPower[i] = r2(clamp(w.politicalPower[i] + (gain > 0 ? gain * savingShare(w.politicalPower[i]) : gain), 0, MAX_POLITICAL_POWER));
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
      // The smallest states start with a modest reserve, not with years of income.
      w.treasury[i] = r2(clamp(w.gdpBillions[i] * 0.08, Math.min(1.5, w.gdpBillions[i] * 0.3), 500));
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
    const debtDrag = Math.max(0, debtBurden(w, i) - 115) * 0.02;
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
      occupationGrowthDrag(w, i) -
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
    // The balance itself goes to the treasury: what it lacks becomes debt at the monthly settlement,
    // and what is repaid here has left the treasury. Growth and prices wear the rest away.
    const annualDebtDelta = -w.debtRepayment[i] - (prevDebt * nominalGrowth) / 100;
    w.debtToGdp[i] = clamp(prevDebt + annualDebtDelta / 52 + nextGaussian(w.rng) * 0.06, 0, 300);
    w.debtTrend[i] = w.debtToGdp[i] - prevDebt;

    // High sovereign debt erodes domestic stability; credit refusal blocks further deficit stimulus
    const debtStabDrag = sovereignDebtStabilityDrag(debtBurden(w, i));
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
