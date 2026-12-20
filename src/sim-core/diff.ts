import { FORCE_PACKAGE_COUNT } from '../data/forcePackages';
import type {
  DefenseIndustryLevel,
  TankCalculatedStats,
  TankDesignConfig,
} from '../data/profiles/extendedTypes';
import { getIndustryUpgradeQuote } from './industry';
import { computeVictoryStatus } from './systems/victory';
import type {
  ActiveFocusState,
  ArmsLeverageReport,
  CausalEvent,
  IndustryUpgradeQuote,
  UnscActiveMeasure,
  UnscResolution,
  VetoProtection,
  VictoryStatus,
  War,
  WorldState,
} from './types';
import { computeArmsLeverage, isUnderAnySanctions } from './unsc';
import { militaryPower } from './util';

export const SYNC_FIELDS = [
  'gdpBillions',
  'debtToGdp',
  'inflation',
  'stability',
  'energyBalance',
  'budgetBalance',
  'gdpTrendPct',
  'debtTrend',
  'inflationTrend',
  'stabilityTrend',
  'energyTrend',
  'taxLevel',
  'milSpendPct',
  'infraInvestment',
  'debtRepayment',
  'warExposure',
  'warWeariness',
  'missiles',
  'drones',
  'interceptors',
] as const;

export type SyncField = (typeof SYNC_FIELDS)[number];

export interface FieldDelta {
  field: SyncField;
  idx: Int32Array;
  val: Float64Array;
}

export interface CountryDetailView {
  countryIndex: number;
  forces: number[];
  militaryPower: number;
  activeCommander: string | null;
  activeFocus: ActiveFocusState | null;
  completedFocuses: string[];
  allies: number[];
  sanctionsImposedOn: number[];
  sanctionedBy: number[];
  industryLevel: DefenseIndustryLevel;
  industryQuote: IndustryUpgradeQuote;
  customTank: TankDesignConfig | null;
  customTankStats: TankCalculatedStats | null;
  underSanctions: boolean;
  armsLeverage: ArmsLeverageReport;
  vetoProtection: VetoProtection | null;
}

export interface WorldSnapshot {
  day: number;
  n: number;
  player: number;
  ids: string[];
  fields: Record<SyncField, Float64Array>;
  wars: War[];
  playerRelations: number[];
  playerDetail: CountryDetailView | null;
  selectedDetail: CountryDetailView | null;
  marketPrices: number[];
  tension: number;
  victory: VictoryStatus;
  unscActiveMeasures: UnscActiveMeasure[];
  unscResolutions: UnscResolution[];
  events: CausalEvent[];
}

export interface WorldDelta {
  day: number;
  player: number;
  fields: FieldDelta[];
  wars: War[];
  playerRelations: number[];
  playerDetail: CountryDetailView | null;
  selectedDetail: CountryDetailView | null;
  marketPrices: number[];
  tension: number;
  victory: VictoryStatus;
  unscActiveMeasures: UnscActiveMeasure[];
  unscResolutions: UnscResolution[];
  events: CausalEvent[];
}

export interface DiffTracker {
  snapshot(w: WorldState, selectedCountry?: number | null): WorldSnapshot;
  collect(w: WorldState, selectedCountry?: number | null): WorldDelta;
}

export function buildCountryDetail(w: WorldState, c: number | null | undefined): CountryDetailView | null {
  if (c === null || c === undefined || c < 0 || c >= w.n) return null;
  const base = c * FORCE_PACKAGE_COUNT;
  const forces: number[] = [];
  for (let k = 0; k < FORCE_PACKAGE_COUNT; k++) {
    forces.push(Math.round(w.forces[base + k] * 10) / 10);
  }
  const allies: number[] = [];
  const sanctionsImposedOn: number[] = [];
  const sanctionedBy: number[] = [];
  const row = c * w.n;
  for (let o = 0; o < w.n; o++) {
    if (o === c) continue;
    if (w.alliances[row + o] === 1) allies.push(o);
    if (w.sanctions[row + o] === 1) sanctionsImposedOn.push(o);
    if (w.sanctions[o * w.n + c] === 1) sanctionedBy.push(o);
  }
  const af = w.activeFocus[c];
  const shield = w.vetoProtection[c];
  const ct = w.customTank[c];
  const cts = w.customTankStats[c];

  return {
    countryIndex: c,
    forces,
    militaryPower: Math.round(militaryPower(w, c) * 10) / 10,
    activeCommander: w.activeCommander[c],
    activeFocus: af ? { ...af } : null,
    completedFocuses: w.completedFocuses[c].slice(),
    allies,
    sanctionsImposedOn,
    sanctionedBy,
    industryLevel: w.industryLevel[c] as DefenseIndustryLevel,
    industryQuote: getIndustryUpgradeQuote(w, c),
    customTank: ct ? { ...ct } : null,
    customTankStats: cts ? { ...cts, restrictedParts: cts.restrictedParts.slice() } : null,
    underSanctions: isUnderAnySanctions(w, c),
    armsLeverage: computeArmsLeverage(w, c),
    vetoProtection: shield && shield.expiresDay > w.day ? { ...shield } : null,
  };
}

