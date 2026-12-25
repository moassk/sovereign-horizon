import { importWorldState } from '../sim-core';
import { QUICK_SAVE_SLOT, saveProblemAr, saveToSlot } from './saveLoad';
import { isolateNumbers } from '../i18n/numberFormat';
import { create } from 'zustand';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../data';
import { COMMAND_ERROR_AR, SHORTCUTS_AR, type MapLens } from '../i18n/ar';
import {
  BASELINE_OIL_PRICE_2000,
  createEmptyVictoryStatus,
  createInitialNemesisState,
  SYNC_FIELDS,
  type ActiveBattle,
  type AirZoneAssignment,
  type ArmsMarketDeal,
  type BlocState,
  type BlocVoteRecord,
  type CampaignMode,
  type CasusBelli,
  type CausalEvent,
  type CausalLink,
  type CommandErrorNotice,
  type ConvoyRoute,
  type CountryDetailView,
  type CrisisView,
  type CustomTankExportListing,
  type DefensiveGuarantee,
  type DemilitarizationTreaty,
  type EconomicCyclePhase,
  type ForeignInvestment,
  type MercenaryContract,
  type NavalFleet,
  type NemesisState,
  type NewspaperEvent,
  type NewspaperHistoryEntry,
  type PeaceConference,
  type PlayerCommand,
  type PuppetRelation,
  type ResourceTradeContract,
  type SerializedWorldState,
  type ShadowWarOperation,
  type SyncField,
  type UnscActiveMeasure,
  type UnscResolution,
  type VictoryStatus,
  type War,
  type WarReparationTreaty,
  type ZoneOccupationState,
} from '../sim-core';
import type { SimSpeed } from '../worker/protocol';
import { SimClient } from '../worker/simClient';
import { playUiSfx } from './audio';
import { ESCAPE_PRIORITY, isTypingTarget, keyboardManager, type KeyEventLike, type KeyboardManager } from './keyboard';

const MAX_UI_EVENTS = 600;
const DEFAULT_SEED = 20000101;
const DEFAULT_PLAYER = COUNTRY_INDEX_BY_ID['SAU'] ?? 0;
const SETTINGS_STORAGE_KEY = 'sh2000_settings_v1';

export type CampaignPhase = 'select' | 'playing';
export type InspectorTab = 'overview' | 'diplomacy';
export type CommandWindow = 'economy' | 'forces';
export type PortraitRenderMode = 'auto' | 'svg_only';

interface PersistedSettings {
  sfxEnabled: boolean;
  sfxVolume: number;
  autoPauseNewspaper: boolean;
  portraitMode: PortraitRenderMode;
  reducedEffects: boolean;
}

const DEFAULT_SETTINGS: PersistedSettings = {
  sfxEnabled: true,
  sfxVolume: 55,
  autoPauseNewspaper: true,
  portraitMode: 'auto',
  reducedEffects: false,
};

