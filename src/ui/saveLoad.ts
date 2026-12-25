import { COUNTRIES } from '../data';
import { formatSimDateAr } from '../i18n/ar';
import {
  MIN_SAVE_VERSION,
  SAVE_VERSION,
  isSupportedSaveVersion,
  type SerializedWorldState,
} from '../sim-core';

const SLOT_PREFIX = 'sh2000_save_slot_';
const AUTOSAVE_PREFIX = 'sh2000_autosave_slot_';
const AUTOSAVE_INDEX_KEY = 'sh2000_autosave_next_idx';
const UI_COMPANION_PREFIX = 'sh2000_ui_meta_';
export const QUICK_SAVE_SLOT = 3;

export interface UiSaveCompanion {
  newsInboxIds?: number[];
  quickGuideDismissed?: boolean;
  guideProgress?: {
    pickedFocus: boolean;
    adjustedBudget: boolean;
    answeredNews: boolean;
    checkedLedger: boolean;
  };
  speed?: number;
}

export interface SaveSlotMeta {
  slot: number;
  countryNameAr: string;
  dateAr: string;
  savedAt: string;
}

/** Why this parsed save cannot be loaded, in Arabic; null when the version and shape are fine. */
export function saveProblemAr(data: unknown): string | null {
  const save = data as Partial<SerializedWorldState> | null;
  const version = save?.version;
  if (!save || !Number.isInteger(version)) return 'ملف الحفظ تالف أو ليس من هذه اللعبة.';
  if ((version as number) > SAVE_VERSION) {
    return `هذا الحفظ من إصدار أحدث من اللعبة (نسخة الحفظ ${version}، وأحدث ما تقرؤه ${SAVE_VERSION}). حدّث اللعبة لتحميله.`;
  }
  if (!isSupportedSaveVersion(version)) {
    return `هذا الحفظ من إصدار قديم لم تعد اللعبة تقرؤه (نسخة الحفظ ${version}، وأقدم نسخة مقبولة ${MIN_SAVE_VERSION}). ابدأ حملة جديدة.`;
  }
  if (!Array.isArray(save.gdpBillions)) return 'ملف الحفظ تالف أو ناقص البيانات.';
  return null;
}

export function listSaveSlots(): Array<SaveSlotMeta | null> {
  return [1, 2, 3].map((slot) => {
    try {
      const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
      if (!raw) return null;
      const data = JSON.parse(raw) as SerializedWorldState;
      if (!data || !Number.isInteger(data.version)) return null;
      if (!isSupportedSaveVersion(data.version)) {
        // Keep the slot visible so the player is not told it is empty.
        return { slot, countryNameAr: 'حفظ غير متوافق', dateAr: 'اضغط تحميل لمعرفة السبب', savedAt: '' };
      }
      const country = COUNTRIES[data.player]?.nameAr ?? 'دولة';
      return {
        slot,
        countryNameAr: country,
        dateAr: formatSimDateAr(data.day),
        savedAt: data.savedAtIso ? new Date(data.savedAtIso).toLocaleTimeString('ar-SA') : '',
      };
    } catch {
      return null;
    }
  });
}

export function saveToSlot(slot: number, save: SerializedWorldState, ui?: UiSaveCompanion): void {
  localStorage.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(save));
  if (ui) saveUiCompanion(`manual_${slot}`, ui);
}

export function loadFromSlot(slot: number): SerializedWorldState | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedWorldState;
    // An incompatible version is returned too: loading it shows why (see `saveProblemAr`).
    if (!parsed || !Number.isInteger(parsed.version)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUiCompanion(key: string, ui: UiSaveCompanion): void {
  try {
    localStorage.setItem(`${UI_COMPANION_PREFIX}${key}`, JSON.stringify(ui));
  } catch {
    // ignore storage errors
  }
}

export function loadUiCompanion(key: string): UiSaveCompanion | null {
  try {
    const raw = localStorage.getItem(`${UI_COMPANION_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as UiSaveCompanion) : null;
  } catch {
    return null;
  }
}

/** Saves into 3 rotating autosave slots (1→2→3→1), never touching manual slots. */
export function saveAutosaveRotating(save: SerializedWorldState, ui?: UiSaveCompanion): number {
  let slot = 1;
  try {
    const prev = Number(localStorage.getItem(AUTOSAVE_INDEX_KEY) ?? '0');
    slot = (prev % 3) + 1;
    localStorage.setItem(AUTOSAVE_INDEX_KEY, String(slot));
    localStorage.setItem(`${AUTOSAVE_PREFIX}${slot}`, JSON.stringify(save));
    if (ui) saveUiCompanion(`auto_${slot}`, ui);
  } catch {
    // ignore storage quota failures
  }
  return slot;
}

export function listAutosaveSlots(): Array<SaveSlotMeta | null> {
  return [1, 2, 3].map((slot) => {
    try {
      const raw = localStorage.getItem(`${AUTOSAVE_PREFIX}${slot}`);
      if (!raw) return null;
      const data = JSON.parse(raw) as SerializedWorldState;
      if (!data || !Number.isInteger(data.version)) return null;
      if (!isSupportedSaveVersion(data.version)) {
        return { slot, countryNameAr: 'حفظ تلقائي غير متوافق', dateAr: '—', savedAt: '' };
      }
      return {
        slot,
        countryNameAr: COUNTRIES[data.player]?.nameAr ?? 'دولة',
        dateAr: formatSimDateAr(data.day),
        savedAt: data.savedAtIso ? new Date(data.savedAtIso).toLocaleTimeString('ar-SA') : '',
      };
    } catch {
      return null;
    }
  });
}

export function loadAutosaveSlot(slot: number): SerializedWorldState | null {
  try {
    const raw = localStorage.getItem(`${AUTOSAVE_PREFIX}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedWorldState;
    if (!parsed || !Number.isInteger(parsed.version)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * The most recently written loadable slot; saves without a timestamp count as oldest.
 * With nothing loadable, an incompatible save is returned so that the reason can be shown.
 */
export function loadLatestSave(): SerializedWorldState | null {
  let latest: SerializedWorldState | null = null;
  let incompatible: SerializedWorldState | null = null;
  for (const slot of [1, 2, 3]) {
    const save = loadFromSlot(slot);
    if (!save) continue;
    if (saveProblemAr(save)) incompatible = save;
    else if (!latest || (save.savedAtIso ?? '') > (latest.savedAtIso ?? '')) latest = save;
  }
  return latest ?? incompatible;
}

export function downloadSaveJson(save: SerializedWorldState): void {
  const countryId = COUNTRIES[save.player]?.countryId ?? 'WORLD';
  const blob = new Blob([JSON.stringify(save, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sovereign-horizon-2000-${countryId}-day${save.day}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function parseSaveFile(file: File): Promise<SerializedWorldState> {
  const text = await file.text();
  let parsed: SerializedWorldState;
  try {
    parsed = JSON.parse(text) as SerializedWorldState;
  } catch {
    throw new Error('ملف الحفظ تالف أو ليس من هذه اللعبة.');
  }
  const problem = saveProblemAr(parsed);
  if (problem) throw new Error(problem);
  return parsed;
}
