import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { startWar } from '../actions';
import { dailyTheaterAndCombatTick, SHATTERED_STRENGTH } from '../combat';
import { CAPTURED_GEAR_SHARE, dailyDivisionLifecycleTick, orgRecoveryPerDay, surrenderDivision } from '../divisions';
import { EQUIPMENT_TYPES } from '../types';
import { getEquipmentCount } from '../equipment';
import { createWorld, enqueueCommand, flushCommands } from '../index';
import { buildWarReport } from '../warReport';
import type { WorldState } from '../types';

const [SAU, YEM] = [COUNTRY_INDEX_BY_ID['SAU'], COUNTRY_INDEX_BY_ID['YEM']];

/** One Saudi division against one far weaker Yemeni division next to it. */
function battle() {
  const w = createWorld(20261225);
  w.player = SAU;
  const war = startWar(w, SAU, YEM, [], 0.8, true)!;
  const [att, def] = [w.divisions[SAU][0], w.divisions[YEM][0]];
  w.divisions[SAU] = [att];
  w.divisions[YEM] = [def];
  Object.assign(att, { zoneId: 'SAU_asir', tileId: undefined, targetZoneId: null, strength: 100, organization: att.stats.organization });
  return { w, war, att, def };
}

const quiet = (w: WorldState, days: number) => {
  for (let i = 0; i < days; i++) {
    dailyTheaterAndCombatTick(w);
    dailyDivisionLifecycleTick(w);
    w.day++;
  }
};

describe('E4 — retreat, recovery and encirclement', () => {
  it('recovers organization in days, faster dug in than on the march', () => {
    expect(orgRecoveryPerDay({ targetZoneId: null, entrenchDays: 15 })).toBeGreaterThan(orgRecoveryPerDay({ targetZoneId: null, entrenchDays: 0 }));
    expect(orgRecoveryPerDay({ targetZoneId: 'x' })).toBeLessThan(orgRecoveryPerDay({ targetZoneId: null }));
    const { w, def } = battle();
    def.organization = 0;
    def.strength = 100;
    quiet(w, 40);
    expect(def.organization).toBeGreaterThan(def.stats.organization * 0.75);
  });

  it('refills strength only from real men and equipment', () => {
    const { w, att } = battle();
    att.strength = 60;
    w.manpowerPool[SAU] = 100_000;
    const stock = () => EQUIPMENT_TYPES.reduce((sum, t) => sum + getEquipmentCount(w, SAU, t), 0);
    const before = stock();
    quiet(w, 10);
    expect(att.strength).toBeGreaterThan(60);
    expect(stock()).toBeLessThan(before);

    att.strength = 60;
    w.equipmentStockpile.fill(0);
    quiet(w, 10);
    expect(att.strength).toBeLessThan(61);
  });

  it('lets a beaten division fall back as a shell, never die in an open battle', () => {
    const { w, def } = battle();
    def.strength = 6;
    w.equipmentStockpile.fill(0);
    enqueueCommand(w, { type: 'moveDivision', country: SAU, divisionId: w.divisions[SAU][0].id, targetZoneId: def.zoneId, targetTileId: def.tileId });
    flushCommands(w);
    quiet(w, 60);
    expect(w.divisions[YEM]).toContain(def);
    expect(def.strength).toBeGreaterThanOrEqual(SHATTERED_STRENGTH);
  });

  it('gives the winner part of the equipment of a division that surrenders, and books it', () => {
    const { w, war, def } = battle();
    def.strength = 100;
    const before = getEquipmentCount(w, SAU, 'infantryGear');
    surrenderDivision(w, YEM, def.id, SAU);
    const taken = Math.floor(def.stats.equipmentCost.infantryGear * CAPTURED_GEAR_SHARE);
    expect(getEquipmentCount(w, SAU, 'infantryGear')).toBe(before + taken);
    expect(war.casualties![YEM].divisions).toBe(1);
    const report = buildWarReport(w, war);
    expect(report.sides[0].losses.equipmentCaptured[1]).toBeGreaterThan(0);
    expect(report.sides[1].losses.divisionsDestroyed[1]).toBeGreaterThan(0);
  });
});