function loadPersistedSettings(): PersistedSettings {
  if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
    return {
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
      sfxVolume:
        typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
          ? Math.max(0, Math.min(100, Math.round(parsed.sfxVolume)))
          : DEFAULT_SETTINGS.sfxVolume,
      autoPauseNewspaper:
        typeof parsed.autoPauseNewspaper === 'boolean'
          ? parsed.autoPauseNewspaper
          : DEFAULT_SETTINGS.autoPauseNewspaper,
      portraitMode: parsed.portraitMode === 'svg_only' ? 'svg_only' : 'auto',
      reducedEffects:
        typeof parsed.reducedEffects === 'boolean' ? parsed.reducedEffects : DEFAULT_SETTINGS.reducedEffects,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function savePersistedSettings(next: PersistedSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota / private mode failures
  }
}

const INITIAL_SETTINGS = loadPersistedSettings();

export interface QuickGuideProgress {
  pickedFocus: boolean;
  adjustedBudget: boolean;
  answeredNews: boolean;
  checkedLedger: boolean;
}

interface SimStore {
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
  /** Phase 3-D tactical map selection state */
  selectedDivisionIds: number[];
  selectedGeneralId: number | null;
  selectedBattleId: number | null;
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
  selectDivisions: (divisionIds: number[], generalId?: number | null) => void;
  clearDivisionSelection: () => void;
  selectBattle: (battleId: number | null) => void;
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

let client: SimClient | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
const pendingCommandMeta = new Map<number, { command: PlayerCommand; successToast?: string }>();

function emptyFields(): Record<SyncField, Float64Array> {
  const n = COUNTRIES.length;
  const out = {} as Record<SyncField, Float64Array>;
  for (const f of SYNC_FIELDS) out[f] = new Float64Array(n);
  return out;
}

const INITIAL_GUIDE: QuickGuideProgress = {
  pickedFocus: false,
  adjustedBudget: false,
  answeredNews: false,
  checkedLedger: false,
};

export const useSimStore = create<SimStore>((set, get) => ({
  ready: false,
  error: null,
  simError: null,
  toast: null,
  phase: 'select',
  campaignMode: 'historical',
  seed: DEFAULT_SEED,
  day: 0,
  paused: true,
  pauseLocked: false,
  speed: 2,
  lens: 'political',

  playerCountry: DEFAULT_PLAYER,
  selectedCountry: DEFAULT_PLAYER,
  selectedRegionId: COUNTRIES[DEFAULT_PLAYER]?.regionId ?? null,

  inspectorTab: 'overview',
  commandWindow: null,
  selectedDivisionIds: [],
  selectedGeneralId: null,
  selectedBattleId: null,
  focusTreeOpen: false,
  warsOpen: false,
  causalityOpen: false,
  unscOpen: false,
  influenceMarketOpen: false,
  blocsOpen: false,
  ledgerOpen: false,
  tankCustomizerOpen: false,
  saveMenuOpen: false,
  victoryPopoverOpen: false,
  settingsOpen: false,
  confirmDialogOpen: false,
  politicsOpen: false,
  newsInboxOpen: false,
  victoryDismissed: false,
  newsInbox: [],
  selectedEventId: null,
  sfxEnabled: INITIAL_SETTINGS.sfxEnabled,
  sfxVolume: INITIAL_SETTINGS.sfxVolume,
  autoPauseNewspaper: INITIAL_SETTINGS.autoPauseNewspaper,
  portraitMode: INITIAL_SETTINGS.portraitMode,
  reducedEffects: INITIAL_SETTINGS.reducedEffects,
  quickGuideDismissed: false,
  guideProgress: { ...INITIAL_GUIDE },

  dataVersion: 0,
  fields: emptyFields(),
  wars: [],
  playerRelations: new Array<number>(COUNTRIES.length).fill(0),
  playerDetail: null,
  selectedDetail: null,
  marketPrices: [28, 4.2, 115, 100, 100],
  tension: 26,
  worldTension: 26,
  casusBellis: [],
  defensiveGuarantees: [],
  peaceConferences: [],
  puppets: [],
  warReparations: [],
  demilitarized: [],
  zoneOccupation: {},
  mercenaryContracts: [],
  economicCycle: 'STABLE',
  activeNewspaper: null,
  newspaperHistory: [],
  freeplayMode: false,
  ledgerMilPower: new Array<number>(COUNTRIES.length).fill(0),
  ledgerIndustryLevel: new Array<number>(COUNTRIES.length).fill(0),
  ledgerPrevGdpRank: new Array<number>(COUNTRIES.length).fill(1),
  victory: createEmptyVictoryStatus(),
  unscActiveMeasures: [],
  unscResolutions: [],
  oilPrice: BASELINE_OIL_PRICE_2000,
  opecOilModifier: 0,
  blocs: [],
  blocVotes: [],
  playerInfluence: new Array<number>(COUNTRIES.length).fill(0),
  foreignInvestments: [],
  resourceTrades: [],
  armsDeals: [],
  customTankListings: [],
  shadowOps: [],
  activeBattles: [],
  fleets: [],
  convoyRoutes: [],
  airAssignments: [],
  zoneControl: {},
  tileControl: {},
  lastCommandError: null,
  nemesis: createInitialNemesisState(),
  crises: [],
  events: [],
  causalLinks: [],

  boot(seed = DEFAULT_SEED) {
    if (client) client.dispose();
    client = new SimClient((msg) => {
      switch (msg.type) {
        case 'SNAPSHOT': {
          const snap = msg.snapshot;
          set((st) => ({
            ready: true,
            error: null,
            simError: null,
            seed: st.seed,
            campaignMode: snap.campaignMode ?? st.campaignMode,
            day: snap.day,
            playerCountry: snap.player >= 0 ? snap.player : st.playerCountry,
            paused: msg.paused,
            pauseLocked: Boolean(msg.pauseLocked),
            speed: msg.speed,
            fields: snap.fields,
            wars: snap.wars,
            playerRelations: snap.playerRelations,
            playerDetail: snap.playerDetail,
            selectedDetail: snap.selectedDetail,
            marketPrices: snap.marketPrices,
            tension: snap.tension,
            worldTension: snap.worldTension,
            casusBellis: snap.casusBellis,
            defensiveGuarantees: snap.defensiveGuarantees,
            peaceConferences: snap.peaceConferences,
            puppets: snap.puppets,
            warReparations: snap.warReparations,
            demilitarized: snap.demilitarized,
            zoneOccupation: snap.zoneOccupation,
            mercenaryContracts: snap.mercenaryContracts,
            economicCycle: snap.economicCycle,
            activeNewspaper: snap.activeNewspaper,
            newspaperHistory: snap.newspaperHistory,
            freeplayMode: snap.freeplayMode,
            ledgerMilPower: snap.ledgerMilPower,
            ledgerIndustryLevel: snap.ledgerIndustryLevel,
            ledgerPrevGdpRank: snap.ledgerPrevGdpRank,
            victory: snap.victory,
            unscActiveMeasures: snap.unscActiveMeasures,
            unscResolutions: snap.unscResolutions,
            oilPrice: snap.oilPrice,
            opecOilModifier: snap.opecOilModifier,
            blocs: snap.blocs,
            blocVotes: snap.blocVotes,
            playerInfluence: snap.playerInfluence,
            foreignInvestments: snap.foreignInvestments,
            resourceTrades: snap.resourceTrades,
            armsDeals: snap.armsDeals,
            customTankListings: snap.customTankListings,
            shadowOps: snap.shadowOps,
            activeBattles: snap.activeBattles,
            fleets: snap.fleets,
            convoyRoutes: snap.convoyRoutes,
            airAssignments: snap.airAssignments,
            zoneControl: snap.zoneControl,
            tileControl: snap.tileControl,
            lastCommandError: snap.lastCommandError,
            nemesis: snap.nemesis,
            crises: snap.crises,
            events: snap.events,
            causalLinks: snap.causalLinks,
            dataVersion: st.dataVersion + 1,
          }));
          break;
        }
        case 'DELTA': {
          const st = get();
          const prevNewsId = st.activeNewspaper?.id ?? 0;
          const nextNews = msg.delta.activeNewspaper;
          for (const fd of msg.delta.fields) {
            const dst = st.fields[fd.field];
            if (!dst) continue;
            for (let i = 0; i < fd.idx.length; i++) {
              dst[fd.idx[i]] = fd.val[i];
            }
          }
          let nextEvents = st.events;
          let nextLinks = st.causalLinks;
          if (msg.delta.events.length) {
            nextEvents = st.events.concat(msg.delta.events);
            if (nextEvents.length > MAX_UI_EVENTS) {
              nextEvents = nextEvents.slice(nextEvents.length - MAX_UI_EVENTS);
            }
          }
          if (msg.delta.causalLinks.length) {
            nextLinks = st.causalLinks.concat(msg.delta.causalLinks);
            const minEventId = nextEvents[0]?.id ?? 0;
            if (nextLinks.length > MAX_UI_EVENTS * 2) {
              nextLinks = nextLinks.filter((l) => l.effectId >= minEventId);
            }
          }

          // Alert SFX when a new breaking newspaper headline arrives (worker holds pause lock)
          if (nextNews && nextNews.id !== prevNewsId) {
            playUiSfx('alert', st.sfxEnabled, st.sfxVolume);
          }

          // Surface rejected theater/sea-crossing/airdrop orders as Arabic RTL toast
          const prevErr = st.lastCommandError;
          const nextErr = msg.delta.lastCommandError;
          if (
            nextErr &&
            nextErr.countryIndex === st.playerCountry &&
            (!prevErr ||
              prevErr.code !== nextErr.code ||
              prevErr.day !== nextErr.day ||
              prevErr.messageAr !== nextErr.messageAr)
          ) {
            get().showToast(nextErr.messageAr);
          }

          set({
            day: msg.delta.day,
            campaignMode: msg.delta.campaignMode ?? st.campaignMode,
            playerCountry: st.phase === 'playing' && msg.delta.player >= 0 ? msg.delta.player : st.playerCountry,
            wars: msg.delta.wars,
            playerRelations: msg.delta.playerRelations,
            playerDetail: msg.delta.playerDetail,
            selectedDetail: msg.delta.selectedDetail,
            marketPrices: msg.delta.marketPrices,
            tension: msg.delta.tension,
            worldTension: msg.delta.worldTension,
            casusBellis: msg.delta.casusBellis,
            defensiveGuarantees: msg.delta.defensiveGuarantees,
            peaceConferences: msg.delta.peaceConferences,
            puppets: msg.delta.puppets,
            warReparations: msg.delta.warReparations,
            demilitarized: msg.delta.demilitarized,
            zoneOccupation: msg.delta.zoneOccupation,
            mercenaryContracts: msg.delta.mercenaryContracts,
            economicCycle: msg.delta.economicCycle,
            activeNewspaper: nextNews,
            newspaperHistory: msg.delta.newspaperHistory,
            freeplayMode: msg.delta.freeplayMode,
            ledgerMilPower: msg.delta.ledgerMilPower,
            ledgerIndustryLevel: msg.delta.ledgerIndustryLevel,
            ledgerPrevGdpRank: msg.delta.ledgerPrevGdpRank,
            victory: msg.delta.victory,
            unscActiveMeasures: msg.delta.unscActiveMeasures,
            unscResolutions: msg.delta.unscResolutions,
            oilPrice: msg.delta.oilPrice,
            opecOilModifier: msg.delta.opecOilModifier,
            blocs: msg.delta.blocs,
            blocVotes: msg.delta.blocVotes,
            playerInfluence: msg.delta.playerInfluence,
            foreignInvestments: msg.delta.foreignInvestments,
            resourceTrades: msg.delta.resourceTrades,
            armsDeals: msg.delta.armsDeals,
            customTankListings: msg.delta.customTankListings,
            shadowOps: msg.delta.shadowOps,
            activeBattles: msg.delta.activeBattles,
            fleets: msg.delta.fleets,
            convoyRoutes: msg.delta.convoyRoutes,
            airAssignments: msg.delta.airAssignments,
            zoneControl: msg.delta.zoneControl,
            tileControl: msg.delta.tileControl,
            lastCommandError: msg.delta.lastCommandError,
            nemesis: msg.delta.nemesis,
            crises: msg.delta.crises,
            events: nextEvents,
            causalLinks: nextLinks,
            dataVersion: st.dataVersion + 1,
          });
          break;
        }
        case 'STATUS': {
          set({ paused: msg.paused, pauseLocked: Boolean(msg.pauseLocked), speed: msg.speed });
          break;
        }
        case 'COMMAND_RESULT': {
          const meta = pendingCommandMeta.get(msg.id);
          pendingCommandMeta.delete(msg.id);
          const st = get();
          if (msg.ok) {
            if (meta?.command) {
              const command = meta.command;
              if (command.type === 'startFocus') {
                playUiSfx('confirm', st.sfxEnabled, st.sfxVolume);
                set((s) => ({ guideProgress: { ...s.guideProgress, pickedFocus: true } }));
              } else if (
                command.type === 'setPolicy' &&
                (command.eduBudget !== undefined ||
                  command.secBudget !== undefined ||
                  command.welfareBudget !== undefined)
              ) {
                set((s) => ({ guideProgress: { ...s.guideProgress, adjustedBudget: true } }));
              } else if (
                command.type === 'resolveNewspaperChoice' &&
                // Ordinary news is filed by the game itself; that is not the player answering.
                !st.newsInbox.some((n) => n.id === command.eventId)
              ) {
                playUiSfx('confirm', st.sfxEnabled, st.sfxVolume);
                set((s) => ({ guideProgress: { ...s.guideProgress, answeredNews: true } }));
              } else if (command.type === 'declareWar') {
                playUiSfx('war', st.sfxEnabled, st.sfxVolume);
              } else if (
                command.type === 'setConscriptionLaw' ||
                command.type === 'queueDivisionTraining' ||
                command.type === 'selectOfficerTrait' ||
                command.type === 'recruitGeneral'
              ) {
                playUiSfx('confirm', st.sfxEnabled, st.sfxVolume);
              }
            }
            if (meta?.successToast) {
              st.showToast(meta.successToast);
            }
          } else {
            const detail =
              msg.reason === 'cmd.error.commandRejected' &&
              st.lastCommandError &&
              st.lastCommandError.countryIndex === st.playerCountry
                ? st.lastCommandError.messageAr
                : (COMMAND_ERROR_AR[msg.reason] ?? msg.reason);
            st.showToast(detail);
          }
          break;
        }
        case 'simError': {
          set({
            paused: true,
            error: msg.message,
            simError: { message: msg.message, stack: msg.stack },
          });
          break;
        }
        case 'ERROR': {
          set({
            paused: true,
            error: msg.message,
            simError: { message: msg.message },
          });
          break;
        }
      }
    });
    client.init(seed, DEFAULT_PLAYER, get().campaignMode);
    client.setAutoPause(get().autoPauseNewspaper);
  },

  setPreviewPlayer(countryIndex) {
    if (countryIndex < 0 || countryIndex >= COUNTRIES.length) return;
    set({
      playerCountry: countryIndex,
      selectedCountry: countryIndex,
      selectedRegionId: COUNTRIES[countryIndex].regionId,
    });
    client?.selectCountry(countryIndex);
  },

  setCampaignMode(mode) {
    set({ campaignMode: mode });
    if (get().phase === 'select') {
      client?.init(get().seed, get().playerCountry, mode);
    }
  },

  setSeed(seed) {
    const clean = Math.max(1, Math.min(2147483647, Math.floor(seed) || DEFAULT_SEED));
    set({ seed: clean });
    if (get().phase === 'select') {
      client?.init(clean, get().playerCountry, get().campaignMode);
    }
  },

  startCampaign(countryIndex) {
    const st = get();
    const target = countryIndex ?? st.playerCountry;
    if (target < 0 || target >= COUNTRIES.length) return;
    playUiSfx('confirm', st.sfxEnabled, st.sfxVolume);
    set({
      phase: 'playing',
      playerCountry: target,
      selectedCountry: target,
      selectedRegionId: COUNTRIES[target].regionId,
      victoryDismissed: false,
      commandWindow: null,
      newsInbox: [],
      quickGuideDismissed: false,
      guideProgress: { ...INITIAL_GUIDE },
    });
    client?.startCampaign(target, st.campaignMode, st.seed);
  },

  startNewCampaign() {
    const nextSeed = DEFAULT_SEED + ((get().seed + 101) % 9000);
    set({
      phase: 'select',
      seed: nextSeed,
      victoryDismissed: false,
      commandWindow: null,
      newsInbox: [],
      inspectorTab: 'overview',
      focusTreeOpen: false,
      warsOpen: false,
      causalityOpen: false,
      unscOpen: false,
      influenceMarketOpen: false,
      blocsOpen: false,
      ledgerOpen: false,
      tankCustomizerOpen: false,
      saveMenuOpen: false,
      victoryPopoverOpen: false,
      settingsOpen: false,
      politicsOpen: false,
      newsInboxOpen: false,
      confirmDialogOpen: false,
      quickGuideDismissed: false,
      guideProgress: { ...INITIAL_GUIDE },
    });
    client?.init(nextSeed, get().playerCountry, get().campaignMode);
  },

  togglePause() {
    if (get().paused) client?.resume();
    else client?.pause();
  },

  setSpeed(speed, keepPaused) {
    client?.setSpeed(speed, keepPaused);
  },

  stepDay() {
    client?.stepDay();
  },

  setLens(lens) {
    set({ lens });
  },

  selectCountry(countryIndex, regionId = null) {
    if (countryIndex === null || countryIndex < 0 || countryIndex >= COUNTRIES.length) {
      set({ selectedCountry: null, selectedRegionId: null });
      client?.selectCountry(null);
      return;
    }
    const phase = get().phase;
    if (phase === 'select') {
      set({
        playerCountry: countryIndex,
        selectedCountry: countryIndex,
        selectedRegionId: regionId ?? COUNTRIES[countryIndex].regionId,
      });
    } else {
      set({
        selectedBattleId: null,
        selectedCountry: countryIndex,
        selectedRegionId: regionId ?? COUNTRIES[countryIndex].regionId,
      });
    }
    client?.selectCountry(countryIndex);
  },

  sendCommand(command, successToast) {
    if (!client) {
      get().showToast(COMMAND_ERROR_AR['cmd.error.noWorld']);
      return;
    }
    const id = client.sendCommand(command);
    pendingCommandMeta.set(id, { command, successToast });
  },

  fileNews(news) {
    if (get().newsInbox.some((n) => n.id === news.id)) return;
    set({ newsInbox: [...get().newsInbox, news] });
  },

  dropNews(id) {
    set({ newsInbox: get().newsInbox.filter((n) => n.id !== id) });
  },

  setInspectorTab(tab) {
    set({ inspectorTab: tab });
  },

  setCommandWindow(window) {
    set({ commandWindow: window });
  },

  selectDivisions(divisionIds, generalId = null) {
    set({ selectedDivisionIds: divisionIds, selectedGeneralId: generalId });
  },

  clearDivisionSelection() {
    set({ selectedDivisionIds: [], selectedGeneralId: null });
  },

  selectBattle(battleId) {
    // The battle window needs the corner that the country and war panels use.
    if (battleId !== null) get().selectCountry(null);
    set({ selectedBattleId: battleId, ...(battleId === null ? {} : { warsOpen: false }) });
  },

  setFocusTreeOpen(open) {
    set({ focusTreeOpen: open });
  },

  setWarsOpen(open) {
    set({ warsOpen: open, ...(open ? { selectedBattleId: null } : {}) });
  },

  setCausalityOpen(open) {
    set({ causalityOpen: open });
  },

  setUnscOpen(open) {
    set({
      unscOpen: open,
      ...(open ? { influenceMarketOpen: false, blocsOpen: false, ledgerOpen: false } : {}),
    });
  },

  setInfluenceMarketOpen(open) {
    set({
      influenceMarketOpen: open,
      ...(open ? { blocsOpen: false, unscOpen: false, ledgerOpen: false } : {}),
    });
  },

  setBlocsOpen(open) {
    set({
      blocsOpen: open,
      ...(open ? { influenceMarketOpen: false, unscOpen: false, ledgerOpen: false } : {}),
    });
  },

  setLedgerOpen(open) {
    set((st) => ({
      ledgerOpen: open,
      guideProgress: open ? { ...st.guideProgress, checkedLedger: true } : st.guideProgress,
    }));
  },

  setTankCustomizerOpen(open) {
    set({ tankCustomizerOpen: open });
  },

  setSaveMenuOpen(open) {
    set({ saveMenuOpen: open });
  },

  setVictoryPopoverOpen(open) {
    set({ victoryPopoverOpen: open });
  },

  setSettingsOpen(open) {
    set({ settingsOpen: open, ...(open ? { saveMenuOpen: false } : {}) });
  },

  setConfirmDialogOpen(open) {
    set({ confirmDialogOpen: open });
  },

  setPoliticsOpen(open) {
    set({ politicsOpen: open });
  },

  setNewsInboxOpen(open) {
    set({ newsInboxOpen: open });
  },

  setSfxEnabled(enabled) {
    set({ sfxEnabled: enabled });
    const st = get();
    savePersistedSettings({
      sfxEnabled: enabled,
      sfxVolume: st.sfxVolume,
      autoPauseNewspaper: st.autoPauseNewspaper,
      portraitMode: st.portraitMode,
      reducedEffects: st.reducedEffects,
    });
  },

  setSfxVolume(volume) {
    const clean = Math.max(0, Math.min(100, Math.round(volume)));
    set({ sfxVolume: clean });
    const st = get();
    savePersistedSettings({
      sfxEnabled: st.sfxEnabled,
      sfxVolume: clean,
      autoPauseNewspaper: st.autoPauseNewspaper,
      portraitMode: st.portraitMode,
      reducedEffects: st.reducedEffects,
    });
  },

  setAutoPauseNewspaper(enabled) {
    set({ autoPauseNewspaper: enabled });
    client?.setAutoPause(enabled);
    const st = get();
    savePersistedSettings({
      sfxEnabled: st.sfxEnabled,
      sfxVolume: st.sfxVolume,
      autoPauseNewspaper: enabled,
      portraitMode: st.portraitMode,
      reducedEffects: st.reducedEffects,
    });
  },

  setPortraitMode(mode) {
    set({ portraitMode: mode });
    const st = get();
    savePersistedSettings({
      sfxEnabled: st.sfxEnabled,
      sfxVolume: st.sfxVolume,
      autoPauseNewspaper: st.autoPauseNewspaper,
      portraitMode: mode,
      reducedEffects: st.reducedEffects,
    });
  },

  setReducedEffects(enabled) {
    set({ reducedEffects: enabled });
    const st = get();
    savePersistedSettings({
      sfxEnabled: st.sfxEnabled,
      sfxVolume: st.sfxVolume,
      autoPauseNewspaper: st.autoPauseNewspaper,
      portraitMode: st.portraitMode,
      reducedEffects: enabled,
    });
  },

  resetSettings() {
    set({ ...DEFAULT_SETTINGS });
    savePersistedSettings({ ...DEFAULT_SETTINGS });
    get().showToast('تمت استعادة الإعدادات الافتراضية');
  },

  dismissQuickGuide() {
    set({ quickGuideDismissed: true });
  },

  selectEvent(eventId) {
    set({ selectedEventId: eventId, causalityOpen: eventId !== null ? true : get().causalityOpen });
  },

  dismissVictory() {
    set({ victoryDismissed: true });
  },

  continueFreeplay() {
    const p = get().playerCountry;
    get().sendCommand({ type: 'enableFreeplay', country: p });
    set({ victoryDismissed: true });
    client?.resume();
  },

  dismissSimError() {
    set({ simError: null, error: null });
  },

  showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: isolateNumbers(msg) });
    // Long explanations stay up long enough to be read.
    toastTimer = setTimeout(() => set({ toast: null }), Math.max(3200, msg.length * 70));
  },

  async quickSave() {
    try {
      saveToSlot(QUICK_SAVE_SLOT, await get().exportSave());
      get().showToast(SHORTCUTS_AR.saved(QUICK_SAVE_SLOT));
    } catch {
      get().showToast(SHORTCUTS_AR.saveFailed);
    }
  },

  async exportSave() {
    if (!client) throw new Error('المحرك غير جاهز بعد.');
    return client.exportSave();
  },

  loadSave(save) {
    // Check before leaving the current screen: a save the engine cannot read must not break the game.
    let problem = saveProblemAr(save);
    if (!problem) {
      try {
        importWorldState(save);
      } catch {
        problem = 'تعذر تحميل الحفظ: بياناته ناقصة أو لا تطابق هذا الإصدار من اللعبة.';
      }
    }
    if (problem) {
      get().showToast(problem);
      return;
    }
    if (!client) return;
    set({
      phase: 'playing',
      playerCountry: save.player >= 0 ? save.player : DEFAULT_PLAYER,
      selectedCountry: save.player >= 0 ? save.player : DEFAULT_PLAYER,
      selectedRegionId: COUNTRIES[save.player >= 0 ? save.player : DEFAULT_PLAYER]?.regionId ?? null,
      victoryDismissed: false,
      commandWindow: null,
      newsInbox: [],
      saveMenuOpen: false,
      victoryPopoverOpen: false,
      confirmDialogOpen: false,
      politicsOpen: false,
    });
    client.loadSave(save);
  },
}));

