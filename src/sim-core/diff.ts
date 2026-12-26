import { votePromised } from './favors';
import { buildDealings, type DealingsView } from './diplomacyView';
import type {
  DefenseIndustryLevel,
  TankCalculatedStats,
  TankDesignConfig,
} from '../data/profiles/extendedTypes';
import { decisionBlock, nationTree, opensOnDate, type TreeBlock } from './systems/treeRules';
import type { Lease } from './types';
import { getResourcePrice } from './strategicResources';
import { STRATEGIC_RESOURCES, type Pledge, type StrategicResourceId } from './types';
import { canProduceLocally } from './production';
import { EQUIPMENT_TYPES, type FactoryLine, type ImportContract } from './types';
import { zoneNeedsWork } from './construction';
import { buildSubjectStates } from './subjects';
import { getPendingCeasefireOffers, type CeasefireOffer } from './peaceConference';
import { plansOf } from './frontPlans';
import { playerWarJoiners, SURPRISE_WAR_TENSION, type WarJoiner } from './warJoiners';
import { listCooldowns, type CooldownKind } from './cooldowns';
import { getCountryStrategicZones, getZoneOwner } from './theater';
import type { ZoneWorkType } from './types';
import { divisionCapabilities } from './combat';
import { terrainPenalty, type TerrainCapability, type TerrainObstacle } from './terrainPenalty';
import { kitStock, TERRAIN_FOCUSES } from './terrainPrep';
import { marchEtaDays } from './combat';
import { buildBattleReport, buildWarReport, type BattleReport, type WarReport } from './warReport';
import { getBuildingCount } from './construction';
import {
  buildAnnexedZones,
  buildDivisionStatus,
  buildStabilityWarning,
  buildVictoryProgress,
  buildZoneProgress,
} from './engineViews';
import { buildGovDecisions } from './govDecisions';
import { buildLoanQuotes, loanDebtB } from './loans';
import { buildSeaTransport, type SeaTransportView } from './seaTransport';
import { playerEstimate, playerIntelLevel, playerViewer, watchedTiles } from './fogOfWar';
import { buildAiInsight, buildDevView } from './devView';
import type { DevAiInsight, DevView } from './devTypes';
import { getLandTiles } from '../data/tiles';
import { getTileOwner } from './theater';
import { previewCyberOp, type CyberPreview } from './shadowWar';
import { getAirbaseCapacity } from './air';
import { getCountryCompanyLevels } from './companies';
import {
  getBuildingSlotsUsed,
  getCountryBuildingsRecord,
  getEffectiveBuildingSlotsMax,
  buildConstructionView,
  getSupplyThroughput,
  isCoastalCountry,
} from './construction';
import { getDeterrenceCountrySummary } from './deterrence';
import { isCountryDemilitarized } from './diplomacyWar';
import { getSpecialForcesStatus } from './divisions';
import { buildPalestineView, type PalestineView } from './palestineView';
import type { SupportCompanyType } from './types';
import { buildFuelView } from './fuel';
import { getResourceStockpileCap } from './strategicResources';
import { buildPowerView, getPowerEfficiency } from './power';
import { divisionsInZone, zoneCapacity } from './theater';
import { buildOccupiedIndustry } from './warRuins';
import { playerWarSummaries } from './warSummary';
import type { ConstructionView, FuelView, OccupiedIndustryView, PowerView, WarSummary } from './types';
import { buildResearchView } from './research';
import { listNotResearched } from './researchValues';
import { buildMoneyTrouble } from './moneyTrouble';
import { computeCashflow, computeForceUpkeep, computePoliticalPowerBreakdown } from './economy';
import { getCountryEquipmentRecord, getCountryEquipmentWeeklyProdRecord } from './equipment';
import { getIndustryUpgradeQuote, getUnlockedSatellites } from './industry';
import { getConscriptionLaw, getCountryMaxManpower } from './manpower';
import { getActiveMercenaryContracts, getMercenaryMonthlyUpkeepB } from './mercenaries';
import { getCountryStrategicResourceSummary } from './strategicResources';
import { crisisViews } from './crises';
import { getActiveLeadershipView } from './succession';
import type {
  AnnexedZone,
  DivisionStatusView,
  FrontPlan,
  GovDecisionView,
  LoanQuoteView,
  ResearchView,
  StabilityWarningView,
  SubjectStateView,
  VictoryProgressView,
  ZoneProgressView,
  ActiveBattle,
  ActiveFocusState,
  ActiveLeaderSummary,
  ActiveMinisterSummary,
  AirZoneAssignment,
  ArmsLeverageReport,
  ArmsMarketDeal,
  BlocState,
  BlocVoteRecord,
  BuildQueueItem,
  BuildingType,
  CampaignMode,
  CasusBelli,
  CausalEvent,
  CausalLink,
  CommandErrorNotice,
  CompanyLevel,
  CompanySectorId,
  ConscriptionLawId,
  ConvoyRoute,
  CrisisView,
  CustomTankExportListing,
  DefensiveGuarantee,
  DemilitarizationTreaty,
  DeterrenceDoctrine,
  DivisionTemplate,
  DivisionTrainingOrder,
  DivisionUnit,
  EconomicCyclePhase,
  EquipmentType,
  EscalationLevel,
  ForeignInvestment,
  IndustryUpgradeQuote,
  MercenaryContract,
  MilitaryOfficer,
  MonthlyCashflowBreakdown,
  NavalFleet,
  NemesisState,
  NewspaperEvent,
  NewspaperHistoryEntry,
  PeaceConference,
  PoliticalPowerBreakdown,
  PuppetRelation,
  ResourceTradeContract,
  TensionCause,
  SatelliteId,
  ShadowWarOperation,
  StrategicResourceSummary,
  UnscActiveMeasure,
  UnscResolution,
  VetoProtection,
  VictoryStatus,
  ForceUpkeep,
  MoneyTroubleView,
  War,
  WarReparationTreaty,
  WorldState,
  ZoneOccupationState,
  CyberOpType,
} from './types';
import { computeArmsLeverage, isUnderAnySanctions } from './unsc';
import { militaryPower, warTensionDelta } from './util';
import { tensionCausesView } from './worldTension';
import type { WorldWarView } from './types';
import { buildWorldWarView } from './worldWar';
import { computeVictoryStatus } from './victory';

