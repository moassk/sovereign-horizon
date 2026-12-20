import { create } from 'zustand';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../data';
import type { MapLens } from '../i18n/ar';
import {
  SYNC_FIELDS,
  type CausalEvent,
  type CountryDetailView,
  type PlayerCommand,
  type SerializedWorldState,
  type SyncField,
  type UnscActiveMeasure,
  type UnscResolution,
  type VictoryStatus,
  type War,
} from '../sim-core';
import type { SimSpeed } from '../worker/protocol';
import { SimClient } from '../worker/simClient';

const MAX_UI_EVENTS = 600;
const DEFAULT_SEED = 20000101;
const DEFAULT_PLAYER = COUNTRY_INDEX_BY_ID['SAU'] ?? 0;

export type CampaignPhase = 'select' | 'playing';

interface SimStore {
  ready: boolean;
  error: string | null;
  toast: string | null;
  phase: CampaignPhase;
  seed: number;
  day: number;
  paused: boolean;
  speed: SimSpeed;
  lens: MapLens;

  /** Player-controlled country index (defaults to SAU on selection screen). */
  playerCountry: number;
  /** Inspected country index on the map / right drawer. */
  selectedCountry: number | null;
  selectedRegionId: string | null;

  /** UI panel toggles */
  focusTreeOpen: boolean;
  warsOpen: boolean;
  causalityOpen: boolean;
  unscOpen: boolean;
  tankCustomizerOpen: boolean;
  saveMenuOpen: boolean;
  victoryDismissed: boolean;
  selectedEventId: number | null;

  /** Incremented whenever a diff patches the TypedArrays in-place. */
  dataVersion: number;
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

  boot: (seed?: number) => void;
  setPreviewPlayer: (countryIndex: number) => void;
  startCampaign: (countryIndex?: number) => void;
  togglePause: () => void;
  setSpeed: (speed: SimSpeed) => void;
  stepDay: () => void;
  setLens: (lens: MapLens) => void;
  selectCountry: (countryIndex: number | null, regionId?: string | null) => void;
  sendCommand: (command: PlayerCommand) => void;

  setFocusTreeOpen: (open: boolean) => void;
  setWarsOpen: (open: boolean) => void;
  setCausalityOpen: (open: boolean) => void;
  setUnscOpen: (open: boolean) => void;
  setTankCustomizerOpen: (open: boolean) => void;
  setSaveMenuOpen: (open: boolean) => void;
  selectEvent: (eventId: number | null) => void;
  dismissVictory: () => void;
  showToast: (msg: string) => void;

  exportSave: () => Promise<SerializedWorldState>;
  loadSave: (save: SerializedWorldState) => void;
}

let client: SimClient | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

function emptyFields(): Record<SyncField, Float64Array> {
  const n = COUNTRIES.length;
  const out = {} as Record<SyncField, Float64Array>;
  for (const f of SYNC_FIELDS) out[f] = new Float64Array(n);
  return out;
}

const EMPTY_VICTORY: VictoryStatus = {
  achieved: false,
  path: 'none',
  economicPct: 0,
  regionalPct: 0,
  gdpRank: 1,
  gdpMultiple: 1,
  regionalMilRank: 1,
  allianceCount: 0,
  completedFocusCount: 0,
};

