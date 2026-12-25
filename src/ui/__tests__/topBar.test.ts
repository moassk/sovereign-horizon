import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import type { CountryDetailView } from '../../sim-core';
import { KeyboardManager } from '../keyboard';
import { registerStoreEscapeChain, useSimStore } from '../store';
import { compactNumber, topBarAlerts } from '../TopBar';

const detail = (over: Partial<CountryDetailView>) =>
  ({
    buildQueue: [],
    buildingSlotsUsed: 3,
    buildingSlotsMax: 8,
    equipmentStockpile: { infantryGear: 10, armor: 10, artillery: 10, supportGear: 10 },
    activeFocus: null,
    ...over,
  }) as unknown as CountryDetailView;

describe('top bar', () => {
  it('raises the three warnings only when they apply', () => {
    expect(topBarAlerts(detail({}))).toEqual({ idleFactories: true, missingEquipment: false, emptySlot: true });
    const busy = detail({
      buildQueue: [{}] as never,
      equipmentStockpile: { infantryGear: 10, armor: 0, artillery: 10, supportGear: 10 } as never,
      activeFocus: {} as never,
    });
    expect(topBarAlerts(busy)).toEqual({ idleFactories: false, missingEquipment: true, emptySlot: false });
    expect(topBarAlerts(null).idleFactories).toBe(false);
  });

  it('shortens large figures', () => {
    expect([compactNumber(840), compactNumber(42_300), compactNumber(1_250_000), compactNumber(-5000)]).toEqual([
      '840',
      '42 ألف',
      '1.3 مليون',
      '-5 ألف',
    ]);
  });

  it('closes the politics window with Escape', () => {
    const manager = new KeyboardManager();
    const off = registerStoreEscapeChain(manager);
    useSimStore.getState().setPoliticsOpen(true);
    expect(manager.handleKeyDown({ key: 'Escape' })).toBe(true);
    expect(useSimStore.getState().politicsOpen).toBe(false);
    off();
  });
});
