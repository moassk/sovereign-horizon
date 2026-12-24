import { afterEach, describe, expect, it, vi } from 'vitest';
import { createWorld, exportWorldState, importWorldState, SAVE_VERSION } from '../../sim-core';
import { listSaveSlots, loadFromSlot, loadLatestSave, parseSaveFile } from '../saveLoad';

const save = (version: number) => ({ ...exportWorldState(createWorld(20261224)), version });

function stubSlot1(version: number): void {
  const raw = JSON.stringify(save(version));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => (key === 'sh2000_save_slot_1' ? raw : null),
  });
}

afterEach(() => vi.unstubAllGlobals());

describe('saves from older versions', () => {
  it.each([14, SAVE_VERSION])('lists, loads and imports a version %i save', async (version) => {
    stubSlot1(version);
    expect(listSaveSlots()[0]).not.toBeNull();
    expect(() => importWorldState(loadFromSlot(1)!)).not.toThrow();
    const file = { text: async () => JSON.stringify(save(version)) } as File;
    await expect(parseSaveFile(file)).resolves.toMatchObject({ version });
  });

  it.each([1, SAVE_VERSION + 1])('rejects unsupported version %i', async (version) => {
    stubSlot1(version);
    expect(loadFromSlot(1)).toBeNull();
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
