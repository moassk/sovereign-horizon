import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import type { CountryDetailView } from '../../sim-core';
import { KeyboardManager } from '../keyboard';
import { registerStoreEscapeChain, useSimStore } from '../store';
import { compactNumber, formatSignedDelta, topBarAlerts } from '../TopBar';
import { menuStripAlerts } from '../MenuStrip';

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

  it('computes menu strip alerts including idle divisions, low supply, and unread news', () => {
    const d = detail({
      divisions: [
        { id: 1, generalId: null, targetZoneId: null, supplyStatus: 80 } as never,
        { id: 2, generalId: 10, targetZoneId: null, supplyStatus: 40 } as never,
        { id: 3, generalId: null, targetZoneId: 'SAU_RIYADH', supplyStatus: 95 } as never,
      ],
      supplyThroughput: 90,
    });
    const alerts = menuStripAlerts(d, [{ id: 99 } as never]);
    expect(alerts.noFocus).toBe(true);
    expect(alerts.idleFactories).toBe(true);
    expect(alerts.idleDivisionIds).toEqual([1]);
    expect(alerts.lowSupplyCount).toBe(1);
    expect(alerts.lowSupply).toBe(true);
    expect(alerts.unreadNewsCount).toBe(1);
  });

  it('treats fractional supplyThroughput (e.g. 1.0 = 100%) as normal supply, not 1%', () => {
    const d = detail({
      divisions: [{ id: 1, generalId: 10, targetZoneId: null, supplyStatus: 100 } as never],
      supplyThroughput: 1.0,
    });
    expect(menuStripAlerts(d, []).lowSupply).toBe(false);
  });

  it('formats signed deltas with explicit plus or minus', () => {
    expect(formatSignedDelta(2.45, '%', 1)).toBe('+2.5%');
    expect(formatSignedDelta(-3, '', 0)).toBe('-3');
    expect(formatSignedDelta(0, '%', 0)).toBe('+0%');
  });
});
