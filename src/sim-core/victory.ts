/**
 * Pure Headless Victory & Loss Engine + Tier-1 AI Victory Race (Milestone M2.5-A).
 *
 * 3 Victory Paths, as docs/ROADMAP_RULES.md states them (tracked for the Player & all Tier-1 AIs):
 *  1) economic — القطب الاقتصادي: world GDP share at least 1.5x the 2000 share, Debt/GDP < 60%,
 *     Stability >= 70.
 *  2) bloc — الزعامة الإقليمية: lead a defensive alliance of 5+ members that is the strongest in the region.
 *  3) military — الأمن: hold the core sea chokepoints, rank in the top 3 armies, and never have lost
 *     the capital.
 * No path counts in the first five years, so starting positions alone never win early.
 *
 * 2 Loss Conditions:
 *  1) الانهيار الداخلي (Internal Collapse): Stability < 10 for 6 consecutive months (180 days).
 *  2) السقوط العسكري (Military Collapse): Player loses the capital or >= 75% of player zones.
 *
 * AI Victory Race progress is tracked only as a development indicator and NEVER ends the player's campaign.
 */
import { COUNTRIES } from '../data/countries';
import { emitEvent, getCause } from './causality';
import { isCoastalCountry } from './construction';
import { getNavalSupremacy, primarySeaZoneForCountry } from './naval';
import {
  CAUSE_SLOT,
  type AiRivalProgress,
  type DefeatReason,
  type SeaZoneId,
  type VictoryPath,
  type VictoryStatus,
  type WorldState,
} from './types';
import { stabilityWarningTick } from './stabilityWarning';
import { getCountryStrategicZones, getStrategicZoneById } from './theater';
import { clamp, countAlliances, militaryPower } from './util';

export const INTERNAL_COLLAPSE_DAYS = 180;
export const VICTORY_MIN_DAY = 5 * 365;
export const ECONOMIC_SHARE_MULTIPLE = 1.5;
export const REGIONAL_ALLIANCE_SIZE = 5;
/** Naval supremacy over a chokepoint that counts as holding it. */
export const CHOKEPOINT_SUPREMACY = 0.6;

const CHOKEPOINTS: Record<string, readonly SeaZoneId[]> = {
  SAU: ['strait_of_hormuz', 'bab_el_mandeb'],
  IRN: ['strait_of_hormuz'],
  IRQ: ['strait_of_hormuz'],
  ARE: ['strait_of_hormuz'],
  OMN: ['strait_of_hormuz'],
  QAT: ['strait_of_hormuz'],
  KWT: ['strait_of_hormuz'],
  YEM: ['bab_el_mandeb'],
  DJI: ['bab_el_mandeb'],
  ERI: ['bab_el_mandeb'],
  EGY: ['red_sea', 'mediterranean'],
  TUR: ['black_sea', 'mediterranean'],
  USA: ['atlantic', 'pacific'],
  CHN: ['south_china_sea'],
};

/** The sea passages a nation's security rests on; a landlocked nation has none. */
export function coreChokepoints(countryId: string, geoRegion: string): readonly SeaZoneId[] {
  if (!isCoastalCountry(countryId)) return [];
  return CHOKEPOINTS[countryId] ?? [primarySeaZoneForCountry(countryId, geoRegion)];
}

/** A nation and everyone allied to it or sharing a defence bloc with it. */
function defenseNetwork(w: WorldState, c: number): number[] {
  const out = [c];
  for (let j = 0; j < w.n; j++) {
    if (j === c) continue;
    const bloc = w.blocs.some(
      (b) => b.kind === 'defense' && b.collectiveDefense && b.members.includes(c) && b.members.includes(j),
    );
    if (w.alliances[c * w.n + j] === 1 || bloc) out.push(j);
  }
  return out;
}

const score = (done: boolean, raw: number) => (done ? 100 : Math.min(99, Math.round(raw * 100)));

export const VICTORY_PATH_LABELS_AR: Record<Exclude<VictoryPath, 'none'>, string> = {
  economic: 'القطب الاقتصادي',
  bloc: 'الزعامة الإقليمية',
  military: 'الأمن والسيادة',
};

