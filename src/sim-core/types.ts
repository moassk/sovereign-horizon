import type {
  DefenseIndustryLevel,
  TankCalculatedStats,
  TankDesignConfig,
} from '../data/profiles/extendedTypes';
import type { RngState } from './rng';

export const BLOCS = ['west', 'gcc', 'arab', 'cis', 'china', 'nonaligned', 'iran', 'none'] as const;
export const DOCTRINES = ['c', 'm', 'b', 'a'] as const;
export const GOV = { dem: 0, hybrid: 1, auth: 2 } as const;

export type UnscResolutionType =
  | 'ARMS_EMBARGO_SANCTIONS'
  | 'NO_FLY_ZONE'
  | 'INTERVENTION_MANDATE'
  | 'CEASEFIRE_PEACEKEEPERS';

export type P5Vote = 'YES' | 'NO' | 'ABSTAIN' | 'VETO';

export interface UnscResolution {
  id: number;
  day: number;
  proposerIndex: number;
  targetIndex: number;
  type: UnscResolutionType;
  status: 'passed' | 'vetoed' | 'failed';
  vetoedById: string | null;
  votes: Record<string, P5Vote>;
  yesCount: number;
  eventId: number;
}

export interface UnscActiveMeasure {
  resolutionId: number;
  targetIndex: number;
  type: UnscResolutionType;
  startedDay: number;
  expiresDay: number;
}

export interface VetoProtection {
  p5Index: number;
  p5Id: string;
  expiresDay: number;
}

export interface ArmsSupplierShare {
  supplierId: string;
  share: number;
}

export interface ArmsLeverageReport {
  shares: ArmsSupplierShare[];
  dominantSupplierId: string | null;
  dominantShare: number;
  domesticShare: number;
  isVulnerable: boolean;
  sparePartsCutoffActive: boolean;
  reliabilityPenalty: number;
}

export type CausalEventKind =
  | 'energy_shock'
  | 'price_shock'
  | 'inflation_spike'
  | 'inflation_cooled'
  | 'debt_stress'
  | 'gdp_expansion'
  | 'gdp_contraction'
  | 'stability_drop'
  | 'stability_recovery'
  | 'policy_change'
  | 'focus_completed'
  | 'relations_improved'
  | 'alliance_formed'
  | 'alliance_broken'
  | 'sanctions_imposed'
  | 'sanctions_lifted'
  | 'force_recruited'
  | 'ammo_stockpiled'
  | 'war_declared'
  | 'war_ended'
  | 'front_shift'
  | 'ammo_depleted'
  | 'interceptors_depleted'
  | 'ai_policy_stabilize'
  | 'victory_achieved'
  | 'industry_upgraded'
  | 'tank_designed'
  | 'unsc_resolution_passed'
  | 'unsc_resolution_vetoed'
  | 'unsc_lobby_success'
  | 'arms_leverage_cutoff'
  | 'leader_trait_impact';

/** Structured causal link (`causes -> id`) powering the "Why did this happen?" lens. */
export interface CausalEvent {
  id: number;
  day: number;
  countryIndex: number;
  /** Secondary country involved (e.g. war defender, sanction target), or -1 if domestic/global. */
  targetIndex: number;
  kind: CausalEventKind;
  /** Primary preceding cause ID (or null for root shocks). */
  causeId: number | null;
  /** All preceding cause IDs contributing to this event. */
  causes: number[];
  /** Primary numeric magnitude/reading at the time of emission. */
  value: number;
  /** Optional Arabic label (e.g. completed focus name, tank name, vetoing power, or trait effect). */
  label?: string;
}

export const FLAG = {
  highInflation: 1,
  debtStress: 2,
  lowStability: 4,
  contraction: 8,
  expansion: 16,
  armsCutoff: 32,
} as const;

export const CAUSE_SLOT = {
  energy: 0,
  inflation: 1,
  debt: 2,
  gdp: 3,
  stability: 4,
  war: 5,
  diplomacy: 6,
  focus: 7,
} as const;
export const CAUSE_SLOT_COUNT = 8;

export interface War {
  id: number;
  attacker: number;
  defender: number;
  startDay: number;
  /** Frontline progress (-100 defender total victory .. +100 attacker total victory). */
  front: number;
  intensity: number;
  expeditionary: boolean;
  lastMilestone: number;
  attackerLosses: number;
  defenderLosses: number;
  eventId: number;
}

export interface ActiveFocusState {
  focusId: string;
  daysDone: number;
  durationDays: number;
}

export interface MarketState {
  price: Float64Array;
  basePrice: Float64Array;
  supplyShock: Float64Array;
  prodShare: Float64Array;
  consShare: Float64Array;
  worldGdp0: number;
  shockFlag: Uint8Array;
  lastEvent: Int32Array;
}

export interface VictoryStatus {
  achieved: boolean;
  path: 'none' | 'economic' | 'regional';
  economicPct: number;
  regionalPct: number;
  gdpRank: number;
  gdpMultiple: number;
  regionalMilRank: number;
  allianceCount: number;
  completedFocusCount: number;
}

