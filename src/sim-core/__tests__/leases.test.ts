import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getBuildingCount } from '../construction';
import { createWorld, hashWorld, startWar } from '../index';
import { buyLicense, LEASE_MONTHS, monthlyLeaseTick, rentCapacity } from '../leases';
import { canProduceLocally, setLineItem } from '../production';
import { exportWorldState, importWorldState } from '../serialize';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const usa = COUNTRY_INDEX_BY_ID['USA'];
  w.treasury[sau] = 100;
  w.relations[sau * w.n + usa] = w.relations[usa * w.n + sau] = 60;
  return { w, sau, usa };
}

describe('5E2.3 — renting and licences', () => {
  it('adds a rented factory until the contract ends', () => {
    const { w, sau, usa } = setup();
    const own = getBuildingCount(w, sau, 'militaryFactory');
    expect(rentCapacity(w, sau, usa, 'militaryFactory').ok).toBe(true);
    expect(getBuildingCount(w, sau, 'militaryFactory')).toBe(own + 1);
    expect(hashWorld(importWorldState(exportWorldState(w)))).toBe(hashWorld(w));
    for (let m = 0; m < LEASE_MONTHS; m++) monthlyLeaseTick(w);
    expect(getBuildingCount(w, sau, 'militaryFactory')).toBe(own);
  });

  it('ends the lease when a war starts', () => {
    const { w, sau, usa } = setup();
    const own = getBuildingCount(w, sau, 'militaryFactory');
    rentCapacity(w, sau, usa, 'militaryFactory');
    startWar(w, usa, sau, [], 0.8);
    monthlyLeaseTick(w);
    expect(getBuildingCount(w, sau, 'militaryFactory')).toBe(own);
    expect(rentCapacity(w, sau, usa, 'militaryFactory').ok).toBe(false);
  });

  it('lets a Gulf state build a licensed weapon, only from a friendly seller', () => {
    const { w, sau, usa } = setup();
    expect(canProduceLocally(w, sau, 'armor')).toBe(false);
    w.relations[sau * w.n + usa] = 0;
    expect(buyLicense(w, sau, usa, 'armor').ok).toBe(false);
    w.relations[sau * w.n + usa] = 60;
    expect(buyLicense(w, sau, usa, 'armor').ok).toBe(true);
    expect(setLineItem(w, sau, 0, 'armor').ok).toBe(true);
  });
});
