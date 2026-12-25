/**
 * Pure Headless Historical Leader Succession (Milestone M3-B):
 *  - Deterministically reads `contentPacks.ts` to advance head-of-state and active minister
 *    transitions across 2000–2026+ for the 9 content-pack nations.
 *  - Preserves all canonical Year-2000 `portraitId` mappings (`sau_fahd`, `irq_saddam`,
 *    `egy_mubarak`, `tur_ecevit`, etc.) and relies on SVG fallback safety for unmapped portraits
 *    with zero 404 requests.
 *
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { nationTree } from './systems/treeRules';
import { dayToDate } from './calendar';
import { emitEvent, setCause } from './causality';
import {
  getContentPackMinistersForYear,
  getNationContentPack,
  type Leader,
  type Minister,
  type TraitModifiers,
} from './contentPacks';
import {
  CAUSE_SLOT,
  type ActiveLeaderSummary,
  type ActiveMinisterSummary,
  type WorldState,
} from './types';
import { clamp } from './util';

/**
 * Maps content-pack portraitIds to existing optimized `.webp` filenames in
 * `public/assets/portraits/` so canonical Year-2000 leaders never lose their portraits.
 */
export const PORTRAIT_ID_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  sau_king_fahd: 'sau_fahd',
  irq_saddam_hussein: 'irq_saddam',
  egy_hosni_mubarak: 'egy_mubarak',
  tur_bulent_ecevit: 'tur_ecevit',
});

export function resolvePortraitId(portraitId: string): string {
  return PORTRAIT_ID_ALIASES[portraitId] ?? portraitId;
}

/**
 * Deterministic head-of-state resolution for a nation in a given calendar year (2000–2040).
 * Picks the active leader with the latest `startYear <= year` whose term covers `year`,
 * falling back cleanly to the latest prior leader if a post-2025/gap year occurs.
 */
export function resolveLeaderForYear(nationId: string, year: number): Leader | undefined {
  const pack = getNationContentPack(nationId);
  if (!pack || pack.leaders.length === 0) return undefined;

  const covering = pack.leaders.filter(
    (l) => year >= l.startYear && (l.endYear === null || year <= l.endYear),
  );
  if (covering.length > 0) {
    return covering.reduce((best, cur) => (cur.startYear >= best.startYear ? cur : best), covering[0]);
  }

  // Fallback for gap years (e.g., 2019 in IRQ or 2026+ in USA): pick latest leader who started <= year
  const prior = pack.leaders.filter((l) => l.startYear <= year);
  if (prior.length > 0) {
    return prior.reduce((best, cur) => (cur.startYear >= best.startYear ? cur : best), prior[0]);
  }
  return pack.leaders[0];
}

/**
 * Deterministic active ministers resolution for a nation in a given calendar year.
 */
export function resolveMinistersForYear(nationId: string, year: number): readonly Minister[] {
  const active = getContentPackMinistersForYear(nationId, year);
  if (active.length > 0) return active;
  const pack = getNationContentPack(nationId);
  if (!pack || pack.ministers.length === 0) return [];
  const prior = pack.ministers.filter((m) => m.startYear <= year);
  return prior.length > 0 ? prior.slice(-2) : pack.ministers.slice(0, 2);
}

/** Initialize Year-2000 `activeLeaderIds` for all countries. */
export function createInitialActiveLeaderIds(ids: readonly string[]): string[] {
  return ids.map((cid) => resolveLeaderForYear(cid, 2000)?.id ?? '');
}

export interface SuccessionLeadershipView {
  year: number;
  leader: ActiveLeaderSummary | null;
  ministers: ActiveMinisterSummary[];
}

export function getActiveLeadershipView(w: WorldState, c: number): SuccessionLeadershipView {
  const year = dayToDate(w.day).year;
  if (c < 0 || c >= w.n) return { year, leader: null, ministers: [] };

  const cid = w.ids[c];
  const pack = getNationContentPack(cid);
  if (!pack) return { year, leader: null, ministers: [] };

  const storedId = w.activeLeaderIds[c];
  const leaderObj =
    (storedId ? pack.leaders.find((l) => l.id === storedId) : undefined) ??
    resolveLeaderForYear(cid, year);

  const leader: ActiveLeaderSummary | null = leaderObj
    ? {
        id: leaderObj.id,
        nameAr: leaderObj.name,
        titleAr: leaderObj.title,
        portraitId: resolvePortraitId(leaderObj.portraitId),
        startYear: leaderObj.startYear,
        endYear: leaderObj.endYear,
        traitNamesAr: leaderObj.traits.map((t) => t.name),
      }
    : null;

  const ministers: ActiveMinisterSummary[] = resolveMinistersForYear(cid, year).map((m) => ({
    id: m.id,
    nameAr: m.name,
    roleAr: m.role,
    portraitId: resolvePortraitId(m.portraitId),
  }));

  return { year, leader, ministers };
}

/**
 * Bounded trait bonus deltas contributed by the current post-2000 successor leader
 * and active ministers from `contentPacks.ts` (merged into `leaderBonuses`).
 */
export interface SuccessionTraitDeltas {
  stabilityMonthly: number;
  gdpGrowthPct: number;
  diplomacyBonus: number;
  defenseEfficiency: number;
  domesticIndustryBonus: number;
  intelBonus: number;
  upkeepDiscount: number;
}

