import type { PlantKind } from '../data/powerPlants';
import type {
  DefenseIndustryLevel,
  TankCalculatedStats,
  TankDesignConfig,
} from '../data/profiles/extendedTypes';
import type { Gauge, LiberationWay } from './palestineRules';
import type { DevCommand, DevJob, DevScenarioId } from './devTypes';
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

export type BudgetPillarLevel = 0 | 1 | 2;

export type CampaignMode = 'historical' | 'sandbox';

export type EconomicCyclePhase = 'BOOM' | 'STABLE' | 'SLOWDOWN' | 'RECESSION';

export type NewspaperCategory =
  | 'dilemma'
  | 'economy'
  | 'war'
  | 'unsc'
  | 'industry'
  | 'geopolitics'
  | 'deterrence'
  | 'crisis';

export interface NewspaperChoice {
  id: string;
  labelAr: string;
  descAr: string;
  effectsSummaryAr: string;
}

export interface NewspaperEvent {
  id: number;
  key: string;
  day: number;
  category: NewspaperCategory;
  headlineAr: string;
  subheadlineAr: string;
  bodyAr: string;
  countryIndex: number;
  targetIndex: number;
  /** Optional causal event ID that triggered this newspaper item (`triggerEventId -> newspaper_decision`). */
  triggerEventId?: number;
  choices: NewspaperChoice[];
  /** Concerns the player's nation and offers choices that really differ: it opens and holds the pause lock. */
  needsDecision?: boolean;
}

export interface NewspaperHistoryEntry {
  id: number;
  day: number;
  category: NewspaperCategory;
  headlineAr: string;
  chosenLabelAr?: string;
}

export type VictoryPath = 'none' | 'economic' | 'bloc' | 'military';
export type DefeatReason = 'none' | 'internal_collapse' | 'military_collapse' | 'ai_victory';

export interface AiRivalProgress {
  countryIndex: number;
  path: Exclude<VictoryPath, 'none'>;
  pct: number;
}

export type InvestmentProjectType = 'power_infra' | 'logistics_port' | 'industrial_zone';

export interface ForeignInvestment {
  id: number;
  investorIndex: number;
  targetIndex: number;
  projectType: InvestmentProjectType;
  startedDay: number;
  costDebtPct: number;
  monthlyReturnPct: number;
  influenceGain: number;
}

export type ArmsCategory = 'tanks' | 'aircraft' | 'air_defense';

export interface ArmsPackageDef {
  id: string;
  sellerId: string;
  category: ArmsCategory;
  nameAr: string;
  descAr: string;
  forcePackageIndex: number;
  units: number;
  ammoBonusKind?: 'missiles' | 'drones' | 'interceptors';
  ammoBonusAmount?: number;
  costDebtPct: number;
  leverageWeight: number;
  firepowerRating: number;
  reliabilityRating: number;
}

export interface ArmsMarketDeal {
  id: number;
  day: number;
  buyerIndex: number;
  sellerIndex: number;
  category: ArmsCategory;
  packageNameAr: string;
  units: number;
  costDebtPct: number;
  revenueBenefitPct: number;
  isCustomL3Tank: boolean;
}

export interface CustomTankExportListing {
  exporterIndex: number;
  tankNameAr: string;
  priceBillions: number;
  firepower: number;
  protection: number;
  reliability: number;
  listedDay: number;
  batchesSold: number;
  totalRevenueB: number;
  active: boolean;
}

export type BlocKind = 'economic' | 'defense';
export type BlocId = 'opec_plus' | 'gcc_shield' | 'nato' | 'eastern_axis';
export type BlocMotionType =
  | 'OIL_CUT'
  | 'OIL_HOLD'
  | 'OIL_BOOST'
  | 'JOINT_EXERCISES'
  | 'AIR_DEFENSE_LINK'
  | 'INVITE_MEMBER';
export type BlocVoteChoice = 'YES' | 'NO' | 'ABSTAIN';

export interface BlocState {
  id: BlocId;
  nameAr: string;
  kind: BlocKind;
  descriptionAr: string;
  leaderIndex: number;
  members: number[];
  associateMembers: number[];
  collectiveDefense: boolean;
  nextSummitDay: number;
  lastVoteDay: number;
  exercisesExpiresDay: number;
  airDefenseLinkExpiresDay: number;
  quotaStance: -1 | 0 | 1;
}

export interface BlocVoteRecord {
  id: number;
  day: number;
  blocId: BlocId;
  proposerIndex: number;
  motion: BlocMotionType;
  targetIndex: number;
  status: 'passed' | 'rejected';
  yesVotes: number;
  noVotes: number;
  abstainVotes: number;
  votes: Record<string, BlocVoteChoice>;
  summaryAr: string;
}

export type SatelliteId = 'sigint' | 'comms' | 'early_warning';

export const SAT_BIT: Record<SatelliteId, number> = {
  sigint: 1,
  comms: 2,
  early_warning: 4,
};

export type CyberOpType =
  | 'INTEL_LEAK'
  | 'GRID_DISRUPTION'
  | 'LOGISTICS_FREEZE'
  | 'DISINFO_CAMPAIGN';

export interface CyberOpDef {
  type: CyberOpType;
  nameAr: string;
  shortDescAr: string;
  durationDays: number;
  costDebtPct: number;
  falseFlagExtraDebtPct: number;
  baseExposureRisk: number;
}

export interface ShadowWarOperation {
  id: number;
  type: CyberOpType;
  actorIndex: number;
  targetIndex: number;
  /** Third nation framed by false-flag signature, or -1 if none. */
  framedIndex: number;
  /** Apparent perpetrator perceived by target/global intel (-1 = unattributed/ambiguous). */
  apparentActorIndex: number;
  /** Attribution confidence (0..100). */
  attributionConfidence: number;
  falseFlagUsed: boolean;
  falseFlagExposed: boolean;
  startedDay: number;
  expiresDay: number;
  active: boolean;
}

export const DETERRENCE_DOCTRINES = [
  'CONVENTIONAL_ONLY',
  'THRESHOLD_AMBIGUITY',
  'SECOND_STRIKE_DOCTRINE',
] as const;

export type DeterrenceDoctrine = (typeof DETERRENCE_DOCTRINES)[number];

export type EscalationLevel = 0 | 1 | 2 | 3 | 4;

export interface NemesisState {
  rivalIndex: number;
  threatScore: number;
  reasonAr: string;
  retaliationLevel: number;
  counterMovesCount: number;
  lastActionDay: number;
  lastActionAr: string;
}

export type CrisisKind = 'insurgency' | 'unrest' | 'debt' | 'succession' | 'border' | 'terror' | 'refugees';

export interface RunningCrisis {
  id: number;
  kind: CrisisKind;
  country: number;
  startDay: number;
  untilDay: number;
  /** How hard it hits: 1 in full, 0 over. */
  share: number;
  /** The player's decision, once taken. */
  answerAr?: string;
}

/** See crises.ts. */
export interface CrisesState {
  nextId: number;
  running: RunningCrisis[];
  /** The last few that are over. */
  ended: RunningCrisis[];
  /** The last start, by "kind:country" and by size. */
  lastDay: Record<string, number>;
  /** The day each country last changed its ruler. */
  newRulerDay: Record<number, number>;
}

export interface CrisisView {
  id: number;
  titleAr: string;
  effectAr: string;
  countryIndex: number;
  daysLeft: number;
  running: boolean;
  answerAr?: string;
}

export interface ActiveLeaderSummary {
  id: string;
  nameAr: string;
  titleAr: string;
  portraitId: string;
  startYear: number;
  endYear: number | null;
  traitNamesAr: string[];
}

