import { COUNTRIES } from '../data';
import { formatSimDateAr } from '../i18n/ar';
import { isSupportedSaveVersion, type SerializedWorldState } from '../sim-core';

const SLOT_PREFIX = 'sh2000_save_slot_';

export interface SaveSlotMeta {
  slot: number;
  countryNameAr: string;
  dateAr: string;
  savedAt: string;
}

export function listSaveSlots(): Array<SaveSlotMeta | null> {
  return [1, 2, 3].map((slot) => {
    try {
      const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
      if (!raw) return null;
      const data = JSON.parse(raw) as SerializedWorldState;
      if (!data || !isSupportedSaveVersion(data.version)) return null;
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

export function saveToSlot(slot: number, save: SerializedWorldState): void {
  localStorage.setItem(`${SLOT_PREFIX}${slot}`, JSON.stringify(save));
}

export function loadFromSlot(slot: number): SerializedWorldState | null {
  try {
    const raw = localStorage.getItem(`${SLOT_PREFIX}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedWorldState;
    if (!parsed || !isSupportedSaveVersion(parsed.version)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** The most recently written loadable slot; saves without a timestamp count as oldest. */
export function loadLatestSave(): SerializedWorldState | null {
  let latest: SerializedWorldState | null = null;
  for (const slot of [1, 2, 3]) {
    const save = loadFromSlot(slot);
    if (save && (!latest || (save.savedAtIso ?? '') > (latest.savedAtIso ?? ''))) latest = save;
  }
  return latest;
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
  const parsed = JSON.parse(text) as SerializedWorldState;
  if (!parsed || !isSupportedSaveVersion(parsed.version) || !Array.isArray(parsed.gdpBillions)) {
    throw new Error('ملف الحفظ غير صالح أو غير متوافق.');
  }
  return parsed;
}
