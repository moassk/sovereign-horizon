import type { TensionCause, WorldWarView } from '../sim-core';
import type { MapLens } from '../i18n/ar';
import type {
  ActiveBattle,
  AirZoneAssignment,
  AnnexedZone,
  ArmsMarketDeal,
  BlocState,
  BlocVoteRecord,
  CampaignMode,
  CasusBelli,
  CausalEvent,
  CausalLink,
  CommandErrorNotice,
  ConvoyRoute,
  CountryDetailView,
  CrisisView,
  CustomTankExportListing,
  DefensiveGuarantee,
  DemilitarizationTreaty,
  EconomicCyclePhase,
  ForeignInvestment,
  MercenaryContract,
  NavalFleet,
  NemesisState,
  NewspaperEvent,
  NewspaperHistoryEntry,
  PeaceConference,
  PlayerCommand,
  PuppetRelation,
  ResourceTradeContract,
  SerializedWorldState,
  ShadowWarOperation,
  SubjectStateView,
  SyncField,
  UnscActiveMeasure,
  UnscResolution,
  VictoryStatus,
  War,
  WarReparationTreaty,
  ZoneOccupationState,
  ZoneProgressView,
} from '../sim-core';
import type { SimSpeed } from '../worker/protocol';
import type { PortraitRenderMode } from './storeSettings';

export type CampaignPhase = 'select' | 'playing';
export type InspectorTab = 'overview' | 'diplomacy';
export type CommandWindow = 'economy' | 'forces';
export type SidePanelId =
  | 'policies'
  | 'trade'
  | 'construction'
  | 'production'
  | 'recruitment'
  | 'stockpile'
  | 'diplomacy'
  | 'commanders'
  | 'armyList'
  | 'research'
  | 'palestine'
  | 'dev';
export type FrontDrawMode = 'front' | 'arrow' | null;

export interface QuickGuideProgress {
  pickedFocus: boolean;
  adjustedBudget: boolean;
  answeredNews: boolean;
  checkedLedger: boolean;
}

export interface SimStore {
  ready: boolean;
  error: string | null;
  simError: { message: string; stack?: string } | null;
  toast: string | null;
  phase: CampaignPhase;
  campaignMode: CampaignMode;
  seed: number;
  day: number;
  paused: boolean;
  pauseLocked: boolean;
  speed: SimSpeed;
  lens: MapLens;

  /** Player-controlled country index (defaults to SAU on selection screen). */
  playerCountry: number;
  /** Inspected country index on the map / right drawer. */
  selectedCountry: number | null;
  selectedRegionId: string | null;

  /** UI panel toggles */
  inspectorTab: InspectorTab;
  /** The wide economy or forces window that is open, if any. */
  commandWindow: CommandWindow | null;
  /** The single right-docked side panel currently open, if any. */
  activeSidePanel: SidePanelId | null;
  /** Phase 3-D tactical map selection state */
  selectedDivisionIds: number[];
  selectedGeneralId: number | null;
  selectedBattleId: number | null;
  frontDrawMode: FrontDrawMode;
  focusTreeOpen: boolean;
  warsOpen: boolean;
  causalityOpen: boolean;
  unscOpen: boolean;
  influenceMarketOpen: boolean;
  blocsOpen: boolean;
  ledgerOpen: boolean;
  tankCustomizerOpen: boolean;
  saveMenuOpen: boolean;
  victoryPopoverOpen: boolean;
  settingsOpen: boolean;
  confirmDialogOpen: boolean;
  politicsOpen: boolean;
  newsInboxOpen: boolean;
  victoryDismissed: boolean;
  selectedEventId: number | null;
  sfxEnabled: boolean;
  sfxVolume: number;
  autoPauseNewspaper: boolean;
  portraitMode: PortraitRenderMode;
  reducedEffects: boolean;
  legacyMapControls: boolean;
  mapControlsHintSeen: boolean;
  mapDragSpeed: number;
  quickGuideDismissed: boolean;
  guideProgress: QuickGuideProgress;

  /** Incremented whenever a diff patches the TypedArrays in-place. */
  dataVersion: number;
  fields: Record<SyncField, Float64Array>;
  wars: War[];
  playerRelations: number[];
  playerDetail: CountryDetailView | null;
  selectedDetail: CountryDetailView | null;
  marketPrices: number[];
  tension: number;
  worldTension: number;
  /** Why world tension moved, newest first. */
  tensionCauses: TensionCause[];
  /** False is free play: no victory ends the campaign. */
  victoryEnabled: boolean;
  worldWar: WorldWarView;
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
  annexedZones: Record<string, AnnexedZone>;
  zoneProgress: ZoneProgressView[];
  subjectStates: SubjectStateView[];
  lastCommandError: CommandErrorNotice | null;
  nemesis: NemesisState;
  crises: CrisisView[];
  events: CausalEvent[];
  causalLinks: CausalLink[];

  boot: (seed?: number) => void;
  setPreviewPlayer: (countryIndex: number) => void;
  setCampaignMode: (mode: CampaignMode) => void;
  setSeed: (seed: number) => void;
  startCampaign: (countryIndex?: number) => void;
  startNewCampaign: () => void;
  togglePause: () => void;
  setSpeed: (speed: SimSpeed, keepPaused?: boolean) => void;
  stepDay: () => void;
  setLens: (lens: MapLens) => void;
  selectCountry: (countryIndex: number | null, regionId?: string | null) => void;
  sendCommand: (command: PlayerCommand, successToast?: string) => void;
  /** Ordinary news waiting behind the newspaper icon, oldest first. Not saved with the game. */
  newsInbox: NewspaperEvent[];
  fileNews: (news: NewspaperEvent) => void;
  dropNews: (id: number) => void;

  setInspectorTab: (tab: InspectorTab) => void;
  setCommandWindow: (window: CommandWindow | null) => void;
  setActiveSidePanel: (panel: SidePanelId | null) => void;
  selectDivisions: (divisionIds: number[], generalId?: number | null) => void;
  clearDivisionSelection: () => void;
  selectBattle: (battleId: number | null) => void;
  setFrontDrawMode: (mode: FrontDrawMode) => void;
  setFocusTreeOpen: (open: boolean) => void;
  setWarsOpen: (open: boolean) => void;
  setCausalityOpen: (open: boolean) => void;
  setUnscOpen: (open: boolean) => void;
  setInfluenceMarketOpen: (open: boolean) => void;
  setBlocsOpen: (open: boolean) => void;
  setLedgerOpen: (open: boolean) => void;
  setTankCustomizerOpen: (open: boolean) => void;
  setSaveMenuOpen: (open: boolean) => void;
  setVictoryPopoverOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setConfirmDialogOpen: (open: boolean) => void;
  setPoliticsOpen: (open: boolean) => void;
  setNewsInboxOpen: (open: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setSfxVolume: (volume: number) => void;
  setAutoPauseNewspaper: (enabled: boolean) => void;
  setPortraitMode: (mode: PortraitRenderMode) => void;
  setReducedEffects: (enabled: boolean) => void;
  setLegacyMapControls: (enabled: boolean) => void;
  setMapDragSpeed: (speed: number) => void;
  dismissMapControlsHint: () => void;
  resetSettings: () => void;
  dismissQuickGuide: () => void;
  selectEvent: (eventId: number | null) => void;
  dismissVictory: () => void;
  continueFreeplay: () => void;
  dismissSimError: () => void;
  showToast: (msg: string) => void;

  exportSave: () => Promise<SerializedWorldState>;
  /** F5: save to the quick-save slot. */
  quickSave: () => Promise<void>;
  loadSave: (save: SerializedWorldState) => void;
}