export const useSimStore = create<SimStore>((set, get) => ({
  ready: false,
  error: null,
  toast: null,
  phase: 'select',
  seed: DEFAULT_SEED,
  day: 0,
  paused: true,
  speed: 2,
  lens: 'political',

  playerCountry: DEFAULT_PLAYER,
  selectedCountry: DEFAULT_PLAYER,
  selectedRegionId: COUNTRIES[DEFAULT_PLAYER]?.regionId ?? null,

  focusTreeOpen: false,
  warsOpen: false,
  causalityOpen: false,
  unscOpen: false,
  tankCustomizerOpen: false,
  saveMenuOpen: false,
  victoryDismissed: false,
  selectedEventId: null,

  dataVersion: 0,
  fields: emptyFields(),
  wars: [],
  playerRelations: new Array<number>(COUNTRIES.length).fill(0),
  playerDetail: null,
  selectedDetail: null,
  marketPrices: [28, 4.2, 115, 100, 100],
  tension: 26,
  victory: EMPTY_VICTORY,
  unscActiveMeasures: [],
  unscResolutions: [],
  events: [],

  boot(seed = DEFAULT_SEED) {
    if (client) client.dispose();
    client = new SimClient((msg) => {
      switch (msg.type) {
        case 'SNAPSHOT': {
          const snap = msg.snapshot;
          set((st) => ({
            ready: true,
            error: null,
            seed,
            day: snap.day,
            playerCountry: snap.player >= 0 ? snap.player : st.playerCountry,
            paused: msg.paused,
            speed: msg.speed,
            fields: snap.fields,
            wars: snap.wars,
            playerRelations: snap.playerRelations,
            playerDetail: snap.playerDetail,
            selectedDetail: snap.selectedDetail,
            marketPrices: snap.marketPrices,
            tension: snap.tension,
            victory: snap.victory,
            unscActiveMeasures: snap.unscActiveMeasures,
            unscResolutions: snap.unscResolutions,
            events: snap.events,
            dataVersion: st.dataVersion + 1,
          }));
          break;
        }
        case 'DELTA': {
          const st = get();
          for (const fd of msg.delta.fields) {
            const dst = st.fields[fd.field];
            if (!dst) continue;
            for (let i = 0; i < fd.idx.length; i++) {
              dst[fd.idx[i]] = fd.val[i];
            }
          }
          let nextEvents = st.events;
          if (msg.delta.events.length) {
            nextEvents = st.events.concat(msg.delta.events);
            if (nextEvents.length > MAX_UI_EVENTS) {
              nextEvents = nextEvents.slice(nextEvents.length - MAX_UI_EVENTS);
            }
          }
          set({
            day: msg.delta.day,
            playerCountry: msg.delta.player >= 0 ? msg.delta.player : st.playerCountry,
            wars: msg.delta.wars,
            playerRelations: msg.delta.playerRelations,
            playerDetail: msg.delta.playerDetail,
            selectedDetail: msg.delta.selectedDetail,
            marketPrices: msg.delta.marketPrices,
            tension: msg.delta.tension,
            victory: msg.delta.victory,
            unscActiveMeasures: msg.delta.unscActiveMeasures,
            unscResolutions: msg.delta.unscResolutions,
            events: nextEvents,
            dataVersion: st.dataVersion + 1,
          });
          break;
        }
        case 'STATUS': {
          set({ paused: msg.paused, speed: msg.speed });
          break;
        }
        case 'ERROR': {
          set({ error: msg.message });
          break;
        }
      }
    });
    client.init(seed, DEFAULT_PLAYER);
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

  startCampaign(countryIndex) {
    const target = countryIndex ?? get().playerCountry;
    if (target < 0 || target >= COUNTRIES.length) return;
    set({
      phase: 'playing',
      playerCountry: target,
      selectedCountry: target,
      selectedRegionId: COUNTRIES[target].regionId,
      victoryDismissed: false,
    });
    client?.startCampaign(target);
  },

  togglePause() {
    if (get().paused) client?.resume();
    else client?.pause();
  },

  setSpeed(speed) {
    client?.setSpeed(speed);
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
        selectedCountry: countryIndex,
        selectedRegionId: regionId ?? COUNTRIES[countryIndex].regionId,
      });
    }
    client?.selectCountry(countryIndex);
  },

  sendCommand(command) {
    client?.sendCommand(command);
  },

  setFocusTreeOpen(open) {
    set({ focusTreeOpen: open });
  },

  setWarsOpen(open) {
    set({ warsOpen: open });
  },

  setCausalityOpen(open) {
    set({ causalityOpen: open });
  },

  setUnscOpen(open) {
    set({ unscOpen: open });
  },

  setTankCustomizerOpen(open) {
    set({ tankCustomizerOpen: open });
  },

  setSaveMenuOpen(open) {
    set({ saveMenuOpen: open });
  },

  selectEvent(eventId) {
    set({ selectedEventId: eventId, causalityOpen: eventId !== null ? true : get().causalityOpen });
  },

  dismissVictory() {
    set({ victoryDismissed: true });
  },

  showToast(msg) {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = setTimeout(() => set({ toast: null }), 3200);
  },

  async exportSave() {
    if (!client) throw new Error('المحرك غير جاهز بعد.');
    return client.exportSave();
  },

  loadSave(save) {
    if (!client) return;
    set({
      phase: 'playing',
      playerCountry: save.player >= 0 ? save.player : DEFAULT_PLAYER,
      selectedCountry: save.player >= 0 ? save.player : DEFAULT_PLAYER,
      selectedRegionId: COUNTRIES[save.player >= 0 ? save.player : DEFAULT_PLAYER]?.regionId ?? null,
      victoryDismissed: false,
      saveMenuOpen: false,
    });
    client.loadSave(save);
    get().showToast('تم تحميل الحملة بنجاح');
  },
}));
