import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  MERCENARY_GRACE_DAYS,
  MERCENARY_POOL,
  SAVE_VERSION,
  computeMercenaryMonthlyUpkeepB,
  createWorld,
  exportWorldState,
  getActiveMercenaryContracts,
  hashWorld,
  hireMercenaryContract,
  importWorldState,
  runDays,
} from '../index';

describe('P1.11 — Mercenaries 30-day grace period & GDP-scaled cash upkeep', () => {
  it('does not disband mercenaries the next day when hiring drains treasury to zero, and enforces the 30-day grace period', () => {
    const w = createWorld(20261101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    // Exact upfront cost: treasury hits 0 immediately on hire
    const upfront = MERCENARY_POOL.armoredAssaultWing.upfrontCostB;
    w.treasury[sau] = upfront;

    const contract = hireMercenaryContract(w, sau, 'armoredAssaultWing');
    expect(contract).not.toBeNull();
    expect(w.treasury[sau]).toBe(0);
    expect(contract!.unpaidDays).toBe(0);

    // Day 0 (hiring day) + Day 1 (next day): must NOT disband!
    runDays(w, 1);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(1);
    w.treasury[sau] = 0;
    runDays(w, 1);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(1);
    expect(contract!.unpaidDays).toBe(1);

    // Stay at zero treasury through day 29 of grace (28 more days -> unpaidDays = 29): still active
    for (let i = 0; i < MERCENARY_GRACE_DAYS - 2; i++) {
      w.treasury[sau] = 0;
      runDays(w, 1);
    }
    expect(contract!.unpaidDays).toBe(MERCENARY_GRACE_DAYS - 1);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(1);

    // 30th unpaid day -> disbands cleanly
    w.treasury[sau] = 0;
    runDays(w, 1);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(0);
    expect(w.divisions[sau].some((d) => d.id === contract!.divisionId)).toBe(false);
    expect(w.stats.mercenariesDisbanded).toBe(1);
  });

  it('resets the grace counter when treasury recovers before 30 days', () => {
    const w = createWorld(20261102);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;
    w.treasury[sau] = MERCENARY_POOL.mountainRangers.upfrontCostB;

    const contract = hireMercenaryContract(w, sau, 'mountainRangers');
    expect(contract).not.toBeNull();

    // Spend 15 days at zero treasury
    for (let i = 0; i <= 15; i++) {
      w.treasury[sau] = 0;
      runDays(w, 1);
    }
    expect(contract!.unpaidDays).toBe(15);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(1);

    // Treasury recovers -> grace counter resets to 0 and contract remains active
    w.treasury[sau] = 25;
    runDays(w, 1);
    expect(contract!.unpaidDays).toBe(0);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(1);
  });

  it('scales monthly cash upkeep to GDP and preserves unpaidDays across SAVE_VERSION=13 save/load', () => {
    const w = createWorld(20261103);
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    w.player = sau;

    const irqUpkeep = computeMercenaryMonthlyUpkeepB(w.gdpBillions[irq], 'armoredAssaultWing');
    const sauUpkeep = computeMercenaryMonthlyUpkeepB(w.gdpBillions[sau], 'armoredAssaultWing');
    const usaUpkeep = computeMercenaryMonthlyUpkeepB(w.gdpBillions[usa], 'armoredAssaultWing');

    expect(irqUpkeep).toBeGreaterThan(0);
    expect(irqUpkeep).toBeLessThan(sauUpkeep);
    expect(sauUpkeep).toBeLessThan(usaUpkeep);

    // Hiring deducts upfront cash and records GDP-scaled monthly upkeep
    w.treasury[sau] = MERCENARY_POOL.armoredAssaultWing.upfrontCostB;
    const contract = hireMercenaryContract(w, sau, 'armoredAssaultWing')!;
    expect(contract.monthlyUpkeepB).toBe(sauUpkeep);

    // Accumulate 10 unpaid days, then test Save/Load parity + v12 backward compatibility
    for (let i = 0; i <= 10; i++) {
      w.treasury[sau] = 0;
      runDays(w, 1);
    }
    expect(contract.unpaidDays).toBe(10);

    const saved = exportWorldState(w);
    expect(saved.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBe(21);

    const restored = importWorldState(JSON.parse(JSON.stringify(saved)));
    expect(restored.mercenaryContracts[0].unpaidDays).toBe(10);
    expect(hashWorld(restored)).toBe(hashWorld(w));

    // Legacy v13 save with removed legacy fields (forces/activeCommander) loads cleanly
    const legacyV13 = JSON.parse(JSON.stringify(saved));
    legacyV13.version = 13;
    legacyV13.forces = [1, 2, 3, 4, 5, 6];
    legacyV13.activeCommander = ['legacy_cmd'];
    const migratedV13 = importWorldState(legacyV13);
    expect(migratedV13.mercenaryContracts[0].unpaidDays).toBe(10);

    // Legacy v12 save without unpaidDays loads cleanly
    const legacyV12 = JSON.parse(JSON.stringify(saved));
    legacyV12.version = 12;
    delete legacyV12.mercenaryContracts[0].unpaidDays;
    const migrated = importWorldState(legacyV12);
    expect(migrated.mercenaryContracts[0].unpaidDays).toBe(0);

    // Unsupported version throws clear Arabic legacy-save message
    const badVersion = JSON.parse(JSON.stringify(saved));
    badVersion.version = 1;
    expect(() => importWorldState(badVersion)).toThrow(/ملف الحفظ/);

    // 5-year straight-through equivalence after save/load
    runDays(w, 365 * 5);
    runDays(restored, 365 * 5);
    expect(hashWorld(restored)).toBe(hashWorld(w));
  });
});
