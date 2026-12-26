export type PortraitRenderMode = 'auto' | 'svg_only';

export interface PersistedSettings {
  sfxEnabled: boolean;
  sfxVolume: number;
  autoPauseNewspaper: boolean;
  portraitMode: PortraitRenderMode;
  reducedEffects: boolean;
  legacyMapControls: boolean;
  mapControlsHintSeen: boolean;
  mapDragSpeed: number;
}

const SETTINGS_STORAGE_KEY = 'sh2000_settings_v1';

export const DEFAULT_SETTINGS: PersistedSettings = {
  sfxEnabled: true,
  sfxVolume: 55,
  autoPauseNewspaper: true,
  portraitMode: 'auto',
  reducedEffects: false,
  legacyMapControls: false,
  mapControlsHintSeen: false,
  mapDragSpeed: 0.55,
};

export function loadPersistedSettings(): PersistedSettings {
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
      legacyMapControls:
        typeof parsed.legacyMapControls === 'boolean'
          ? parsed.legacyMapControls
          : DEFAULT_SETTINGS.legacyMapControls,
      mapControlsHintSeen:
        typeof parsed.mapControlsHintSeen === 'boolean'
          ? parsed.mapControlsHintSeen
          : DEFAULT_SETTINGS.mapControlsHintSeen,
      mapDragSpeed:
        typeof parsed.mapDragSpeed === 'number' && Number.isFinite(parsed.mapDragSpeed)
          ? Math.max(0.2, Math.min(1.5, Math.round(parsed.mapDragSpeed * 100) / 100))
          : DEFAULT_SETTINGS.mapDragSpeed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function savePersistedSettings(next: PersistedSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota / private mode failures
  }
}
