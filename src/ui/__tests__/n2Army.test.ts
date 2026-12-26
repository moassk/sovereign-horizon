import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { getDivisionIconKind } from '../../map/unitSprites';
import { computeDivisionStats, type FrontPlan } from '../../sim-core';
import { attackProblem } from '../ArmyBar';
import { CommanderCard } from '../army/CommanderCard';
import { missingForTraining, trainableNow } from '../designer/trainingNeeds';
import { divisionState } from '../divisionState';
import { stockLine } from '../stockNeeds';

const plan = (targetIndex: number) => ({ id: 1, targetIndex, generalIds: [2] }) as unknown as FrontPlan;
const stock = (n: number) => ({ infantryGear: n, armor: n, artillery: n, supportGear: n });

describe('N2: army', () => {
  it('says why an attack cannot start', () => {
    expect(attackProblem([], new Set([5]))).toContain('جبهة');
    expect(attackProblem([plan(4)], new Set([5]))).toContain('حرب');
    expect(attackProblem([plan(5)], new Set([5]))).toBeNull();
  });

  it('gives every commander front, attack and cancel orders', () => {
    const none = () => {};
    const html = renderToStaticMarkup(
      createElement(CommanderCard, {
        officer: { id: 1, nameAr: 'المشير أحمد', level: 1, traits: [] } as never,
        marshal: true,
        countryId: 'SAU',
        capacity: '6',
        selected: false,
        status: { divisions: 6, front: '', order: 'تدافع', readiness: 90, supply: 90 },
        orders: { attackProblem: null, attacking: false, hasPlan: true, onFront: none, onAttack: none, onPause: none, onDelete: none },
        onSelect: none,
      }),
    );
    for (const label of ['جبهة', 'هجوم', 'إلغاء']) expect(html).toContain(label);
  });

  it('counts what the divisions lack, the monthly output and the gap', () => {
    const full = computeDivisionStats({ id: 'a', nameAr: '', battalions: ['armor', 'armor'], supportCompanies: [] }, null, 1);
    const division = (strength: number, isMercenary = false) => ({ strength, isMercenary, stats: full }) as never;
    const detail = {
      divisions: [division(50), division(100), division(10, true)],
      equipmentStockpile: { armor: 10 },
      equipmentWeeklyProd: { armor: 2 },
      importContracts: [{ item: 'armor', amount: 5, daysLeft: 3 }],
    } as never;
    const need = full.equipmentCost.armor - Math.round(full.equipmentCost.armor / 2);
    const line = stockLine(detail, 'armor');
    expect(line.need).toBe(need);
    expect(line.missing).toBe(need - 10);
    expect(line.onTheWay).toBe(5);
    expect(line.perMonth).toBeCloseTo(8.7, 1);
    expect(line.monthsToFill).toBe(Math.ceil((need - 15) / line.perMonth));
    const idle = { divisions: [division(1)], equipmentStockpile: {}, equipmentWeeklyProd: {} } as never;
    expect(stockLine(idle, 'armor').monthsToFill).toBeNull();
  });

  it('puts a pocket before a retreat, and a retreat before the usual status', () => {
    const ready = { divisionId: 1, status: 'ready', daysToFull: 0 } as never;
    const fighting = { divisionId: 1, status: 'fighting', daysToFull: 9 } as never;
    const unit = (over: object) => ({ targetZoneId: null, ...over }) as never;
    expect(divisionState(unit({ encircledDays: 3, retreatedDay: 99 }), ready, 100).text).toContain('محاصرة');
    expect(divisionState(unit({ retreatedDay: 90 }), ready, 100).text).toContain('منسحبة');
    expect(divisionState(unit({ retreatedDay: 80 }), ready, 100).text).toBe('جاهزة');
    expect(divisionState(unit({ retreatedDay: 90 }), fighting, 100).text).toContain('اشتباك');
  });

  it('names what training still lacks', () => {
    const stats = computeDivisionStats({ id: 'a', nameAr: '', battalions: ['armor'], supportCompanies: [] }, null, 1);
    const rich = { manpowerPool: 1e6, equipmentStockpile: stock(1e5) } as never;
    expect(missingForTraining(stats, rich)).toBeNull();
    expect(trainableNow(stats, rich)).toBeGreaterThan(10);
    const poor = { manpowerPool: 0, equipmentStockpile: stock(0) } as never;
    expect(missingForTraining(stats, poor)).toContain('جندي');
    expect(trainableNow(stats, poor)).toBe(0);
  });

  it('draws an infantry division with one gun battalion as infantry', () => {
    const t = (battalions: ('infantry' | 'artillery')[]) => ({ id: 'a', nameAr: '', battalions, supportCompanies: [] });
    expect(getDivisionIconKind(t(['infantry', 'infantry', 'infantry', 'artillery']))).toBe('infantry');
    expect(getDivisionIconKind(t(['artillery', 'artillery', 'infantry']))).toBe('artillery');
  });
});