export interface ActiveMinisterSummary {
  id: string;
  nameAr: string;
  roleAr: string;
  portraitId: string;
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
  | 'war_call_refused'
  | 'border_incident'
  | 'foreign_troops_left'
  | 'war_aid_sent'
  | 'access_granted'
  | 'war_ended'
  | 'front_shift'
  | 'ammo_depleted'
  | 'fuel_depleted'
  | 'power_shortage'
  | 'interceptors_depleted'
  | 'ai_policy_stabilize'
  | 'victory_achieved'
  | 'campaign_defeat'
  | 'industry_upgraded'
  | 'tank_designed'
  | 'unsc_resolution_passed'
  | 'unsc_resolution_vetoed'
  | 'unsc_lobby_success'
  | 'arms_leverage_cutoff'
  | 'leader_trait_impact'
  | 'economic_cycle_shift'
  | 'corruption_drain'
  | 'budget_pillar_shift'
  | 'newspaper_decision'
  | 'foreign_investment'
  | 'arms_market_purchase'
  | 'tank_export_listed'
  | 'tank_export_sold'
  | 'opec_vote_passed'
  | 'oil_price_shock'
  | 'bloc_vote_passed'
  | 'bloc_collective_defense'
  | 'cyber_op_launched'
  | 'cyber_op_detected'
  | 'shadow_false_flag_misattributed'
  | 'shadow_false_flag_exposed'
  | 'satellite_unlocked'
  | 'deterrence_doctrine_changed'
  | 'strategic_munitions_produced'
  | 'escalation_alert'
  | 'deterrence_standoff'
  | 'crisis_deescalated'
  | 'nemesis_identified'
  | 'nemesis_counter_move'
  | 'leader_succession'
  | 'crisis_started'
  | 'crisis_ended'
  | 'building_completed'
  | 'company_upgraded'
  | 'resource_trade_created'
  | 'resource_trade_cancelled'
  | 'conscription_law_changed'
  | 'equipment_purchased'
  | 'division_deployed'
  | 'general_level_up'
  | 'battle_started'
  | 'battle_resolved'
  | 'convoy_raided'
  | 'airdrop_executed'
  | 'cas_strike'
  | 'sea_crossing_blocked'
  | 'casus_belli_started'
  | 'casus_belli_ready'
  | 'surprise_war_penalty'
  | 'guarantee_issued'
  | 'coalition_intervention'
  | 'peace_conference_opened'
  | 'peace_demand_submitted'
  | 'peace_conference_finalized'
  | 'occupation_sabotage'
  | 'zone_looted'
  | 'scorched_earth'
  | 'mercenary_hired'
  | 'mercenary_disbanded';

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

/** Explicit directed edge (`causeId -> effectId`) stored in the deterministic causality ledger. */
export interface CausalLink {
  causeId: number;
  effectId: number;
  day: number;
  countryIndex: number;
  kind: CausalEventKind;
}

export const FLAG = {
  highInflation: 1,
  debtStress: 2,
  lowStability: 4,
  contraction: 8,
  expansion: 16,
  armsCutoff: 32,
  highCorruption: 64,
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

export interface WarContribution {
  battlesWon: number;
  casualtiesInflicted: number;
}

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
  /** Phase 4-A: Casus Belli used to start this war (or 'surprise' for unjustified war). */
  casusBelliType?: CasusBelliType | 'surprise';
  isSurpriseWar?: boolean;
  /** A dated war of the decision trees. */
  isHistorical?: boolean;
  /** The attacker is a subject fighting its overlord for freedom. */
  isIndependenceWar?: boolean;
  /** What an AI attacker expected on the day it declared. */
  aiRisk?: { net: number; winChance: number };
  /** Phase 4-A: Per-country battle wins & casualties inflicted for Peace Conference War Score. */
  contributions?: Record<number, WarContribution>;
  /** Losses of each nation in this war's division battles (absent until the first battle). */
  casualties?: Record<number, BattleLosses>;
  /** A war with a limited aim (datedCrises.ts) stops on this day, or when one side is beaten: nobody is conquered. */
  limitedUntilDay?: number;
  /** The last day a battle began in it. */
  lastBattleDay?: number;
}

export interface BattleLosses {
  men: number;
  infantryGear: number;
  armor: number;
  artillery: number;
  supportGear: number;
  /** Aircraft and helicopters, and ships, worn out or shot down (absent until the first). */
  aircraft?: number;
  ships?: number;
  /** Wounded who came back to the ranks. */
  recovered?: number;
  /** Pieces taken from divisions that surrendered to this nation. */
  captured?: number;
  /** Divisions this nation lost whole. */
  divisions?: number;
}

// Phase 4-A & P2.10: Casus Belli, World Tension, Peace Conference, Occupation & Mercenaries
export const CASUS_BELLI_TYPES = [
  'borderDispute',
  'resourceClaim',
  'regimeChange',
  'defensiveCoalition',
  'unPariah',
  'unpaidLoans',
  'breachedInvestments',
] as const;
export type CasusBelliType = (typeof CASUS_BELLI_TYPES)[number];

export interface CasusBelli {
  id: number;
  type: CasusBelliType;
  attackerIndex: number;
  targetIndex: number;
  startedDay: number;
  daysDone: number;
  durationDays: number;
  ppCost: number;
  status: 'justifying' | 'ready' | 'used' | 'expired';
  readyDay: number | null;
  expiresDay: number | null;
  tensionGenerated: number;
}

export interface DefensiveGuarantee {
  id: number;
  guarantorIndex: number;
  targetIndex: number;
  startedDay: number;
  expiresDay: number;
  active: boolean;
}

export const PEACE_DEMAND_TYPES = [
  'annexZone',
  'puppetNation',
  'warReparations',
  'demilitarize',
] as const;
export type PeaceDemandType = (typeof PEACE_DEMAND_TYPES)[number];

export interface PeaceDemandInput {
  type: PeaceDemandType;
  /** Required when type === 'annexZone'. */
  zoneId?: string;
}

export interface PeaceDemand {
  id: number;
  claimantIndex: number;
  type: PeaceDemandType;
  zoneId?: string;
  baseCost: number;
  effectiveCost: number;
  /** 1.0 for physical occupier/normal claim, 2.5 when contesting an ally-occupied zone. */
  costMultiplier: number;
  isOccupantClaim: boolean;
  contestedFromIndex: number | null;
  submittedDay: number;
}

export interface PeaceConferenceParticipant {
  countryIndex: number;
  battlesWon: number;
  casualtiesInflicted: number;
  zonesOccupied: number;
  occupiedZoneIds: string[];
  totalWarScore: number;
  remainingWarScore: number;
  passed: boolean;
}

export interface PeaceConference {
  id: number;
  warId: number;
  loserIndex: number;
  openedDay: number;
  /** Auto-finalization deadline day (for AI conferences or prolonged deadlock). */
  deadlineDay: number;
  status: 'open' | 'finalized';
  victors: PeaceConferenceParticipant[];
  /** Snapshot of physical zone occupier at conference open: zoneId -> countryIndex. */
  zoneOccupiers: Record<string, number>;
  demands: PeaceDemand[];
  nextDemandId: number;
  /** The war stopped on its lines: nobody surrendered. */
  ceasefire?: boolean;
}

/** Land that changed hands by treaty: it is the new owner's own ground, not occupied ground. */
export interface AnnexedZone {
  owner: number;
  /** The nation that signed it away. */
  from: number;
  day: number;
}

/** Factories of one occupied zone, in ruins since it fell. */
export interface WarRuin {
  home: number;
  occupier: number;
  civilian: number;
  military: number;
  /** Null while nobody repairs them. */
  repairDaysLeft: number | null;
  repaired: boolean;
  sinceDay: number;
}

export interface OccupiedIndustryView {
  zoneId: string;
  civilianFactories: number;
  militaryFactories: number;
  repairCostB: number;
  repairDaysLeft: number | null;
  repaired: boolean;
  /** They and the companies there work for the occupier. */
  working: boolean;
  /** Why not yet. */
  reasonAr?: string;
  companyIncomePerYearB: number;
  /** Days until the resources of the zone begin to flow; 0 when they do. */
  resourcesInDays: number;
}

export interface WarSummarySide {
  country: number;
  killed: number;
  recovered: number;
  tanks: number;
  artillery: number;
  aircraft: number;
  ships: number;
  divisions: number;
  captured: number;
}

export interface WarSpoil {
  kind: 'subject' | 'land' | 'reparations' | 'demilitarized' | 'equipment';
  /** Who got it. */
  country: number;
  value: number;
  zoneId?: string;
  textAr: string;
}

export interface WarSummary {
  warId: number;
  startDay: number;
  endDay: number;
  /** The attacker, then the defender. */
  sides: [WarSummarySide, WarSummarySide];
  /** The nation that surrendered; null for a peace. */
  surrendered: number | null;
  resultAr: string;
  /** The most important first. */
  spoils: WarSpoil[];
}

export type FrontPlanState = 'preparing' | 'attacking' | 'paused';

/** A front line and its attack arrow, held by one general or, for several, by the field marshal. */
export interface FrontPlan {
  id: number;
  countryIndex: number;
  /** Officers whose divisions follow the plan; more than one means the field marshal leads it. */
  generalIds: number[];
  /** The officer in command: the only general, or the field marshal. */
  commanderId: number;
  targetIndex: number;
  /** Own tiles the divisions hold, in order along the front. */
  frontTiles: string[];
  goalTiles: string[];
  /** Tiles where the attack arrow starts and ends. */
  arrowStart: string;
  arrowEnd: string;
  state: FrontPlanState;
  bonusPct: number;
  /** The plan covers the whole border, new tiles included. */
  wholeBorder?: boolean;
  /** Divisions the player moved by hand: they rejoin when the plan is started again. */
  releasedDivisionIds?: number[];
}

export type DivisionStatusKind = 'ready' | 'moving' | 'fighting' | 'retreating' | 'recovering';

export interface DivisionStatusView {
  divisionId: number;
  status: DivisionStatusKind;
  /** Days until organization and strength are full at today's pace; null when the stock cannot pay for it. */
  daysToFull: number | null;
}

/** Tiles of one zone held by someone other than the zone's owner. */
export interface ZoneProgressView {
  zoneId: string;
  /** Who holds these tiles. */
  countryIndex: number;
  heldTiles: number;
  totalTiles: number;
  cityHeld: boolean;
}

export const GOV_DECISION_CATEGORIES = ['internal', 'economy', 'army', 'diplomacy', 'gcc'] as const;
export type GovDecisionCategory = (typeof GOV_DECISION_CATEGORIES)[number];

export interface GovDecisionView {
  id: string;
  nameAr: string;
  category: GovDecisionCategory;
  /** Political power today: 25% more for each repeat. */
  cost: number;
  /** The first price, and the days without the decision after which it holds again. */
  baseCost?: number;
  baseCostInDays?: number;
  days: number;
  cooldownDays: number;
  effectsAr: string;
  available: boolean;
  /** Why it cannot be taken now. */
  reasonAr?: string;
  /** Days left while under way, and days left before it can be taken again. */
  daysLeft?: number;
  cooldownLeft?: number;
}

export interface LoanQuoteView {
  /** USD billions. */
  amountB: number;
  interestPct: number;
  newDebtPct: number;
  available: boolean;
  reasonAr?: string;
}

export type FreedomPathId = 'peaceful' | 'war' | 'overlordFall';

export interface FreedomPathView {
  id: FreedomPathId;
  available: boolean;
  /** Why it is closed today. */
  reasonAr?: string;
}

/** A nation bound to the victor of a war, as either side sees it. */
export interface SubjectStateView {
  subjectIndex: number;
  overlordIndex: number;
  startedDay: number;
  /** 0 fully bound .. 100 free. */
  autonomy: number;
  terms: {
    /** Share of the subject's monthly income that goes to the overlord. */
    incomeSharePct: number;
    /** Cap on military spending, percent of GDP. */
    maxMilSpendPct: number;
    textAr: string[];
  };
  /** What moves autonomy, in points a month. */
  factors: { labelAr: string; perMonth: number }[];
  freedomPaths: FreedomPathView[];
}

export interface StabilityWarningView {
  /** Stability is at 20 or less. */
  active: boolean;
  daysUnder10: number;
  /** Days until the internal collapse; null while stability is 10 or more. */
  daysLeft: number | null;
}

export interface VictoryConditionView {
  labelAr: string;
  /** Null when the number has no 2000 value to compare with. */
  value2000: number | null;
  now: number;
  target: number;
  unit: 'pct' | 'count' | 'rank' | 'score';
  met: boolean;
}

/** How far the player is on one victory path. */
export interface VictoryProgressView {
  path: Exclude<VictoryPath, 'none'>;
  labelAr: string;
  /** All conditions hold today. */
  met: boolean;
  conditions: VictoryConditionView[];
  daysHeld: number;
  daysRequired: number;
}

export type ResearchCategory = 'artillery' | 'tanks' | 'air' | 'helicopters' | 'navy' | 'industry';

export type ResearchBranch =
  | 'smallArms' | 'vehicles' | 'support' | 'tanks' | 'artillery' | 'antiTank' | 'airDefense'
  | 'air' | 'helicopters' | 'navy' | 'industry' | 'construction' | 'health' | 'power';

export interface ResearchItemView {
  id: string;
  nameAr: string;
  category: ResearchCategory;
  /** A finer grouping than `category`. */
  branch?: ResearchBranch;
  /** 0 for 1985 up to 4 for 2025, on the lines that go by generations. */
  generation?: number;
  lineAr: string;
  year: number;
  /** Days it takes if started today. */
  daysNow: number;
  timing: 'early' | 'onTime' | 'late';
  effectAr: string;
  /** What it changes in the game when no such system exists. */
  noteAr?: string;
  state: 'done' | 'active' | 'open' | 'locked';
  reasonAr?: string;
  /** While active. */
  daysLeft?: number;
}

export interface ResearchView {
  slots: number;
  slotsUsed: number;
  pointsPerMonth: number;
  sources: { labelAr: string; points: number }[];
  items: ResearchItemView[];
  /** What the next slot needs; absent when all are open. */
  nextSlotAr?: string;
  scholarships?: { level: number; maxLevel: number; yearlyCostB: number; abroad: number; textAr: string };
}

/** Fuel of the armed forces: oil units, the stock and what a month burns at the pace of today. */
export interface FuelView {
  stock: number;
  capacity: number;
  armyPerMonth: number;
  divisions: number;
  aircraft: number;
  ships: number;
  /** Until the stock is empty; null while the oil that arrives covers the army. */
  monthsLeft: number | null;
  outOfFuel: boolean;
  textAr: string;
}

export interface WorldWarBloc {
  nameAr: string;
  leader: number;
  /** The leader included. */
  members: number[];
}

export interface WorldWarState {
  active: boolean;
  /** -1 before the first one. */
  startedDay: number;
  endedDay: number;
  /** Days in a row on the edge. */
  tenseDays: number;
  eventId: number;
  blocs: WorldWarBloc[];
}

export interface WorldWarView {
  active: boolean;
  startedDay: number;
  /** Two or three while it is on, empty otherwise. */
  blocs: WorldWarBloc[];
  /** Index in `blocs`, -1 when the player stands aside. */
  playerBloc: number;
}

export type AiPlanKind = 'recover' | 'grow' | 'catchUp' | 'arm';

/** What an AI nation is working on, and why. */
export interface AiPlan {
  kind: AiPlanKind;
  sinceDay: number;
  reasonAr: string;
  /** The nations it measures itself against. */
  rivals: number[];
  /** Where it is behind them, the worst first. */
  behind: ('income' | 'factories' | 'research' | 'army')[];
}

/** One nation's research. */
export interface ResearchState {
  /** Ids of finished items, those known at the start included. */
  done: string[];
  /** Items finished in this campaign. */
  finished: number;
  /** `total` and `done` count days of the research table. */
  active: { id: string; total: number; done: number }[];
  /** Table days done in one day; follows the research points each week. */
  speed: number;
  /** Students sent abroad each year: 0 to 2. */
  scholarships: number;
  classes: { homeDay: number; level: number }[];
}

export interface PuppetRelation {
  id: number;
  overlordIndex: number;
  puppetIndex: number;
  startedDay: number;
  active: boolean;
  /** 0 fully bound .. 100 free. */
  autonomy: number;
  /** The last autonomy step the news reported. */
  newsStep?: number;
  /** Nations that back its independence, each for a year. */
  supporters?: { country: number; untilDay: number }[];
  /** How it ended. */
  freedBy?: FreedomPathId | 'released';
}

export interface WarReparationTreaty {
  id: number;
  payerIndex: number;
  receiverIndex: number;
  /** Fraction of monthly treasury income (e.g. 0.12 = 12%). */
  treasurySharePct: number;
  /** Fraction of strategic resources diverted (e.g. 0.15 = 15%). */
  resourceSharePct: number;
  startedDay: number;
  expiresDay: number;
  active: boolean;
}

export interface DemilitarizationTreaty {
  id: number;
  targetIndex: number;
  enforcerIndex: number;
  maxMilSpendPct: number;
  startedDay: number;
  expiresDay: number;
  active: boolean;
}

export interface ZoneOccupationState {
  zoneId: string;
  originalOwnerIndex: number;
  occupierIndex: number;
  /** 0..100 local resistance in occupied enemy territory. */
  resistance: number;
  /** 0..100 local compliance in occupied enemy territory. */
  compliance: number;
  /** One-time loot status for current occupation. */
  looted: boolean;
  lootedDay: number | null;
  /** Scorched earth destruction status. */
  scorched: boolean;
  scorchedDay: number | null;
  /** Infrastructure/supply penalty (0..0.75) from looting or scorched earth. */
  infraDamage: number;
  /** First day of the unbroken foreign occupation (absent while the home nation holds the zone). */
  heldSinceDay?: number;
  /** 0..100 share of the zone's resources reaching the occupier (absent means none yet). */
  output?: number;
  /** Set when a third power took the zone by force from this occupier and has not decided yet. */
  seizedFromIndex?: number;
}

export const MERCENARY_CONTRACT_TYPES = [
  'armoredAssaultWing',
  'mountainRangers',
  'airGroundContractors',
  'maritimeRaiders',
] as const;
export type MercenaryContractType = (typeof MERCENARY_CONTRACT_TYPES)[number];

export interface MercenaryContract {
  id: number;
  type: MercenaryContractType;
  countryIndex: number;
  nameAr: string;
  divisionId: number;
  upfrontCostB: number;
  monthlyUpkeepB: number;
  hiredDay: number;
  active: boolean;
  /** Consecutive days at zero/insufficient treasury before disbanding (30-day grace period). */
  unpaidDays?: number;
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
  outcome: 'ongoing' | 'victory' | 'defeat';
  path: VictoryPath;
  defeatReason: DefeatReason;
  winnerCountryIndex: number;
  economicPct: number;
  blocPct: number;
  militaryPct: number;
  /** Backwards-compatible alias tracking best non-economic path progress. */
  regionalPct: number;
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
  lowStabilityDays: number;
  topAiRival: AiRivalProgress | null;
}

export const STRATEGIC_RESOURCES = ['oil', 'steel', 'aluminum', 'chromium', 'rareEarths'] as const;
export type StrategicResourceId = (typeof STRATEGIC_RESOURCES)[number];
export const STRATEGIC_RESOURCE_COUNT = 5;

export const STRATEGIC_RESOURCE_INDEX: Record<StrategicResourceId, number> = {
  oil: 0,
  steel: 1,
  aluminum: 2,
  chromium: 3,
  rareEarths: 4,
};

/** One change of world tension, for the list of causes on the screen. */
export interface TensionCause {
  day: number;
  /** Points added (or taken, when negative). */
  amount: number;
  reason: string;
  textAr: string;
  /** Country indexes, -1 when nobody in particular. */
  actor: number;
  target: number;
}

/** An AI enemy asks the player for peace. */
export interface PendingPeaceOffer {
  warId: number;
  from: number;
  day: number;
}

export interface ResourceTradeContract {
  id: number;
  importerIndex: number;
  exporterIndex: number;
  resource: StrategicResourceId;
  amount: number;
  civFactoriesAllocated: number;
  monthlyCostBillions: number;
  startedDay: number;
  active: boolean;
}

export interface FactoryLine {
  item: EquipmentType;
  /** 0..100: grows while the line keeps making the same item. */
  efficiency: number;
  active: boolean;
}

export interface ImportContract {
  buyer: number;
  supplier: number;
  item: EquipmentType;
  amount: number;
  daysLeft: number;
}

export interface Pledge {
  owner: number;
  partner: number;
  resource: StrategicResourceId;
  asset: 'civilianFactory' | 'militaryFactory' | 'company';
  amount: number;
  monthsLeft: number;
}

/** A lasting or timed tree effect on one nation. */
export interface TreeMod {
  nation: number;
  effects: Record<string, unknown>;
  /** Day it takes hold. */
  from: number;
  /** Day it lapses; -1 is never. */
  until: number;
  /** Its one-off values have been applied to the world. */
  started: boolean;
}

export interface PalestineState {
  status: 'occupied' | 'free';
  gauges: Record<Gauge, number>;
  /** Where each gauge rests once passing shocks are over; decisions move it. */
  anchors: Record<Gauge, number>;
  /** The gauges a month ago. */
  last: Record<Gauge, number>;
  /** Percent of the land under full Palestinian control (area A). */
  control: number;
  /** The part of it that stays without progress on the way of steadfastness. */
  controlBase: number;
  /** 0 open crossings, 100 full closure. */
  closure: number;
  /** Points of the talks on the final agreement, of 100. */
  talks: number;
  /** Israel holds back the tax money until this day. */
  clearanceHeldUntil: number;
  /** Gaza and the West Bank under two governments. */
  divided: boolean;
  freedDay: number;
  freedBy: LiberationWay | 'fall' | null;
  /** Ways whose conditions were met and announced. */
  readySaid: LiberationWay[];
  /** The day each decision and event of the Palestinian tree happened. */
  log: Record<string, number>;
}

export interface TreeState {
  /** iraqCrisisEnded, iraqRegimeFallen. */
  flags: string[];
  /** Events that have happened, with the option taken (0 when they offer none). */
  fired: Record<string, number>;
  mods: TreeMod[];
}

export interface Lease {
  tenant: number;
  lessor: number;
  asset: 'civilianFactory' | 'militaryFactory' | 'company';
  monthsLeft: number;
}

export interface ProductionLicense {
  country: number;
  item: EquipmentType;
}

export type ZoneWorkType = 'bridge' | 'militaryRoad';

export interface ZoneWork {
  zoneId: string;
  type: ZoneWorkType;
  builder: number;
  daysLeft: number;
}

export const BUILDING_TYPES = [
  'civilianFactory',
  'militaryFactory',
  'navalDockyard',
  'refinery',
  'extractionSite',
  'railwayLevel',
  'supplyHub',
  'airbase',
  'navalBase',
  'landFort',
  'coastalFort',
  'radar',
  'antiAir',
  'powerPlant',
  'fuelMunitionsSilo',
] as const;

export type BuildingType = (typeof BUILDING_TYPES)[number];
export const BUILDING_TYPE_COUNT = 15;

export const BUILDING_INDEX: Record<BuildingType, number> = {
  civilianFactory: 0,
  militaryFactory: 1,
  navalDockyard: 2,
  refinery: 3,
  extractionSite: 4,
  railwayLevel: 5,
  supplyHub: 6,
  airbase: 7,
  navalBase: 8,
  landFort: 9,
  coastalFort: 10,
  radar: 11,
  antiAir: 12,
  powerPlant: 13,
  fuelMunitionsSilo: 14,
};

export interface BuildQueueItem {
  id: number;
  type: BuildingType;
  progress: number;
  cost: number;
  treasuryPaid: number;
  startedDay: number;
  /** Civilian factories the player put on it, 1 to 10; absent: an even share. */
  factories?: number;
  /** For a power plant that is not a regular one. */
  plant?: PlantKind;
}

export interface PowerView {
  production: number;
  consumption: number;
  surplus: number;
  level: 'enough' | 'mild' | 'heavy' | 'deep';
  shortDays: number;
  /** Days before a shortage has an effect; null while there is enough. */
  graceDaysLeft: number | null;
  textAr: string;
  /** `each` and `total` in units of electricity; `workingPct` is how well they work today. */
  users: { type: BuildingType; count: number; each: number; total: number; workingPct: number }[];
  /** The full order in which buildings keep their power. */
  priority: BuildingType[];
  plants: PlantView[];
  /** Gas plants stop when the oil stock falls below this percent of its capacity. */
  gasStopPct: number;
}

/** One kind of power plant for one nation. */
export interface PlantView {
  kind: PlantKind;
  nameAr: string;
  descAr: string;
  count: number;
  /** Units one plant makes here (sun and wind differ by country), and what all of them make today. */
  output: number;
  made: number;
  /** Days with one factory on it. */
  days: number;
  priceB: number;
  upkeepPerYearB: number;
  /** Oil units a month. */
  fuelPerMonth: number;
  /** Price, upkeep and fuel of ten years for one unit of electricity here: the lowest suits the nation best. */
  costOfTenYearsB: number;
  running: boolean;
  /** Why it cannot be built yet. */
  reasonAr?: string;
}

export interface ConstructionView {
  /** Projects worked on at the same time; the rest of the queue waits. */
  projectLimit: number;
  /** Civilian factories not tied to import contracts, and those without a project. */
  factories: number;
  factoriesFree: number;
  maxFactoriesPerProject: number;
  /** Percent of speed each factory after the first adds. */
  extraFactoryPct: number;
  /** Points a day with one factory, after every bonus and penalty. */
  pointsPerFactory: number;
  /** What each building costs this nation now, in USD billions. */
  pricesB: Record<BuildingType, number>;
  /** In the order of the queue. `daysLeft` is null for a project that waits. */
  projects: { itemId: number; factories: number; auto: boolean; daysLeft: number | null }[];
}

export const COMPANY_SECTORS = [
  'energyMining',
  'constructionLogistics',
  'defenseIndustrial',
  'techComms',
] as const;

export type CompanySectorId = (typeof COMPANY_SECTORS)[number];
export const COMPANY_SECTOR_COUNT = 4;

export const COMPANY_SECTOR_INDEX: Record<CompanySectorId, number> = {
  energyMining: 0,
  constructionLogistics: 1,
  defenseIndustrial: 2,
  techComms: 3,
};

export type CompanyLevel = 1 | 2 | 3;

export const CONSCRIPTION_LAWS = [
  'volunteer',
  'limited',
  'extensive',
  'totalMobilization',
] as const;
export type ConscriptionLawId = (typeof CONSCRIPTION_LAWS)[number];
export const CONSCRIPTION_LAW_INDEX: Record<ConscriptionLawId, number> = {
  volunteer: 0,
  limited: 1,
  extensive: 2,
  totalMobilization: 3,
};

export const EQUIPMENT_TYPES = [
  'infantryGear',
  'armor',
  'artillery',
  'supportGear',
  'transportShips',
  'warships',
  'fighters',
  'casBombers',
  'transportPlanes',
  'antiTank',
  'antiAir',
  'multirole',
  'attackHeli',
  'transportHeli',
] as const;
export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];
export const EQUIPMENT_TYPE_COUNT = 14;
export const EQUIPMENT_INDEX: Record<EquipmentType, number> = {
  infantryGear: 0,
  armor: 1,
  artillery: 2,
  supportGear: 3,
  transportShips: 4,
  warships: 5,
  fighters: 6,
  casBombers: 7,
  transportPlanes: 8,
  antiTank: 9,
  antiAir: 10,
  multirole: 11,
  attackHeli: 12,
  transportHeli: 13,
};

