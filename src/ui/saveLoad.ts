import { COUNTRIES } from '../data';
import { formatSimDateAr, U9_AR } from '../i18n/ar';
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

const DB_NAME = 'sh2000_saves_v1';
const DB_VERSION = 1;
const STORE_SAVES = 'saves';
const STORE_META = 'meta';
const META_AUTOSAVE_INDEX = 'autosave_next_idx';

export const QUICK_SAVE_SLOT = 3;

export type SaveKind = 'manual' | 'auto';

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
  savedAtIso?: string;
}

export interface LatestSaveResult {
  save: SerializedWorldState;
  ui: UiSaveCompanion | null;
  kind: SaveKind;
  slot: number;
}

interface StoredSaveRecord {
  key: string;
  kind: SaveKind;
  slot: number;
  save: SerializedWorldState;
  ui?: UiSaveCompanion;
  savedAtIso: string;
}

interface StoredSlotMetaRecord {
  key: string;
  kind: SaveKind;
  slot: number;
  meta: SaveSlotMeta;
  savedAtIso: string;
  compatible: boolean;
}

interface StoredValueRecord {
  key: string;
  value: number | boolean | string;
}

function saveKey(kind: SaveKind, slot: number): string {
  return `${kind}_${slot}`;
}

function slotMetaKey(kind: SaveKind, slot: number): string {
  return `slot_meta:${kind}_${slot}`;
}

function buildSlotMeta(kind: SaveKind, slot: number, data: SerializedWorldState): SaveSlotMeta {
  if (!isSupportedSaveVersion(data.version)) {
    return {
      slot,
      countryNameAr: kind === 'auto' ? 'حفظ تلقائي غير متوافق' : 'حفظ غير متوافق',
      dateAr: kind === 'auto' ? '—' : 'اضغط تحميل لمعرفة السبب',
      savedAt: '',
      savedAtIso: data.savedAtIso ?? '',
    };
  }
  const country = COUNTRIES[data.player]?.nameAr ?? 'دولة';
  return {
    slot,
    countryNameAr: country,
    dateAr: formatSimDateAr(data.day),
    savedAt: data.savedAtIso ? new Date(data.savedAtIso).toLocaleTimeString('ar-SA') : '',
    savedAtIso: data.savedAtIso ?? '',
  };
}