function accumulateTraitModifiers(acc: SuccessionTraitDeltas, mod: TraitModifiers, weight: number): void {
  if (mod.stability) acc.stabilityMonthly += mod.stability * 1.2 * weight;
  if (mod.investmentRate) acc.gdpGrowthPct += mod.investmentRate * 1.4 * weight;
  if (mod.diplomaticInfluence) acc.diplomacyBonus += mod.diplomaticInfluence * 0.45 * weight;
  if (mod.strategicDeterrence) acc.defenseEfficiency += mod.strategicDeterrence * 0.35 * weight;
  if (mod.techLocalization) acc.domesticIndustryBonus += mod.techLocalization * 0.4 * weight;
  if (mod.intelligenceEfficiency) acc.intelBonus += mod.intelligenceEfficiency * 0.35 * weight;
  if (mod.defenseBudgetCost) acc.upkeepDiscount -= mod.defenseBudgetCost * weight;
}

/** True once someone other than the year-2000 head of state leads the nation. */
export function hasNewHeadOfState(w: WorldState, c: number): boolean {
  const current = w.activeLeaderIds[c];
  return Boolean(current) && current !== resolveLeaderForYear(w.ids[c], 2000)?.id;
}

const knownDeltas = new Map<string, Readonly<SuccessionTraitDeltas>>();

/** The traits come from fixed data: they only change with the leader or the year, so each sum is made once. */
export function getSuccessionTraitDeltas(w: WorldState, c: number): Readonly<SuccessionTraitDeltas> {
  const year = dayToDate(w.day).year;
  const key = `${w.ids[c]}|${w.activeLeaderIds[c] ?? ''}|${year}`;
  let deltas = knownDeltas.get(key);
  if (!deltas) {
    deltas = sumTraitDeltas(w.ids[c], w.activeLeaderIds[c], year);
    knownDeltas.set(key, deltas);
  }
  return deltas;
}

function sumTraitDeltas(cid: string, storedId: string | null | undefined, year: number): SuccessionTraitDeltas {
  const out: SuccessionTraitDeltas = {
    stabilityMonthly: 0,
    gdpGrowthPct: 0,
    diplomacyBonus: 0,
    defenseEfficiency: 0,
    domesticIndustryBonus: 0,
    intelBonus: 0,
    upkeepDiscount: 0,
  };
  // Year 2000 baseline already uses profile.politicalLeaders; apply incremental content-pack deltas after transitions or from ministers
  const pack = getNationContentPack(cid);
  if (!pack) return out;

  const leader =
    (storedId ? pack.leaders.find((l) => l.id === storedId) : undefined) ??
    resolveLeaderForYear(cid, year);

  if (leader && leader.startYear > 2000) {
    for (const tr of leader.traits) {
      accumulateTraitModifiers(out, tr.modifiers, 0.5);
    }
  }
  const ministers = resolveMinistersForYear(cid, year);
  for (const m of ministers) {
    if (m.startYear > 2000) {
      for (const tr of m.traits) {
        accumulateTraitModifiers(out, tr.modifiers, 0.25);
      }
    }
  }

  out.stabilityMonthly = clamp(out.stabilityMonthly, -0.4, 0.45);
  out.gdpGrowthPct = clamp(out.gdpGrowthPct, -0.4, 0.65);
  out.diplomacyBonus = clamp(out.diplomacyBonus, 0, 0.2);
  out.defenseEfficiency = clamp(out.defenseEfficiency, 0, 0.18);
  out.domesticIndustryBonus = clamp(out.domesticIndustryBonus, 0, 0.16);
  out.intelBonus = clamp(out.intelBonus, 0, 0.15);
  out.upkeepDiscount = clamp(out.upkeepDiscount, -0.1, 0.1);
  return out;
}

/** Puts a new head of state in office. */
function installLeader(w: WorldState, c: number, leader: Leader): void {
  if (w.activeLeaderIds[c] === leader.id) return;
  w.activeLeaderIds[c] = leader.id;
  w.stats.leaderTransitions++;
  w.crises.newRulerDay[c] = w.day;
  const id = emitEvent(w, 'leader_succession', c, -1, [], dayToDate(w.day).year, `${leader.name} (${leader.title})`);
  setCause(w, c, CAUSE_SLOT.stability, id);
}

/** A tree event names the new leader by the last part of the id, as in "abdullah". */
const leaderNamed = (w: WorldState, c: number, name: string): Leader | undefined =>
  getNationContentPack(w.ids[c])?.leaders.find((l) => l.id.endsWith(`_${name}`));

export function installLeaderByName(w: WorldState, c: number, name: string): void {
  const leader = leaderNamed(w, c, name);
  if (leader) installLeader(w, c, leader);
}

/** True while a dated tree event will bring this leader in: the yearly change must not come first. */
function awaitsItsEvent(w: WorldState, c: number, leader: Leader): boolean {
  return Boolean(
    nationTree(w, c)?.events.some(
      (e) =>
        typeof e.effects?.leader === 'string' &&
        w.treeState.fired[e.id] === undefined &&
        leaderNamed(w, c, e.effects.leader)?.id === leader.id,
    ),
  );
}

/** On a new calendar year, brings in the historical leaders of the content-pack nations. */
export function monthlySuccessionTick(w: WorldState): void {
  const year = dayToDate(w.day).year;
  if (year <= w.lastSuccessionYear) return;
  w.lastSuccessionYear = year;
  for (let c = 0; c < w.n; c++) {
    const nextLeader = resolveLeaderForYear(w.ids[c], year);
    if (nextLeader && !awaitsItsEvent(w, c, nextLeader)) installLeader(w, c, nextLeader);
  }
}