export const SYNC_FIELDS = [
  'gdpBillions',
  'debtToGdp',
  'inflation',
  'stability',
  'energyBalance',
  'budgetBalance',
  'treasury',
  'monthlyIncome',
  'monthlyExpenses',
  'monthlyNet',
  'politicalPower',
  'dailyPoliticalPowerGain',
  'gdpTrendPct',
  'debtTrend',
  'inflationTrend',
  'stabilityTrend',
  'energyTrend',
  'taxLevel',
  'milSpendPct',
  'infraInvestment',
  'debtRepayment',
  'corruption',
  'eduBudget',
  'secBudget',
  'welfareBudget',
  'investmentIncomePct',
  'warExposure',
  'warWeariness',
  'missiles',
  'drones',
  'interceptors',
  'strategicMunitions',
  'manpowerPool',
] as const;

export type SyncField = (typeof SYNC_FIELDS)[number];

export interface FieldDelta {
  field: SyncField;
  idx: Int32Array;
  val: Float64Array;
}

/** Divisions of a nation currently at war with this one, so the map can draw them. */
export interface EnemyForceView {
  countryIndex: number;
  divisions: DivisionUnit[];
  divisionTemplates: DivisionTemplate[];
}

const CYBER_OPS: readonly CyberOpType[] = ['INTEL_LEAK', 'GRID_DISRUPTION', 'LOGISTICS_FREEZE', 'DISINFO_CAMPAIGN'];

export interface IntelEstimate {
  level: number;
  militaryPower: [number, number, number];
  divisions: [number, number, number];
  strength: [number, number, number];
  organization: [number, number, number];
  stockpile: Record<EquipmentType, [number, number, number]>;
}

export interface CountryDetailView {
  /** The player's cyber risk against this country, per operation. Empty for the player's own. */
  cyberPreview?: Partial<Record<CyberOpType, CyberPreview>>;
  /** Player detail only: enemy tiles under fog. */
  /** Player detail only: wars and battles, with foreign figures as ranges. */
  warReports?: WarReport[];
  battleReports?: BattleReport[];
  marchEta?: Record<number, number>;
  armyXp?: number;
  factoryLines?: (FactoryLine & { allowed: boolean })[];
  /** What this country can only buy abroad. */
  importOnly?: EquipmentType[];
  importContracts?: ImportContract[];
  resourcePrices?: Record<StrategicResourceId, number>;
  pledges?: Pledge[];
  leases?: Lease[];
  /** Player detail only, for a nation with a tree file: what each decision waits for. */
  treeBlocks?: Record<string, TreeBlock>;
  /** `daysLeft` is absent until the work is ordered and 0 once built. */
  zoneWorks?: { zoneId: string; type: ZoneWorkType; daysLeft: number | undefined }[];
  /** Desert, mountain and amphibious kit sets in stock. */
  terrainKits?: number[];
  terrainReadiness?: {
    divisionId: number;
    capabilities: TerrainCapability[];
    penalties: Record<TerrainObstacle, number>;
  }[];
  hostileZones?: string[];
  /** Player detail only: see docs/ENGINE_API.md. */
  frontPlans?: FrontPlan[];
  divisionStatus?: DivisionStatusView[];
  /** Transport ships, voyages under way and where the divisions in port may sail. */
  seaTransport?: SeaTransportView;
  govDecisions?: GovDecisionView[];
  loanQuotes?: LoanQuoteView[];
  /** USD billions still owed on loans taken with takeLoan. */
  loanDebtB?: number;
  /** Monthly cost of the army, and who pays for it. */
  forceUpkeep?: ForceUpkeep;
  /** The step of a bankruptcy, with what it does and what helps. */
  moneyTrouble?: MoneyTroubleView;
  stabilityWarning?: StabilityWarningView;
  /** Opening dates (yyyy-mm-dd) of the tree decisions that have one. */
  treeOpensOn?: Record<string, string>;
  research?: ResearchView;
  /** Zones where the player has divisions: how many, and how many the zone can feed. */
  zoneCrowding?: Record<string, { divisions: number; capacity: number }>;
  /** Factories, companies and resources of the land the nation occupies. */
  occupiedIndustry?: OccupiedIndustryView[];
  /** Finished wars of the player, the latest first. */
  warSummaries?: WarSummary[];
  construction?: ConstructionView;
  power?: PowerView;
  fuel?: FuelView;
  /** Buildings and support companies the nation cannot order yet, with the research each needs. */
  notResearched?: Partial<Record<BuildingType | SupportCompanyType, string>>;
  /** Only for a player who leads Palestine (E14). */
  palestine?: PalestineView | null;
  victoryProgress?: VictoryProgressView[];
  /** Nations that would fight the player if it attacked by surprise, by target. */
  warJoiners?: Record<number, WarJoiner[]>;
  /** Ceasefires on the player's desk; each war goes on until the answer. */
  ceasefireOffers?: CeasefireOffer[];
  /** Diplomatic steps the player has to wait for. */
  cooldowns?: { kind: CooldownKind; target: number; daysLeft: number }[];
  foggedTiles?: string[];
  /** Player detail only: rail links between held tiles, and the cities with a supply hub. */
  railLinks?: [string, string][];
  hubTiles?: string[];
  /** Present for a foreign country: what is known of it, each as [low, guess, high]. */
  intel?: IntelEstimate;
  /** Developer mode, player detail only: its state and the time jump (E13). */
  dev?: DevView;
  /** Developer mode, foreign country only: what moves its AI (E13). */
  aiInsight?: DevAiInsight;
  /** Selected country only: what a surprise war of the player against it adds to world tension, exactly. */
  surpriseWarTension?: number;
  /** Present for a foreign country: what the player can ask of it. */
  dealings?: DealingsView;
  /** Player detail only: countries whose land is open to the player's divisions. */
  accessTo?: number[];
  /** Player detail only: countries that promised the player their next vote. */
  promisedVotes?: number[];
  countryIndex: number;
  /** Filled for the player's detail only. */
  enemyForces?: EnemyForceView[];
  militaryPower: number;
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
  satellites: SatelliteId[];
  deterrenceDoctrine: DeterrenceDoctrine;
  escalationLevel: EscalationLevel;
  canAdoptThreshold: boolean;
  canAdoptSecondStrike: boolean;
  secondStrikeReasonAr?: string;
  activeLeader: ActiveLeaderSummary | null;
  activeMinisters: ActiveMinisterSummary[];
  cashflowBreakdown: MonthlyCashflowBreakdown;
  politicalPowerBreakdown: PoliticalPowerBreakdown;
  strategicResources: StrategicResourceSummary[];
  buildings: Record<BuildingType, number>;
  buildingSlotsUsed: number;
  buildingSlotsMax: number;
  buildQueue: BuildQueueItem[];
  companies: Record<CompanySectorId, CompanyLevel>;
  powerEfficiency: number;
  supplyThroughput: number;
  isCoastal: boolean;
  conscriptionLaw: ConscriptionLawId;
  manpowerPool: number;
  manpowerMax: number;
  manpowerUsed: number;
  equipmentStockpile: Record<EquipmentType, number>;
  equipmentWeeklyProd: Record<EquipmentType, number>;
  divisionTemplates: DivisionTemplate[];
  divisions: DivisionUnit[];
  divisionTrainingQueue: DivisionTrainingOrder[];
  specialForcesUsed: number;
  specialForcesCap: number;
  fieldMarshal: MilitaryOfficer | null;
  generals: MilitaryOfficer[];
  merchantConvoys: number;
  airbaseCapacity: number;
  activeMercenaries: MercenaryContract[];
  mercenaryMonthlyUpkeepB: number;
  isPuppetOf: number | null;
  isDemilitarized: boolean;
}

