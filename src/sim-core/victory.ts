/**
 * Pure Headless Victory & Loss Engine + Tier-1 AI Victory Race (Milestone M2.5-A).
 *
 * 3 Victory Paths, as docs/ROADMAP_RULES.md states them (tracked for the Player & all Tier-1 AIs):
 *  1) economic — القطب الاقتصادي: a real jump over the 2000 share of world GDP, Debt/GDP < 60%,
 *     Stability >= 70.
 *  2) bloc — الزعامة الإقليمية: lead the strongest defensive alliance of the region, 5+ members and 3 more
 *     than in 2000.
 *  3) military — الأمن: hold the core sea chokepoints, rank in the top 3 armies, and never have lost
 *     the capital. A nation that had all that in 2000 has to grow on top of it.
 * All conditions of one path must hold for a year (two for a nation that met a path in 2000), and no
 * victory comes in the first five years. The numbers live in victoryRules.ts.
 *
 * One loss condition: الانهيار الداخلي (Internal Collapse), stability < 10 for 180 days in a row.
 * A military defeat makes the player a subject state (subjects.ts). A subject cannot win.
 *
 * AI Victory Race progress is tracked only as a development indicator and NEVER ends the player's campaign.
 */
import { COUNTRIES } from '../data/countries';
import { emitEvent, getCause } from './causality';
import { isCoastalCountry } from './construction';
import { overlordOf } from './subjects';
import { changeIraqRegime, coalitionWarIsOn } from './systems/iraq';
import { getNavalSupremacy, primarySeaZoneForCountry } from './naval';
import { enqueueNotice } from './pulse';
import {
  CAUSE_SLOT,
  SEA_ZONES,
  type AiRivalProgress,
  type DefeatReason,
  type SeaZoneId,
  type VictoryConditionView,
  type VictoryNumbers,
  type VictoryPath,
  type VictoryStart,
  type VictoryStatus,
  type WorldState,
} from './types';
import { clamp, countAlliances, allMilitaryPowers } from './util';
import { getCountryStrategicZones } from './theater';
import { VICTORY } from './victoryRules';

export const INTERNAL_COLLAPSE_DAYS = 180;
export const VICTORY_MIN_DAY = VICTORY.minDay;
/** Deprecated: read victoryRules.ts. */
export const ECONOMIC_SHARE_MULTIPLE = VICTORY.shareMultiple;
export const REGIONAL_ALLIANCE_SIZE = VICTORY.allianceSize;
export const CHOKEPOINT_SUPREMACY = VICTORY.chokepointSupremacy;

