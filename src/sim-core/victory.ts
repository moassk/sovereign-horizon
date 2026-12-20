/**
 * Pure Headless Victory & Loss Engine + Tier-1 AI Victory Race (Milestone M2.5-A).
 *
 * 3 Victory Paths (tracked for both Player & all Tier-1 AI competitors):
 *  1) القطب الاقتصادي (Economic Hegemon):
 *     High target GDP share (scaled by starting tier) OR (Top-3 global GDP & >= 1.45x GDP),
 *     AND Debt/GDP <= 60%, AND Stability >= 70.
 *  2) زعيم التكتل والنفوذ (Bloc & Influence Leader):
 *     Lead/belong to the strongest military alliance (>= 2 allies)
 *     AND high relations (>= 75) with at least 5 key nations (or initialHighRel + 2 for Day-0 superpowers)
 *     AND Stability >= 60.
 *  3) السيادة العسكرية والتقنية (Military & Tech Supremacy):
 *     Defense Industry L3 + Custom National Tank designed during campaign
 *     AND (won a major war OR Top-3 global military power with strong deterrence).
 *
 * 2 Loss Conditions (plus AI Victory Race defeat):
 *  1) الانهيار الداخلي (Internal Collapse): Stability < 10 for 6 consecutive months (180 days).
 *  2) السقوط العسكري (Military Collapse): Player loses a major war / capital falls.
 *  3) سباق الذكاء الاصطناعي (AI Victory): A Tier-1 AI competitor reaches 100% on any path first.
 */
import { COUNTRIES } from '../data/countries';
import { emitEvent, getCause } from './causality';
import {
  CAUSE_SLOT,
  type AiRivalProgress,
  type DefeatReason,
  type VictoryPath,
  type VictoryStatus,
  type WorldState,
} from './types';
import { clamp, countAlliances, militaryPower } from './util';

export const INTERNAL_COLLAPSE_DAYS = 180;

export const VICTORY_PATH_LABELS_AR: Record<Exclude<VictoryPath, 'none'>, string> = {
  economic: 'القطب الاقتصادي',
  bloc: 'زعيم التكتل والنفوذ',
  military: 'السيادة العسكرية والتقنية',
};

export const DEFEAT_REASON_LABELS_AR: Record<Exclude<DefeatReason, 'none'>, string> = {
  internal_collapse: 'الانهيار الداخلي',
  military_collapse: 'السقوط العسكري',
  ai_victory: 'تفوق منافس دولي في سباق السيادة',
};

export function createEmptyVictoryStatus(): VictoryStatus {
  return {
    achieved: false,
    outcome: 'ongoing',
    path: 'none',
    defeatReason: 'none',
    winnerCountryIndex: -1,
    economicPct: 0,
    blocPct: 0,
    militaryPct: 0,
    regionalPct: 0,
    gdpRank: 1,
    gdpSharePct: 0,
    targetGdpSharePct: 6,
    gdpMultiple: 1,
    milRank: 1,
    regionalMilRank: 1,
    allianceCount: 0,
    inStrongestAlliance: false,
    highRelKeyNations: 0,
    targetKeyNations: 5,
    hasCustomTank: false,
    warsWon: 0,
    completedFocusCount: 0,
    lowStabilityDays: 0,
    topAiRival: null,
  };
}

interface GlobalContext {
  worldGdp: number;
  milPowers: Float64Array;
  allianceNetworkPowers: Float64Array;
  maxAlliancePower: number;
}