export interface WorldSnapshot {
  day: number;
  n: number;
  player: number;
  campaignMode: CampaignMode;
  /** False in free play: no victory ends the campaign. */
  victoryEnabled: boolean;
  worldWar: WorldWarView;
  ids: string[];
  fields: Record<SyncField, Float64Array>;
  wars: War[];
  playerRelations: number[];
  playerDetail: CountryDetailView | null;
  selectedDetail: CountryDetailView | null;
  marketPrices: number[];
  tension: number;
  worldTension: number;
  /** Why world tension moved: the latest causes with their points, newest first. */
  tensionCauses: TensionCause[];
  casusBellis: CasusBelli[];
  defensiveGuarantees: DefensiveGuarantee[];
  peaceConferences: PeaceConference[];
  puppets: PuppetRelation[];
  warReparations: WarReparationTreaty[];
  demilitarized: DemilitarizationTreaty[];
  zoneOccupation: Record<string, ZoneOccupationState>;
  mercenaryContracts: MercenaryContract[];
  economicCycle: EconomicCyclePhase;
  activeNewspaper: NewspaperEvent | null;
  newspaperHistory: NewspaperHistoryEntry[];
  freeplayMode: boolean;
  ledgerMilPower: number[];
  ledgerIndustryLevel: number[];
  ledgerPrevGdpRank: number[];
  victory: VictoryStatus;
  unscActiveMeasures: UnscActiveMeasure[];
  unscResolutions: UnscResolution[];
  oilPrice: number;
  opecOilModifier: number;
  blocs: BlocState[];
  blocVotes: BlocVoteRecord[];
  playerInfluence: number[];
  foreignInvestments: ForeignInvestment[];
  resourceTrades: ResourceTradeContract[];
  armsDeals: ArmsMarketDeal[];
  customTankListings: CustomTankExportListing[];
  shadowOps: ShadowWarOperation[];
  activeBattles: ActiveBattle[];
  fleets: NavalFleet[];
  convoyRoutes: ConvoyRoute[];
  airAssignments: AirZoneAssignment[];
  zoneControl: Record<string, number>;
  tileControl: Record<string, number>;
  /** Tiles held inside zones that still belong to someone else. */
  zoneProgress: ZoneProgressView[];
  /** Every subject state of the world. */
  subjectStates: SubjectStateView[];
  /** Land that is its holder's own by treaty: no stripes, no old border. */
  annexedZones: Record<string, AnnexedZone>;
  lastCommandError: CommandErrorNotice | null;
  nemesis: NemesisState;
  crises: CrisisView[];
  events: CausalEvent[];
  causalLinks: CausalLink[];
}

