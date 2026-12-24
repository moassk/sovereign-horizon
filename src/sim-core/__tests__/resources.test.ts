import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getBuildingCount } from '../construction';
import { createWorld, hashWorld } from '../index';
import { createPledge, monthlyPledgeTick, PLEDGE_AMOUNT, PLEDGE_MONTHS } from '../pledges';
import { exportWorldState, importWorldState } from '../serialize';
import { getResourcePrice, recomputeStrategicResources } from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX } from '../types';

const oil = STRATEGIC_RESOURCE_INDEX.oil;

describe('5E2.2 — resource sources and needs', () => {
  it('charges more for a resource when it is scarce', () => {
    const w = createWorld(20261224);
    const before = getResourcePrice(w, 'oil');
    for (let c = 0; c < w.n; c++) w.resourceProd[c * STRATEGIC_RESOURCE_COUNT + oil] *= 0.6;
    expect(getResourcePrice(w, 'oil')).toBeGreaterThan(before);
  });

  it('lets a factory be pledged: own output falls and the resource arrives, until the contract ends', () => {
    const w = createWorld(20261224);
    const jpn = COUNTRY_INDEX_BY_ID['JPN'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    recomputeStrategicResources(w);
    const factories = getBuildingCount(w, jpn, 'civilianFactory');
    const net = w.resourceNet[jpn * STRATEGIC_RESOURCE_COUNT + oil];
    expect(createPledge(w, jpn, usa, 'oil', 'civilianFactory').ok).toBe(true);
    recomputeStrategicResources(w);
    expect(getBuildingCount(w, jpn, 'civilianFactory')).toBe(factories - 1);
    expect(w.resourceNet[jpn * STRATEGIC_RESOURCE_COUNT + oil]).toBeGreaterThanOrEqual(net + PLEDGE_AMOUNT);
    expect(hashWorld(importWorldState(exportWorldState(w)))).toBe(hashWorld(w));
    for (let m = 0; m < PLEDGE_MONTHS; m++) monthlyPledgeTick(w);
    expect(getBuildingCount(w, jpn, 'civilianFactory')).toBe(factories);
  });

  it('never leaves an oil exporter short of oil in peacetime', () => {
    const w = createWorld(20261224);
    recomputeStrategicResources(w);
    for (const id of ['SAU', 'RUS', 'ARE', 'KWT']) {
      const c = COUNTRY_INDEX_BY_ID[id]!;
      expect([id, w.resourceDeficit[c * STRATEGIC_RESOURCE_COUNT + oil]]).toEqual([id, 0]);
    }
  });
});
