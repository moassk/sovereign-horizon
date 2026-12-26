import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));
import {
  createWorld,
  exportWorldState,
  importWorldState,
  SAVE_VERSION,
  stepDay,
  type SerializedWorldState,
} from '../../sim-core';
import {
  __resetSaveDbForTests,
  hasAnySave,
  listAutosaveSlots,
  listSaveSlots,
  loadAutosaveSlot,
  loadFromSlot,
  loadLatestSave,
  loadLatestSaveWithMeta,
  loadUiCompanion,
  parseSaveFile,
  saveAutosaveRotating,
  saveErrorReasonAr,
  saveProblemAr,
  saveToSlot,
} from '../saveLoad';
import { COUNTRIES } from '../../data';
import { useSimStore } from '../store';

const save = (version: number) => ({ ...exportWorldState(createWorld(20261224)), version });

/** Minimal spec-faithful in-memory IndexedDB mock backed by a persistent Map (survives DB close/reopen). */
function createInMemoryIdb(backing = new Map<string, Map<string, unknown>>()) {
  const makeReq = <T,>(run: () => T): IDBRequest<T> => {
    const req = {
      result: undefined as unknown as T,
      error: null as DOMException | null,
      onsuccess: null as ((ev: Event) => void) | null,
      onerror: null as ((ev: Event) => void) | null,
    };
    queueMicrotask(() => {
      try {
        req.result = run();
        req.onsuccess?.({ target: req } as unknown as Event);
      } catch (err) {
        req.error = err as DOMException;
        req.onerror?.({ target: req } as unknown as Event);
      }
    });
    return req as unknown as IDBRequest<T>;
  };

  const makeStore = (name: string) => {
    if (!backing.has(name)) backing.set(name, new Map());
    const map = backing.get(name)!;
    return {
      get: (key: string) => makeReq(() => structuredClone(map.get(key))),
      put: (val: { key: string }) =>
        makeReq(() => {
          map.set(val.key, structuredClone(val));
          return val.key;
        }),
      delete: (key: string) =>
        makeReq(() => {
          map.delete(key);
          return undefined;
        }),
    };
  };

  const db = {
    objectStoreNames: {
      contains: (name: string) => backing.has(name),
    },
    createObjectStore: (name: string) => {
      if (!backing.has(name)) backing.set(name, new Map());
      return makeStore(name);
    },
    transaction: (_stores: string | string[], _mode?: IDBTransactionMode) => {
      const tx = {
        error: null as DOMException | null,
        oncomplete: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
        onabort: null as ((ev: Event) => void) | null,
        objectStore: (name: string) => makeStore(name),
      };
      setTimeout(() => {
        tx.oncomplete?.({ target: tx } as unknown as Event);
      }, 0);
      return tx as unknown as IDBTransaction;
    },
  };

  const factory = {
    open: (_name: string, _version?: number) => {
      const req = {
        result: db as unknown as IDBDatabase,
        error: null as DOMException | null,
        onupgradeneeded: null as ((ev: IDBVersionChangeEvent) => void) | null,
        onsuccess: null as ((ev: Event) => void) | null,
        onerror: null as ((ev: Event) => void) | null,
      };
      queueMicrotask(() => {
        req.onupgradeneeded?.({ target: req } as unknown as IDBVersionChangeEvent);
        req.onsuccess?.({ target: req } as unknown as Event);
      });
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;

  return { factory, backing };
}

function stubLocalStorage(initial: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, val: string) => {
      map.set(key, val);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
    clear: () => map.clear(),
  });
  return map;
}

function stubSlot1(version: number): void {
  const raw = JSON.stringify(save(version));
  stubLocalStorage({ sh2000_save_slot_1: raw });
}

afterEach(() => {
  __resetSaveDbForTests();
  vi.unstubAllGlobals();
});

