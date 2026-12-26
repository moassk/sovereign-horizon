import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import type { CausalEvent } from '../../sim-core';
import { buildAlerts } from '../alerts/buildAlerts';
import { buildProblem } from '../BuildSection';
import { explain } from '../causes';

const event = (id: number, countryIndex: number, causes: number[] = [], kind = 'sanctions_imposed') =>
  ({ id, day: id, kind, countryIndex, targetIndex: -1, causes }) as unknown as CausalEvent;

const detail = (over: object) =>
  ({
    isCoastal: true,
    buildings: { civilianFactory: 1 },
    buildQueue: [],
    buildingSlotsUsed: 1,
    buildingSlotsMax: 5,
    divisions: [],
    supplyThroughput: 1,
    equipmentStockpile: {},
    equipmentWeeklyProd: {},
    activeFocus: { focusId: 'x' },
    ...over,
  }) as never;

describe('N3: menus', () => {
  it('puts every alert in one list, the urgent ones first', () => {
    const alerts = buildAlerts({
      detail: detail({ activeFocus: null, ceasefireOffers: [{}], moneyTrouble: { level: 1, titleAr: 'الخزينة فارغة' } }),
      newsInbox: [{ id: 1 } as never],
      stability: 15,
      collapseDaysLeft: null,
      crises: [{ running: true, titleAr: 'احتجاجات' } as never],
    });
    expect(alerts.map((a) => a.id)).toEqual(['stability', 'ceasefire', 'money', 'crisis', 'tree', 'build', 'news']);
    expect(alerts.every((a) => a.text.length > 0)).toBe(true);
    expect(buildAlerts({ detail: null, newsInbox: [], stability: 80, collapseDaysLeft: null, crises: [] })).toEqual([]);
  });

  it('explains only events with a known cause or effect, and tells each once', () => {
    const events = [event(1, 0), event(2, 0, [1]), event(3, 0, [2]), event(4, 0), event(5, 7, [4]), event(6, 7, [5], 'policy_change')];
    const mine = explain(events, [], 0, 10);
    expect(mine.map((x) => x.event.id)).toEqual([4, 3]);
    expect(mine[1].causes.map((e) => e.id)).toEqual([2, 1]);
    expect(mine[0].effects.map((e) => e.id)).toEqual([5]);
    // Routine steps abroad do not fill the world list.
    expect(explain(events, [], null, 10).map((x) => x.event.id)).toEqual([5, 3]);
    expect(explain(events, [], null, 1)).toHaveLength(1);
  });

  it('says why a building cannot be ordered', () => {
    expect(buildProblem('civilianFactory', detail({}), 100)).toBeNull();
    expect(buildProblem('civilianFactory', detail({}), 0)).toContain('الخزينة');
    expect(buildProblem('navalDockyard', detail({ isCoastal: false }), 100)).toContain('ساحل');
    expect(buildProblem('civilianFactory', detail({ buildingSlotsUsed: 5 }), 100)).toContain('خانة');
    expect(buildProblem('civilianFactory', detail({ construction: { pricesB: { civilianFactory: 7 } } }), 6)).toContain('7');
  });
});

describe('N1.3: army fuel', () => {
  it('warns under three months and turns red when the fuel is gone', () => {
    const fuel = (over: object) => {
      const base = { stock: 5, capacity: 100, armyPerMonth: 2, divisions: 1, aircraft: 1, ships: 0, monthsLeft: null, outOfFuel: false, textAr: 'يكفي شهرين' };
      return buildAlerts({ detail: detail({ fuel: { ...base, ...over } }), newsInbox: [], stability: 80, collapseDaysLeft: null, crises: [] }).find((a) => a.id === 'fuel');
    };
    expect(fuel({})).toBeUndefined();
    expect(fuel({ monthsLeft: 2 })?.tone).toBe('warn');
    expect(fuel({ monthsLeft: 5 })).toBeUndefined();
    expect(fuel({ outOfFuel: true, monthsLeft: 0 })?.tone).toBe('danger');
  });
});