export const BATTALION_TYPES = [
  'infantry',
  'armor',
  'artillery',
  'mountaineer',
  'marine',
  'paratrooper',
] as const;
export type BattalionType = (typeof BATTALION_TYPES)[number];

export const SPECIAL_FORCES_BATTALIONS: ReadonlySet<BattalionType> = new Set([
  'mountaineer',
  'marine',
  'paratrooper',
]);

export const SUPPORT_COMPANY_TYPES = ['radio', 'engineer', 'logistics', 'medical'] as const;
export type SupportCompanyType = (typeof SUPPORT_COMPANY_TYPES)[number];

export interface DivisionEquipmentCost {
  infantryGear: number;
  armor: number;
  artillery: number;
  supportGear: number;
}

export interface DivisionTerrainBonus {
  mountain: number;
  amphibious: number;
  airdrop: number;
  urban: number;
}

export interface DivisionStats {
  softAttack: number;
  hardAttack: number;
  defense: number;
  organization: number;
  speed: number;
  supplyUse: number;
  manpowerCost: number;
  equipmentCost: DivisionEquipmentCost;
  trainingDays: number;
  specialForcesBattalions: number;
  totalBattalions: number;
  terrainBonus: DivisionTerrainBonus;
}

export interface DivisionTemplate {
  id: string;
  nameAr: string;
  /** Up to 9 combat battalions (3x3 grid). */
  battalions: BattalionType[];
  /** Up to 4 unique support companies. */
  supportCompanies: SupportCompanyType[];
}

