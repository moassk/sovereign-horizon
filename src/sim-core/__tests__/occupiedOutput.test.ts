import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld } from '../index';
import { ensureZoneOccupation, weeklyOccupationTick } from '../occupation';
import { recomputeStrategicResources } from '../strategicResources';
import { getCountryStrategicZones } from '../theater';
import { STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX } from '../types';

describe('5E2.4 — occupied resources need guards', () => {
  it('grows the output of a guarded zone and loses it without guards', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const zone = getCountryStrategicZones(irq)[1];
    w.zoneControl[zone.id] = sau;
    ensureZoneOccupation(w, zone.id);
    const guard = w.divisions[sau][0];
    Object.assign(guard, { zoneId: zone.id, tileId: undefined, targetZoneId: null });
    const state = () => w.zoneOccupation[zone.id];
    const oil = () => {
      recomputeStrategicResources(w);
      return w.resourceNet[sau * STRATEGIC_RESOURCE_COUNT + STRATEGIC_RESOURCE_INDEX.oil];
    };
    const before = oil();
    for (let week = 0; week < 6; week++) weeklyOccupationTick(w);
    // Nothing in the first year (N3.3).
    expect(state().output).toBe(0);
    w.day += 365;
    for (let week = 0; week < 6; week++) weeklyOccupationTick(w);
    expect(state().output).toBeGreaterThan(10);
    expect(oil()).toBeGreaterThan(before);

    const grown = state().output!;
    Object.assign(guard, { zoneId: getCountryStrategicZones(sau)[0].id });
    weeklyOccupationTick(w);
    expect(state().output).toBeLessThan(grown);
  });
});