export interface WorldDelta {
  day: number;
  player: number;
  campaignMode: CampaignMode;
  /** False in free play: no victory ends the campaign. */
  victoryEnabled: boolean;
  worldWar: WorldWarView;
  fields: FieldDelta[];
  wars: War[];
  playerRelations: number[];
  playerDetail: CountryDetailView | null;
  selectedDetail: CountryDetailView | null;
  marketPrices: number[];
  tension: number;
  worldTension: number;
  /** Why world tension moved: the latest causes with their points, newest first. */
  tensionCauses: TensionCause[];
  casusBellis: CasusBelli[];
  defensiveGuarantees: DefensiveGuarantee[];
  peaceConferences: PeaceConference[];
  puppets: PuppetRelation[];
  warReparations: WarReparationTreaty[];
  demilitarized: DemilitarizationTreaty[];
  zoneOccupation: Record<string, ZoneOccupationState>;
  mercenaryContracts: MercenaryContract[];
  economicCycle: EconomicCyclePhase;
  activeNewspaper: NewspaperEvent | null;
  newspaperHistory: NewspaperHistoryEntry[];
  freeplayMode: boolean;
  ledgerMilPower: number[];
  ledgerIndustryLevel: number[];
  ledgerPrevGdpRank: number[];
  victory: VictoryStatus;
  unscActiveMeasures: UnscActiveMeasure[];
  unscResolutions: UnscResolution[];
  oilPrice: number;
  opecOilModifier: number;
  blocs: BlocState[];
  blocVotes: BlocVoteRecord[];
  playerInfluence: number[];
  foreignInvestments: ForeignInvestment[];
  resourceTrades: ResourceTradeContract[];
  armsDeals: ArmsMarketDeal[];
  customTankListings: CustomTankExportListing[];
  shadowOps: ShadowWarOperation[];
  activeBattles: ActiveBattle[];
  fleets: NavalFleet[];
  convoyRoutes: ConvoyRoute[];
  airAssignments: AirZoneAssignment[];
  zoneControl: Record<string, number>;
  tileControl: Record<string, number>;
  /** Tiles held inside zones that still belong to someone else. */
  zoneProgress: ZoneProgressView[];
  /** Every subject state of the world. */
  subjectStates: SubjectStateView[];
  /** Land that is its holder's own by treaty: no stripes, no old border. */
  annexedZones: Record<string, AnnexedZone>;
  lastCommandError: CommandErrorNotice | null;
  nemesis: NemesisState;
  crises: CrisisView[];
  events: CausalEvent[];
  causalLinks: CausalLink[];
}

export interface DiffTracker {
  snapshot(w: WorldState, selectedCountry?: number | null): WorldSnapshot;
  collect(w: WorldState, selectedCountry?: number | null): WorldDelta;
}

export function buildCountryDetail(w: WorldState, c: number | null | undefined): CountryDetailView | null {
  if (c === null || c === undefined || c < 0 || c >= w.n) return null;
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
  const det = getDeterrenceCountrySummary(w, c);
  const leadership = getActiveLeadershipView(w, c);

  return {
    countryIndex: c,
    militaryPower: Math.round(militaryPower(w, c) * 10) / 10,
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
    cyberPreview:
      w.player >= 0 && c !== w.player
        ? Object.fromEntries(CYBER_OPS.map((op) => [op, previewCyberOp(w, w.player, c, op)]))
        : {},
    armsLeverage: computeArmsLeverage(w, c),
    vetoProtection: shield && shield.expiresDay > w.day ? { ...shield } : null,
    satellites: getUnlockedSatellites(w, c),
    deterrenceDoctrine: det.doctrine,
    escalationLevel: det.escalationLevel,
    canAdoptThreshold: det.canThreshold,
    canAdoptSecondStrike: det.canSecondStrike,
    secondStrikeReasonAr: det.secondStrikeReasonAr,
    activeLeader: leadership.leader,
    activeMinisters: leadership.ministers,
    cashflowBreakdown: computeCashflow(w, c),
    politicalPowerBreakdown: computePoliticalPowerBreakdown(w, c),
    strategicResources: getCountryStrategicResourceSummary(w, c),
    buildings: getCountryBuildingsRecord(w, c),
    buildingSlotsUsed: getBuildingSlotsUsed(w, c),
    buildingSlotsMax: getEffectiveBuildingSlotsMax(w, c),
    buildQueue: (w.buildQueue?.[c] ?? []).map((item) => ({ ...item })),
    companies: getCountryCompanyLevels(w, c),
    powerEfficiency: getPowerEfficiency(w, c),
    supplyThroughput: getSupplyThroughput(w, c),
    isCoastal: isCoastalCountry(w.ids[c]),
    conscriptionLaw: getConscriptionLaw(w, c),
    manpowerPool: Math.floor(w.manpowerPool?.[c] ?? 0),
    manpowerMax: getCountryMaxManpower(w, c),
    manpowerUsed: Math.floor(w.manpowerUsed?.[c] ?? 0),
    equipmentStockpile: getCountryEquipmentRecord(w, c),
    equipmentWeeklyProd: getCountryEquipmentWeeklyProdRecord(w, c),
    divisionTemplates: (w.divisionTemplates?.[c] ?? []).map((t) => ({
      ...t,
      battalions: t.battalions.slice(),
      supportCompanies: t.supportCompanies.slice(),
    })),
    divisions: (w.divisions?.[c] ?? []).map((d) => ({
      ...d,
      stats: {
        ...d.stats,
        equipmentCost: { ...d.stats.equipmentCost },
        terrainBonus: { ...d.stats.terrainBonus },
      },
    })),
    divisionTrainingQueue: (w.divisionTrainingQueue?.[c] ?? []).map((o) => ({
      ...o,
      equipmentCommitted: { ...o.equipmentCommitted },
    })),
    specialForcesUsed: getSpecialForcesStatus(w, c).used,
    specialForcesCap: getSpecialForcesStatus(w, c).cap,
    fieldMarshal: w.fieldMarshals?.[c]
      ? {
          ...w.fieldMarshals[c],
          traits: w.fieldMarshals[c].traits.slice(),
          assignedDivisionIds: w.fieldMarshals[c].assignedDivisionIds.slice(),
        }
      : null,
    generals: (w.generals?.[c] ?? []).map((g) => ({
      ...g,
      traits: g.traits.slice(),
      assignedDivisionIds: g.assignedDivisionIds.slice(),
    })),
    merchantConvoys: Math.floor(w.merchantConvoys?.[c] ?? 0),
    airbaseCapacity: getAirbaseCapacity(w, c),
    activeMercenaries: getActiveMercenaryContracts(w, c).map((mc) => ({ ...mc })),
    mercenaryMonthlyUpkeepB: getMercenaryMonthlyUpkeepB(w, c),
    isPuppetOf: (w.puppets ?? []).find((p) => p.active && p.puppetIndex === c)?.overlordIndex ?? null,
    isDemilitarized: isCountryDemilitarized(w, c),
  };
}