export interface DivisionUnit {
  id: number;
  countryIndex: number;
  templateId: string;
  nameAr: string;
  generalId: number | null;
  strength: number;
  organization: number;
  experience: number;
  stats: DivisionStats;
  createdDay: number;
  /** Phase 3-B theater position & movement state. */
  zoneId: string;
  targetZoneId: string | null;
  moveProgress: number;
  moveSeaZoneId: SeaZoneId | null;
  supplyStatus: number;
  /** Tile the division stands on (absent means the zone's main-city tile). */
  tileId?: string;
  /** Tiles still to walk, ending in `targetZoneId`. */
  path?: string[];
  /** Consecutive days without a supply path (absent means 0). */
  encircledDays?: number;
  /** Days spent standing still, up to 15 (absent means 0). */
  entrenchDays?: number;
  /** Retreat shock: no organization recovery up to and including this day. */
  noRecoveryUntilDay?: number;
  /** The last day it was driven off its ground: it recovers slowly for weeks, and not at all while the enemy is on its heels. */
  retreatedDay?: number;
  /** Riding the railway until arrival (strategic redeployment). */
  byRail?: boolean;
  /** Terrain the division is trained for, and the training under way. */
  terrainTraining?: 'desert' | 'mountain' | 'river';
  trainingTerrain?: 'desert' | 'mountain' | 'river';
  trainingDaysLeft?: number;
  /** Terrain kit carried (river: amphibious equipment). */
  terrainKit?: 'desert' | 'mountain' | 'river';
  /** Phase 4-A: True for PMC / Mercenary divisions (zero national manpower drain). */
  isMercenary?: boolean;
  mercenaryContractId?: number;
  /** Standing order to take every tile of this zone. */
  occupyZoneId?: string;
}

