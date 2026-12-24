import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { divisionsInBox } from '../../map/boxSelect';
import { railRedeploy, RAIL_OIL_COST } from '../divisions';
import { createWorld, getStrategicZoneById, hashWorld, stepDay } from '../index';
import { getCountryStrategicZones } from '../theater';
import { exportWorldState, importWorldState } from '../serialize';
import { STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX } from '../types';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  w.player = sau;
  const oil = sau * STRATEGIC_RESOURCE_COUNT + STRATEGIC_RESOURCE_INDEX.oil;
  w.resourceStockpile[oil] = 100;
  const div = w.divisions[sau][0];
  const far = getCountryStrategicZones(sau).find((z) => z.id !== div.zoneId && !z.landNeighbors.includes(div.zoneId))!;
  return { w, sau, oil, div, far };
}

describe('4D.2 — railway redeployment', () => {
  it('moves far faster than marching, for oil and organization', () => {
    const { w, sau, oil, div, far } = setup();
    const before = div.organization;
    expect(railRedeploy(w, sau, div.id, far.id).ok).toBe(true);
    expect(w.resourceStockpile[oil]).toBe(100 - RAIL_OIL_COST);
    expect(div.organization).toBeLessThan(before);
    const restored = importWorldState(exportWorldState(w));
    expect(hashWorld(restored)).toBe(hashWorld(w));
    let days = 0;
    while (div.targetZoneId && days++ < 60) stepDay(w);
    expect(div.zoneId).toBe(far.id);
    expect(div.byRail).toBeUndefined();
    expect(days).toBeLessThan(10);
  });

  it('needs a connected friendly line and fuel', () => {
    const { w, sau, oil, div, far } = setup();
    expect(railRedeploy(w, sau, div.id, 'USA_capital').code).toBe('NO_RAIL_LINE');
    w.resourceStockpile[oil] = 0;
    expect(railRedeploy(w, sau, div.id, far.id).code).toBe('NO_FUEL');
  });

  it('selects five divisions with a box', () => {
    const { w, sau } = setup();
    const divisions = w.divisions[sau].slice(0, 5);
    while (divisions.length < 5) divisions.push({ ...divisions[0], id: 9000 + divisions.length });
    const project = (lng: number, lat: number) => ({ x: lng, y: lat });
    expect(divisionsInBox(divisions, { left: -180, top: -90, width: 360, height: 180 }, project)).toHaveLength(5);
    const zone = getStrategicZoneById(divisions[0].zoneId)!;
    expect(divisionsInBox(divisions, { left: zone.lng + 1, top: zone.lat + 1, width: 0, height: 0 }, project)).toHaveLength(0);
  });
});
