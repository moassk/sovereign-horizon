import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { SAVE_VERSION, type SerializedWorldState } from '../../sim-core';
import { KeyboardManager } from '../keyboard';
import {
  __resetSaveDbForTests,
  listAutosaveSlots,
  loadAutosaveSlot,
  loadFromSlot,
  loadUiCompanion,
  saveAutosaveRotating,
  saveToSlot,
} from '../saveLoad';
import { registerStoreShortcuts, useSimStore } from '../store';

function mockStorage() {
  const map = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
      clear: () => map.clear(),
    },
  });
}

const fakeSave = (day: number): SerializedWorldState =>
  ({
    version: SAVE_VERSION,
    player: 0,
    day,
    gdpBillions: [100],
    savedAtIso: new Date(2026, 0, day + 1).toISOString(),
  }) as unknown as SerializedWorldState;

describe('U9 — rotating autosaves, UI companion persistence, and number-key modal clearing', () => {
  beforeEach(() => {
    __resetSaveDbForTests();
    mockStorage();
  });

  afterEach(() => {
    __resetSaveDbForTests();
  });

  it('rotates 3 dedicated autosave slots without touching manual slots and persists UI companion state', async () => {
    await saveToSlot(1, fakeSave(10), { quickGuideDismissed: true, speed: 3 });
    expect(await saveAutosaveRotating(fakeSave(30), { speed: 2 })).toBe(1);
    expect(await saveAutosaveRotating(fakeSave(60), { speed: 4 })).toBe(2);
    expect(await saveAutosaveRotating(fakeSave(90), { speed: 1 })).toBe(3);
    expect(await saveAutosaveRotating(fakeSave(120), { speed: 2 })).toBe(1);

    // Manual slot 1 is completely untouched
    expect((await loadFromSlot(1))?.day).toBe(10);
    expect((await loadUiCompanion('manual_1'))?.quickGuideDismissed).toBe(true);
    expect((await loadUiCompanion('manual_1'))?.speed).toBe(3);

    // Autosave slots rotated 1->2->3->1
    expect((await loadAutosaveSlot(1))?.day).toBe(120);
    expect((await loadAutosaveSlot(2))?.day).toBe(60);
    expect((await loadAutosaveSlot(3))?.day).toBe(90);
    expect((await listAutosaveSlots()).filter(Boolean)).toHaveLength(3);
  });

  it('closes covering wide modals when number keys open another panel', () => {
    const manager = new KeyboardManager();
    const off = registerStoreShortcuts(manager);
    useSimStore.setState({ phase: 'playing', focusTreeOpen: true, ledgerOpen: false });
    expect(manager.handleKeyDown({ key: '2' })).toBe(true);
    expect(useSimStore.getState().focusTreeOpen).toBe(false);
    expect(useSimStore.getState().activeSidePanel).toBe('construction');
    off();
  });
});