function buildPlayerRelations(w: WorldState): number[] {
  const p = w.player >= 0 ? w.player : 0;
  const row = p * w.n;
  const out = new Array<number>(w.n);
  for (let i = 0; i < w.n; i++) out[i] = Math.round(w.relations[row + i]);
  return out;
}

/**
 * Tracks compact per-country numeric deltas so the Web Worker never
 * structuredClones the entire world state or n*n matrices on every tick.
 */
export function createDiffTracker(relEpsilon = 1e-4): DiffTracker {
  let shadow: Record<string, Float64Array> = {};
  let lastEventId = 0;

  return {
    snapshot(w, selectedCountry = null) {
      shadow = {};
      const fields = {} as Record<SyncField, Float64Array>;
      for (const f of SYNC_FIELDS) {
        shadow[f] = Float64Array.from(w[f]);
        fields[f] = Float64Array.from(w[f]);
      }
      lastEventId = w.nextEventId - 1;
      w.victory = computeVictoryStatus(w);
      return {
        day: w.day,
        n: w.n,
        player: w.player,
        ids: w.ids.slice(),
        fields,
        wars: w.wars.map((war) => ({ ...war })),
        playerRelations: buildPlayerRelations(w),
        playerDetail: buildCountryDetail(w, w.player),
        selectedDetail: buildCountryDetail(w, selectedCountry),
        marketPrices: Array.from(w.market.price, (p) => Math.round(p * 100) / 100),
        tension: Math.round(w.tension),
        victory: { ...w.victory },
        unscActiveMeasures: w.unscActiveMeasures.map((m) => ({ ...m })),
        unscResolutions: w.unscResolutions.slice(-15).map((r) => ({ ...r, votes: { ...r.votes } })),
        events: w.events.slice(-250),
      };
    },
    collect(w, selectedCountry = null) {
      const fields: FieldDelta[] = [];
      for (const f of SYNC_FIELDS) {
        const src = w[f];
        const sh = shadow[f];
        const idx: number[] = [];
        for (let i = 0; i < src.length; i++) {
          const a = src[i];
          const b = sh[i];
          if (Math.abs(a - b) > relEpsilon * Math.max(1, Math.abs(b))) {
            idx.push(i);
            sh[i] = a;
          }
        }
        if (idx.length) {
          fields.push({
            field: f,
            idx: Int32Array.from(idx),
            val: Float64Array.from(idx, (i) => src[i]),
          });
        }
      }

      const events: CausalEvent[] = [];
      for (let i = w.events.length - 1; i >= 0 && w.events[i].id > lastEventId; i--) {
        events.push(w.events[i]);
      }
      events.reverse();
      lastEventId = w.nextEventId - 1;

      return {
        day: w.day,
        player: w.player,
        fields,
        wars: w.wars.map((war) => ({ ...war })),
        playerRelations: buildPlayerRelations(w),
        playerDetail: buildCountryDetail(w, w.player),
        selectedDetail: buildCountryDetail(w, selectedCountry),
        marketPrices: Array.from(w.market.price, (p) => Math.round(p * 100) / 100),
        tension: Math.round(w.tension),
        victory: { ...w.victory },
        unscActiveMeasures: w.unscActiveMeasures.map((m) => ({ ...m })),
        unscResolutions: w.unscResolutions.slice(-15).map((r) => ({ ...r, votes: { ...r.votes } })),
        events,
      };
    },
  };
}
