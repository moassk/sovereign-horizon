import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { marchEtaDays } from '../combat';
import { createDiffTracker, createWorld, moveDivision, stepDay } from '../index';
import { getCountryStrategicZones } from '../theater';

describe('CTRL.1 — march to a distant zone', () => {
  it('walks there along a path on one order, arriving when it said it would', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;
    const div = w.divisions[sau][0];
    const far = getCountryStrategicZones(sau).find((z) => z.id !== div.zoneId && !z.landNeighbors.includes(div.zoneId))!;
    expect(moveDivision(w, sau, div.id, far.id).ok).toBe(true);
    const eta = marchEtaDays(w, div)!;
    expect(eta).toBeGreaterThan(0);
    expect(createDiffTracker().snapshot(w).playerDetail!.marchEta![div.id]).toBe(eta);
    let days = 0;
    while (div.targetZoneId && days < 200) {
      stepDay(w);
      days++;
    }
    expect(div.zoneId).toBe(far.id);
    expect(Math.abs(days - eta)).toBeLessThanOrEqual(1);
  });

  it('still refuses a place with no road to it', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    expect(moveDivision(w, sau, w.divisions[sau][0].id, 'IRN_tehran').ok).toBe(false);
  });
});