export interface DivisionTrainingOrder {
  id: number;
  countryIndex: number;
  templateId: string;
  nameAr: string;
  daysDone: number;
  totalDays: number;
  manpowerCommitted: number;
  equipmentCommitted: DivisionEquipmentCost;
  startedDay: number;
  /** The template as it stood when the order was given. */
  template?: DivisionTemplate;
}

export const GENERAL_TRAITS = [
  'desertFox',
  'armorExpert',
  'logisticsWizard',
  'fortressBuster',
] as const;
export type GeneralTraitId = (typeof GENERAL_TRAITS)[number];

export const ZONE_TERRAINS = ['plains', 'desert', 'mountain', 'urban', 'coastal'] as const;
export type ZoneTerrain = (typeof ZONE_TERRAINS)[number];

export const SEA_ZONES = [
  'arabian_gulf',
  'strait_of_hormuz',
  'red_sea',
  'bab_el_mandeb',
  'mediterranean',
  'black_sea',
  'south_china_sea',
  'atlantic',
  'pacific',
  'indian_ocean',
] as const;
export type SeaZoneId = (typeof SEA_ZONES)[number];

export interface SeaCrossingLink {
  targetZoneId: string;
  seaZoneId: SeaZoneId;
}

export interface StrategicZoneDef {
  id: string;
  countryIndex: number;
  countryId: string;
  nameAr: string;
  lng: number;
  lat: number;
  terrain: ZoneTerrain;
  hasPort: boolean;
  hasAirbase: boolean;
  landNeighbors: string[];
  seaLinks: SeaCrossingLink[];
}

export interface ActiveBattle {
  id: number;
  zoneId: string;
  /** Tile being fought over (absent means the zone's main-city tile). */
  tileId?: string;
  lng: number;
  lat: number;
  attackerIndex: number;
  defenderIndex: number;
  attackerDivisionIds: number[];
  defenderDivisionIds: number[];
  /** 0..100 (>50 attacker advantage, <50 defender advantage). */
  progress: number;
  isAmphibious: boolean;
  isAirdrop: boolean;
  startedDay: number;
  attackerCasualties: number;
  defenderCasualties: number;
}

export const NAVAL_MISSIONS = [
  'supremacy',
  'escortConvoys',
  'raidConvoys',
  'amphibiousSupport',
] as const;
export type NavalMissionType = (typeof NAVAL_MISSIONS)[number];

export interface NavalFleet {
  id: number;
  countryIndex: number;
  nameAr: string;
  seaZoneId: SeaZoneId;
  lng: number;
  lat: number;
  warships: number;
  transportShips: number;
  mission: NavalMissionType;
  /** Sea tile the fleet is on (absent means the zone's main tile). */
  tileId?: string;
  /** Sea tiles still to sail. */
  path?: string[];
}

export interface ConvoyRoute {
  id: number;
  ownerIndex: number;
  partnerIndex: number;
  kind: 'trade' | 'supply';
  seaZoneId: SeaZoneId;
  lng: number;
  lat: number;
  /** Number of commercial merchant ships assigned to this route. */
  count: number;
  status: 'active' | 'raided' | 'disrupted';
  efficiency: number;
  /** Sea tiles the merchant ships sail, from the partner's waters to the owner's. */
  path?: string[];
}

export const AIR_MISSIONS = ['airSuperiority', 'cas'] as const;
export type AirMissionType = (typeof AIR_MISSIONS)[number];

export interface AirZoneAssignment {
  id: number;
  countryIndex: number;
  /** Either a StrategicZoneDef.id or a SeaZoneId. */
  targetZoneId: string;
  mission: AirMissionType;
  fighters: number;
  casBombers: number;
}

export interface CommandErrorNotice {
  code: string;
  messageAr: string;
  day: number;
  countryIndex: number;
}

export interface MilitaryOfficer {
  id: number;
  countryIndex: number;
  nameAr: string;
  role: 'fieldMarshal' | 'general';
  level: number;
  xp: number;
  xpToNext: number;
  attack: number;
  defense: number;
  planning: number;
  logistics: number;
  traits: GeneralTraitId[];
  availableTraitPoints: number;
  /** Only used by generals: up to 4 assigned division IDs. */
  assignedDivisionIds: number[];
  /** Country the general's front has an attack plan against (set by assigning a frontline). */
  planTargetIndex?: number;
  /** Attack bonus in percent built up by preparation, 0..20 (absent means 0). */
  planBonusPct?: number;
}