describe('saves from older versions', () => {
  it('survives a fake old save with a supported number but missing data', () => {
    const fake = { version: 3, gdpBillions: [1], player: 0, day: 0, seed: 1 } as unknown as SerializedWorldState;
    expect(() => useSimStore.getState().loadSave(fake)).not.toThrow();
    expect(useSimStore.getState().phase).toBe('select');
    expect(useSimStore.getState().toast).toContain('تعذر تحميل الحفظ');
  });

  it.each([14, SAVE_VERSION])('lists, loads and imports a version %i save', async (version) => {
    stubSlot1(version);
    expect((await listSaveSlots())[0]).not.toBeNull();
    const loaded = await loadFromSlot(1);
    expect(() => importWorldState(loaded!)).not.toThrow();
    const file = { text: async () => JSON.stringify(save(version)) } as File;
    await expect(parseSaveFile(file)).resolves.toMatchObject({ version });
  });

  it.each([1, SAVE_VERSION + 1])('explains unsupported version %i instead of loading it', async (version) => {
    stubSlot1(version);
    expect((await listSaveSlots())[0]?.countryNameAr).toBe('حفظ غير متوافق');
    const loaded = await loadFromSlot(1);
    expect(saveProblemAr(loaded)).toContain(String(version));
    useSimStore.getState().loadSave(loaded!);
    expect(useSimStore.getState().phase).toBe('select');
    expect(useSimStore.getState().toast).toContain('نسخة الحفظ');
    const file = { text: async () => JSON.stringify(save(version)) } as File;
    await expect(parseSaveFile(file)).rejects.toThrow();
  });
});

describe('continue button', () => {
  it('picks the newest save across both manual and autosave slots', async () => {
    const at = (day: number, savedAtIso?: string) => JSON.stringify({ ...save(SAVE_VERSION), day, savedAtIso });
    stubLocalStorage({
      sh2000_save_slot_1: at(1, '2026-01-01T10:00:00.000Z'),
      sh2000_save_slot_2: at(2, '2026-01-02T10:00:00.000Z'),
      sh2000_save_slot_3: at(3),
      sh2000_autosave_slot_1: at(95, '2026-01-05T12:00:00.000Z'),
    });
    expect(await hasAnySave()).toBe(true);
    const latest = await loadLatestSaveWithMeta();
    expect(latest?.kind).toBe('auto');
    expect(latest?.slot).toBe(1);
    expect(latest?.save.day).toBe(95);
    expect((await loadLatestSave())?.day).toBe(95);
  });

  it('shows continue when only an autosave exists', async () => {
    const { factory } = createInMemoryIdb();
    vi.stubGlobal('indexedDB', factory);
    stubLocalStorage();
    await saveAutosaveRotating({ ...save(SAVE_VERSION), day: 60, savedAtIso: '2026-03-01T08:00:00.000Z' }, { speed: 3 });
    expect(await hasAnySave()).toBe(true);
    const latest = await loadLatestSaveWithMeta();
    expect(latest?.kind).toBe('auto');
    expect(latest?.save.day).toBe(60);
    expect(latest?.ui?.speed).toBe(3);
  });
});

