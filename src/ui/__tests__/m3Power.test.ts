import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { buildAlerts } from '../alerts/buildAlerts';
import { bestOf } from '../panels/PlantCards';
import { moveInOrder, PowerPanel } from '../panels/PowerPanel';

const power = (over: object = {}) =>
  ({
    production: 120,
    consumption: 90,
    surplus: 30,
    level: 'enough',
    shortDays: 0,
    graceDaysLeft: null,
    textAr: 'الكهرباء كافية.',
    users: [{ type: 'radar', count: 2, each: 1, total: 2, workingPct: 100 }],
    priority: ['civilianFactory', 'radar'],
    ...over,
  }) as never;

describe('M3: electricity', () => {
  it('marks the plant that wins a row, and nobody on a tie', () => {
    const plants = [{ kind: 'gas', output: 11, priceB: 1 }, { kind: 'wind', output: 6, priceB: 1 }] as never;
    expect(bestOf(plants, (p) => p.output, false)).toBe('gas');
    expect(bestOf(plants, (p) => p.output, true)).toBe('wind');
    expect(bestOf(plants, (p) => p.priceB, true)).toBeNull();
  });

  it('moves one building in the order and keeps every other', () => {
    expect(moveInOrder(['a', 'b', 'c', 'd'], 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveInOrder(['a', 'b', 'c', 'd'], 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveInOrder(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
  });

  it('shows production, use and surplus, or the shortage with the days left', () => {
    const text = (p: never) => renderToStaticMarkup(createElement(PowerPanel, { power: p })).replace(/<[^>]+>|[\u2066-\u2069]/g, '');
    expect(text(power())).toMatch(/تنتج 120، تستهلك 90/);
    expect(text(power())).toContain('الفائض 30');
    const short = text(power({ consumption: 130, surplus: -10, graceDaysLeft: 12 }));
    expect(short).toContain('العجز 10');
    expect(short).toContain('باقٍ 12 يومًا');
  });

  it('raises an alert with the days of grace', () => {
    const alert = (graceDaysLeft: number | null) =>
      buildAlerts({
        detail: { power: power({ graceDaysLeft }), divisions: [], buildQueue: [1], supplyThroughput: 1, equipmentStockpile: {}, equipmentWeeklyProd: {} } as never,
        newsInbox: [],
        stability: 80,
        collapseDaysLeft: null,
        crises: [],
      }).find((a) => a.id === 'power');
    expect(alert(null)).toBeUndefined();
    expect(alert(12)).toMatchObject({ count: 12, tone: 'danger' });
    expect(alert(0)?.text).toContain('أبطأ');
  });
});