/** Human-readable Arabic reason for a save failure. */
export function saveErrorReasonAr(err: unknown): string {
  const e = err as { name?: string; code?: number; message?: string } | null | undefined;
  const name = e?.name ?? '';
  const msg = typeof e?.message === 'string' ? e.message : '';
  if (name === 'QuotaExceededError' || e?.code === 22 || /quota/i.test(msg)) {
    return U9_AR.saveErrQuota;
  }
  if (name === 'SecurityError' || name === 'InvalidStateError' || name === 'NotAllowedError') {
    return `${U9_AR.saveErrUnavailable}${name ? ` (${name})` : ''}`;
  }
  if (name === 'AbortError' || name === 'UnknownError' || name === 'TransactionInactiveError') {
    return `${U9_AR.saveErrAborted}${msg ? ` — ${msg}` : ''}`;
  }
  if (msg) return msg;
  return U9_AR.saveErrUnknown;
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
  // The table of nations only grows, and the engine never converts a save from a smaller world.
  if (save.gdpBillions.length !== COUNTRIES.length) {
    return `تعذر تحميل الحفظ: هو من إصدار فيه ${save.gdpBillions.length} دولة، واللعبة الآن فيها ${COUNTRIES.length}. لا يمكن فتحه. ابدأ حملة جديدة.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// IndexedDB connection & one-time migration from legacy localStorage
// ---------------------------------------------------------------------------

let cachedIdbRef: IDBFactory | undefined;
let dbPromise: Promise<IDBDatabase> | null = null;
let migrationPromise: Promise<void> | null = null;

function hasIndexedDb(): boolean {
  return typeof globalThis.indexedDB !== 'undefined' && globalThis.indexedDB !== null;
}

function resetIfEnvChanged(): void {
  const current = hasIndexedDb() ? globalThis.indexedDB : undefined;
  if (current !== cachedIdbRef) {
    cachedIdbRef = current;
    dbPromise = null;
    migrationPromise = null;
  }
}

export function __resetSaveDbForTests(): void {
  cachedIdbRef = undefined;
  dbPromise = null;
  migrationPromise = null;
}

function openSaveDb(): Promise<IDBDatabase> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    return Promise.reject(new Error(U9_AR.saveErrUnavailable));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const req = globalThis.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_SAVES)) {
          db.createObjectStore(STORE_SAVES, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error ?? new Error(U9_AR.saveErrUnavailable));
      };
    } catch (err) {
      dbPromise = null;
      reject(err);
    }
  });
  return dbPromise;
}

function idbRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error(U9_AR.saveErrUnknown));
  });
}

function idbTransactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error(U9_AR.saveErrUnknown));
    tx.onabort = () => reject(tx.error ?? new Error(U9_AR.saveErrAborted));
  });
}

function safeLocalStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function readLegacyCompanion(ls: Storage, key: string): UiSaveCompanion | undefined {
  try {
    const raw = ls.getItem(`${UI_COMPANION_PREFIX}${key}`);
    return raw ? (JSON.parse(raw) as UiSaveCompanion) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Migrates any legacy localStorage saves (manual_1..3, auto_1..3, UI companion, autosave index)
 * into IndexedDB and clears them from localStorage once committed.
 */
async function ensureMigrated(db: IDBDatabase): Promise<void> {
  if (migrationPromise) return migrationPromise;
  migrationPromise = (async () => {
    const ls = safeLocalStorage();
    if (!ls || typeof ls.getItem !== 'function') return;

    const legacyRecords: Array<{
      record: StoredSaveRecord;
      metaRecord: StoredSlotMetaRecord;
      lsKeys: string[];
    }> = [];

    const pairs: Array<{ kind: SaveKind; prefix: string }> = [
      { kind: 'manual', prefix: SLOT_PREFIX },
      { kind: 'auto', prefix: AUTOSAVE_PREFIX },
    ];

    for (const { kind, prefix } of pairs) {
      for (const slot of [1, 2, 3]) {
        const lsKey = `${prefix}${slot}`;
        let raw: string | null = null;
        try {
          raw = ls.getItem(lsKey);
        } catch {
          raw = null;
        }
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw) as SerializedWorldState;
          if (!parsed || !Number.isInteger(parsed.version)) continue;
          const k = saveKey(kind, slot);
          const ui = readLegacyCompanion(ls, k);
          const savedAtIso = parsed.savedAtIso ?? '';
          legacyRecords.push({
            record: { key: k, kind, slot, save: parsed, ui, savedAtIso },
            metaRecord: {
              key: slotMetaKey(kind, slot),
              kind,
              slot,
              meta: buildSlotMeta(kind, slot, parsed),
              savedAtIso,
              compatible: isSupportedSaveVersion(parsed.version),
            },
            lsKeys: [lsKey, `${UI_COMPANION_PREFIX}${k}`],
          });
        } catch {
          // Corrupt legacy entry: skip
        }
      }
    }

    let legacyAutoIdx: number | null = null;
    try {
      const rawIdx = ls.getItem(AUTOSAVE_INDEX_KEY);
      if (rawIdx !== null && Number.isFinite(Number(rawIdx))) {
        legacyAutoIdx = Number(rawIdx);
      }
    } catch {
      // ignore
    }

    if (legacyRecords.length === 0 && legacyAutoIdx === null) return;

    const tx = db.transaction([STORE_SAVES, STORE_META], 'readwrite');
    const savesStore = tx.objectStore(STORE_SAVES);
    const metaStore = tx.objectStore(STORE_META);

    for (const item of legacyRecords) {
      const existing = (await idbRequest(savesStore.get(item.record.key))) as StoredSaveRecord | undefined;
      if (!existing || (item.record.savedAtIso && item.record.savedAtIso > (existing.savedAtIso ?? ''))) {
        savesStore.put(item.record);
        metaStore.put(item.metaRecord);
      }
    }

    if (legacyAutoIdx !== null) {
      const existingIdx = (await idbRequest(metaStore.get(META_AUTOSAVE_INDEX))) as StoredValueRecord | undefined;
      if (!existingIdx) {
        metaStore.put({ key: META_AUTOSAVE_INDEX, value: legacyAutoIdx } satisfies StoredValueRecord);
      }
    }

    await idbTransactionDone(tx);

    // Free localStorage quota now that records are safely in IndexedDB
    if (typeof ls.removeItem === 'function') {
      for (const item of legacyRecords) {
        for (const k of item.lsKeys) {
          try {
            ls.removeItem(k);
          } catch {
            // ignore
          }
        }
      }
      if (legacyAutoIdx !== null) {
        try {
          ls.removeItem(AUTOSAVE_INDEX_KEY);
        } catch {
          // ignore
        }
      }
    }
  })().catch(() => {
    // Allow retry next time if migration was interrupted
    migrationPromise = null;
  });
  return migrationPromise;
}

async function getReadyDb(): Promise<IDBDatabase> {
  const db = await openSaveDb();
  await ensureMigrated(db);
  return db;
}

// ---------------------------------------------------------------------------
// Legacy localStorage fallback (used only when IndexedDB is unavailable, e.g. bare Node tests)
// ---------------------------------------------------------------------------

function lsReadSave(kind: SaveKind, slot: number): SerializedWorldState | null {
  const ls = safeLocalStorage();
  if (!ls || typeof ls.getItem !== 'function') return null;
  try {
    const prefix = kind === 'manual' ? SLOT_PREFIX : AUTOSAVE_PREFIX;
    const raw = ls.getItem(`${prefix}${slot}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SerializedWorldState;
    if (!parsed || !Number.isInteger(parsed.version)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function lsWriteSave(kind: SaveKind, slot: number, save: SerializedWorldState, ui?: UiSaveCompanion): void {
  const ls = safeLocalStorage();
  if (!ls || typeof ls.setItem !== 'function') {
    throw new Error(U9_AR.saveErrUnavailable);
  }
  const prefix = kind === 'manual' ? SLOT_PREFIX : AUTOSAVE_PREFIX;
  ls.setItem(`${prefix}${slot}`, JSON.stringify(save));
  if (ui) {
    ls.setItem(`${UI_COMPANION_PREFIX}${saveKey(kind, slot)}`, JSON.stringify(ui));
  }
}

// ---------------------------------------------------------------------------
// Public async Save/Load API (IndexedDB primary, localStorage fallback)
// ---------------------------------------------------------------------------

async function listSlotsByKind(kind: SaveKind): Promise<Array<SaveSlotMeta | null>> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    return [1, 2, 3].map((slot) => {
      const data = lsReadSave(kind, slot);
      return data ? buildSlotMeta(kind, slot, data) : null;
    });
  }
  try {
    const db = await getReadyDb();
    const tx = db.transaction([STORE_META, STORE_SAVES], 'readonly');
    const metaStore = tx.objectStore(STORE_META);
    const savesStore = tx.objectStore(STORE_SAVES);
    const out: Array<SaveSlotMeta | null> = [];
    for (const slot of [1, 2, 3]) {
      const m = (await idbRequest(metaStore.get(slotMetaKey(kind, slot)))) as StoredSlotMetaRecord | undefined;
      if (m?.meta) {
        out.push(m.meta);
        continue;
      }
      const rec = (await idbRequest(savesStore.get(saveKey(kind, slot)))) as StoredSaveRecord | undefined;
      out.push(rec?.save ? buildSlotMeta(kind, slot, rec.save) : null);
    }
    return out;
  } catch {
    return [null, null, null];
  }
}

export async function listSaveSlots(): Promise<Array<SaveSlotMeta | null>> {
  return listSlotsByKind('manual');
}

export async function listAutosaveSlots(): Promise<Array<SaveSlotMeta | null>> {
  return listSlotsByKind('auto');
}

async function writeSaveRecord(
  kind: SaveKind,
  slot: number,
  save: SerializedWorldState,
  ui?: UiSaveCompanion,
): Promise<void> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    lsWriteSave(kind, slot, save, ui);
    return;
  }
  const db = await getReadyDb();
  const key = saveKey(kind, slot);
  const savedAtIso = save.savedAtIso ?? new Date().toISOString();
  const record: StoredSaveRecord = { key, kind, slot, save, ui, savedAtIso };
  const metaRecord: StoredSlotMetaRecord = {
    key: slotMetaKey(kind, slot),
    kind,
    slot,
    meta: buildSlotMeta(kind, slot, save),
    savedAtIso,
    compatible: isSupportedSaveVersion(save.version),
  };
  const tx = db.transaction([STORE_SAVES, STORE_META], 'readwrite');
  tx.objectStore(STORE_SAVES).put(record);
  tx.objectStore(STORE_META).put(metaRecord);
  await idbTransactionDone(tx);
}

