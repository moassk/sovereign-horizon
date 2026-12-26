/**
 * Pure JSON-serializable Save/Load snapshot for WorldState.
 * Restoring a save preserves PRNG state, TypedArrays, Industry/Tank & UNSC state for byte-identical continuation.
 */
import type { TankCalculatedStats, TankDesignConfig } from '../data/profiles/extendedTypes';
import { createInitialNemesisState } from './ai/nemesis';
import { rebuildCausalLinks } from './causality';
import type {
  ActiveBattle,
  ActiveFocusState,
  AnnexedZone,
  AirZoneAssignment,
  ArmsMarketDeal,
  BlocState,
  BlocVoteRecord,
  BuildQueueItem,
  CampaignMode,
  CasusBelli,
  CausalEvent,
  CausalLink,
  CommandErrorNotice,
  ConvoyRoute,
  CustomTankExportListing,
  DefensiveGuarantee,
  DemilitarizationTreaty,
  DivisionTemplate,
  DivisionTrainingOrder,
  DivisionUnit,
  EconomicCyclePhase,
  ForeignInvestment,
  MercenaryContract,
  MilitaryOfficer,
  NavalFleet,
  NemesisState,
  NewspaperEvent,
  NewspaperHistoryEntry,
  PeaceConference,
  PuppetRelation,
  ResourceTradeContract,
  ShadowWarOperation,
  SimStats,
  UnscActiveMeasure,
  UnscResolution,
  VetoProtection,
  VictoryStatus,
  War,
  WarReparationTreaty,
  WorldState,
  ZoneOccupationState,
  FactoryLine,
  ImportContract,
  Pledge,
  Lease,
  TreeState,
  ProductionLicense,
  ZoneWork,
} from './types';
import { createEmptyVictoryStatus } from './victory';
import { initializeTreasuryAndPoliticalPower } from './economy';
import { calibrateUpkeep } from './upkeep';
import { SUBJECT } from './subjectRules';
import { repairTiles } from './mapUpgrade';
import { addMissingNations } from './nationUpgrade';
import { startingResearch } from '../data/research';
import { exportPlainState, importPlainState, type PlainState } from './plainState';
import { newsNeedsDecision } from './pulse';
import { recomputeStrategicResources } from './strategicResources';
import { skipPastTreeEvents } from './systems/treeEvents';
import { createWorld } from './world';

export const SAVE_VERSION = 61;
/** Oldest save version importWorldState still reads. */
export const MIN_SAVE_VERSION = 2;

export function isSupportedSaveVersion(version: unknown): boolean {
  return Number.isInteger(version) && (version as number) >= MIN_SAVE_VERSION && (version as number) <= SAVE_VERSION;
}

export interface SerializedWorldState extends Partial<PlainState> {
  version: number;
  savedAtIso?: string;
  seed: number;
  campaignMode?: CampaignMode;
  rngState: number;
  day: number;
  player: number;
  globalEnergyCycle: number;
  lastGlobalEnergyEventId: number;
  lastEconomicCycleEventId?: number;
  tension: number;
  worldTension?: number;
  casusBellis?: CasusBelli[];
  nextCasusBelliId?: number;
  defensiveGuarantees?: DefensiveGuarantee[];
  nextGuaranteeId?: number;
  peaceConferences?: PeaceConference[];
  nextPeaceConferenceId?: number;
  puppets?: PuppetRelation[];
  warReparations?: WarReparationTreaty[];
  demilitarized?: DemilitarizationTreaty[];
  nextTreatyId?: number;
  zoneOccupation?: Record<string, ZoneOccupationState>;
  mercenaryContracts?: MercenaryContract[];
  nextMercenaryContractId?: number;
  economicCycle?: EconomicCyclePhase;
  economicCycleDaysInPhase?: number;
  economicCycleNextShiftDay?: number;
  activeNewspaper?: NewspaperEvent | null;
  newspaperQueue?: NewspaperEvent[];
  newspaperHistory?: NewspaperHistoryEntry[];
  triggeredNewspaperKeys?: string[];
  nextNewspaperId?: number;
  earlyDilemmaDay?: number;
  lastRecessionNewsDay?: number;
  playerMilitaryDefeat?: boolean;
  freeplayMode?: boolean;
  nextWarId: number;
  nextEventId: number;
  nextResolutionId: number;
  dailyTicks: number;
  weeklyTicks: number;
  monthlyTicks: number;

