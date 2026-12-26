/**
 * Pure Headless M1.5/M2 Multi-Rate Simulation Engine (Year 2000–2040).
 * - Daily tick: commands, focus progress, defense industry upgrades, active war combat.
 * - Weekly tick: 5-resource global market, policy-driven economy, defense industry production.
 * - Monthly tick: stability & war weariness, UNSC/Arms Leverage upkeep, 3-Tier AI, Victory tracking.
 */
import { dailyWorldWarTick } from './worldWar';
import { allMilitaryPowers } from './util';
import { treeEventsDailyTick } from './systems/treeEvents';
import { monthlyLeaseTick } from './leases';
import { monthlyPledgeTick } from './pledges';
import { dailyAiWarTick } from './ai/warAi';
import { runMonthlyAiTick } from './ai';
import { monthlyOldQuarrelsTick } from './ai/warSense';
import { monthlyNemesisTick } from './ai/nemesis';
import { weeklyAirTick } from './air';
import { monthlyBlocsTick, weeklyOilPriceSync } from './blocs';
import { isMonthBoundary, isWeekBoundary, totalCampaignDays } from './calendar';
import { dailyTheaterAndCombatTick } from './combat';
import { applyCommands } from './commands';
import { dailyConstructionTick } from './construction';
import { monthlyDeterrenceTick, weeklyDeterrenceTick } from './deterrence';
import { monthlyCrisesTick } from './crises';
import { monthlyOffersTick } from './offers';
import { dailyCasusBelliTick, monthlyDiplomacyWarTick } from './diplomacyWar';
import { dailyDivisionTrainingTick } from './divisions';
import {
  dailyPoliticalPowerTick,
  refreshDailyPoliticalPowerGain,
  dailyCashAccrualTick, settleMonthlyTreasuryTick,
  weeklyEconomyTick,
} from './economy';
import { weeklyEquipmentProductionTick } from './equipment';
import { weeklyRuinsTick } from './warRuins';
import { weeklyWarAttritionTick } from './warAttrition';
import { dailyDatedCrisesTick } from './datedCrises';
import { dailyPowerTick } from './power';
import { dailyFuelTick } from './fuel';
import { dailyImportTick } from './imports';
import { dailyIndustryTick } from './industry';
import { weeklyManpowerTick } from './manpower';
import {
  dailyMercenaryBankruptcyCheck,
  monthlyMercenaryDiplomacyTick,
  settleMonthlyMercenaryTick,
} from './mercenaries';
import { dailyNavalMoveTick, weeklyNavalTick } from './naval';
import { weeklyOccupationTick } from './occupation';
import {
  dailyPeaceConferenceTick,
  settleMonthlyWarReparationsTick,
} from './peaceConference';
import { dailyPulseTick, monthlyPulseTick } from './pulse';
import { dailyShadowWarTick, monthlyShadowWarTick } from './shadowWar';
import { monthlyStrategicResourcesTick, recomputeStrategicResources } from './strategicResources';
import { monthlyPalestineTick } from './palestine';
import { dailyIndependenceTick, monthlySubjectsTick } from './subjects';
import { dailyStabilityWarningTick } from './stabilityWarning';
import { monthlySuccessionTick } from './succession';
import { dailyResearchTick } from './research';
import { dailyMoneyWarningTick } from './moneyTrouble';
import { dailyGovDecisionsTick } from './govDecisions';
import { dailyFocusTick } from './systems/focus';
import { marketTick } from './systems/market';
import { militaryProductionTick } from './systems/military';
import { monthlyPoliticsTick } from './systems/politics';
import { dailyWarTick } from './systems/war';
import { monthlyTradeInfluenceTick } from './tradeInfluence';
import type { PlayerCommand, WorldState } from './types';
import { monthlyUnscTick } from './unsc';
import { computeVictoryStatus, dailyVictoryLossTick, monthlyVictoryHoldTick, sampleVictoryNumbers } from './victory';

export const CAMPAIGN_DAYS = totalCampaignDays();