/** The fleets the player knows about (all of them in a headless world). */
function visibleFleets(w: WorldState): NavalFleet[] {
  const viewer = w.player >= 0 ? playerViewer(w) : undefined;
  return (w.fleets ?? []).filter((f) => viewer?.seesFleet(f) ?? true).map((f) => ({ ...f }));
}

/** A foreign division with the strength and organization the player believes it has. */
function estimatedDivision(w: WorldState, d: DivisionUnit): DivisionUnit {
  const guess = (value: number, max: number) =>
    Math.round(Math.min(max, playerEstimate(w, d.countryIndex, value).guess) * 10) / 10;
  return {
    ...d,
    strength: guess(d.strength, 100),
    organization: guess(d.organization, d.stats.organization),
    stats: { ...d.stats, equipmentCost: { ...d.stats.equipmentCost }, terrainBonus: { ...d.stats.terrainBonus } },
  };
}

/** A country as the player knows it: unseen divisions are left out and figures become estimates. */
function buildForeignDetail(w: WorldState, c: number | null | undefined): CountryDetailView | null {
  const detail = buildCountryDetail(w, c);
  if (!detail || w.player < 0 || detail.countryIndex === w.player) return detail;
  const target = detail.countryIndex;
  const viewer = playerViewer(w);
  const range = (value: number): [number, number, number] => {
    const e = playerEstimate(w, target, value);
    return [Math.round(e.low), Math.round(e.guess), Math.round(e.high)];
  };
  const all = w.divisions[target] ?? [];
  const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);
  const stockpile = {} as Record<EquipmentType, [number, number, number]>;
  for (const [type, value] of Object.entries(detail.equipmentStockpile) as [EquipmentType, number][]) {
    stockpile[type] = range(value);
    detail.equipmentStockpile[type] = stockpile[type][1];
  }
  detail.intel = {
    level: playerIntelLevel(w, target),
    militaryPower: range(detail.militaryPower),
    divisions: range(all.length),
    strength: range(mean(all.map((d) => d.strength))),
    organization: range(mean(all.map((d) => d.organization))),
    stockpile,
  };
  detail.aiInsight = buildAiInsight(w, target);
  if (target !== w.player && w.player >= 0) {
    detail.surpriseWarTension = Math.round(warTensionDelta(w, w.player, target, SURPRISE_WAR_TENSION) * 10) / 10;
  }
  detail.dealings = buildDealings(w, w.player, target);
  detail.militaryPower = detail.intel.militaryPower[1];
  detail.divisions = detail.divisions.filter((d) => viewer.seesDivision(d)).map((d) => estimatedDivision(w, d));
  detail.manpowerPool = range(detail.manpowerPool)[1];
  return detail;
}