/**
 * Registers the standard Escape chain on a KeyboardManager:
 * 1. Close confirm dialog
 * 2. Close the topmost popover / wide modal / drawer
 * 3. Clear active selection (divisions, general, battle, country)
 * 4. Pause & open main/settings menu (when playing)
 */
export function registerStoreEscapeChain(manager: KeyboardManager = keyboardManager): () => void {
  const unsubConfirm = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      if (!st.confirmDialogOpen) return false;
      st.setConfirmDialogOpen(false);
      return true;
    },
    ESCAPE_PRIORITY.CONFIRM_DIALOG,
  );

  const unsubWideModal = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      // Topmost first: one press closes one layer.
      const layers: Array<[boolean, (open: boolean) => void]> = [
        [st.victoryPopoverOpen, st.setVictoryPopoverOpen],
        [st.saveMenuOpen, st.setSaveMenuOpen],
        [st.settingsOpen, st.setSettingsOpen],
        [st.politicsOpen, st.setPoliticsOpen],
        [st.ledgerOpen, st.setLedgerOpen],
        [st.unscOpen, st.setUnscOpen],
        [st.blocsOpen, st.setBlocsOpen],
        [st.influenceMarketOpen, st.setInfluenceMarketOpen],
        [st.tankCustomizerOpen, st.setTankCustomizerOpen],
        [st.focusTreeOpen, st.setFocusTreeOpen],
        [st.warsOpen, st.setWarsOpen],
        [st.causalityOpen, st.setCausalityOpen],
      ];
      const top = layers.find(([open]) => open);
      if (!top) return false;
      top[1](false);
      return true;
    },
    ESCAPE_PRIORITY.WIDE_MODAL,
  );

  const unsubClearSelection = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      const hasSelection =
        st.selectedDivisionIds.length > 0 ||
        st.selectedGeneralId !== null ||
        st.selectedBattleId !== null ||
        st.selectedCountry !== null;
      if (!hasSelection) return false;
      st.clearDivisionSelection();
      st.selectBattle(null);
      st.selectCountry(null);
      return true;
    },
    ESCAPE_PRIORITY.CLEAR_SELECTION,
  );

  const unsubPauseMenu = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      if (st.phase !== 'playing') return false;
      if (!st.paused && !st.pauseLocked) {
        st.togglePause();
      }
      st.setSettingsOpen(true);
      return true;
    },
    ESCAPE_PRIORITY.PAUSE_MENU,
  );

  return () => {
    unsubConfirm();
    unsubWideModal();
    unsubClearSelection();
    unsubPauseMenu();
  };
}

type SpaceListenerTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

/**
 * While playing, Space only toggles pause. Both keydown and keyup are consumed
 * in the capture phase so a focused button is never clicked by it.
 */
export function handleSpaceKey(event: KeyEventLike & { type: string }): boolean {
  if (event.code !== 'Space') return false;
  if (useSimStore.getState().phase !== 'playing') return false;
  if (isTypingTarget(event.target)) return false;
  event.preventDefault?.();
  event.stopPropagation?.();
  if (event.type === 'keydown' && !event.repeat) useSimStore.getState().togglePause();
  return true;
}

export function attachSpacePause(target: SpaceListenerTarget): () => void {
  const listener = (e: Event) => {
    handleSpaceKey(e as KeyboardEvent);
  };
  target.addEventListener('keydown', listener, { capture: true });
  target.addEventListener('keyup', listener, { capture: true });
  return () => {
    target.removeEventListener('keydown', listener, { capture: true });
    target.removeEventListener('keyup', listener, { capture: true });
  };
}

/** The shortcuts that open windows, save and pick commanders (listed in the settings window). */
export function registerStoreShortcuts(manager: KeyboardManager = keyboardManager): () => void {
  const off: (() => void)[] = [];
  const bind = (key: string, run: (st: ReturnType<typeof useSimStore.getState>) => void, withModifiers = false) => {
    off.push(
      manager.register(key, (e) => {
        const st = useSimStore.getState();
        if (st.phase !== 'playing') return false;
        if (!withModifiers && (e.ctrlKey || e.metaKey || e.altKey)) return false;
        run(st);
        return true;
      }),
    );
  };
  /** Windows about the player's own country open on it, whatever was being inspected. */
  const own = (st: ReturnType<typeof useSimStore.getState>) => {
    if (st.selectedCountry !== st.playerCountry) st.selectCountry(st.playerCountry);
  };
  const faster = (step: number) => (st: ReturnType<typeof useSimStore.getState>) =>
    st.setSpeed(Math.max(1, Math.min(5, (st.speed || 1) + step)) as 1 | 2 | 3 | 4 | 5, true);
  bind('+', faster(1), true);
  bind('=', faster(1), true);
  bind('-', faster(-1), true);
  bind('1', (st) => {
    st.setCommandWindow(null);
    st.setFocusTreeOpen(!st.focusTreeOpen);
  });
  bind('2', (st) => {
    own(st);
    st.setCommandWindow('economy');
  });
  bind('3', (st) => {
    own(st);
    st.setCommandWindow('forces');
  });
  bind('4', (st) => {
    st.setCommandWindow(null);
    own(st);
    st.setInspectorTab('diplomacy');
  });
  bind('5', (st) => {
    st.setCommandWindow(null);
    st.setLedgerOpen(!st.ledgerOpen);
  });
  bind('6', (st) => {
    st.setCommandWindow(null);
    st.setCausalityOpen(!st.causalityOpen);
  });
  bind('i', (st) => st.setInfluenceMarketOpen(!st.influenceMarketOpen));
  bind('k', (st) => st.setBlocsOpen(!st.blocsOpen));
  bind('u', (st) => st.setUnscOpen(!st.unscOpen));
  bind('F5', (st) => void st.quickSave());
  bind('7', (st) => {
    const ids = st.playerDetail?.divisions.map((d) => d.id) ?? [];
    if (ids.length > 0) st.selectDivisions(ids, null);
  });
  ['8', '9'].forEach((key, i) =>
    bind(key, (st) => {
      const general = st.playerDetail?.generals?.[i];
      if (general && general.assignedDivisionIds.length > 0) {
        st.selectDivisions(general.assignedDivisionIds.slice(), general.id);
      }
    }),
  );
  return () => off.forEach((remove) => remove());
}

registerStoreEscapeChain(keyboardManager);
registerStoreShortcuts(keyboardManager);
keyboardManager.attach();
if (typeof window !== 'undefined') attachSpacePause(window);