function buildGlobalContext(w: WorldState): GlobalContext {
  const n = w.n;
  let worldGdp = 0;
  const milPowers = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    worldGdp += w.gdpBillions[i];
    milPowers[i] = militaryPower(w, i);
  }
  const allianceNetworkPowers = new Float64Array(n);
  let maxAlliancePower = 0;
  for (let i = 0; i < n; i++) {
    let allies = 0;
    let sum = milPowers[i];
    const row = i * n;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const inSameDefenseBloc = w.blocs.some(
        (b) => b.kind === 'defense' && b.collectiveDefense && b.members.includes(i) && b.members.includes(j),
      );
      if (w.alliances[row + j] === 1 || inSameDefenseBloc) {
        allies++;
        sum += milPowers[j];
      }
    }
    if (allies > 0) {
      allianceNetworkPowers[i] = sum;
      if (sum > maxAlliancePower) maxAlliancePower = sum;
    }
  }
  return { worldGdp: Math.max(1, worldGdp), milPowers, allianceNetworkPowers, maxAlliancePower };
}

export interface CountryVictoryEval {
  achievedPath: VictoryPath;
  economicPct: number;
  blocPct: number;
  militaryPct: number;
  gdpRank: number;
  gdpSharePct: number;
  targetGdpSharePct: number;
  gdpMultiple: number;
  milRank: number;
  regionalMilRank: number;
  allianceCount: number;
  inStrongestAlliance: boolean;
  highRelKeyNations: number;
  targetKeyNations: number;
  hasCustomTank: boolean;
  warsWon: number;
  completedFocusCount: number;
}