/** Player detail plus the divisions of every nation at war with the player. */
function buildPlayerDetail(w: WorldState): CountryDetailView | null {
  const detail = buildCountryDetail(w, w.player);
  if (!detail) return null;
  const enemies = new Set<number>();
  for (const war of w.wars) {
    if (war.attacker === w.player) enemies.add(war.defender);
    else if (war.defender === w.player) enemies.add(war.attacker);
  }
  // Fog of war: only what the player can see leaves the engine.
  const viewer = playerViewer(w);
  detail.enemyForces = [...enemies].map((c) => ({
    countryIndex: c,
    divisions: (w.divisions?.[c] ?? []).filter((d) => viewer.seesDivision(d)).map((d) => estimatedDivision(w, d)),
    divisionTemplates: (w.divisionTemplates?.[c] ?? []).map((t) => ({ ...t, battalions: t.battalions.slice() })),
  }));
  // Enemy ground nobody of ours is watching: drawn under fog on the map.
  const watched = watchedTiles(w, w.player);
  detail.foggedTiles = enemies.size === 0 || w.devReveal ? [] : getLandTiles()
    .filter((t) => enemies.has(getTileOwner(w, t.id)) && !watched.has(t.id))
    .map((t) => t.id);
  // Terrain readiness of every division, and the national stock behind it.
  detail.accessTo = w.militaryAccess.filter((a) => a.guest === w.player && a.untilDay > w.day).map((a) => a.host);
  detail.promisedVotes = w.ids.map((_, o) => o).filter((o) => votePromised(w, w.player, o));
  detail.armyXp = Math.floor(w.armyXp[w.player]);
  detail.terrainKits = TERRAIN_FOCUSES.map((t) => Math.floor(kitStock(w, w.player, t)));
  detail.terrainReadiness = (w.divisions[w.player] ?? []).map((d) => {
    const { heavyShare, capabilities } = divisionCapabilities(w, d);
    const [mountain, river, desert] = (['mountain', 'river', 'desert'] as const).map(
      (o) => terrainPenalty(o, heavyShare, capabilities).penaltyPct,
    );
    return { divisionId: d.id, capabilities, penalties: { mountain, river, desert } };
  });
  detail.factoryLines = w.factoryLines[w.player].map((l) => ({ ...l, allowed: canProduceLocally(w, w.player, l.item) }));
  detail.importOnly = EQUIPMENT_TYPES.filter((t) => !canProduceLocally(w, w.player, t));
  detail.importContracts = w.importContracts.filter((k) => k.buyer === w.player).map((k) => ({ ...k }));
  detail.resourcePrices = Object.fromEntries(
    STRATEGIC_RESOURCES.map((r) => [r, getResourcePrice(w, r)]),
  ) as Record<StrategicResourceId, number>;
  detail.pledges = w.pledges.filter((p) => p.owner === w.player || p.partner === w.player).map((p) => ({ ...p }));
  const tree = nationTree(w, w.player);
  if (tree) {
    detail.treeOpensOn = Object.fromEntries(tree.decisions.flatMap((d) => (opensOnDate(d) ? [[d.id, opensOnDate(d)!]] : [])));
  }
  if (tree) detail.treeBlocks = Object.fromEntries(tree.decisions.map((d) => [d.id, decisionBlock(w, w.player, d)]));
  detail.leases = w.leases.filter((l) => l.tenant === w.player).map((l) => ({ ...l }));
  // Zones where a bridge or a military road would help, and the state of each.
  detail.zoneWorks = getCountryStrategicZones(w.player)
    .filter((z) => getZoneOwner(w, z.id) === w.player)
    .flatMap((z) =>
      (['bridge', 'militaryRoad'] as const)
        .filter((type) => zoneNeedsWork(z.id, type))
        .map((type) => ({
          zoneId: z.id,
          type,
          daysLeft: w.zoneWorks.find((x) => x.zoneId === z.id && x.type === type)?.daysLeft,
        })),
    );
  // Days left on every march, and the zones where a march is an attack.
  detail.marchEta = {};
  for (const d of w.divisions[w.player] ?? []) {
    const eta = marchEtaDays(w, d);
    if (eta !== null) detail.marchEta[d.id] = eta;
  }
  detail.hostileZones = enemies.size === 0 ? [] : [
    ...new Set(getLandTiles().filter((t) => t.id === t.zoneId && enemies.has(getTileOwner(w, t.id))).map((t) => t.id)),
  ];
  detail.dev = buildDevView(w);
  detail.frontPlans = structuredClone(plansOf(w, w.player));
  detail.divisionStatus = buildDivisionStatus(w, w.player);
  detail.seaTransport = buildSeaTransport(w, w.player);
  detail.govDecisions = buildGovDecisions(w, w.player);
  detail.loanQuotes = buildLoanQuotes(w, w.player);
  detail.loanDebtB = loanDebtB(w, w.player);
  detail.forceUpkeep = computeForceUpkeep(w, w.player);
  detail.moneyTrouble = buildMoneyTrouble(w, w.player);
  detail.stabilityWarning = buildStabilityWarning(w, w.player);
  detail.warJoiners = playerWarJoiners(w);
  detail.ceasefireOffers = getPendingCeasefireOffers(w);
  detail.cooldowns = listCooldowns(w, w.player);
  detail.victoryProgress = buildVictoryProgress(w);
  detail.research = buildResearchView(w, w.player);
  detail.occupiedIndustry = buildOccupiedIndustry(w, w.player);
  detail.warSummaries = playerWarSummaries(w);
  detail.zoneCrowding = Object.fromEntries([...new Set(w.divisions[w.player].map((d) => d.zoneId))].map((id) => [id, { divisions: divisionsInZone(w, w.player, id), capacity: zoneCapacity(w, w.player, id) }]));
  detail.power = buildPowerView(w, w.player);
  detail.construction = buildConstructionView(w, w.player);
  detail.fuel = buildFuelView(w, w.player, getResourceStockpileCap(w, w.player));
  detail.notResearched = listNotResearched(w, w.player);
  detail.palestine = buildPalestineView(w);
  detail.warReports = w.wars.map((war) => buildWarReport(w, war));
  detail.battleReports = w.activeBattles.map((battle) => buildBattleReport(w, battle));
  // The player's rail lines and supply hubs, drawn at near zoom.
  const held = getLandTiles().filter((t) => getTileOwner(w, t.id) === w.player);
  const heldIds = new Set(held.map((t) => t.id));
  detail.railLinks = held.flatMap((t) =>
    t.neighbors.filter((n) => t.id < n && heldIds.has(n)).map((n): [string, string] => [t.id, n]),
  );
  const cities = held.filter((t) => t.id === t.zoneId).map((t) => t.id);
  detail.hubTiles = cities.slice(0, getBuildingCount(w, w.player, 'supplyHub'));
  return detail;
}