async function readSaveRecord(kind: SaveKind, slot: number): Promise<StoredSaveRecord | null> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    const save = lsReadSave(kind, slot);
    if (!save) return null;
    const ls = safeLocalStorage();
    const ui = ls ? readLegacyCompanion(ls, saveKey(kind, slot)) : undefined;
    return { key: saveKey(kind, slot), kind, slot, save, ui, savedAtIso: save.savedAtIso ?? '' };
  }
  try {
    const db = await getReadyDb();
    const tx = db.transaction(STORE_SAVES, 'readonly');
    const rec = (await idbRequest(tx.objectStore(STORE_SAVES).get(saveKey(kind, slot)))) as
      | StoredSaveRecord
      | undefined;
    if (!rec?.save || !Number.isInteger(rec.save.version)) return null;
    return rec;
  } catch {
    return null;
  }
}

export async function saveToSlot(slot: number, save: SerializedWorldState, ui?: UiSaveCompanion): Promise<void> {
  await writeSaveRecord('manual', slot, save, ui);
}

export async function loadFromSlot(slot: number): Promise<SerializedWorldState | null> {
  const rec = await readSaveRecord('manual', slot);
  return rec?.save ?? null;
}

export async function loadAutosaveSlot(slot: number): Promise<SerializedWorldState | null> {
  const rec = await readSaveRecord('auto', slot);
  return rec?.save ?? null;
}