  gdpBillions: number[];
  initialGdp: number[];
  debtToGdp: number[];
  inflation: number[];
  stability: number[];
  energyBalance: number[];
  budgetBalance: number[];
  treasury?: number[];
  monthlyIncome?: number[];
  monthlyExpenses?: number[];
  monthlyNet?: number[];
  politicalPower?: number[];
  dailyPoliticalPowerGain?: number[];
  resourceBaseProd?: number[];
  resourceProd?: number[];
  resourceCons?: number[];
  resourceNet?: number[];
  resourceDeficit?: number[];
  resourceStockpile?: number[];
  resourceTrades?: ResourceTradeContract[];
  nextTradeContractId?: number;
  buildings?: number[];
  buildingSlotsMax?: number[];
  buildQueue?: BuildQueueItem[][];
  nextBuildItemId?: number;
  companies?: number[];
  taxLevel: number[];
  milSpendPct: number[];
  infraInvestment: number[];
  debtRepayment: number[];
  corruption?: number[];
  eduBudget?: number[];
  secBudget?: number[];
  welfareBudget?: number[];
  baseEnergyBalance: number[];
  baseGrowthPct: number[];
  baseSpending: number[];
  inflationAnchor: number[];
  stimulus: number[];
  warDamage: number[];
  warExposure: number[];
  warWeariness: number[];
  gdpTrendPct: number[];
  debtTrend: number[];
  inflationTrend: number[];
  stabilityTrend: number[];
  energyTrend: number[];
  missiles: number[];
  drones: number[];
  interceptors: number[];
  conscriptionLaw?: number[];
  manpowerPool?: number[];
  manpowerUsed?: number[];
  equipmentStockpile?: number[];
  armyXp?: number[];
  zoneWorks?: ZoneWork[];
  pledges?: Pledge[];
  leases?: Lease[];
  treeState?: TreeState;
  truces?: WorldState['truces'];
  favors?: WorldState['favors'];
  militaryAccess?: WorldState['militaryAccess'];
  lastOfferDay?: number;
  declinedOffers?: Record<string, number>;
  licenses?: ProductionLicense[];
  antiShipMissiles?: number[];
  factoryLines?: FactoryLine[][];
  importContracts?: ImportContract[];
  terrainKits?: number[];
  equipmentWeeklyProd?: number[];
  divisionTemplates?: DivisionTemplate[][];
  divisions?: DivisionUnit[][];
  divisionTrainingQueue?: DivisionTrainingOrder[][];
  nextDivisionId?: number;
  nextTrainingOrderId?: number;
  fieldMarshals?: MilitaryOfficer[];
  generals?: MilitaryOfficer[][];
  nextOfficerId?: number;
  zoneControl?: Record<string, number>;
  annexedZones?: Record<string, AnnexedZone>;
  tileControl?: Record<string, number>;
  zoneLogisticsDamage?: Record<string, number>;
  activeBattles?: ActiveBattle[];
  nextBattleId?: number;
  merchantConvoys?: number[];
  convoyRoutes?: ConvoyRoute[];
  nextConvoyRouteId?: number;
  fleets?: NavalFleet[];
  nextFleetId?: number;
  airAssignments?: AirZoneAssignment[];
  nextAirAssignmentId?: number;
  lastCommandError?: CommandErrorNotice | null;
  industryLevel: number[];
  industryUpgradeDaysLeft: number[];
  domesticEquipmentShare: number[];
  customTank: (TankDesignConfig | null)[];
  customTankStats: (TankCalculatedStats | null)[];
  customTankDesigned?: number[];
  warsWon?: number[];
  lowStabilityDays?: number[];
  capitalLost?: number[];
  prevGdpRank?: number[];
  initialHighRelCount?: number[];
  relations: number[];
  alliances: number[];
  sanctions: number[];
  wars: War[];
  unscResolutions: UnscResolution[];
  unscActiveMeasures: UnscActiveMeasure[];
  vetoProtection: (VetoProtection | null)[];
  influence?: number[];
  investmentIncomePct?: number[];
  foreignInvestments?: ForeignInvestment[];
  nextInvestmentId?: number;
  armsOriginWeights?: Record<string, number>[];
  armsDeals?: ArmsMarketDeal[];
  nextArmsDealId?: number;
  customTankListings?: CustomTankExportListing[];
  blocs?: BlocState[];
  blocVotes?: BlocVoteRecord[];
  nextBlocVoteId?: number;
  oilPrice?: number;
  opecOilModifier?: number;
  lastOilNewsDay?: number;
  activeFocus: (ActiveFocusState | null)[];
  completedFocuses: string[][];
  satellites?: number[];
  shadowOps?: ShadowWarOperation[];
  nextShadowOpId?: number;
  shadowThreatBias?: number[];
  strategicMunitions?: number[];
  deterrenceDoctrine?: number[];
  escalationLevel?: number[];
  lastDeterrenceNewsDay?: number;
  nemesis?: NemesisState;
  activeLeaderIds?: string[];
  lastSuccessionYear?: number;
  crises?: WorldState['crises'];
  marketPrice: number[];
  marketSupplyShock: number[];
  marketShockFlag: number[];
  marketLastEvent: number[];
  flags: number[];
  lastCause: number[];
  events: CausalEvent[];
  causalLinks?: CausalLink[];
  victory: VictoryStatus;
  stats: SimStats;
}