function buildPlayerRelations(w: WorldState): number[] {
  const p = w.player >= 0 ? w.player : 0;
  const row = p * w.n;
  const out = new Array<number>(w.n);
  for (let i = 0; i < w.n; i++) out[i] = Math.round(w.relations[row + i]);
  return out;
}

function buildPlayerInfluence(w: WorldState): number[] {
  const p = w.player >= 0 ? w.player : 0;
  const row = p * w.n;
  const out = new Array<number>(w.n);
  for (let i = 0; i < w.n; i++) out[i] = Math.round(w.influence[row + i] * 10) / 10;
  return out;
}

function cloneBlocs(w: WorldState): BlocState[] {
  return w.blocs.map((b) => ({
    ...b,
    members: b.members.slice(),
    associateMembers: b.associateMembers.slice(),
  }));
}

function buildLedgerArrays(w: WorldState): {
  ledgerMilPower: number[];
  ledgerIndustryLevel: number[];
  ledgerPrevGdpRank: number[];
} {
  const ledgerMilPower = new Array<number>(w.n);
  const ledgerIndustryLevel = new Array<number>(w.n);
  const ledgerPrevGdpRank = new Array<number>(w.n);
  for (let i = 0; i < w.n; i++) {
    ledgerMilPower[i] = Math.round(militaryPower(w, i) * 10) / 10;
    ledgerIndustryLevel[i] = w.industryLevel[i];
    ledgerPrevGdpRank[i] = w.prevGdpRank[i];
  }
  return { ledgerMilPower, ledgerIndustryLevel, ledgerPrevGdpRank };
}