export interface StrategicResourceSummary {
  resource: StrategicResourceId;
  baseProd: number;
  prod: number;
  cons: number;
  imported: number;
  exported: number;
  net: number;
  deficit: number;
  stockpile: number;
  stockpileCap: number;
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
      eduBudget?: BudgetPillarLevel;
      secBudget?: BudgetPillarLevel;
      welfareBudget?: BudgetPillarLevel;
    }
  | { type: 'startFocus'; country: number; focusId: string }
  | { type: 'stockpileAmmo'; country: number; kind: 'missiles' | 'drones' | 'interceptors' }
  | { type: 'improveRelations'; country: number; target: number }
  | { type: 'formAlliance'; country: number; target: number }
  | { type: 'breakAlliance'; country: number; target: number }
  | { type: 'sendWarAid'; country: number; target: number; kind: AidKind }
  | { type: 'callAllyToWar'; country: number; ally: number; enemy: number }
  | { type: 'askForVote'; country: number; target: number }
  | { type: 'requestAccess'; country: number; host: number }
  | { type: 'cancelAccess'; country: number; host: number }
  | { type: 'joinRegionalWar'; country: number; side: number; enemy: number }
  | { type: 'imposeSanctions'; country: number; target: number }
  | { type: 'liftSanctions'; country: number; target: number }
  | { type: 'declareWar'; country: number; target: number; allowSurprise?: boolean; casusBelliId?: number }
  | { type: 'justifyCasusBelli'; country: number; target: number; cbType: CasusBelliType }
  | { type: 'cancelCasusBelli'; country: number; cbId: number }
  | { type: 'issueGuarantee'; country: number; target: number }
  | { type: 'revokeGuarantee'; country: number; target: number }
  | { type: 'submitPeaceDemand'; country: number; conferenceId: number; demand: PeaceDemandInput }
  | { type: 'passPeaceConference'; country: number; conferenceId: number }
  | { type: 'finalizePeaceConference'; country: number; conferenceId: number }
  | { type: 'lootZone'; country: number; zoneId: string }
  | { type: 'scorchedEarth'; country: number; zoneId: string }
  | { type: 'hireMercenary'; country: number; contractType: MercenaryContractType }
  | { type: 'dismissMercenary'; country: number; contractId: number }
  | { type: 'proposePeace'; country: number; target: number }
  | { type: 'upgradeIndustry'; country: number }
  | { type: 'saveTankDesign'; country: number; design: TankDesignConfig }
  | { type: 'proposeUnscResolution'; country: number; target: number; resolutionType: UnscResolutionType }
  | { type: 'lobbyP5Veto'; country: number; p5Country: number }
  | { type: 'resolveNewspaperChoice'; country: number; eventId: number; choiceId: string }
  | { type: 'enableFreeplay'; country: number }
  | { type: 'investForeign'; country: number; target: number; projectType: InvestmentProjectType }
  | { type: 'buyArmsPackage'; country: number; packageId: string }
  | { type: 'listCustomTankExport'; country: number; priceBillions: number }
  | { type: 'unlistCustomTankExport'; country: number }
  | { type: 'proposeBlocMotion'; country: number; blocId: BlocId; motion: BlocMotionType; target?: number }
  | {
      type: 'launchCyberOp';
      country: number;
      target: number;
      opType: CyberOpType;
      falseFlagTarget?: number;
    }
  | { type: 'setDeterrenceDoctrine'; country: number; doctrine: DeterrenceDoctrine }
  | { type: 'stockpileStrategicMunitions'; country: number }
  | { type: 'signalDeterrence'; country: number; target: number }
  | { type: 'deescalateCrisis'; country: number; target: number }
  | { type: 'createResourceTrade'; country: number; exporter: number; resource: StrategicResourceId; amount: number }
  | { type: 'cancelResourceTrade'; country: number; contractId: number }
  /** Buildings that keep their electricity first, in this order; those left out follow in the usual one. */
  /** Repairs the factories of an occupied zone. */
  | { type: 'repairOccupied'; country: number; zoneId: string }
  | { type: 'setGasStop'; country: number; pct: number }
  | { type: 'setPowerPriority'; country: number; order: BuildingType[] }
  /** 1 to 10 civilian factories on a project of the queue; null: an even share again. */
  | { type: 'setProjectFactories'; country: number; itemId: number; factories: number | null }
  | {
      type: 'queueBuilding';
      country: number;
      buildingType: BuildingType;
      /** Which kind of `powerPlant`; absent: a regular one. */
      plant?: PlantKind;
      /** Civilian factories on the project, 1 to 10; absent: an even share of the free ones. */
      factories?: number;
      /** Queue as many as money, slots, the queue and the building cap allow. */
      max?: boolean;
      /** Put the new projects ahead of the ones already queued. */
      toTop?: boolean;
    }
  | { type: 'cancelBuilding'; country: number; itemId: number }
  | { type: 'upgradeCompany'; country: number; sector: CompanySectorId }
  | { type: 'setConscriptionLaw'; country: number; law: ConscriptionLawId }
  | { type: 'rentCapacity'; country: number; lessor: number; asset: Lease['asset'] }
  | { type: 'buyLicense'; country: number; seller: number; item: EquipmentType }
  | { type: 'buyTechTransfer'; country: number; seller: number }
  | { type: 'sellResource'; country: number; importer: number; resource: StrategicResourceId; amount: number }
  | { type: 'pledgeForResource'; country: number; partner: number; resource: StrategicResourceId; asset: Pledge['asset'] }
  | { type: 'upgradeAntiShip'; country: number }
  | { type: 'setLineItem'; country: number; line: number; item: EquipmentType }
  | { type: 'setLineActive'; country: number; line: number; active: boolean }
  | { type: 'buildZoneWork'; country: number; zoneId: string; work: ZoneWorkType }
  | { type: 'trainTerrain'; country: number; divisionId: number; terrain: 'desert' | 'mountain' | 'river' }
  | { type: 'assignTerrainKit'; country: number; divisionId: number; terrain: 'desert' | 'mountain' | 'river' | null }
  | { type: 'purchaseTerrainKit'; country: number; terrain: 'desert' | 'mountain' | 'river'; amount: number }
  | { type: 'purchaseEquipment'; country: number; equipmentType: EquipmentType; amount: number }
  | { type: 'saveDivisionTemplate'; country: number; template: DivisionTemplate }
  | { type: 'queueDivisionTraining'; country: number; templateId: string; nameAr?: string }
  | { type: 'cancelDivisionTraining'; country: number; orderId: number }
  | { type: 'disbandDivision'; country: number; divisionId: number }
  | { type: 'assignDivisionToGeneral'; country: number; divisionId: number; generalId: number | null }
  | { type: 'selectOfficerTrait'; country: number; officerId: number; trait: GeneralTraitId }
  | { type: 'recruitGeneral'; country: number; nameAr?: string }
  | { type: 'railRedeploy'; country: number; divisionId: number; targetZoneId: string }
  | { type: 'moveDivision'; country: number; divisionId: number; targetZoneId: string; airdrop?: boolean; targetTileId?: string }
  | {
      type: 'assignFrontline';
      country: number;
      targetCountry: number;
      generalId?: number;
      divisionIds?: number[];
    }
  | {
      type: 'deployFleet';
      country: number;
      seaZoneId: SeaZoneId;
      warships: number;
      transportShips: number;
      mission: NavalMissionType;
      nameAr?: string;
    }
  | {
      type: 'setFleetMission';
      country: number;
      fleetId: number;
      seaZoneId?: SeaZoneId;
      mission: NavalMissionType;
  seaTileId?: string;
    }
  | { type: 'purchaseConvoys'; country: number; amount: number }
  | {
      type: 'assignAirMission';
      country: number;
      targetZoneId: string;
      mission: AirMissionType;
      fighters: number;
      casBombers: number;
    }
  | { type: 'recallAirMission'; country: number; assignmentId: number }
  | {
      type: 'setFrontPlan';
      country: number;
      targetCountry: number;
      /** One general, or several under the field marshal. */
      generalIds: number[];
      /** Absent: every own tile touching the target. */
      frontTiles?: string[];
      /** Absent: the enemy zones behind the front. */
      goalTiles?: string[];
      /** Changes an existing plan in place of drawing a new one. */
      planId?: number;
    }
  | { type: 'startFrontPlan'; country: number; planId: number }
  | { type: 'pauseFrontPlan'; country: number; planId: number }
  | { type: 'deleteFrontPlan'; country: number; planId: number }
  | { type: 'occupyZone'; country: number; divisionIds: number[]; zoneId: string }
  | { type: 'acceptCeasefire'; country: number; warId: number }
  | { type: 'refuseCeasefire'; country: number; warId: number }
  | { type: 'transportDivisions'; country: number; divisionIds: number[]; portZoneId: string }
  | { type: 'enactGovDecision'; country: number; decisionId: string }
  | { type: 'takeLoan'; country: number; amountB: number }
  | { type: 'repayLoan'; country: number; amountB: number }
  /** The player's subject state asks its overlord for more autonomy. */
  | { type: 'requestAutonomy'; country: number }
  /** The player's subject state fights for its freedom. */
  | { type: 'declareIndependence'; country: number }
  /** An overlord lets a subject go. */
  | { type: 'releaseSubject'; country: number; subject: number }
  /** A rival of the overlord backs a subject. */
  | { type: 'supportIndependence'; country: number; subject: number }
  | { type: 'startResearch'; country: number; itemId: string }
  | { type: 'cancelResearch'; country: number; itemId: string }
  /** Students sent abroad every year: level 0 to 2. */
  | { type: 'setVictoryConditions'; country: number; enabled: boolean }
  | { type: 'setScholarships'; country: number; level: number }
  | DevCommand;

/** What the three victory paths measure for one nation. Yes/no values are 0 or 1. */
export interface VictoryNumbers {
  gdpShare: number;
  debt: number;
  stability: number;
  members: number;
  leads: number;
  strongest: number;
  passages: number;
  seaZones: number;
  armyRank: number;
  armyPower: number;
  armyShare: number;
  capitalKept: number;
}

/** A nation's numbers at the start of the campaign. */
export interface VictoryStart {
  gdpShare: number;
  members: number;
  armyRank: number;
  armyPower: number;
  armyShare: number;
  passages: number;
  seaZones: number;
  /** It already met the security path, or any path, in 2000. */
  metSecurity: boolean;
  metAny: boolean;
}