describe('IndexedDB migration, error reasons, and 2010 6-slot persistence', () => {
  it('migrates legacy localStorage manual & autosave slots into IndexedDB and frees localStorage', async () => {
    const { factory } = createInMemoryIdb();
    vi.stubGlobal('indexedDB', factory);
    const lsMap = stubLocalStorage({
      sh2000_save_slot_1: JSON.stringify({ ...save(SAVE_VERSION), day: 12, savedAtIso: '2026-01-01T00:00:00.000Z' }),
      sh2000_ui_meta_manual_1: JSON.stringify({ speed: 4, quickGuideDismissed: true }),
      sh2000_autosave_slot_2: JSON.stringify({ ...save(SAVE_VERSION), day: 45, savedAtIso: '2026-02-01T00:00:00.000Z' }),
      sh2000_autosave_next_idx: '2',
    });

    const manualSlots = await listSaveSlots();
    expect(manualSlots[0]).not.toBeNull();
    expect((await loadFromSlot(1))?.day).toBe(12);
    expect((await loadUiCompanion('manual_1'))?.speed).toBe(4);
    expect((await loadAutosaveSlot(2))?.day).toBe(45);
    expect((await loadLatestSave())?.day).toBe(45);

    // Legacy localStorage keys were cleaned up after migration
    expect(lsMap.has('sh2000_save_slot_1')).toBe(false);
    expect(lsMap.has('sh2000_ui_meta_manual_1')).toBe(false);
    expect(lsMap.has('sh2000_autosave_slot_2')).toBe(false);
    expect(lsMap.has('sh2000_autosave_next_idx')).toBe(false);
  });

  it('formats clear Arabic reasons when saving fails', () => {
    const quotaErr = Object.assign(new Error('quota exceeded'), { name: 'QuotaExceededError' });
    expect(saveErrorReasonAr(quotaErr)).toContain('QuotaExceededError');
    const secErr = Object.assign(new Error('blocked'), { name: 'SecurityError' });
    expect(saveErrorReasonAr(secErr)).toContain('IndexedDB');
    expect(saveErrorReasonAr(new Error('المحرك غير جاهز بعد.'))).toBe('المحرك غير جاهز بعد.');
  });

  it('stores 3 manual + 3 autosave slots from a 2010 campaign in IndexedDB, survives reopen, and loads all 6', async () => {
    const { factory, backing } = createInMemoryIdb();
    vi.stubGlobal('indexedDB', factory);
    stubLocalStorage();

    // Advance a real campaign to year 2010 (day 3650+)
    const w = createWorld(20000101);
    for (let i = 0; i < 3650; i++) stepDay(w);

    const expectedManualDays: number[] = [];
    for (const slot of [1, 2, 3]) {
      stepDay(w);
      const snap = { ...exportWorldState(w), savedAtIso: `2026-06-0${slot}T10:00:00.000Z` };
      expectedManualDays.push(snap.day);
      await saveToSlot(slot, snap, { speed: slot, quickGuideDismissed: true });
    }

    const expectedAutoDays: number[] = [];
    for (let i = 1; i <= 3; i++) {
      stepDay(w);
      const snap = { ...exportWorldState(w), savedAtIso: `2026-06-1${i}T10:00:00.000Z` };
      expectedAutoDays.push(snap.day);
      expect(await saveAutosaveRotating(snap, { speed: i + 1 })).toBe(i);
    }

    // Simulate closing and reopening the game (reset module DB handle, keep persisted IDB backing)
    __resetSaveDbForTests();
    vi.stubGlobal('indexedDB', createInMemoryIdb(backing).factory);

    expect((await listSaveSlots()).filter(Boolean)).toHaveLength(3);
    expect((await listAutosaveSlots()).filter(Boolean)).toHaveLength(3);

    for (let idx = 0; idx < 3; idx++) {
      const m = await loadFromSlot(idx + 1);
      expect(m?.day).toBe(expectedManualDays[idx]);
      expect(() => importWorldState(m!)).not.toThrow();

      const a = await loadAutosaveSlot(idx + 1);
      expect(a?.day).toBe(expectedAutoDays[idx]);
      expect(() => importWorldState(a!)).not.toThrow();
    }

    // Continue picks autosave slot 3 (the newest overall)
    const latest = await loadLatestSaveWithMeta();
    expect(latest?.kind).toBe('auto');
    expect(latest?.slot).toBe(3);
    expect(latest?.save.day).toBe(expectedAutoDays[2]);
  }, 60_000);
});

describe('saves from before a nation joined the map', () => {
  it('says why such a save cannot be opened, and accepts one of the same world', () => {
    const save = (nations: number) => ({ version: SAVE_VERSION, gdpBillions: new Array(nations).fill(1) });
    expect(saveProblemAr(save(COUNTRIES.length - 1))).toContain(`${COUNTRIES.length - 1} دولة`);
    expect(saveProblemAr(save(COUNTRIES.length))).toBeNull();
  });
});