const CHOKEPOINTS: Record<string, readonly SeaZoneId[]> = {
  SAU: ['strait_of_hormuz', 'bab_el_mandeb'],
  IRN: ['strait_of_hormuz'],
  IRQ: ['strait_of_hormuz'],
  ARE: ['strait_of_hormuz'],
  OMN: ['strait_of_hormuz'],
  QAT: ['strait_of_hormuz'],
  BHR: ['strait_of_hormuz'],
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
    // A subject follows by force: it is no member of an alliance its overlord leads.
    if (j === c || overlordOf(w, j) !== null) continue;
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
  /** Deprecated: a military defeat makes the player a subject. Kept for old saves. */
  military_collapse: 'السقوط العسكري',
  /** Deprecated: no AI nation can end the campaign. Kept for old saves. */
  ai_victory: 'تقدم مؤشر التطور لدولة كبرى',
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

function buildGlobalContext(w: WorldState, milPowers: Float64Array = allMilitaryPowers(w)): GlobalContext {
  const n = w.n;
  let worldGdp = 0;
  for (let i = 0; i < n; i++) worldGdp += w.gdpBillions[i];
  const pacts = w.blocs.filter((b) => b.kind === 'defense' && b.collectiveDefense).map((b) => new Set(b.members));
  const allianceNetworkPowers = new Float64Array(n);
  let maxAlliancePower = 0;
  for (let i = 0; i < n; i++) {
    let allies = 0;
    let sum = milPowers[i];
    const row = i * n;
    const mine = pacts.filter((p) => p.has(i));
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      if (w.alliances[row + j] === 1 || mine.some((p) => p.has(j))) {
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

type WinPath = Exclude<VictoryPath, 'none'>;
const WIN_PATHS: readonly WinPath[] = ['economic', 'bloc', 'military'];

/** What the three paths measure, for one nation today. */
export function measureVictory(w: WorldState, c: number, ctx?: GlobalContext): VictoryNumbers {
  const g = ctx ?? buildGlobalContext(w);
  const region = COUNTRIES[c].geoRegion;
  const myMil = g.milPowers[c];
  const members = defenseNetwork(w, c);
  let armyRank = 1;
  let worldArmy = 0;
  let strongest = countAlliances(w, c) >= 1;
  let leads = strongest;
  for (let i = 0; i < w.n; i++) {
    worldArmy += g.milPowers[i];
    if (i === c) continue;
    if (g.milPowers[i] > myMil) armyRank++;
    if (members.includes(i)) {
      if (g.milPowers[i] > myMil) leads = false;
    } else if (COUNTRIES[i].geoRegion === region && g.allianceNetworkPowers[i] > g.allianceNetworkPowers[c]) {
      // Strongest: no alliance of a nation of this region, outside this one, is stronger.
      strongest = false;
    }
  }
  const holds = (z: SeaZoneId) => getNavalSupremacy(w, c, z) >= VICTORY.chokepointSupremacy;
  return {
    gdpShare: w.gdpBillions[c] / g.worldGdp,
    debt: w.debtToGdp[c],
    stability: w.stability[c],
    members: members.length,
    leads: Number(leads),
    strongest: Number(strongest),
    passages: coreChokepoints(w.ids[c], region).filter(holds).length,
    seaZones: SEA_ZONES.filter(holds).length,
    armyRank,
    armyPower: myMil,
    armyShare: myMil / Math.max(1, worldArmy),
    capitalKept: w.capitalLost[c] === 0 ? 1 : 0,
  };
}

const round = (v: number, digits: number) => Math.round(v * 10 ** digits) / 10 ** digits;

/** The conditions of each path for these numbers. The view and the monthly check read the same list. */
export function victoryConditions(w: WorldState, c: number, now: VictoryNumbers): Record<WinPath, VictoryConditionView[]> {
  const start = w.victoryStart[c];
  const atLeast = (labelAr: string, v: number, target: number, unit: VictoryConditionView['unit'], value2000: number | null = null) => ({
    labelAr, value2000, now: v, target, unit, met: v >= target,
  });
  const share = (labelAr: string, v: number, target: number, from: number): VictoryConditionView => ({
    labelAr, value2000: round(from * 100, 1), now: round(v * 100, 1), target: round(target * 100, 1), unit: 'pct', met: v >= target,
  });
  const passages = coreChokepoints(w.ids[c], COUNTRIES[c].geoRegion).length;
  const rankTarget = start.metAny ? Math.min(VICTORY.armyRank, start.armyRank) : VICTORY.armyRank;
  const armyRank = Math.round(now.armyRank);
  return {
    economic: [
      share('الحصة من الناتج العالمي', now.gdpShare, economicTarget(start), start.gdpShare),
      {
        labelAr: 'الدين من الناتج', value2000: null, now: Math.round(now.debt), target: VICTORY.maxDebtPct, unit: 'pct',
        met: now.debt < VICTORY.maxDebtPct,
      },
      { ...atLeast('الاستقرار', Math.round(now.stability), VICTORY.minStability, 'pct'), met: now.stability >= VICTORY.minStability },
    ],
    bloc: [
      atLeast('أعضاء التحالف', Math.round(now.members), membersTarget(start), 'count', start.members),
      atLeast('قيادة التحالف', Math.round(now.leads), 1, 'score'),
      atLeast('أقوى تحالف في المنطقة', Math.round(now.strongest), 1, 'score'),
    ],
    military: [
      atLeast('الممرات الأساسية', Math.round(now.passages), passages, 'count', start.passages),
      { labelAr: 'ترتيب الجيش', value2000: start.armyRank, now: armyRank, target: rankTarget, unit: 'rank', met: armyRank <= rankTarget },
      atLeast('العاصمة لم تسقط', now.capitalKept === 1 ? 1 : 0, 1, 'score'),
      ...(start.metAny
        ? [
            share('الحصة من قوة جيوش العالم', now.armyShare, start.armyShare * VICTORY.armyShareMultiple, start.armyShare),
            atLeast('المناطق البحرية تحت سيطرتك', Math.round(now.seaZones), start.seaZones + VICTORY.seaZonesMore, 'count', start.seaZones),
          ]
        : []),
    ],
  };
}

const economicTarget = (s: VictoryStart) =>
  Math.min(s.gdpShare * (s.metAny ? VICTORY.shareMultipleStrong : VICTORY.shareMultiple), s.gdpShare + VICTORY.sharePointsMore);
const membersTarget = (s: VictoryStart) => Math.max(VICTORY.allianceSize, s.members + VICTORY.allianceMembersMore);

/** Where every nation stands when the campaign starts: victory is measured against it. */
export function recordVictoryStart(w: WorldState): VictoryStart[] {
  const ctx = buildGlobalContext(w);
  return w.ids.map((id, c) => {
    const v = measureVictory(w, c, ctx);
    const metSecurity =
      v.passages === coreChokepoints(id, COUNTRIES[c].geoRegion).length && v.armyRank <= VICTORY.armyRank;
    const metRegion = v.members >= VICTORY.allianceSize && v.leads === 1 && v.strongest === 1;
    return {
      gdpShare: round(v.gdpShare, 6),
      members: v.members,
      armyRank: v.armyRank,
      armyPower: round(v.armyPower, 2),
      armyShare: round(v.armyShare, 6),
      passages: v.passages,
      seaZones: v.seaZones,
      metSecurity,
      metAny: metSecurity || metRegion,
    };
  });
}

export const holdDaysRequired = (w: WorldState, c: number): number =>
  w.victoryStart[c].metAny ? VICTORY.holdDaysStrong : VICTORY.holdDays;

/** Weekly: adds the player's numbers of today to the month. */
export function sampleVictoryNumbers(w: WorldState, milPowers?: Float64Array): void {
  if (w.player < 0) return;
  const now = measureVictory(w, w.player, buildGlobalContext(w, milPowers));
  const month = w.victoryHold.month;
  month.samples++;
  for (const k of Object.keys(now) as (keyof VictoryNumbers)[]) month.sum[k] = round((month.sum[k] ?? 0) + now[k], 6);
}

function holdNews(w: WorldState, path: WinPath, headlineAr: string, bodyAr: string, kind: 'stability_recovery' | 'stability_drop'): void {
  // In free play there is no clock to report.
  if (!w.victoryEnabled) return;
  const id = emitEvent(w, kind, w.player, -1, [getCause(w, w.player, CAUSE_SLOT.stability)], w.victoryHold.days[path], headlineAr);
  enqueueNotice(w, {
    key: `victory_hold_${path}_${w.day}`,
    category: 'geopolitics',
    headlineAr,
    subheadlineAr: `طريق ${VICTORY_PATH_LABELS_AR[path]}`,
    bodyAr,
    countryIndex: w.player,
    triggerEventId: id,
  });
}

/** Monthly: a path whose conditions held on average adds the month; a failed month starts over. */
export function monthlyVictoryHoldTick(w: WorldState): void {
  const p = w.player;
  if (p < 0 || w.victory.outcome !== 'ongoing') return;
  const hold = w.victoryHold;
  if (hold.month.samples === 0) sampleVictoryNumbers(w);
  const mean = Object.fromEntries(
    Object.entries(hold.month.sum).map(([k, v]) => [k, v / hold.month.samples]),
  ) as unknown as VictoryNumbers;
  const passed = Math.max(0, w.day - hold.month.fromDay);
  hold.month = { fromDay: w.day, samples: 0, sum: {} };

  const required = holdDaysRequired(w, p);
  const conditions = victoryConditions(w, p, mean);
  for (const path of WIN_PATHS) {
    const failed = conditions[path].filter((c) => !c.met);
    const before = hold.days[path];
    const name = VICTORY_PATH_LABELS_AR[path];
    if (failed.length > 0) {
      hold.days[path] = 0;
      if (before > 0) {
        const why = failed.map((c) => c.labelAr).join('، ');
        holdNews(w, path, `انقطع طريق النصر: ${name}`, `صمد الشرط ${before} يومًا ثم انكسر. السبب: ${why}. يبدأ العد من الصفر.`, 'stability_drop');
      }
      continue;
    }
    hold.days[path] = before + passed;
    if (before === 0) {
      holdNews(w, path, `بدأ العد نحو النصر: ${name}`, `تحققت كل الشروط. حافظ عليها ${required} يومًا متتاليًا.`, 'stability_recovery');
    } else if (before * 2 < required && hold.days[path] * 2 >= required) {
      holdNews(w, path, `نصف الطريق إلى النصر: ${name}`, `صمدت الشروط ${hold.days[path]} يومًا من ${required}.`, 'stability_recovery');
    }
  }
}

/**
 * Turns the victory conditions on or off in the middle of a campaign. Off is free play: a campaign
 * that was already won goes on. On again, a hold that was already complete starts over, so the
 * switch itself never ends the campaign.
 */
export function setVictoryConditions(w: WorldState, enabled: boolean): void {
  if (w.victoryEnabled === enabled) return;
  w.victoryEnabled = enabled;
  if (!enabled) {
    if (w.victory.outcome === 'victory') Object.assign(w.victory, { outcome: 'ongoing', achieved: false, path: 'none', winnerCountryIndex: -1 });
    return;
  }
  const required = holdDaysRequired(w, w.player);
  for (const path of WIN_PATHS) if (w.victoryHold.days[path] >= required) w.victoryHold.days[path] = 0;
}

/** The path the player has held long enough, if any. */
export function heldPath(w: WorldState): VictoryPath {
  // A campaign that used the developer mode never records a victory.
  if (w.player < 0 || w.devUsed || !w.victoryEnabled || w.day < VICTORY.minDay) return 'none';
  const required = holdDaysRequired(w, w.player);
  return WIN_PATHS.find((path) => w.victoryHold.days[path] >= required) ?? 'none';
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
  let regionalMilRank = 1;
  const region = COUNTRIES[c].geoRegion;
  for (let i = 0; i < n; i++) {
    if (i === c) continue;
    if (w.gdpBillions[i] > gdp) gdpRank++;
    if (g.milPowers[i] > g.milPowers[c] && COUNTRIES[i].geoRegion === region) regionalMilRank++;
  }

  const gdpMultiple = gdp / Math.max(0.1, w.initialGdp[c]);
  const tier = w.aiTier[c];
  const start = w.victoryStart[c];
  const now = measureVictory(w, c, g);
  const conditions = victoryConditions(w, c, now);
  const eligible = w.day >= VICTORY_MIN_DAY;
  const done = (path: WinPath) => eligible && conditions[path].every((x) => x.met);
  const gdpShare = now.gdpShare;
  const targetShare = economicTarget(start);

  // --- Path 1: economic ---
  const econDone = done('economic');
  const economicPct = score(
    econDone,
    clamp(gdpShare / targetShare, 0, 1) * 0.6 +
      (now.debt < VICTORY.maxDebtPct ? 0.2 : 0.2 * clamp(1 - (now.debt - VICTORY.maxDebtPct) / 70, 0, 1)) +
      0.2 * clamp(now.stability / VICTORY.minStability, 0, 1),
  );

  // --- Path 2: regional leadership ---
  const allianceCount = countAlliances(w, c);
  const leadsAlliance = now.leads === 1;
  const inStrongestAlliance = now.strongest === 1;
  const allianceMembers = now.members;
  const blocDone = done('bloc');
  // Influence only nudges the bar toward the goal; it is not one of the conditions.
  let influence = 0;
  for (let o = 0; o < n; o++) if (o !== c && w.aiTier[o] <= 2) influence += w.influence[c * n + o];
  const blocPct = score(
    blocDone,
    clamp(allianceMembers / membersTarget(start), 0, 1) * 0.45 +
      (leadsAlliance ? 0.2 : 0) +
      (inStrongestAlliance ? 0.2 : 0) +
      clamp(influence / 220, 0, 1) * 0.15,
  );

  // --- Path 3: security ---
  const chokepointsTotal = coreChokepoints(w.ids[c], region).length;
  const chokepointsHeld = now.passages;
  const milRank = now.armyRank;
  const capitalKept = now.capitalKept === 1;
  const militaryDone = done('military');
  const base =
    (chokepointsTotal ? chokepointsHeld / chokepointsTotal : 1) * 0.4 +
    (milRank <= 3 ? 0.4 : 0.4 * clamp(1 - (milRank - 3) / 18, 0.05, 0.85)) +
    (capitalKept ? 0.2 : 0);
  const growth =
    (clamp(now.armyShare / Math.max(1e-6, start.armyShare * VICTORY.armyShareMultiple), 0, 1) +
      clamp(now.seaZones / (start.seaZones + VICTORY.seaZonesMore), 0, 1)) /
    2;
  const militaryPct = score(militaryDone, start.metAny ? base * 0.6 + growth * 0.4 : base);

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
    chokepointsTotal,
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
  for (let c = 0; c < w.n; c++) {
    // The first zone of a nation is its capital, whatever its id says (IRQ_baghdad, SAU_riyadh).
    const capital = getCountryStrategicZones(c)[0]?.id;
    const holder = capital === undefined ? undefined : w.zoneControl[capital];
    if (holder !== undefined && holder !== c) w.capitalLost[c] = 1;
  }
  const p = w.player;
  if (p < 0 || p >= w.n) return;

  if (w.stability[p] < 10) {
    w.lowStabilityDays[p] = Math.min(60000, w.lowStabilityDays[p] + 1);
    // Under the coalition's attack it is the old regime of Iraq that falls, not the nation.
    if (w.lowStabilityDays[p] >= INTERNAL_COLLAPSE_DAYS && p === w.index['IRQ'] && coalitionWarIsOn(w)) changeIraqRegime(w);
    if (w.lowStabilityDays[p] >= INTERNAL_COLLAPSE_DAYS && w.victory.outcome === 'ongoing') {
      w.victory = computeVictoryStatus(w);
    }
  } else {
    w.lowStabilityDays[p] = 0;
  }
}

export function computeVictoryStatus(w: WorldState, milPowers?: Float64Array): VictoryStatus {
  const p = w.player;
  if (p < 0 || p >= w.n) {
    return createEmptyVictoryStatus();
  }

  const ctx = buildGlobalContext(w, milPowers);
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

  const won = heldPath(w);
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
    } else if (overlordOf(w, p) === null && won !== 'none') {
      // 2. A path held long enough wins
      outcome = 'victory';
      achieved = true;
      path = won;
      winnerCountryIndex = p;
      const winCauses =
        won === 'economic'
          ? [getCause(w, p, CAUSE_SLOT.gdp), getCause(w, p, CAUSE_SLOT.focus)]
          : won === 'bloc'
            ? [getCause(w, p, CAUSE_SLOT.diplomacy)]
            : [getCause(w, p, CAUSE_SLOT.war), getCause(w, p, CAUSE_SLOT.focus)];
      emitEvent(w, 'victory_achieved', p, -1, winCauses, 1, VICTORY_PATH_LABELS_AR[won]);
    }
    // P1.3: Tier-1 AI progress is tracked only as a development indicator and never ends the player's campaign.
  }

  // A path whose conditions are met still has to hold: only the finished one shows 100.
  const shown = (id: WinPath, value: number) => (path === id || won === id ? 100 : Math.min(99, value));
  const pct = {
    economic: shown('economic', pe.economicPct),
    bloc: shown('bloc', pe.blocPct),
    military: shown('military', pe.militaryPct),
  };

  return {
    achieved,
    outcome,
    path,
    defeatReason,
    winnerCountryIndex,
    economicPct: pct.economic,
    blocPct: pct.bloc,
    militaryPct: pct.military,
    regionalPct: Math.max(pct.bloc, pct.military),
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
