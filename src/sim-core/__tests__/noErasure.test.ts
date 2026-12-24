import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { DORMANT_REVIVAL_DAYS, weeklyOccupationTick } from '../occupation';
import {
  createWorld,
  exportWorldState,
  getCountryStrategicZones,
  getZoneOwner,
  hashWorld,
  importWorldState,
} from '../index';

/** IRQ entirely held by IRN, with `garrison` IRN divisions in every zone. */
function occupied(garrison: number) {
  const w = createWorld(20261224);
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  const irn = COUNTRY_INDEX_BY_ID['IRN'];
  const zones = getCountryStrategicZones(irq);
  for (const z of zones) w.zoneControl[z.id] = irn;
  const template = w.divisions[irn][0];
  w.divisions[irn] = zones.flatMap((z, i) =>
    Array.from({ length: garrison }, (_, k) => ({ ...template, id: 10_000 + i * 10 + k, zoneId: z.id })),
  );
  return { w, irq, irn, zones };
}

function weeks(w: ReturnType<typeof createWorld>, count: number) {
  for (let i = 0; i < count; i++) {
    weeklyOccupationTick(w);
    w.day += 7;
  }
}

describe('P2.7 — no permanent erasure', () => {
  it('lets a nation held 10 years regain independence', () => {
    const { w, irq, zones } = occupied(0);
    weeks(w, Math.floor(DORMANT_REVIVAL_DAYS / 7) - 1);
    expect(getZoneOwner(w, zones[0].id)).not.toBe(irq); // not before five years
    weeks(w, 52 * 5);
    expect(zones.every((z) => getZoneOwner(w, z.id) === irq)).toBe(true);
  });

  it('can be held by a sufficient garrison', () => {
    const { w, irn, zones } = occupied(4);
    weeks(w, 52 * 10);
    expect(zones.every((z) => getZoneOwner(w, z.id) === irn)).toBe(true);
  });

  it('remembers when the occupation began through save and load', () => {
    const { w, zones } = occupied(0);
    weeks(w, 3);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.zoneOccupation[zones[0].id].heldSinceDay).toBe(w.zoneOccupation[zones[0].id].heldSinceDay);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