export interface VictoryHold {
  /** Days in a row the conditions of each path have held. */
  days: Record<Exclude<VictoryPath, 'none'>, number>;
  /** The running month: its samples are averaged at its end. */
  month: { fromDay: number; samples: number; sum: Partial<Record<keyof VictoryNumbers, number>> };
}

export interface SimStats {
  warsStarted: number;
  warsEnded: number;
  alliancesFormed: number;
  sanctionsImposed: number;
  focusesCompleted: number;
  industryUpgrades: number;
  unscPassed: number;
  unscVetoed: number;
  foreignInvestments: number;
  armsDeals: number;
  tankExportsSold: number;
  blocVotesPassed: number;
  cyberOpsLaunched: number;
  falseFlagsExposed: number;
  satellitesUnlocked: number;
  deterrenceAlerts: number;
  nemesisCounterMoves: number;
  leaderTransitions: number;
  crisesResolved: number;
  buildingsCompleted: number;
  companyUpgrades: number;
  resourceTradesCreated: number;
  conscriptionChanges: number;
  divisionsDeployed: number;
  officerLevelUps: number;
  battlesStarted: number;
  battlesResolved: number;
  convoysRaided: number;
  airdropsExecuted: number;
  casStrikes: number;
  casusBellisJustified: number;
  surpriseWarsDeclared: number;
  peaceConferencesResolved: number;
  zonesLooted: number;
  scorchedEarthActions: number;
  mercenariesHired: number;
  mercenariesDisbanded: number;
  subjectsMade: number;
  subjectsFreed: number;
}

export type AidKind = 'cash' | 'ammo';

/** One shipment of war aid and what became of the debt. */
export interface Favor {
  creditor: number;
  debtor: number;
  /** The day the state last changed. */
  day: number;
  aidDay: number;
  state: 'owed' | 'promisedVote' | 'spent';
}

export interface MonthlyCashflowBreakdown {
  /** Resource sales included. */
  income: number;
  expenses: number;
  military: number;
  investments: number;
  /** Resource purchases included. */
  domestic: number;
  net: number;
  /** What resource contracts bring (+) or cost (-) each month; already inside the figures above. */
  contractsNet?: number;
  /** What the army costs beyond its budget; already inside `military`. */
  upkeepExtra?: number;
  /** Upkeep of the power plants; already inside `domestic`. */
  powerPlants?: number;
}

/** Monthly cost of the armed forces, in USD billions. */
export interface ForceUpkeep {
  divisionsB: number;
  shipsB: number;
  aircraftB: number;
  totalB: number;
  /** The military budget pays this much of it. */
  budgetB: number;
  /** The rest, taken from the treasury on top of the budget. */
  extraB: number;
}

export interface MoneyTroubleView {
  /** 0 none, 1 warning, 2 dearer credit, 3 lower readiness and stability. */
  level: 0 | 1 | 2 | 3;
  overdraftB: number;
  titleAr?: string;
  effectAr?: string;
  helpAr?: string;
}

export interface PoliticalPowerBreakdown {
  economy: number;
  military: number;
  leaders: number;
  focusTree: number;
  total: number;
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
  campaignMode: CampaignMode;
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

  // Monthly Treasury & Liquid Cashflow (Phase 1-B)
  treasury: Float64Array; // liquid reserves in USD Billions
  monthlyIncome: Float64Array; // USD Billions / 30 days
  monthlyExpenses: Float64Array; // USD Billions / 30 days
  monthlyNet: Float64Array; // USD Billions / 30 days

  // Political Power (Phase 1-B)
  politicalPower: Float64Array; // accumulated political capital
  dailyPoliticalPowerGain: Float64Array; // daily gain rate

  // Strategic Resources, Construction & Specialized Companies (Phase 2-A)
  resourceBaseProd: Float64Array; // length n * 5
  resourceProd: Float64Array; // length n * 5
  resourceCons: Float64Array; // length n * 5
  resourceNet: Float64Array; // length n * 5
  resourceDeficit: Float64Array; // length n * 5
  resourceStockpile: Float64Array; // length n * 5
  resourceTrades: ResourceTradeContract[];
  nextTradeContractId: number;

  buildings: Uint16Array; // length n * 15
  buildingSlotsMax: Uint16Array; // length n
  buildQueue: BuildQueueItem[][]; // length n
  /** Days in a row without enough electricity, by nation. */
  powerShortDays: number[];
  /** Plants that are not regular, by nation; `buildings.powerPlant` counts them too. */
  plants: Partial<Record<PlantKind, number>>[];
  /** Percent of the oil stock below which gas plants stop, where the player changed it. */
  gasStopPct: Record<number, number>;
  /** What keeps its power first in a deep shortage; empty: the usual order. */
  powerPriority: BuildingType[][];
  /** Power users other than factories finished since 2000, oldest first, as building indexes. */
  builtSince2000: number[][];
  nextBuildItemId: number;

  companies: Uint8Array; // length n * 4 (levels 1..3)

  // Interactive Policy Levers per country
  taxLevel: Float64Array; // % of GDP (10..38)
  milSpendPct: Float64Array; // % of GDP (0.5..15)
  infraInvestment: Float64Array; // % of GDP (0..6)
  debtRepayment: Float64Array; // % of GDP (0..5)

  // Merged Domestic Finance: Corruption + 3-Pillar Budget (M2.5-A)
  corruption: Float64Array; // 0..100 administrative corruption index
  eduBudget: Float64Array; // 0 (low) | 1 (balanced) | 2 (high)
  secBudget: Float64Array; // 0 (low) | 1 (balanced) | 2 (high)
  welfareBudget: Float64Array; // 0 (low) | 1 (balanced) | 2 (high)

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

  // Military: Ammo Economy L1 (ground/air/naval power comes from divisions, equipment & fleets)
  missiles: Float64Array;
  drones: Float64Array;
  interceptors: Float64Array;

  // Manpower & Conscription Laws, Equipment Stockpile, Divisions & Command Hierarchy (Phase 3-A)
  conscriptionLaw: Uint8Array; // length n (0..3)
  manpowerPool: Float64Array; // length n (available personnel)
  manpowerUsed: Float64Array; // length n (deployed + training personnel)
  equipmentStockpile: Float64Array; // length n * 14
  /** What each nation's factory lines make, and how well. */
  factoryLines: FactoryLine[][];
  /** Arms bought abroad and still on the way. */
  importContracts: ImportContract[];
  /** Bridges and military roads, finished (daysLeft 0) or under way. */
  zoneWorks: ZoneWork[];
  /** What the decision tree files and their events have changed. */
  treeState: TreeState;
  /** The occupation of Palestine, its gauges and its ways out (E14). */
  palestine: PalestineState;
  /** Who owes whom for war aid (see favors.ts). */
  favors: Favor[];
  /** Rights to march through a friend's land (see access.ts). */
  militaryAccess: Array<{ guest: number; host: number; untilDay: number }>;
  /** The day an AI nation last brought the player an offer. */
  lastOfferDay: number;
  /** The day the player turned an offer down, by "kind:nation". */
  declinedOffers: Record<string, number>;
  /** Fresh peaces an AI respects: it does not attack the other side again before the day given. */
  truces: Array<{ a: number; b: number; untilDay: number }>;
  /** Foreign factories and companies rented by the month. */
  leases: Lease[];
  /** Weapons a nation may build under licence. */
  licenses: ProductionLicense[];
  /** Factories and companies working for a resource supplier. */
  pledges: Pledge[];
  /** 1 once a nation's multirole fighters carry anti-ship missiles. */
  antiShipMissiles: Uint8Array; // length n
  /** Army experience, spent on terrain training. */
  armyXp: Float64Array; // length n
  /** Terrain kit sets in stock: desert, mountain, amphibious. */
  terrainKits: Float64Array; // length n * 3
  equipmentWeeklyProd: Float64Array; // length n * 14 (cached weekly production)
  divisionTemplates: DivisionTemplate[][]; // length n
  divisions: DivisionUnit[][]; // length n
  divisionTrainingQueue: DivisionTrainingOrder[][]; // length n
  nextDivisionId: number;
  nextTrainingOrderId: number;
  fieldMarshals: MilitaryOfficer[]; // length n (1 per nation)
  generals: MilitaryOfficer[][]; // length n
  nextOfficerId: number;

  // Strategic Zones, Ground Battles, Naval Fleets/Convoys & Air/CAS (Phase 3-B)
  /** Occupied zone overrides: zoneId -> controlling countryIndex (only stored when != default owner). */
  /** Tiles held by someone other than the holder of their zone. */
  tileControl: Record<string, number>;
  zoneControl: Record<string, number>;
  /** CAS-damaged logistics penalty per zoneId (0..0.45). */
  zoneLogisticsDamage: Record<string, number>;
  activeBattles: ActiveBattle[];
  nextBattleId: number;
  /** Commercial / Merchant ships pool per nation (distinct from military warships/transportShips). */
  merchantConvoys: Float64Array;
  convoyRoutes: ConvoyRoute[];
  nextConvoyRouteId: number;
  fleets: NavalFleet[];
  nextFleetId: number;
  airAssignments: AirZoneAssignment[];
  nextAirAssignmentId: number;
  lastCommandError: CommandErrorNotice | null;