export function exportWorldState(w: WorldState): SerializedWorldState {
  const savedEvents = w.events.slice(-600).map((e) => ({ ...e, causes: e.causes.slice() }));
  const minSavedId = savedEvents[0]?.id ?? 0;
  const savedLinks = w.causalLinks
    .filter((l) => l.effectId >= minSavedId)
    .map((l) => ({ ...l }));
  return {
    version: SAVE_VERSION,
    ...exportPlainState(w),
    seed: w.seed,
    campaignMode: w.campaignMode,
    rngState: w.rng.s,
    day: w.day,
    player: w.player,
    globalEnergyCycle: w.globalEnergyCycle,
    lastGlobalEnergyEventId: w.lastGlobalEnergyEventId,
    lastEconomicCycleEventId: w.lastEconomicCycleEventId,
    tension: w.tension,
    worldTension: w.worldTension,
    casusBellis: (w.casusBellis ?? []).map((cb) => ({ ...cb })),
    nextCasusBelliId: w.nextCasusBelliId,
    defensiveGuarantees: (w.defensiveGuarantees ?? []).map((g) => ({ ...g })),
    nextGuaranteeId: w.nextGuaranteeId,
    peaceConferences: (w.peaceConferences ?? []).map((pc) => ({
      ...pc,
      victors: pc.victors.map((v) => ({ ...v, occupiedZoneIds: v.occupiedZoneIds.slice() })),
      zoneOccupiers: { ...pc.zoneOccupiers },
      demands: pc.demands.map((d) => ({ ...d })),
    })),
    nextPeaceConferenceId: w.nextPeaceConferenceId,
    puppets: structuredClone(w.puppets),
    warReparations: (w.warReparations ?? []).map((r) => ({ ...r })),
    demilitarized: (w.demilitarized ?? []).map((dm) => ({ ...dm })),
    nextTreatyId: w.nextTreatyId,
    zoneOccupation: Object.fromEntries(
      Object.entries(w.zoneOccupation ?? {}).map(([k, v]) => [k, { ...v }]),
    ),
    mercenaryContracts: (w.mercenaryContracts ?? []).map((mc) => ({
      ...mc,
      unpaidDays: mc.unpaidDays ?? 0,
    })),
    nextMercenaryContractId: w.nextMercenaryContractId,
    economicCycle: w.economicCycle,
    economicCycleDaysInPhase: w.economicCycleDaysInPhase,
    economicCycleNextShiftDay: w.economicCycleNextShiftDay,
    newspaperQueue: w.newspaperQueue.map((n) => ({ ...n, choices: n.choices.map((c) => ({ ...c })) })),
    activeNewspaper: w.activeNewspaper
      ? { ...w.activeNewspaper, choices: w.activeNewspaper.choices.map((c) => ({ ...c })) }
      : null,
    newspaperHistory: w.newspaperHistory.map((h) => ({ ...h })),
    triggeredNewspaperKeys: w.triggeredNewspaperKeys.slice(),
    nextNewspaperId: w.nextNewspaperId,
    earlyDilemmaDay: w.earlyDilemmaDay,
    lastRecessionNewsDay: w.lastRecessionNewsDay,
    playerMilitaryDefeat: w.playerMilitaryDefeat,
    freeplayMode: w.freeplayMode,
    nextWarId: w.nextWarId,
    nextEventId: w.nextEventId,
    nextResolutionId: w.nextResolutionId,
    dailyTicks: w.dailyTicks,
    weeklyTicks: w.weeklyTicks,
    monthlyTicks: w.monthlyTicks,

    gdpBillions: Array.from(w.gdpBillions),
    initialGdp: Array.from(w.initialGdp),
    debtToGdp: Array.from(w.debtToGdp),
    inflation: Array.from(w.inflation),
    stability: Array.from(w.stability),
    energyBalance: Array.from(w.energyBalance),
    budgetBalance: Array.from(w.budgetBalance),
    treasury: Array.from(w.treasury),
    monthlyIncome: Array.from(w.monthlyIncome),
    monthlyExpenses: Array.from(w.monthlyExpenses),
    monthlyNet: Array.from(w.monthlyNet),
    politicalPower: Array.from(w.politicalPower),
    dailyPoliticalPowerGain: Array.from(w.dailyPoliticalPowerGain),
    resourceBaseProd: Array.from(w.resourceBaseProd),
    resourceProd: Array.from(w.resourceProd),
    resourceCons: Array.from(w.resourceCons),
    resourceNet: Array.from(w.resourceNet),
    resourceDeficit: Array.from(w.resourceDeficit),
    resourceStockpile: Array.from(w.resourceStockpile),
    resourceTrades: w.resourceTrades.map((t) => ({ ...t })),
    nextTradeContractId: w.nextTradeContractId,
    buildings: Array.from(w.buildings),
    buildingSlotsMax: Array.from(w.buildingSlotsMax),
    buildQueue: w.buildQueue.map((q) => q.map((item) => ({ ...item }))),
    nextBuildItemId: w.nextBuildItemId,
    companies: Array.from(w.companies),
    taxLevel: Array.from(w.taxLevel),
    milSpendPct: Array.from(w.milSpendPct),
    infraInvestment: Array.from(w.infraInvestment),
    debtRepayment: Array.from(w.debtRepayment),
    corruption: Array.from(w.corruption),
    eduBudget: Array.from(w.eduBudget),
    secBudget: Array.from(w.secBudget),
    welfareBudget: Array.from(w.welfareBudget),
    baseEnergyBalance: Array.from(w.baseEnergyBalance),
    baseGrowthPct: Array.from(w.baseGrowthPct),
    baseSpending: Array.from(w.baseSpending),
    inflationAnchor: Array.from(w.inflationAnchor),
    stimulus: Array.from(w.stimulus),
    warDamage: Array.from(w.warDamage),
    warExposure: Array.from(w.warExposure),
    warWeariness: Array.from(w.warWeariness),
    gdpTrendPct: Array.from(w.gdpTrendPct),
    debtTrend: Array.from(w.debtTrend),
    inflationTrend: Array.from(w.inflationTrend),
    stabilityTrend: Array.from(w.stabilityTrend),
    energyTrend: Array.from(w.energyTrend),
    missiles: Array.from(w.missiles),
    drones: Array.from(w.drones),
    interceptors: Array.from(w.interceptors),
    conscriptionLaw: Array.from(w.conscriptionLaw),
    manpowerPool: Array.from(w.manpowerPool),
    manpowerUsed: Array.from(w.manpowerUsed),
    equipmentStockpile: Array.from(w.equipmentStockpile),
    armyXp: Array.from(w.armyXp),
    zoneWorks: w.zoneWorks.map((z) => ({ ...z })),
    pledges: w.pledges.map((p) => ({ ...p })),
    leases: w.leases.map((l) => ({ ...l })),
    treeState: structuredClone(w.treeState),
    truces: structuredClone(w.truces),
    favors: structuredClone(w.favors),
    militaryAccess: structuredClone(w.militaryAccess),
    lastOfferDay: w.lastOfferDay,
    declinedOffers: { ...w.declinedOffers },
    licenses: w.licenses.map((l) => ({ ...l })),
    antiShipMissiles: Array.from(w.antiShipMissiles),
    factoryLines: w.factoryLines.map((list) => list.map((l) => ({ ...l }))),
    importContracts: w.importContracts.map((k) => ({ ...k })),
    terrainKits: Array.from(w.terrainKits),
    equipmentWeeklyProd: Array.from(w.equipmentWeeklyProd),
    divisionTemplates: w.divisionTemplates.map((list) =>
      list.map((t) => ({
        ...t,
        battalions: t.battalions.slice(),
        supportCompanies: t.supportCompanies.slice(),
      })),
    ),
    divisions: w.divisions.map((list) =>
      list.map((d) => ({
        ...d,
        ...(d.path ? { path: d.path.slice() } : {}),
        stats: {
          ...d.stats,
          equipmentCost: { ...d.stats.equipmentCost },
          terrainBonus: { ...d.stats.terrainBonus },
        },
      })),
    ),
    divisionTrainingQueue: w.divisionTrainingQueue.map((q) =>
      q.map((o) => ({
        ...o,
        equipmentCommitted: { ...o.equipmentCommitted },
        ...(o.template ? { template: structuredClone(o.template) } : {}),
      })),
    ),
    nextDivisionId: w.nextDivisionId,
    nextTrainingOrderId: w.nextTrainingOrderId,
    fieldMarshals: w.fieldMarshals.map((fm) => ({
      ...fm,
      traits: fm.traits.slice(),
      assignedDivisionIds: fm.assignedDivisionIds.slice(),
    })),
    generals: w.generals.map((list) =>
      list.map((g) => ({
        ...g,
        traits: g.traits.slice(),
        assignedDivisionIds: g.assignedDivisionIds.slice(),
      })),
    ),
    nextOfficerId: w.nextOfficerId,
    zoneControl: { ...w.zoneControl },
    annexedZones: Object.fromEntries(Object.entries(w.annexedZones).map(([k, v]) => [k, { ...v }])),
    tileControl: { ...w.tileControl },
    zoneLogisticsDamage: { ...w.zoneLogisticsDamage },
    activeBattles: w.activeBattles.map((b) => ({
      ...b,
      attackerDivisionIds: b.attackerDivisionIds.slice(),
      defenderDivisionIds: b.defenderDivisionIds.slice(),
    })),
    nextBattleId: w.nextBattleId,
    merchantConvoys: Array.from(w.merchantConvoys),
    convoyRoutes: w.convoyRoutes.map((r) => ({ ...r, ...(r.path ? { path: r.path.slice() } : {}) })),
    nextConvoyRouteId: w.nextConvoyRouteId,
    fleets: w.fleets.map((f) => ({ ...f, ...(f.path ? { path: f.path.slice() } : {}) })),
    nextFleetId: w.nextFleetId,
    airAssignments: w.airAssignments.map((a) => ({ ...a })),
    nextAirAssignmentId: w.nextAirAssignmentId,
    lastCommandError: w.lastCommandError ? { ...w.lastCommandError } : null,
    industryLevel: Array.from(w.industryLevel),
    industryUpgradeDaysLeft: Array.from(w.industryUpgradeDaysLeft),
    domesticEquipmentShare: Array.from(w.domesticEquipmentShare),
    customTank: w.customTank.map((t) => (t ? { ...t } : null)),
    customTankStats: w.customTankStats.map((s) =>
      s ? { ...s, restrictedParts: s.restrictedParts.slice() } : null,
    ),
    customTankDesigned: Array.from(w.customTankDesigned),
    warsWon: Array.from(w.warsWon),
    lowStabilityDays: Array.from(w.lowStabilityDays),
    capitalLost: Array.from(w.capitalLost),
    prevGdpRank: Array.from(w.prevGdpRank),
    initialHighRelCount: Array.from(w.initialHighRelCount),
    relations: Array.from(w.relations),
    alliances: Array.from(w.alliances),
    sanctions: Array.from(w.sanctions),
    wars: w.wars.map((war) => ({
      ...war,
      contributions: war.contributions
        ? Object.fromEntries(Object.entries(war.contributions).map(([k, v]) => [Number(k), { ...v }]))
        : undefined,
      casualties: war.casualties
        ? Object.fromEntries(Object.entries(war.casualties).map(([k, v]) => [Number(k), { ...v }]))
        : undefined,
    })),
    unscResolutions: w.unscResolutions.map((r) => ({ ...r, votes: { ...r.votes } })),
    unscActiveMeasures: w.unscActiveMeasures.map((m) => ({ ...m })),
    vetoProtection: w.vetoProtection.map((v) => (v ? { ...v } : null)),
    influence: Array.from(w.influence),
    investmentIncomePct: Array.from(w.investmentIncomePct),
    foreignInvestments: w.foreignInvestments.map((inv) => ({ ...inv })),
    nextInvestmentId: w.nextInvestmentId,
    armsOriginWeights: w.armsOriginWeights.map((rec) => ({ ...rec })),
    armsDeals: w.armsDeals.map((d) => ({ ...d })),
    nextArmsDealId: w.nextArmsDealId,
    customTankListings: w.customTankListings.map((l) => ({ ...l })),
    blocs: w.blocs.map((b) => ({
      ...b,
      members: b.members.slice(),
      associateMembers: b.associateMembers.slice(),
    })),
    blocVotes: w.blocVotes.map((v) => ({ ...v, votes: { ...v.votes } })),
    nextBlocVoteId: w.nextBlocVoteId,
    oilPrice: w.oilPrice,
    opecOilModifier: w.opecOilModifier,
    lastOilNewsDay: w.lastOilNewsDay,
    activeFocus: w.activeFocus.map((f) => (f ? { ...f } : null)),
    completedFocuses: w.completedFocuses.map((list) => list.slice()),
    satellites: Array.from(w.satellites),
    shadowOps: w.shadowOps.map((op) => ({ ...op })),
    nextShadowOpId: w.nextShadowOpId,
    shadowThreatBias: Array.from(w.shadowThreatBias),
    strategicMunitions: Array.from(w.strategicMunitions),
    deterrenceDoctrine: Array.from(w.deterrenceDoctrine),
    escalationLevel: Array.from(w.escalationLevel),
    lastDeterrenceNewsDay: w.lastDeterrenceNewsDay,
    nemesis: { ...w.nemesis },
    activeLeaderIds: w.activeLeaderIds.slice(),
    lastSuccessionYear: w.lastSuccessionYear,
    crises: structuredClone(w.crises),
    marketPrice: Array.from(w.market.price),
    marketSupplyShock: Array.from(w.market.supplyShock),
    marketShockFlag: Array.from(w.market.shockFlag),
    marketLastEvent: Array.from(w.market.lastEvent),
    flags: Array.from(w.flags),
    lastCause: Array.from(w.lastCause),
    events: savedEvents,
    causalLinks: savedLinks,
    victory: { ...w.victory, topAiRival: w.victory.topAiRival ? { ...w.victory.topAiRival } : null },
    stats: { ...w.stats },
  };
}