export function isCampaignOver(w: WorldState): boolean {
  return w.day >= CAMPAIGN_DAYS;
}

export function enqueueCommand(w: WorldState, cmd: PlayerCommand): void {
  w.commands.push(cmd);
}

/** Applies queued commands immediately (useful when paused so UI policy/focus/diplomacy clicks respond right away). */
export function flushCommands(w: WorldState): void {
  applyCommands(w);
  refreshDailyPoliticalPowerGain(w);
  w.victory = computeVictoryStatus(w);
}

export function stepDay(w: WorldState): void {
  if (isCampaignOver(w)) return;

  applyCommands(w);
  w.dailyTicks++;
  treeEventsDailyTick(w, dailyFocusTick(w));
  dailyGovDecisionsTick(w);
  dailyResearchTick(w);
  dailyPoliticalPowerTick(w);
  dailyCasusBelliTick(w);
  dailyIndustryTick(w);
  dailyPowerTick(w);
  dailyConstructionTick(w);
  dailyNavalMoveTick(w);
  dailyDivisionTrainingTick(w);
  dailyImportTick(w);
  dailyAiWarTick(w);
  dailyTheaterAndCombatTick(w);
  dailyFuelTick(w);
  dailyShadowWarTick(w);
  dailyWarTick(w);
  dailyWorldWarTick(w);
  dailyDatedCrisesTick(w);
  dailyIndependenceTick(w);
  dailyPeaceConferenceTick(w);
  dailyMercenaryBankruptcyCheck(w);
  dailyVictoryLossTick(w);
  dailyStabilityWarningTick(w);
  dailyCashAccrualTick(w);
  dailyMoneyWarningTick(w);
  dailyPulseTick(w);

  if (isWeekBoundary(w.day)) {
    marketTick(w);
    weeklyOilPriceSync(w);
    recomputeStrategicResources(w);
    weeklyEconomyTick(w);
    weeklyManpowerTick(w);
    weeklyEquipmentProductionTick(w);
    weeklyWarAttritionTick(w);
    weeklyNavalTick(w);
    weeklyAirTick(w);
    weeklyOccupationTick(w);
    weeklyRuinsTick(w);
    militaryProductionTick(w);
    weeklyDeterrenceTick(w);
    // Both need the power of every nation on the same day.
    const milPowers = allMilitaryPowers(w);
    sampleVictoryNumbers(w, milPowers);
    refreshDailyPoliticalPowerGain(w, milPowers);
  }
  if ((w.day + 1) % 30 === 0) {
    settleMonthlyTreasuryTick(w);
    settleMonthlyWarReparationsTick(w);
    settleMonthlyMercenaryTick(w);
  }
  if (isMonthBoundary(w.day)) {
    monthlyPledgeTick(w);
    monthlyLeaseTick(w);
    monthlyStrategicResourcesTick(w);
    monthlyPoliticsTick(w);
    monthlyDiplomacyWarTick(w);
    monthlyOldQuarrelsTick(w);
    monthlyOffersTick(w);
    monthlyMercenaryDiplomacyTick(w);
    monthlyUnscTick(w);
    monthlyTradeInfluenceTick(w);
    monthlyBlocsTick(w);
    monthlyShadowWarTick(w);
    monthlyDeterrenceTick(w);
    monthlySuccessionTick(w);
    monthlyCrisesTick(w);
    monthlyPulseTick(w);
    monthlyNemesisTick(w);
    monthlySubjectsTick(w);
    monthlyPalestineTick(w);
    runMonthlyAiTick(w);
    const milPowers = allMilitaryPowers(w);
    refreshDailyPoliticalPowerGain(w, milPowers);
    monthlyVictoryHoldTick(w);
    w.victory = computeVictoryStatus(w, milPowers);
  }
  w.day++;
}

export function runDays(w: WorldState, days: number): void {
  for (let i = 0; i < days && !isCampaignOver(w); i++) {
    stepDay(w);
  }
}