  // Defense Industry (L0–L3) & National Tank Customizer (M2)
  industryLevel: Uint8Array;
  industryUpgradeDaysLeft: Int16Array;
  domesticEquipmentShare: Float32Array;
  customTank: (TankDesignConfig | null)[];
  customTankStats: (TankCalculatedStats | null)[];
  /** 1 if the country explicitly designed/modernized a national tank during the campaign. */
  customTankDesigned: Uint8Array;
  /** Number of decisive major wars won by each country. */
  warsWon: Uint16Array;
  /** Consecutive days with stability < 10 (180 days = Internal Collapse loss). */
  lowStabilityDays: Uint16Array;
  /** Deprecated: a military defeat makes the player a subject and ends nothing. Always false in new games. */
  playerMilitaryDefeat: boolean;
  /** True after player opts into Freeplay past campaign end. */
  freeplayMode: boolean;
  /** Previous quarterly GDP ranks (1-based) for World Ledger rank-change indicators. */
  prevGdpRank: Int16Array;
  /** Baseline count of key nations with relations >= 75 at Day 0 (prevents Day-0 instant bloc victory). */
  initialHighRelCount: Uint8Array;
  /** 1 once a nation's capital has ever been held by another. */
  capitalLost: Uint8Array;

  // Diplomacy & Conflicts
  relations: Float32Array; // n * n (-100..+100)
  baseRelations: Float32Array; // n * n
  alliances: Uint8Array; // n * n symmetric (0 | 1)
  sanctions: Uint8Array; // n * n directed (actor -> target: 0 | 1)
  wars: War[];
  nextWarId: number;

  // Phase 4-A: Casus Belli, World Tension, Peace Conferences, Occupation & Mercenaries
  /** Global World Tension (0..100), kept synchronized with legacy `tension`. */
  worldTension: number;
  /** The part of world tension that dated historical events brought. */
  scriptedTension: number;
  worldWar: WorldWarState;
  casusBellis: CasusBelli[];
  nextCasusBelliId: number;
  defensiveGuarantees: DefensiveGuarantee[];
  nextGuaranteeId: number;
  /** Dated crises under way, and the ones that have had their day. */
  datedCrises: { open: { id: string; untilDay: number; awake: number; nextDay: number }[]; done: string[] };
  peaceConferences: PeaceConference[];
  /** Factories in ruins on occupied land, by zone. */
  warRuins: Record<string, WarRuin>;
  /** The last finished wars. */
  warSummaries: WarSummary[];
  nextPeaceConferenceId: number;
  puppets: PuppetRelation[];
  warReparations: WarReparationTreaty[];
  demilitarized: DemilitarizationTreaty[];
  nextTreatyId: number;
  zoneOccupation: Record<string, ZoneOccupationState>;
  /** Zones signed over in a peace treaty, by zone id. */
  annexedZones: Record<string, AnnexedZone>;
  /** `kind:from:to` -> first day the step is allowed again (cooldowns.ts). */
  /** Where every nation stood in 2000, by country index. */
  victoryStart: VictoryStart[];
  /** Free play is false: the paths are still measured, but no victory ends the campaign. */
  victoryEnabled: boolean;
  frontPlans: FrontPlan[];
  nextFrontPlanId: number;
  /** Developer mode (E13): whether it is on, and whether any of its orders was ever used. */
  devMode: boolean;
  devUsed: boolean;
  /** The player's tree decisions ignore their dates. */
  devIgnoreTreeDates: boolean;
  /** The latest changes of world tension with their causes, oldest first (worldTension.ts). */
  tensionLog: TensionCause[];
  /** What everyday friction has added to world tension this month. */
  tensionRoutine: number;
  /** Peace offers of AI enemies that wait for the player's answer. */
  peaceOffers: PendingPeaceOffer[];
  /** The player's own view is without fog. */
  devReveal: boolean;
  /** The time jump under way, or the last one. */
  devJob: DevJob | null;
  devScenario: { id: DevScenarioId; step: number } | null;
  /** How long the player has held each victory path. */
  victoryHold: VictoryHold;
  actionCooldowns: Record<string, number>;
  /** Government decisions under way. */
  govDecisions: { country: number; id: string; endsDay: number }[];
  /** `country:decision` -> the day it may be taken again. */
  govReadyDay: Record<string, number>;
  /** How often a government repeated a decision, and the last day, by country and id. */
  govUses: Record<string, { count: number; day: number }>;
  /** USD billions still owed on government loans, by country index. */
  loans: Record<number, number>;
  /** By country. */
  research: ResearchState[];
  /** By country; null until the first review. */
  aiPlans: (AiPlan | null)[];
  /** Upkeep of the army for each dollar of income per person, by country (upkeep.ts). */
  upkeepWage: number[];
  /** The player's balance so far this month, day by day, so that a setting changed for one day counts for one day. */
  cashAccrual: { country: number; days: number; netB: number };
  /** The last step of a bankruptcy the player was told about. */
  moneyWarned: number;
  /** Oil price at the last shock in the news; 0 before the first. */
  lastOilShockPrice: number;
  /** The low-stability warning was given; it rearms above 25. */
  stabilityWarned: boolean;
  mercenaryContracts: MercenaryContract[];
  nextMercenaryContractId: number;

  // UN Security Council, Veto & Arms Leverage (M2)
  unscResolutions: UnscResolution[];
  unscActiveMeasures: UnscActiveMeasure[];
  nextResolutionId: number;
  vetoProtection: (VetoProtection | null)[];

  // Influence, Foreign Investments & Global Arms Market (M2.5-B)
  influence: Float32Array; // n * n directed (investor -> target: 0..100)
  investmentIncomePct: Float64Array; // passive fiscal revenue bonus (% of GDP)
  foreignInvestments: ForeignInvestment[];
  nextInvestmentId: number;
  armsOriginWeights: Record<string, number>[]; // dynamic foreign/export arms weights per country
  armsDeals: ArmsMarketDeal[];
  nextArmsDealId: number;
  customTankListings: CustomTankExportListing[];

  // Unified Economic (OPEC+) & Defense Blocs (M2.5-B)
  blocs: BlocState[];
  blocVotes: BlocVoteRecord[];
  nextBlocVoteId: number;
  oilPrice: number; // live USD/bbl (baseline ~$28 in 2000)
  opecOilModifier: number; // quota supply-pressure modifier (-0.35 .. +0.45)
  lastOilNewsDay: number;

  // Focus Tree state per country
  activeFocus: (ActiveFocusState | null)[];
  completedFocuses: string[][];

  // Shadow War, Cyber Operations & Orbital Satellites (M3-A)
  satellites: Uint8Array;
  shadowOps: ShadowWarOperation[];
  nextShadowOpId: number;
  /** Directed threat bias from attributed/misattributed shadow ops (target * n + perceivedActor: 0..100). */
  shadowThreatBias: Float32Array;

  // Advanced Munitions Economy, Nuclear Deterrence, Nemesis AI & Historical Succession (M3-B)
  strategicMunitions: Float64Array; // 0..100 strategic munitions reserve index
  deterrenceDoctrine: Uint8Array; // 0 = CONVENTIONAL_ONLY, 1 = THRESHOLD_AMBIGUITY, 2 = SECOND_STRIKE_DOCTRINE
  escalationLevel: Uint8Array; // 0..4 escalation ladder stage per country
  lastDeterrenceNewsDay: number;
  nemesis: NemesisState;
  activeLeaderIds: string[];
  lastSuccessionYear: number;
  crises: CrisesState;

  // Global market, energy & World Pulse economic cycles / newspaper (M2.5-A)
  market: MarketState;
  globalEnergyCycle: number;
  lastGlobalEnergyEventId: number;
  lastEconomicCycleEventId: number;
  tension: number;
  economicCycle: EconomicCyclePhase;
  economicCycleDaysInPhase: number;
  economicCycleNextShiftDay: number;
  activeNewspaper: NewspaperEvent | null;
  /** News waiting for the current one to be answered, oldest first. */
  newspaperQueue: NewspaperEvent[];
  newspaperHistory: NewspaperHistoryEntry[];
  triggeredNewspaperKeys: string[];
  nextNewspaperId: number;
  earlyDilemmaDay: number;
  lastRecessionNewsDay: number;

  // Hysteresis, causality & victory
  flags: Uint16Array;
  lastCause: Int32Array;
  events: CausalEvent[];
  causalLinks: CausalLink[];
  nextEventId: number;
  victory: VictoryStatus;
  commands: PlayerCommand[];
  stats: SimStats;

  // Counters
  dailyTicks: number;
  weeklyTicks: number;
  monthlyTicks: number;
}