export function evaluateCountryVictory(
  w: WorldState,
  c: number,
  ctx?: GlobalContext,
): CountryVictoryEval {
  const g = ctx ?? buildGlobalContext(w);
  const n = w.n;

  const gdp = w.gdpBillions[c];
  let gdpRank = 1;
  const myMil = g.milPowers[c];
  let milRank = 1;
  let regionalMilRank = 1;
  const region = COUNTRIES[c].geoRegion;

  for (let i = 0; i < n; i++) {
    if (i === c) continue;
    if (w.gdpBillions[i] > gdp) gdpRank++;
    if (g.milPowers[i] > myMil) {
      milRank++;
      if (COUNTRIES[i].geoRegion === region) regionalMilRank++;
    }
  }

  const gdpMultiple = gdp / Math.max(0.1, w.initialGdp[c]);
  const gdpShare = gdp / g.worldGdp;
  const initialShare = w.initialGdp[c] / Math.max(1, w.market.worldGdp0);
  const tier = w.aiTier[c];
  const targetShare = clamp(
    tier === 1
      ? Math.max(0.06, initialShare * 1.28)
      : tier === 2
        ? Math.max(0.025, initialShare * 1.45)
        : Math.max(0.012, initialShare * 1.6),
    0.012,
    0.42,
  );

  // --- Path 1: Economic Hegemon (القطب الاقتصادي) ---
  const scaleByShare = clamp(gdpShare / targetShare, 0, 1);
  const scaleByTop3 = gdpRank <= 3 ? clamp((gdpMultiple - 1) / 0.45, 0.35, 1) : 0;
  const econScaleScore = Math.max(scaleByShare, scaleByTop3);
  const econScaleMet = gdpShare >= targetShare || (gdpRank <= 3 && gdpMultiple >= 1.45);
  const econDebtMet = w.debtToGdp[c] <= 60;
  const econStabMet = w.stability[c] >= 70;
  const econDebtScore = econDebtMet ? 1 : clamp(1 - (w.debtToGdp[c] - 60) / 70, 0, 1);
  const econStabScore = clamp(w.stability[c] / 70, 0, 1);
  const econDone = econScaleMet && econDebtMet && econStabMet;
  const rawEconPct = Math.round((econScaleScore * 0.5 + econDebtScore * 0.25 + econStabScore * 0.25) * 100);
  const economicPct = econDone ? 100 : Math.min(99, rawEconPct);

  // --- Path 2: Bloc & Influence Leader (زعيم التكتل والنفوذ) ---
  const allianceCount = countAlliances(w, c);
  const netPower = g.allianceNetworkPowers[c];
  const inStrongestAlliance =
    allianceCount >= 1 && g.maxAlliancePower > 0 && netPower >= g.maxAlliancePower * 0.999;

  let highRelKeyNations = 0;
  let totalInfluenceScore = 0;
  const row = c * n;
  for (let o = 0; o < n; o++) {
    if (o !== c && w.aiTier[o] <= 2) {
      const inf = w.influence[row + o];
      totalInfluenceScore += inf;
      if (w.relations[row + o] >= 75 || inf >= 35 || (w.relations[row + o] >= 55 && inf >= 20)) {
        highRelKeyNations++;
      }
    }
  }
  const targetKeyNations = Math.max(5, (w.initialHighRelCount[c] ?? 0) + (tier === 1 ? 5 : 2));
  const blocAllianceScore =
    allianceCount < 1 || g.maxAlliancePower <= 0
      ? 0
      : clamp(netPower / g.maxAlliancePower, 0, 1) * (allianceCount >= 2 ? 1 : 0.7);
  const influenceLift = clamp(totalInfluenceScore / 220, 0, 0.25);
  const baseRelRatio = clamp(highRelKeyNations / targetKeyNations, 0, 1);
  const blocRelScore = clamp(baseRelRatio + influenceLift * (1 - baseRelRatio), 0, 1);
  const blocStabScore = clamp(w.stability[c] / 60, 0, 1);
  const blocDone =
    inStrongestAlliance && allianceCount >= 2 && highRelKeyNations >= targetKeyNations && w.stability[c] >= 60;
  const rawBlocPct = Math.round((blocAllianceScore * 0.45 + blocRelScore * 0.4 + blocStabScore * 0.15) * 100);
  const blocPct = blocDone ? 100 : Math.min(99, rawBlocPct);

  // --- Path 3: Military & Tech Supremacy (السيادة العسكرية والتقنية) ---
  const isL3 = w.industryLevel[c] >= 3;
  const hasCustomTank = w.customTank[c] !== null && w.customTankDesigned[c] === 1;
  const warsWon = w.warsWon[c];
  const completedFocusCount = w.completedFocuses[c].length;
  const top3Deterrence = milRank <= 3 && completedFocusCount >= 4 && w.stability[c] >= 65;
  const deterrenceMet = warsWon >= 1 || top3Deterrence;
  const indScore = clamp(w.industryLevel[c] / 3, 0, 1);
  const tankScore = hasCustomTank ? 1 : w.customTank[c] !== null ? 0.35 : 0;
  const milRankScore = milRank <= 3 ? 1 : clamp(1 - (milRank - 3) / 18, 0.05, 0.85);
  const focusFactor = clamp(completedFocusCount / 4, 0, 1);
  const detScore = deterrenceMet ? 1 : clamp(milRankScore * 0.6 + focusFactor * 0.4, 0, 0.9);
  const militaryDone = isL3 && hasCustomTank && deterrenceMet;
  const rawMilPct = Math.round((indScore * 0.35 + tankScore * 0.25 + detScore * 0.4) * 100);
  const militaryPct = militaryDone ? 100 : Math.min(99, rawMilPct);

  let achievedPath: VictoryPath = 'none';
  if (econDone) achievedPath = 'economic';
  else if (blocDone) achievedPath = 'bloc';
  else if (militaryDone) achievedPath = 'military';

  return {
    achievedPath,
    economicPct,
    blocPct,
    militaryPct,
    gdpRank,
    gdpSharePct: Math.round(gdpShare * 1000) / 10,
    targetGdpSharePct: Math.round(targetShare * 1000) / 10,
    gdpMultiple: Math.round(gdpMultiple * 100) / 100,
    milRank,
    regionalMilRank,
    allianceCount,
    inStrongestAlliance,
    highRelKeyNations,
    targetKeyNations,
    hasCustomTank,
    warsWon,
    completedFocusCount,
  };
}

