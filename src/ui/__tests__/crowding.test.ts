import { describe, expect, it } from 'vitest';
import type { CountryDetailView, DivisionUnit } from '../../sim-core';
import { buildAlerts } from '../alerts/buildAlerts';
import { zoneCrowds } from '../crowding';

const detail = (divisions: number) =>
  ({
    zoneCrowding: { SAU_jazan: { divisions, capacity: 8 }, SAU_riyadh: { divisions: 1, capacity: 20 } },
    divisions: [],
    buildQueue: [],
    buildingSlotsUsed: 1,
    buildingSlotsMax: 5,
    supplyThroughput: 1,
    equipmentStockpile: {},
    equipmentWeeklyProd: {},
  }) as unknown as CountryDetailView;

describe('how full a zone is', () => {
  it('is crowded only above what the zone can feed', () => {
    expect(zoneCrowds(detail(8)).some((z) => z.crowded)).toBe(false);
    expect(zoneCrowds(detail(9)).filter((z) => z.crowded).map((z) => z.zoneId)).toEqual(['SAU_jazan']);
  });
  it('lists each zone of the selected divisions once', () => {
    const picked = [{ zoneId: 'SAU_riyadh' }, { zoneId: 'SAU_riyadh' }] as DivisionUnit[];
    expect(zoneCrowds(detail(9), picked).map((z) => z.zoneId)).toEqual(['SAU_riyadh']);
  });
  it('raises one alert that names the zone', () => {
    const run = (n: number) =>
      buildAlerts({ detail: detail(n), newsInbox: [], stability: 80, collapseDaysLeft: null, crises: [] }).find((a) => a.id === 'crowded');
    expect(run(8)).toBeUndefined();
    expect(run(9)?.text).toContain('جازان');
  });
});
