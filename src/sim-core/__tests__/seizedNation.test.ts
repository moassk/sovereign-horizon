import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { tier1Decide } from '../ai/tier1';
import { decideSeizedNations, ensureZoneOccupation } from '../occupation';
import { createWorld, getCountryStrategicZones, getZoneOwner, startWar } from '../index';

/** KWT fully held by IRQ, then taken by `captor` while at war with IRQ. */
function seizure(captorId: string, likesKuwait: boolean) {
  const w = createWorld(20261224);
  const kwt = COUNTRY_INDEX_BY_ID['KWT'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  const captor = COUNTRY_INDEX_BY_ID[captorId];
  w.relations[captor * w.n + kwt] = likesKuwait ? 60 : -80;
  const zones = getCountryStrategicZones(kwt);
  for (const z of zones) {
    w.zoneControl[z.id] = irq;
    ensureZoneOccupation(w, z.id);
  }
  startWar(w, captor, irq, [], 0.8);
  for (const z of zones) {
    w.zoneControl[z.id] = captor;
    ensureZoneOccupation(w, z.id);
  }
  return { w, kwt, irq, captor, zones };
}

describe('P2.8 — a third power takes an occupied nation', () => {
  it('liberates it as a puppet when relations favour the nation (on the AI monthly tick)', () => {
    const { w, kwt, captor, zones } = seizure('USA', true);
    tier1Decide(w, captor);
    expect(zones.every((z) => getZoneOwner(w, z.id) === kwt)).toBe(true);
    expect(w.puppets.some((p) => p.active && p.puppetIndex === kwt && p.overlordIndex === captor)).toBe(true);
  });

  it('negotiates otherwise: a neighbour shares, a distant power returns the zones', () => {
    const near = seizure('SAU', false);
    expect(decideSeizedNations(near.w, near.captor)).toEqual([{ nation: near.kwt, outcome: 'share' }]);
    expect(getZoneOwner(near.w, near.zones[0].id)).toBe(near.captor);

    const far = seizure('USA', false);
    expect(decideSeizedNations(far.w, far.captor)).toEqual([{ nation: far.kwt, outcome: 'return' }]);
    expect(getZoneOwner(far.w, far.zones[0].id)).toBe(far.irq);
    expect(decideSeizedNations(far.w, far.captor)).toEqual([]);
  });
});