export const DEFEAT_REASON_LABELS_AR: Record<Exclude<DefeatReason, 'none'>, string> = {
  internal_collapse: 'الانهيار الداخلي',
  military_collapse: 'السقوط العسكري',
  ai_victory: 'تقدم دولة أخرى في مؤشر التطور',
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
    allianceMembers: 1,
    leadsAlliance: false,
    chokepointsHeld: 0,
    chokepointsTotal: 0,
    capitalKept: true,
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
  allianceMembers: number;
  leadsAlliance: boolean;
  chokepointsHeld: number;
  chokepointsTotal: number;
  capitalKept: boolean;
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
  const targetShare = initialShare * ECONOMIC_SHARE_MULTIPLE;

  const eligible = w.day >= VICTORY_MIN_DAY;

  // --- Path 1: economic ---
  const econShare = gdpShare >= targetShare;
  const econDebt = w.debtToGdp[c] < 60;
  const econStab = w.stability[c] >= 70;
  const econDone = eligible && econShare && econDebt && econStab;
  const economicPct = score(
    econDone,
    clamp(gdpShare / targetShare, 0, 1) * 0.6 +
      (econDebt ? 0.2 : 0.2 * clamp(1 - (w.debtToGdp[c] - 60) / 70, 0, 1)) +
      0.2 * clamp(w.stability[c] / 70, 0, 1),
  );

  // --- Path 2: regional leadership ---
  const members = defenseNetwork(w, c);
  const allianceCount = countAlliances(w, c);
  const netPower = g.allianceNetworkPowers[c];
  // Strongest: no alliance of a nation of this region, outside this one, is stronger.
  let inStrongestAlliance = allianceCount >= 1;
  let leadsAlliance = inStrongestAlliance;
  for (let i = 0; i < n; i++) {
    if (i === c) continue;
    if (members.includes(i)) {
      if (g.milPowers[i] > myMil) leadsAlliance = false;
    } else if (COUNTRIES[i].geoRegion === region && g.allianceNetworkPowers[i] > netPower) {
      inStrongestAlliance = false;
    }
  }
  const allianceMembers = members.length;
  const blocDone = eligible && leadsAlliance && inStrongestAlliance && allianceMembers >= REGIONAL_ALLIANCE_SIZE;
  // Influence only nudges the bar toward the goal; it is not one of the conditions.
  let influence = 0;
  for (let o = 0; o < n; o++) if (o !== c && w.aiTier[o] <= 2) influence += w.influence[c * n + o];
  const blocPct = score(
    blocDone,
    clamp(allianceMembers / REGIONAL_ALLIANCE_SIZE, 0, 1) * 0.45 +
      (leadsAlliance ? 0.2 : 0) +
      (inStrongestAlliance ? 0.2 : 0) +
      clamp(influence / 220, 0, 1) * 0.15,
  );

  // --- Path 3: security ---
  const chokepoints = coreChokepoints(w.ids[c], region);
  const chokepointsHeld = chokepoints.filter((z) => getNavalSupremacy(w, c, z) >= CHOKEPOINT_SUPREMACY).length;
  const capitalKept = w.capitalLost[c] === 0;
  const militaryDone = eligible && chokepointsHeld === chokepoints.length && milRank <= 3 && capitalKept;
  const militaryPct = score(
    militaryDone,
    (chokepoints.length ? chokepointsHeld / chokepoints.length : 1) * 0.4 +
      (milRank <= 3 ? 0.4 : 0.4 * clamp(1 - (milRank - 3) / 18, 0.05, 0.85)) +
      (capitalKept ? 0.2 : 0),
  );

  // Relations figures kept for the diplomacy summary.
  let highRelKeyNations = 0;
  const row = c * n;
  for (let o = 0; o < n; o++) {
    if (o !== c && w.aiTier[o] <= 2 && w.relations[row + o] >= 75) highRelKeyNations++;
  }
  const targetKeyNations = Math.max(5, (w.initialHighRelCount[c] ?? 0) + (tier === 1 ? 5 : 2));
  const hasCustomTank = w.customTank[c] !== null && w.customTankDesigned[c] === 1;
  const warsWon = w.warsWon[c];
  const completedFocusCount = w.completedFocuses[c].length;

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
    allianceMembers,
    leadsAlliance,
    chokepointsHeld,
    chokepointsTotal: chokepoints.length,
    capitalKept,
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
  // A capital that ever falls is remembered: the security path needs one never lost.
  for (const zoneId in w.zoneControl) {
    const nation = getStrategicZoneById(zoneId)?.countryIndex;
    if (nation === undefined || w.zoneControl[zoneId] === nation) continue;
    if (getCountryStrategicZones(nation)[0].id === zoneId) w.capitalLost[nation] = 1;
  }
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
  stabilityWarningTick(w);
}

export function computeVictoryStatus(w: WorldState): VictoryStatus {
  const p = w.player;
  if (p < 0 || p >= w.n) {
    return createEmptyVictoryStatus();
  }

  const ctx = buildGlobalContext(w);
  const pe = evaluateCountryVictory(w, p, ctx);

  // Track Tier-1 AI competitors as a development indicator (never ends the player's campaign)
  let topAiRival: AiRivalProgress | null = null;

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
    }
    // P1.3: Tier-1 AI progress is tracked only as a development indicator and never ends the player's campaign.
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
    allianceMembers: pe.allianceMembers,
    leadsAlliance: pe.leadsAlliance,
    chokepointsHeld: pe.chokepointsHeld,
    chokepointsTotal: pe.chokepointsTotal,
    capitalKept: pe.capitalKept,
    highRelKeyNations: pe.highRelKeyNations,
    targetKeyNations: pe.targetKeyNations,
    hasCustomTank: pe.hasCustomTank,
    warsWon: pe.warsWon,
    completedFocusCount: pe.completedFocusCount,
    lowStabilityDays: w.lowStabilityDays[p],
    topAiRival,
  };
}