export type PlayerCommand =
  | { type: 'setPlayer'; country: number }
  | {
      type: 'setPolicy';
      country: number;
      taxLevel?: number;
      milSpendPct?: number;
      infraInvestment?: number;
      debtRepayment?: number;
    }
  | { type: 'startFocus'; country: number; focusId: string }
  | { type: 'assignCommander'; country: number; commanderId: string }
  | { type: 'recruitForce'; country: number; packageIndex: number; amount: number }
  | { type: 'stockpileAmmo'; country: number; kind: 'missiles' | 'drones' | 'interceptors' }
  | { type: 'improveRelations'; country: number; target: number }
  | { type: 'formAlliance'; country: number; target: number }
  | { type: 'breakAlliance'; country: number; target: number }
  | { type: 'imposeSanctions'; country: number; target: number }
  | { type: 'liftSanctions'; country: number; target: number }
  | { type: 'declareWar'; country: number; target: number }
  | { type: 'proposePeace'; country: number; target: number }
  | { type: 'upgradeIndustry'; country: number }
  | { type: 'saveTankDesign'; country: number; design: TankDesignConfig }
  | { type: 'proposeUnscResolution'; country: number; target: number; resolutionType: UnscResolutionType }
  | { type: 'lobbyP5Veto'; country: number; p5Country: number };

export interface SimStats {
  warsStarted: number;
  warsEnded: number;
  alliancesFormed: number;
  sanctionsImposed: number;
  focusesCompleted: number;
  industryUpgrades: number;
  unscPassed: number;
  unscVetoed: number;
}

export interface IndustryUpgradeQuote {
  currentLevel: DefenseIndustryLevel;
  nextLevel: DefenseIndustryLevel | null;
  canUpgrade: boolean;
  inProgress: boolean;
  daysLeft: number;
  debtCostPct: number;
  durationDays: number;
  reasonAr?: string;
}

/**
 * Pure M1.5/M2 headless simulation state using flat TypedArrays (Structure-of-Arrays).
 */
export interface WorldState {
  seed: number;
  rng: RngState;
  day: number;
  n: number;
  ids: string[];
  index: Record<string, number>;
  /** Index of the player-controlled country (-1 in pure AI-vs-AI headless runs). */
  player: number;

  // Static strategic descriptors
  aiTier: Uint8Array;
  gov: Uint8Array;
  bloc: Uint8Array;
  doctrine: Uint8Array;
  adjacency: number[][];

  // Core macroeconomic metrics (synced to UI)
  gdpBillions: Float64Array;
  initialGdp: Float64Array;
  debtToGdp: Float64Array;
  inflation: Float64Array;
  stability: Float64Array;
  energyBalance: Float64Array;
  budgetBalance: Float64Array;

  // Interactive Policy Levers per country
  taxLevel: Float64Array; // % of GDP (10..38)
  milSpendPct: Float64Array; // % of GDP (0.5..15)
  infraInvestment: Float64Array; // % of GDP (0..6)
  debtRepayment: Float64Array; // % of GDP (0..5)

  // Structural anchors, baselines & per-tick trends
  baseEnergyBalance: Float64Array;
  baseGrowthPct: Float64Array;
  baseSpending: Float64Array;
  inflationAnchor: Float64Array;
  populationM: Float64Array;
  ppp: Float64Array;
  stimulus: Float64Array;
  warDamage: Float64Array;
  warExposure: Float64Array;
  warWeariness: Float64Array;
  gdpTrendPct: Float64Array;
  debtTrend: Float64Array;
  inflationTrend: Float64Array;
  stabilityTrend: Float64Array;
  energyTrend: Float64Array;

  // Military: 6 Force Packages + Ammo Economy L1
  forces: Float64Array; // length n * 6
  missiles: Float64Array;
  drones: Float64Array;
  interceptors: Float64Array;
  activeCommander: (string | null)[];

  // Defense Industry (L0–L3) & National Tank Customizer (M2)
  industryLevel: Uint8Array;
  industryUpgradeDaysLeft: Int16Array;
  domesticEquipmentShare: Float32Array;
  customTank: (TankDesignConfig | null)[];
  customTankStats: (TankCalculatedStats | null)[];

  // Diplomacy & Conflicts
  relations: Float32Array; // n * n (-100..+100)
  baseRelations: Float32Array; // n * n
  alliances: Uint8Array; // n * n symmetric (0 | 1)
  sanctions: Uint8Array; // n * n directed (actor -> target: 0 | 1)
  wars: War[];
  nextWarId: number;

  // UN Security Council, Veto & Arms Leverage (M2)
  unscResolutions: UnscResolution[];
  unscActiveMeasures: UnscActiveMeasure[];
  nextResolutionId: number;
  vetoProtection: (VetoProtection | null)[];

  // Focus Tree state per country
  activeFocus: (ActiveFocusState | null)[];
  completedFocuses: string[][];

  // Global market & energy cycle
  market: MarketState;
  globalEnergyCycle: number;
  lastGlobalEnergyEventId: number;
  tension: number;

  // Hysteresis, causality & victory
  flags: Uint16Array;
  lastCause: Int32Array;
  events: CausalEvent[];
  nextEventId: number;
  victory: VictoryStatus;
  commands: PlayerCommand[];
  stats: SimStats;

  // Counters
  dailyTicks: number;
  weeklyTicks: number;
  monthlyTicks: number;
}