export interface Tier1VictoryRaceSnapshot {
  firstWinnerIndex: number;
  firstWinnerPath: VictoryPath;
  achievedPaths: Record<Exclude<VictoryPath, 'none'>, boolean>;
  peakPct: Record<Exclude<VictoryPath, 'none'>, number>;
}

/** Pure read-only evaluation of all Tier-1 nations' victory progress for headless batch metrics. */
export function evaluateTier1VictoryRace(w: WorldState): Tier1VictoryRaceSnapshot {
  const ctx = buildGlobalContext(w);
  let firstWinnerIndex = -1;
  let firstWinnerPath: VictoryPath = 'none';
  const achievedPaths: Record<Exclude<VictoryPath, 'none'>, boolean> = {
    economic: false,
    bloc: false,
    military: false,
  };
  const peakPct: Record<Exclude<VictoryPath, 'none'>, number> = {
    economic: 0,
    bloc: 0,
    military: 0,
  };

  for (let i = 0; i < w.n; i++) {
    if (w.aiTier[i] !== 1) continue;
    const ev = evaluateCountryVictory(w, i, ctx);
    if (ev.economicPct > peakPct.economic) peakPct.economic = ev.economicPct;
    if (ev.blocPct > peakPct.bloc) peakPct.bloc = ev.blocPct;
    if (ev.militaryPct > peakPct.military) peakPct.military = ev.militaryPct;
    if (ev.economicPct >= 100) achievedPaths.economic = true;
    if (ev.blocPct >= 100) achievedPaths.bloc = true;
    if (ev.militaryPct >= 100) achievedPaths.military = true;
    if (ev.achievedPath !== 'none' && firstWinnerIndex < 0) {
      firstWinnerIndex = i;
      firstWinnerPath = ev.achievedPath;
    }
  }
  return { firstWinnerIndex, firstWinnerPath, achievedPaths, peakPct };
}

/** Daily tracker for Internal Collapse (stability < 10 for 180 consecutive days). */
export function dailyVictoryLossTick(w: WorldState): void {
  const p = w.player;
  if (p < 0 || p >= w.n) return;

  if (w.stability[p] < 10) {
    w.lowStabilityDays[p] = Math.min(60000, w.lowStabilityDays[p] + 1);
    if (w.lowStabilityDays[p] >= INTERNAL_COLLAPSE_DAYS && w.victory.outcome === 'ongoing') {
      w.victory = computeVictoryStatus(w);
    }
  } else {
    w.lowStabilityDays[p] = 0;
  }
}