export async function saveUiCompanion(key: string, ui: UiSaveCompanion): Promise<void> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    const ls = safeLocalStorage();
    try {
      ls?.setItem(`${UI_COMPANION_PREFIX}${key}`, JSON.stringify(ui));
    } catch {
      // ignore
    }
    return;
  }
  try {
    const db = await getReadyDb();
    const tx = db.transaction(STORE_SAVES, 'readwrite');
    const store = tx.objectStore(STORE_SAVES);
    const existing = (await idbRequest(store.get(key))) as StoredSaveRecord | undefined;
    if (existing) {
      store.put({ ...existing, ui });
    }
    await idbTransactionDone(tx);
  } catch {
    // ignore
  }
}

export async function loadUiCompanion(key: string): Promise<UiSaveCompanion | null> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    const ls = safeLocalStorage();
    return ls ? (readLegacyCompanion(ls, key) ?? null) : null;
  }
  try {
    const db = await getReadyDb();
    const tx = db.transaction(STORE_SAVES, 'readonly');
    const rec = (await idbRequest(tx.objectStore(STORE_SAVES).get(key))) as StoredSaveRecord | undefined;
    return rec?.ui ?? null;
  } catch {
    return null;
  }
}

/** Saves into 3 rotating autosave slots (1→2→3→1), never touching manual slots. */
export async function saveAutosaveRotating(save: SerializedWorldState, ui?: UiSaveCompanion): Promise<number> {
  resetIfEnvChanged();
  if (!hasIndexedDb()) {
    const ls = safeLocalStorage();
    if (!ls || typeof ls.setItem !== 'function') {
      throw new Error(U9_AR.saveErrUnavailable);
    }
    const prev = Number(ls.getItem(AUTOSAVE_INDEX_KEY) ?? '0');
    const slot = (prev % 3) + 1;
    lsWriteSave('auto', slot, save, ui);
    ls.setItem(AUTOSAVE_INDEX_KEY, String(slot));
    return slot;
  }
  const db = await getReadyDb();
  const tx = db.transaction([STORE_SAVES, STORE_META], 'readwrite');
  const metaStore = tx.objectStore(STORE_META);
  const savesStore = tx.objectStore(STORE_SAVES);

  const prevRec = (await idbRequest(metaStore.get(META_AUTOSAVE_INDEX))) as StoredValueRecord | undefined;
  const prev = typeof prevRec?.value === 'number' ? prevRec.value : 0;
  const slot = (prev % 3) + 1;

  const key = saveKey('auto', slot);
  const savedAtIso = save.savedAtIso ?? new Date().toISOString();
  const record: StoredSaveRecord = { key, kind: 'auto', slot, save, ui, savedAtIso };
  const metaRecord: StoredSlotMetaRecord = {
    key: slotMetaKey('auto', slot),
    kind: 'auto',
    slot,
    meta: buildSlotMeta(kindFromKey(key), slot, save),
    savedAtIso,
    compatible: isSupportedSaveVersion(save.version),
  };

  savesStore.put(record);
  metaStore.put(metaRecord);
  metaStore.put({ key: META_AUTOSAVE_INDEX, value: slot } satisfies StoredValueRecord);
  await idbTransactionDone(tx);
  return slot;
}

