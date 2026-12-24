import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));
import {
  createWorld,
  exportWorldState,
  importWorldState,
  SAVE_VERSION,
  type SerializedWorldState,
} from '../../sim-core';
import { listSaveSlots, loadFromSlot, loadLatestSave, parseSaveFile, saveProblemAr } from '../saveLoad';
import { useSimStore } from '../store';

const save = (version: number) => ({ ...exportWorldState(createWorld(20261224)), version });

function stubSlot1(version: number): void {
  const raw = JSON.stringify(save(version));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key === 'sh2000_save_slot_1' ? raw : null),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('saves from older versions', () => {
  it('survives a fake old save with a supported number but missing data', () => {
    const fake = { version: 3, gdpBillions: [1], player: 0, day: 0, seed: 1 } as unknown as SerializedWorldState;
    expect(() => useSimStore.getState().loadSave(fake)).not.toThrow();
    expect(useSimStore.getState().phase).toBe('select');
    expect(useSimStore.getState().toast).toContain('تعذر تحميل الحفظ');
  });

  it.each([14, SAVE_VERSION])('lists, loads and imports a version %i save', async (version) => {
    stubSlot1(version);
    expect(listSaveSlots()[0]).not.toBeNull();
    expect(() => importWorldState(loadFromSlot(1)!)).not.toThrow();
    const file = { text: async () => JSON.stringify(save(version)) } as File;
    await expect(parseSaveFile(file)).resolves.toMatchObject({ version });
  });

  it.each([1, SAVE_VERSION + 1])('explains unsupported version %i instead of loading it', async (version) => {
    stubSlot1(version);
    expect(listSaveSlots()[0]?.countryNameAr).toBe('حفظ غير متوافق');
    expect(saveProblemAr(loadFromSlot(1))).toContain(String(version));
    useSimStore.getState().loadSave(loadFromSlot(1)!);
    expect(useSimStore.getState().phase).toBe('select');
    expect(useSimStore.getState().toast).toContain('نسخة الحفظ');
    const file = { text: async () => JSON.stringify(save(version)) } as File;
    await expect(parseSaveFile(file)).rejects.toThrow();
  });
});

describe('continue button', () => {
  it('picks the newest save, not the first filled slot', () => {
    const at = (day: number, savedAtIso?: string) => JSON.stringify({ ...save(SAVE_VERSION), day, savedAtIso });
    const slots: Record<string, string> = {
      sh2000_save_slot_1: at(1, '2026-01-01T10:00:00.000Z'),
      sh2000_save_slot_2: at(2, '2026-01-02T10:00:00.000Z'),
      sh2000_save_slot_3: at(3),
    };
    vi.stubGlobal('localStorage', { getItem: (key: string) => slots[key] ?? null });
    expect(loadLatestSave()?.day).toBe(2);
  });
});