export function computeVictoryStatus(w: WorldState): VictoryStatus {
  const p = w.player;
  if (p < 0 || p >= w.n) {
    return createEmptyVictoryStatus();
  }

  const ctx = buildGlobalContext(w);
  const pe = evaluateCountryVictory(w, p, ctx);

  // Track Tier-1 AI competitors for the Victory Race
  let topAiRival: AiRivalProgress | null = null;
  let aiWinnerIdx = -1;
  let aiWinnerPath: VictoryPath = 'none';

  for (let i = 0; i < w.n; i++) {
    if (i === p || w.aiTier[i] !== 1) continue;
    const ae = evaluateCountryVictory(w, i, ctx);
    let bestPath: Exclude<VictoryPath, 'none'> = 'economic';
    let bestPct = ae.economicPct;
    if (ae.blocPct > bestPct) {
      bestPct = ae.blocPct;
      bestPath = 'bloc';
    }
    if (ae.militaryPct > bestPct) {
      bestPct = ae.militaryPct;
      bestPath = 'military';
    }
    if (!topAiRival || bestPct > topAiRival.pct) {
      topAiRival = { countryIndex: i, path: bestPath, pct: bestPct };
    }
    if (ae.achievedPath !== 'none' && aiWinnerIdx < 0) {
      aiWinnerIdx = i;
      aiWinnerPath = ae.achievedPath;
    }
  }

  let outcome = w.victory.outcome;
  let achieved = w.victory.achieved;
  let path = w.victory.path;
  let defeatReason = w.victory.defeatReason;
  let winnerCountryIndex = w.victory.winnerCountryIndex;

  if (outcome === 'ongoing') {
    // 1. Check Player Loss Conditions first
    if (w.lowStabilityDays[p] >= INTERNAL_COLLAPSE_DAYS) {
      outcome = 'defeat';
      defeatReason = 'internal_collapse';
      winnerCountryIndex = -1;
      emitEvent(
        w,
        'campaign_defeat',
        p,
        -1,
        [getCause(w, p, CAUSE_SLOT.stability), getCause(w, p, CAUSE_SLOT.war)],
        w.lowStabilityDays[p],
        DEFEAT_REASON_LABELS_AR.internal_collapse,
      );
    } else if (w.playerMilitaryDefeat) {
      outcome = 'defeat';
      defeatReason = 'military_collapse';
      winnerCountryIndex = -1;
      emitEvent(
        w,
        'campaign_defeat',
        p,
        -1,
        [getCause(w, p, CAUSE_SLOT.war)],
        1,
        DEFEAT_REASON_LABELS_AR.military_collapse,
      );
    } else if (pe.achievedPath !== 'none') {
      // 2. Check Player Victory (3 paths)
      outcome = 'victory';
      achieved = true;
      path = pe.achievedPath;
      winnerCountryIndex = p;
      const winCauses =
        pe.achievedPath === 'economic'
          ? [getCause(w, p, CAUSE_SLOT.gdp), getCause(w, p, CAUSE_SLOT.focus)]
          : pe.achievedPath === 'bloc'
            ? [getCause(w, p, CAUSE_SLOT.diplomacy)]
            : [getCause(w, p, CAUSE_SLOT.war), getCause(w, p, CAUSE_SLOT.focus)];
      emitEvent(w, 'victory_achieved', p, -1, winCauses, 1, VICTORY_PATH_LABELS_AR[pe.achievedPath]);
    } else if (aiWinnerIdx >= 0 && aiWinnerPath !== 'none') {
      // 3. Check Tier-1 AI Victory Race
      outcome = 'defeat';
      defeatReason = 'ai_victory';
      path = aiWinnerPath;
      winnerCountryIndex = aiWinnerIdx;
      emitEvent(
        w,
        'campaign_defeat',
        p,
        aiWinnerIdx,
        [
          getCause(w, aiWinnerIdx, CAUSE_SLOT.gdp),
          getCause(w, aiWinnerIdx, CAUSE_SLOT.diplomacy),
          getCause(w, aiWinnerIdx, CAUSE_SLOT.focus),
        ],
        100,
        `${VICTORY_PATH_LABELS_AR[aiWinnerPath]} — سبقنا منافس دولي`,
      );
    }
  }

  return {
    achieved,
    outcome,
    path,
    defeatReason,
    winnerCountryIndex,
    economicPct: pe.economicPct,
    blocPct: pe.blocPct,
    militaryPct: pe.militaryPct,
    regionalPct: Math.max(pe.blocPct, pe.militaryPct),
    gdpRank: pe.gdpRank,
    gdpSharePct: pe.gdpSharePct,
    targetGdpSharePct: pe.targetGdpSharePct,
    gdpMultiple: pe.gdpMultiple,
    milRank: pe.milRank,
    regionalMilRank: pe.regionalMilRank,
    allianceCount: pe.allianceCount,
    inStrongestAlliance: pe.inStrongestAlliance,
    highRelKeyNations: pe.highRelKeyNations,
    targetKeyNations: pe.targetKeyNations,
    hasCustomTank: pe.hasCustomTank,
    warsWon: pe.warsWon,
    completedFocusCount: pe.completedFocusCount,
    lowStabilityDays: w.lowStabilityDays[p],
    topAiRival,
  };
}