function kindFromKey(key: string): SaveKind {
  return key.startsWith('auto_') ? 'auto' : 'manual';
}

function isNewerSave(candidate: StoredSaveRecord, current: StoredSaveRecord | null): boolean {
  if (!current) return true;
  const a = candidate.save.savedAtIso ?? candidate.savedAtIso ?? '';
  const b = current.save.savedAtIso ?? current.savedAtIso ?? '';
  if (a !== b) return a > b;
  if (candidate.save.day !== current.save.day) return candidate.save.day > current.save.day;
  return candidate.kind === 'manual' && current.kind === 'auto';
}

/** True if any manual or autosave slot has a saved campaign. */
export async function hasAnySave(): Promise<boolean> {
  const [manual, auto] = await Promise.all([listSaveSlots(), listAutosaveSlots()]);
  return manual.some(Boolean) || auto.some(Boolean);
}

/**
 * The most recently written loadable slot across BOTH manual (1..3) and autosave (1..3) slots.
 * Saves without a timestamp count as oldest.
 * With nothing loadable, an incompatible save is returned so that the reason can be shown.
 */
export async function loadLatestSaveWithMeta(): Promise<LatestSaveResult | null> {
  const kinds: SaveKind[] = ['manual', 'auto'];
  let latest: StoredSaveRecord | null = null;
  let incompatible: StoredSaveRecord | null = null;

  for (const kind of kinds) {
    for (const slot of [1, 2, 3]) {
      const rec = await readSaveRecord(kind, slot);
      if (!rec) continue;
      if (saveProblemAr(rec.save)) {
        if (isNewerSave(rec, incompatible)) incompatible = rec;
      } else if (isNewerSave(rec, latest)) {
        latest = rec;
      }
    }
  }

  const chosen = latest ?? incompatible;
  if (!chosen) return null;
  return {
    save: chosen.save,
    ui: chosen.ui ?? null,
    kind: chosen.kind,
    slot: chosen.slot,
  };
}

export async function loadLatestSave(): Promise<SerializedWorldState | null> {
  const res = await loadLatestSaveWithMeta();
  return res?.save ?? null;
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