export function importWorldState(data: SerializedWorldState): WorldState {
  if (!data || !isSupportedSaveVersion(data.version)) {
    throw new Error('ملف الحفظ قديم أو غير متوافق مع هذا الإصدار.');
  }
  const w = createWorld(data.seed, undefined, data.campaignMode ?? 'historical');
  // Before version 61 Bahrain was not on the map.
  if (data.gdpBillions.length < w.n) data = addMissingNations(data, exportWorldState(w));
  // Saves from before the weapon classes hold a shorter arsenal: refused rather than half-loaded.
  if (data.equipmentStockpile && data.equipmentStockpile.length !== w.equipmentStockpile.length) {
    throw new Error('ملف الحفظ قديم أو غير متوافق مع هذا الإصدار.');
  }
  if (data.gdpBillions.length !== w.n) {
    throw new Error('بيانات الدول في ملف الحفظ غير مطابقة.');
  }

  w.rng.s = data.rngState >>> 0;
  w.day = data.day;
  w.player = data.player;
  w.globalEnergyCycle = data.globalEnergyCycle;
  w.lastGlobalEnergyEventId = data.lastGlobalEnergyEventId;
  w.lastEconomicCycleEventId = data.lastEconomicCycleEventId ?? -1;
  w.tension = data.tension;
  w.worldTension = data.worldTension ?? data.tension;
  if (Array.isArray(data.casusBellis)) {
    w.casusBellis = data.casusBellis.map((cb) => ({ ...cb }));
  }
  if (data.nextCasusBelliId !== undefined) w.nextCasusBelliId = data.nextCasusBelliId;
  if (Array.isArray(data.defensiveGuarantees)) {
    w.defensiveGuarantees = data.defensiveGuarantees.map((g) => ({ ...g }));
  }
  if (data.nextGuaranteeId !== undefined) w.nextGuaranteeId = data.nextGuaranteeId;
  if (Array.isArray(data.peaceConferences)) {
    w.peaceConferences = data.peaceConferences.map((pc) => ({
      ...pc,
      victors: pc.victors.map((v) => ({ ...v, occupiedZoneIds: v.occupiedZoneIds.slice() })),
      zoneOccupiers: { ...pc.zoneOccupiers },
      demands: pc.demands.map((d) => ({ ...d })),
    }));
  }
  if (data.nextPeaceConferenceId !== undefined) w.nextPeaceConferenceId = data.nextPeaceConferenceId;
  if (Array.isArray(data.puppets)) {
    // Before version 39 a puppet had no autonomy yet.
    w.puppets = data.puppets.map((p) => ({ ...structuredClone(p), autonomy: p.autonomy ?? SUBJECT.autonomyStart }));
  }
  if (Array.isArray(data.warReparations)) w.warReparations = data.warReparations.map((r) => ({ ...r }));
  if (Array.isArray(data.demilitarized)) w.demilitarized = data.demilitarized.map((dm) => ({ ...dm }));
  if (data.nextTreatyId !== undefined) w.nextTreatyId = data.nextTreatyId;
  if (data.zoneOccupation) {
    w.zoneOccupation = Object.fromEntries(
      Object.entries(data.zoneOccupation).map(([k, v]) => [k, { ...v }]),
    );
  }
  if (Array.isArray(data.mercenaryContracts)) {
    w.mercenaryContracts = data.mercenaryContracts.map((mc) => ({
      ...mc,
      unpaidDays: mc.unpaidDays ?? 0,
    }));
  }
  if (data.nextMercenaryContractId !== undefined) w.nextMercenaryContractId = data.nextMercenaryContractId;
  w.economicCycle = data.economicCycle ?? 'STABLE';
  w.economicCycleDaysInPhase = data.economicCycleDaysInPhase ?? 0;
  w.economicCycleNextShiftDay = data.economicCycleNextShiftDay ?? w.day + 540;
  w.newspaperQueue = (data.newspaperQueue ?? []).map((n) => ({ ...n, choices: n.choices.map((c) => ({ ...c })) }));
  w.activeNewspaper = data.activeNewspaper
    ? { ...data.activeNewspaper, choices: data.activeNewspaper.choices.map((c) => ({ ...c })) }
    : null;
  w.newspaperHistory = (data.newspaperHistory ?? []).map((h) => ({ ...h }));
  w.triggeredNewspaperKeys = (data.triggeredNewspaperKeys ?? []).slice();
  w.nextNewspaperId = data.nextNewspaperId ?? 1;
  w.earlyDilemmaDay = data.earlyDilemmaDay ?? 110;
  w.lastRecessionNewsDay = data.lastRecessionNewsDay ?? -999;
  w.playerMilitaryDefeat = Boolean(data.playerMilitaryDefeat);
  w.freeplayMode = Boolean(data.freeplayMode);
  w.nextWarId = data.nextWarId;
  w.nextEventId = data.nextEventId;
  w.nextResolutionId = data.nextResolutionId ?? 1;
  w.dailyTicks = data.dailyTicks;
  w.weeklyTicks = data.weeklyTicks;
  w.monthlyTicks = data.monthlyTicks;

  w.gdpBillions.set(data.gdpBillions);
  w.initialGdp.set(data.initialGdp);
  w.debtToGdp.set(data.debtToGdp);
  w.inflation.set(data.inflation);
  w.stability.set(data.stability);
  w.energyBalance.set(data.energyBalance);
  w.budgetBalance.set(data.budgetBalance);
  if (data.treasury) w.treasury.set(data.treasury);
  if (data.monthlyIncome) w.monthlyIncome.set(data.monthlyIncome);
  if (data.monthlyExpenses) w.monthlyExpenses.set(data.monthlyExpenses);
  if (data.monthlyNet) w.monthlyNet.set(data.monthlyNet);
  if (data.politicalPower) w.politicalPower.set(data.politicalPower);
  if (data.dailyPoliticalPowerGain) w.dailyPoliticalPowerGain.set(data.dailyPoliticalPowerGain);
  if (data.resourceBaseProd && data.resourceBaseProd.length === w.resourceBaseProd.length) {
    w.resourceBaseProd.set(data.resourceBaseProd);
  }
  if (data.resourceProd && data.resourceProd.length === w.resourceProd.length) {
    w.resourceProd.set(data.resourceProd);
  }
  if (data.resourceCons && data.resourceCons.length === w.resourceCons.length) {
    w.resourceCons.set(data.resourceCons);
  }
  if (data.resourceNet && data.resourceNet.length === w.resourceNet.length) {
    w.resourceNet.set(data.resourceNet);
  }
  if (data.resourceDeficit && data.resourceDeficit.length === w.resourceDeficit.length) {
    w.resourceDeficit.set(data.resourceDeficit);
  }
  if (data.resourceStockpile && data.resourceStockpile.length === w.resourceStockpile.length) {
    w.resourceStockpile.set(data.resourceStockpile);
  }
  if (Array.isArray(data.resourceTrades)) {
    w.resourceTrades = data.resourceTrades.map((t) => ({ ...t }));
  }
  if (data.nextTradeContractId !== undefined) w.nextTradeContractId = data.nextTradeContractId;
  if (data.buildings && data.buildings.length === w.buildings.length) {
    w.buildings.set(data.buildings);
  }
  if (data.buildingSlotsMax && data.buildingSlotsMax.length === w.buildingSlotsMax.length) {
    w.buildingSlotsMax.set(data.buildingSlotsMax);
  }
  if (Array.isArray(data.buildQueue) && data.buildQueue.length === w.n) {
    w.buildQueue = data.buildQueue.map((q) => (Array.isArray(q) ? q.map((item) => ({ ...item })) : []));
  }
  if (data.nextBuildItemId !== undefined) w.nextBuildItemId = data.nextBuildItemId;
  if (data.companies && data.companies.length === w.companies.length) {
    w.companies.set(data.companies);
  }
  w.taxLevel.set(data.taxLevel);
  w.milSpendPct.set(data.milSpendPct);
  w.infraInvestment.set(data.infraInvestment);
  w.debtRepayment.set(data.debtRepayment);
  if (data.corruption) w.corruption.set(data.corruption);
  if (data.eduBudget) w.eduBudget.set(data.eduBudget);
  if (data.secBudget) w.secBudget.set(data.secBudget);
  if (data.welfareBudget) w.welfareBudget.set(data.welfareBudget);
  w.baseEnergyBalance.set(data.baseEnergyBalance);
  w.baseGrowthPct.set(data.baseGrowthPct);
  w.baseSpending.set(data.baseSpending);
  w.inflationAnchor.set(data.inflationAnchor);
  w.stimulus.set(data.stimulus);
  w.warDamage.set(data.warDamage);
  w.warExposure.set(data.warExposure);
  w.warWeariness.set(data.warWeariness);
  w.gdpTrendPct.set(data.gdpTrendPct);
  w.debtTrend.set(data.debtTrend);
  w.inflationTrend.set(data.inflationTrend);
  w.stabilityTrend.set(data.stabilityTrend);
  w.energyTrend.set(data.energyTrend);
  w.missiles.set(data.missiles);
  w.drones.set(data.drones);
  w.interceptors.set(data.interceptors);
  if (data.conscriptionLaw && data.conscriptionLaw.length === w.conscriptionLaw.length) {
    w.conscriptionLaw.set(data.conscriptionLaw);
  }
  if (data.manpowerPool && data.manpowerPool.length === w.manpowerPool.length) {
    w.manpowerPool.set(data.manpowerPool);
  }
  if (data.manpowerUsed && data.manpowerUsed.length === w.manpowerUsed.length) {
    w.manpowerUsed.set(data.manpowerUsed);
  }
  if (data.equipmentStockpile && data.equipmentStockpile.length === w.equipmentStockpile.length) {
    w.equipmentStockpile.set(data.equipmentStockpile);
  }
  if (data.armyXp?.length === w.armyXp.length) w.armyXp.set(data.armyXp);
  if (data.factoryLines?.length === w.n) w.factoryLines = data.factoryLines.map((list) => list.map((l) => ({ ...l })));
  if (data.importContracts) w.importContracts = data.importContracts.map((k) => ({ ...k }));
  if (data.antiShipMissiles?.length === w.n) w.antiShipMissiles.set(data.antiShipMissiles);
  if (data.treeState) w.treeState = structuredClone(data.treeState);
  if (data.truces) w.truces = structuredClone(data.truces);
  if (data.favors) w.favors = structuredClone(data.favors);
  if (data.militaryAccess) w.militaryAccess = structuredClone(data.militaryAccess);
  if (data.lastOfferDay !== undefined) w.lastOfferDay = data.lastOfferDay;
  if (data.declinedOffers) w.declinedOffers = { ...data.declinedOffers };
  if (data.leases) w.leases = data.leases.map((l) => ({ ...l }));
  if (data.licenses) w.licenses = data.licenses.map((l) => ({ ...l }));
  if (data.pledges) w.pledges = data.pledges.map((p) => ({ ...p }));
  if (data.zoneWorks) w.zoneWorks = data.zoneWorks.map((z) => ({ ...z }));
  if (data.terrainKits?.length === w.terrainKits.length) w.terrainKits.set(data.terrainKits);
  if (data.equipmentWeeklyProd && data.equipmentWeeklyProd.length === w.equipmentWeeklyProd.length) {
    w.equipmentWeeklyProd.set(data.equipmentWeeklyProd);
  }
  if (Array.isArray(data.divisionTemplates) && data.divisionTemplates.length === w.n) {
    w.divisionTemplates = data.divisionTemplates.map((list) =>
      Array.isArray(list)
        ? list.map((t) => ({
            ...t,
            battalions: t.battalions.slice(),
            supportCompanies: t.supportCompanies.slice(),
          }))
        : [],
    );
  }
  if (Array.isArray(data.divisions) && data.divisions.length === w.n) {
    w.divisions = data.divisions.map((list, ci) =>
      Array.isArray(list)
        ? list.map((d) => ({
            ...d,
            zoneId: d.zoneId ?? `${w.ids[ci]}_capital`,
            targetZoneId: d.targetZoneId ?? null,
            moveProgress: d.moveProgress ?? 0,
            moveSeaZoneId: d.moveSeaZoneId ?? null,
            supplyStatus: d.supplyStatus ?? 100,
            stats: {
              ...d.stats,
              equipmentCost: { ...d.stats.equipmentCost },
              terrainBonus: { ...d.stats.terrainBonus },
            },
          }))
        : [],
    );
  }
  if (Array.isArray(data.divisionTrainingQueue) && data.divisionTrainingQueue.length === w.n) {
    w.divisionTrainingQueue = data.divisionTrainingQueue.map((q) =>
      Array.isArray(q)
        ? q.map((o) => ({
            ...o,
            equipmentCommitted: { ...o.equipmentCommitted },
            ...(o.template ? { template: structuredClone(o.template) } : {}),
          }))
        : [],
    );
  }
  if (data.nextDivisionId !== undefined) w.nextDivisionId = data.nextDivisionId;
  if (data.nextTrainingOrderId !== undefined) w.nextTrainingOrderId = data.nextTrainingOrderId;
  if (Array.isArray(data.fieldMarshals) && data.fieldMarshals.length === w.n) {
    w.fieldMarshals = data.fieldMarshals.map((fm) => ({
      ...fm,
      traits: fm.traits.slice(),
      assignedDivisionIds: fm.assignedDivisionIds.slice(),
    }));
  }
  if (Array.isArray(data.generals) && data.generals.length === w.n) {
    w.generals = data.generals.map((list) =>
      Array.isArray(list)
        ? list.map((g) => ({
            ...g,
            traits: g.traits.slice(),
            assignedDivisionIds: g.assignedDivisionIds.slice(),
          }))
        : [],
    );
  }
  if (data.nextOfficerId !== undefined) w.nextOfficerId = data.nextOfficerId;
  if (data.zoneControl) w.zoneControl = { ...data.zoneControl };
  if (data.annexedZones) {
    w.annexedZones = Object.fromEntries(Object.entries(data.annexedZones).map(([k, v]) => [k, { ...v }]));
  }
  if (data.tileControl) w.tileControl = { ...data.tileControl };
  if (data.zoneLogisticsDamage) w.zoneLogisticsDamage = { ...data.zoneLogisticsDamage };
  if (Array.isArray(data.activeBattles)) {
    w.activeBattles = data.activeBattles.map((b) => ({
      ...b,
      attackerDivisionIds: b.attackerDivisionIds.slice(),
      defenderDivisionIds: b.defenderDivisionIds.slice(),
    }));
  }
  if (data.nextBattleId !== undefined) w.nextBattleId = data.nextBattleId;
  if (data.merchantConvoys && data.merchantConvoys.length === w.merchantConvoys.length) {
    w.merchantConvoys.set(data.merchantConvoys);
  }
  if (Array.isArray(data.convoyRoutes)) {
    w.convoyRoutes = data.convoyRoutes.map((r) => ({ ...r, ...(r.path ? { path: r.path.slice() } : {}) }));
  }
  if (data.nextConvoyRouteId !== undefined) w.nextConvoyRouteId = data.nextConvoyRouteId;
  if (Array.isArray(data.fleets)) {
    w.fleets = data.fleets.map((f) => ({ ...f, ...(f.path ? { path: f.path.slice() } : {}) }));
  }
  if (data.nextFleetId !== undefined) w.nextFleetId = data.nextFleetId;
  if (Array.isArray(data.airAssignments)) {
    w.airAssignments = data.airAssignments.map((a) => ({ ...a }));
  }
  if (data.nextAirAssignmentId !== undefined) w.nextAirAssignmentId = data.nextAirAssignmentId;
  if (data.lastCommandError !== undefined) {
    w.lastCommandError = data.lastCommandError ? { ...data.lastCommandError } : null;
  }
  if (data.industryLevel) w.industryLevel.set(data.industryLevel);
  if (data.industryUpgradeDaysLeft) w.industryUpgradeDaysLeft.set(data.industryUpgradeDaysLeft);
  if (data.domesticEquipmentShare) w.domesticEquipmentShare.set(data.domesticEquipmentShare);
  if (data.customTank) w.customTank = data.customTank.map((t) => (t ? { ...t } : null));
  if (data.customTankStats) {
    w.customTankStats = data.customTankStats.map((s) =>
      s ? { ...s, restrictedParts: s.restrictedParts.slice() } : null,
    );
  }
  if (data.customTankDesigned) w.customTankDesigned.set(data.customTankDesigned);
  if (data.warsWon) w.warsWon.set(data.warsWon);
  if (data.lowStabilityDays) w.lowStabilityDays.set(data.lowStabilityDays);
  if (data.capitalLost) w.capitalLost.set(data.capitalLost);
  if (data.prevGdpRank) w.prevGdpRank.set(data.prevGdpRank);
  if (data.initialHighRelCount) w.initialHighRelCount.set(data.initialHighRelCount);
  w.relations.set(data.relations);
  w.alliances.set(data.alliances);
  w.sanctions.set(data.sanctions);
  w.wars = data.wars.map((war) => ({
    ...war,
    contributions: war.contributions
      ? Object.fromEntries(Object.entries(war.contributions).map(([k, v]) => [Number(k), { ...v }]))
      : undefined,
    casualties: war.casualties
      ? Object.fromEntries(Object.entries(war.casualties).map(([k, v]) => [Number(k), { ...v }]))
      : undefined,
  }));
  w.unscResolutions = (data.unscResolutions ?? []).map((r) => ({ ...r, votes: { ...r.votes } }));
  w.unscActiveMeasures = (data.unscActiveMeasures ?? []).map((m) => ({ ...m }));
  w.vetoProtection = (data.vetoProtection ?? Array.from({ length: w.n }, () => null)).map((v) =>
    v ? { ...v } : null,
  );
  if (data.influence) w.influence.set(data.influence);
  if (data.investmentIncomePct) w.investmentIncomePct.set(data.investmentIncomePct);
  if (data.foreignInvestments) w.foreignInvestments = data.foreignInvestments.map((inv) => ({ ...inv }));
  if (data.nextInvestmentId !== undefined) w.nextInvestmentId = data.nextInvestmentId;
  if (data.armsOriginWeights) w.armsOriginWeights = data.armsOriginWeights.map((rec) => ({ ...rec }));
  if (data.armsDeals) w.armsDeals = data.armsDeals.map((d) => ({ ...d }));
  if (data.nextArmsDealId !== undefined) w.nextArmsDealId = data.nextArmsDealId;
  if (data.customTankListings) w.customTankListings = data.customTankListings.map((l) => ({ ...l }));
  if (data.blocs) {
    w.blocs = data.blocs.map((b) => ({
      ...b,
      members: b.members.slice(),
      associateMembers: b.associateMembers.slice(),
    }));
  }
  if (data.blocVotes) w.blocVotes = data.blocVotes.map((v) => ({ ...v, votes: { ...v.votes } }));
  if (data.nextBlocVoteId !== undefined) w.nextBlocVoteId = data.nextBlocVoteId;
  if (data.oilPrice !== undefined) w.oilPrice = data.oilPrice;
  if (data.opecOilModifier !== undefined) w.opecOilModifier = data.opecOilModifier;
  if (data.lastOilNewsDay !== undefined) w.lastOilNewsDay = data.lastOilNewsDay;
  w.activeFocus = data.activeFocus.map((f) => (f ? { ...f } : null));
  w.completedFocuses = data.completedFocuses.map((list) => list.slice());
  if (data.satellites) w.satellites.set(data.satellites);
  if (data.shadowOps) w.shadowOps = data.shadowOps.map((op) => ({ ...op }));
  if (data.nextShadowOpId !== undefined) w.nextShadowOpId = data.nextShadowOpId;
  if (data.shadowThreatBias) w.shadowThreatBias.set(data.shadowThreatBias);
  if (data.strategicMunitions) w.strategicMunitions.set(data.strategicMunitions);
  if (data.deterrenceDoctrine) w.deterrenceDoctrine.set(data.deterrenceDoctrine);
  if (data.escalationLevel) w.escalationLevel.set(data.escalationLevel);
  if (data.lastDeterrenceNewsDay !== undefined) w.lastDeterrenceNewsDay = data.lastDeterrenceNewsDay;
  w.nemesis = data.nemesis ? { ...createInitialNemesisState(), ...data.nemesis } : createInitialNemesisState();
  if (data.activeLeaderIds && data.activeLeaderIds.length === w.n) {
    w.activeLeaderIds = data.activeLeaderIds.slice();
  }
  if (data.lastSuccessionYear !== undefined) w.lastSuccessionYear = data.lastSuccessionYear;
  if (data.crises) w.crises = structuredClone(data.crises);
  w.market.price.set(data.marketPrice);
  w.market.supplyShock.set(data.marketSupplyShock);
  w.market.shockFlag.set(data.marketShockFlag);
  w.market.lastEvent.set(data.marketLastEvent);
  w.flags.set(data.flags);
  w.lastCause.set(data.lastCause);
  w.events = data.events.map((e) => ({ ...e, causes: e.causes.slice() }));
  w.causalLinks = Array.isArray(data.causalLinks)
    ? data.causalLinks.map((l) => ({ ...l }))
    : rebuildCausalLinks(w.events);
  w.victory = {
    ...createEmptyVictoryStatus(),
    ...data.victory,
    topAiRival: data.victory?.topAiRival ? { ...data.victory.topAiRival } : null,
  };
  const st = data.stats as Partial<SimStats> | undefined;
  w.stats = {
    warsStarted: st?.warsStarted ?? 0,
    warsEnded: st?.warsEnded ?? 0,
    alliancesFormed: st?.alliancesFormed ?? 0,
    sanctionsImposed: st?.sanctionsImposed ?? 0,
    focusesCompleted: st?.focusesCompleted ?? 0,
    industryUpgrades: st?.industryUpgrades ?? 0,
    unscPassed: st?.unscPassed ?? 0,
    unscVetoed: st?.unscVetoed ?? 0,
    foreignInvestments: st?.foreignInvestments ?? 0,
    armsDeals: st?.armsDeals ?? 0,
    tankExportsSold: st?.tankExportsSold ?? 0,
    blocVotesPassed: st?.blocVotesPassed ?? 0,
    cyberOpsLaunched: st?.cyberOpsLaunched ?? 0,
    falseFlagsExposed: st?.falseFlagsExposed ?? 0,
    satellitesUnlocked: st?.satellitesUnlocked ?? 0,
    deterrenceAlerts: st?.deterrenceAlerts ?? 0,
    nemesisCounterMoves: st?.nemesisCounterMoves ?? 0,
    leaderTransitions: st?.leaderTransitions ?? 0,
    crisesResolved: st?.crisesResolved ?? 0,
    buildingsCompleted: st?.buildingsCompleted ?? 0,
    companyUpgrades: st?.companyUpgrades ?? 0,
    resourceTradesCreated: st?.resourceTradesCreated ?? 0,
    conscriptionChanges: st?.conscriptionChanges ?? 0,
    divisionsDeployed: st?.divisionsDeployed ?? 0,
    officerLevelUps: st?.officerLevelUps ?? 0,
    battlesStarted: st?.battlesStarted ?? 0,
    battlesResolved: st?.battlesResolved ?? 0,
    convoysRaided: st?.convoysRaided ?? 0,
    airdropsExecuted: st?.airdropsExecuted ?? 0,
    casStrikes: st?.casStrikes ?? 0,
    casusBellisJustified: st?.casusBellisJustified ?? 0,
    surpriseWarsDeclared: st?.surpriseWarsDeclared ?? 0,
    peaceConferencesResolved: st?.peaceConferencesResolved ?? 0,
    zonesLooted: st?.zonesLooted ?? 0,
    scorchedEarthActions: st?.scorchedEarthActions ?? 0,
    mercenariesHired: st?.mercenariesHired ?? 0,
    mercenariesDisbanded: st?.mercenariesDisbanded ?? 0,
    subjectsMade: st?.subjectsMade ?? 0,
    subjectsFreed: st?.subjectsFreed ?? 0,
  };
  w.commands = [];
  if (!data.treasury || !data.monthlyIncome || !data.politicalPower) {
    initializeTreasuryAndPoliticalPower(w, !data.treasury, !data.politicalPower);
  }
  if (!data.resourceProd) {
    recomputeStrategicResources(w);
  }
  importPlainState(w, data);
  if (!data.upkeepWage) calibrateUpkeep(w);
  repairTiles(w);
  // The history of Palestine before the day of an older save is over: it does not all happen at once.
  if (data.version < 50) skipPastTreeEvents(w, 'PSE');
  // Before version 52 there were no generations: each nation gets those it had in 2000.
  if (data.version < 52) for (const [c, r] of w.research.entries()) r.done = [...new Set([...startingResearch(w.ids[c]), ...r.done])];
  // Saves from before version 37 do not say which news waits for a decision.
  for (const news of [w.activeNewspaper, ...w.newspaperQueue]) {
    if (news) news.needsDecision ??= newsNeedsDecision(w, news);
  }
  return w;
}