function cloneNewspaper(ev: NewspaperEvent | null): NewspaperEvent | null {
  if (!ev) return null;
  return { ...ev, choices: ev.choices.map((c) => ({ ...c })) };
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
      const ledger = buildLedgerArrays(w);
      const snapEvents = w.events.slice(-250);
      const minSnapId = snapEvents[0]?.id ?? 0;
      const snapLinks = w.causalLinks.filter((l) => l.effectId >= minSnapId);
      return {
        day: w.day,
        n: w.n,
        player: w.player,
        campaignMode: w.campaignMode,
        victoryEnabled: w.victoryEnabled,
        worldWar: buildWorldWarView(w),
        ids: w.ids.slice(),
        fields,
        wars: w.wars.map((war) => ({ ...war })),
        playerRelations: buildPlayerRelations(w),
        playerDetail: buildPlayerDetail(w),
        selectedDetail: buildForeignDetail(w, selectedCountry),
        marketPrices: Array.from(w.market.price, (p) => Math.round(p * 100) / 100),
        tension: Math.round(w.tension),
        worldTension: Math.round((w.worldTension ?? w.tension) * 10) / 10,
        tensionCauses: tensionCausesView(w),
        casusBellis: (w.casusBellis ?? []).map((cb) => ({ ...cb })),
        defensiveGuarantees: (w.defensiveGuarantees ?? []).filter((g) => g.active).map((g) => ({ ...g })),
        peaceConferences: (w.peaceConferences ?? []).slice(-10).map((pc) => ({
          ...pc,
          victors: pc.victors.map((v) => ({ ...v, occupiedZoneIds: v.occupiedZoneIds.slice() })),
          zoneOccupiers: { ...pc.zoneOccupiers },
          demands: pc.demands.map((d) => ({ ...d })),
        })),
        puppets: (w.puppets ?? []).filter((p) => p.active).map((p) => ({ ...p })),
        warReparations: (w.warReparations ?? []).filter((r) => r.active).map((r) => ({ ...r })),
        demilitarized: (w.demilitarized ?? []).filter((dm) => dm.active).map((dm) => ({ ...dm })),
        zoneOccupation: Object.fromEntries(
          Object.entries(w.zoneOccupation ?? {}).map(([k, v]) => [k, { ...v }]),
        ),
        mercenaryContracts: (w.mercenaryContracts ?? []).filter((mc) => mc.active).map((mc) => ({ ...mc })),
        economicCycle: w.economicCycle,
        activeNewspaper: cloneNewspaper(w.activeNewspaper),
        newspaperHistory: w.newspaperHistory.map((h) => ({ ...h })),
        freeplayMode: w.freeplayMode,
        ...ledger,
        victory: { ...w.victory, topAiRival: w.victory.topAiRival ? { ...w.victory.topAiRival } : null },
        unscActiveMeasures: w.unscActiveMeasures.map((m) => ({ ...m })),
        unscResolutions: w.unscResolutions.slice(-15).map((r) => ({ ...r, votes: { ...r.votes } })),
        oilPrice: Math.round(w.oilPrice * 10) / 10,
        opecOilModifier: Math.round(w.opecOilModifier * 1000) / 1000,
        blocs: cloneBlocs(w),
        blocVotes: w.blocVotes.slice(-15).map((v) => ({ ...v, votes: { ...v.votes } })),
        playerInfluence: buildPlayerInfluence(w),
        foreignInvestments: w.foreignInvestments.slice(-60).map((inv) => ({ ...inv })),
        resourceTrades: (w.resourceTrades ?? []).filter((t) => t.active).map((t) => ({ ...t })),
        armsDeals: w.armsDeals.slice(-20).map((d) => ({ ...d })),
        customTankListings: w.customTankListings.map((l) => ({ ...l })),
        shadowOps: w.shadowOps.slice(-30).map((op) => ({ ...op })),
        activeBattles: (w.activeBattles ?? []).map((b) => ({
          ...b,
          attackerDivisionIds: b.attackerDivisionIds.slice(),
          defenderDivisionIds: b.defenderDivisionIds.slice(),
        })),
        fleets: visibleFleets(w),
        convoyRoutes: (w.convoyRoutes ?? []).map((r) => ({ ...r })),
        airAssignments: (w.airAssignments ?? []).map((a) => ({ ...a })),
        zoneControl: { ...(w.zoneControl ?? {}) },
        tileControl: { ...w.tileControl },
        zoneProgress: buildZoneProgress(w),
        subjectStates: buildSubjectStates(w),
        annexedZones: buildAnnexedZones(w),
        lastCommandError: w.lastCommandError ? { ...w.lastCommandError } : null,
        nemesis: { ...w.nemesis },
        crises: crisisViews(w),
        events: snapEvents,
        causalLinks: snapLinks,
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
      const causalLinks: CausalLink[] = [];
      for (let i = w.causalLinks.length - 1; i >= 0 && w.causalLinks[i].effectId > lastEventId; i--) {
        causalLinks.push(w.causalLinks[i]);
      }
      causalLinks.reverse();
      lastEventId = w.nextEventId - 1;

      const ledger = buildLedgerArrays(w);
      return {
        day: w.day,
        player: w.player,
        campaignMode: w.campaignMode,
        victoryEnabled: w.victoryEnabled,
        worldWar: buildWorldWarView(w),
        fields,
        wars: w.wars.map((war) => ({ ...war })),
        playerRelations: buildPlayerRelations(w),
        playerDetail: buildPlayerDetail(w),
        selectedDetail: buildForeignDetail(w, selectedCountry),
        marketPrices: Array.from(w.market.price, (p) => Math.round(p * 100) / 100),
        tension: Math.round(w.tension),
        worldTension: Math.round((w.worldTension ?? w.tension) * 10) / 10,
        tensionCauses: tensionCausesView(w),
        casusBellis: (w.casusBellis ?? []).map((cb) => ({ ...cb })),
        defensiveGuarantees: (w.defensiveGuarantees ?? []).filter((g) => g.active).map((g) => ({ ...g })),
        peaceConferences: (w.peaceConferences ?? []).slice(-10).map((pc) => ({
          ...pc,
          victors: pc.victors.map((v) => ({ ...v, occupiedZoneIds: v.occupiedZoneIds.slice() })),
          zoneOccupiers: { ...pc.zoneOccupiers },
          demands: pc.demands.map((d) => ({ ...d })),
        })),
        puppets: (w.puppets ?? []).filter((p) => p.active).map((p) => ({ ...p })),
        warReparations: (w.warReparations ?? []).filter((r) => r.active).map((r) => ({ ...r })),
        demilitarized: (w.demilitarized ?? []).filter((dm) => dm.active).map((dm) => ({ ...dm })),
        zoneOccupation: Object.fromEntries(
          Object.entries(w.zoneOccupation ?? {}).map(([k, v]) => [k, { ...v }]),
        ),
        mercenaryContracts: (w.mercenaryContracts ?? []).filter((mc) => mc.active).map((mc) => ({ ...mc })),
        economicCycle: w.economicCycle,
        activeNewspaper: cloneNewspaper(w.activeNewspaper),
        newspaperHistory: w.newspaperHistory.map((h) => ({ ...h })),
        freeplayMode: w.freeplayMode,
        ...ledger,
        victory: { ...w.victory, topAiRival: w.victory.topAiRival ? { ...w.victory.topAiRival } : null },
        unscActiveMeasures: w.unscActiveMeasures.map((m) => ({ ...m })),
        unscResolutions: w.unscResolutions.slice(-15).map((r) => ({ ...r, votes: { ...r.votes } })),
        oilPrice: Math.round(w.oilPrice * 10) / 10,
        opecOilModifier: Math.round(w.opecOilModifier * 1000) / 1000,
        blocs: cloneBlocs(w),
        blocVotes: w.blocVotes.slice(-15).map((v) => ({ ...v, votes: { ...v.votes } })),
        playerInfluence: buildPlayerInfluence(w),
        foreignInvestments: w.foreignInvestments.slice(-60).map((inv) => ({ ...inv })),
        resourceTrades: (w.resourceTrades ?? []).filter((t) => t.active).map((t) => ({ ...t })),
        armsDeals: w.armsDeals.slice(-20).map((d) => ({ ...d })),
        customTankListings: w.customTankListings.map((l) => ({ ...l })),
        shadowOps: w.shadowOps.slice(-30).map((op) => ({ ...op })),
        activeBattles: (w.activeBattles ?? []).map((b) => ({
          ...b,
          attackerDivisionIds: b.attackerDivisionIds.slice(),
          defenderDivisionIds: b.defenderDivisionIds.slice(),
        })),
        fleets: visibleFleets(w),
        convoyRoutes: (w.convoyRoutes ?? []).map((r) => ({ ...r })),
        airAssignments: (w.airAssignments ?? []).map((a) => ({ ...a })),
        zoneControl: { ...(w.zoneControl ?? {}) },
        tileControl: { ...w.tileControl },
        zoneProgress: buildZoneProgress(w),
        subjectStates: buildSubjectStates(w),
        annexedZones: buildAnnexedZones(w),
        lastCommandError: w.lastCommandError ? { ...w.lastCommandError } : null,
        nemesis: { ...w.nemesis },
        crises: crisisViews(w),
        events,
        causalLinks,
      };
    },
  };
}
