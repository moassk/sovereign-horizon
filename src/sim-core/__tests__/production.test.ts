import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getEquipmentCount, weeklyEquipmentProductionTick } from '../equipment';
import { dailyImportTick, deliveryDays, getImportQuote, orderImport } from '../imports';
import { createWorld, hashWorld } from '../index';
import { canProduceLocally, EFFICIENCY_PER_WEEK, NEW_LINE_EFFICIENCY, setLineItem } from '../production';
import { exportWorldState, importWorldState } from '../serialize';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT } from '../types';

const world = () => createWorld(20261224);

describe('P5.11 — factory-based production', () => {
  it('lets a Gulf state import heavy weapons but not make them', () => {
    const w = world();
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const before = getEquipmentCount(w, sau, 'armor');
    weeklyEquipmentProductionTick(w);
    expect(w.equipmentWeeklyProd[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.armor]).toBe(0);
    expect(w.equipmentWeeklyProd[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.infantryGear]).toBeGreaterThan(0);
    expect(setLineItem(w, sau, 0, 'armor').ok).toBe(false);
    expect(canProduceLocally(w, COUNTRY_INDEX_BY_ID['USA'], 'armor')).toBe(true);

    const quote = getImportQuote(w, sau, 'armor', 40);
    const supplierStock = getEquipmentCount(w, quote.supplier, 'armor');
    expect(orderImport(w, sau, 'armor', 40)).toBe(true);
    expect(getEquipmentCount(w, quote.supplier, 'armor')).toBe(supplierStock - 40);
    expect(hashWorld(importWorldState(exportWorldState(w)))).toBe(hashWorld(w));
    for (let i = 0; i < deliveryDays('armor'); i++) dailyImportTick(w);
    expect(getEquipmentCount(w, sau, 'armor')).toBe(before + 40);
  });

  it('refuses a sanctioned buyer', () => {
    const w = world();
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.sanctions[COUNTRY_INDEX_BY_ID['USA'] * w.n + sau] = 1;
    expect(getImportQuote(w, sau, 'armor', 40).ok).toBe(false);
    expect(orderImport(w, sau, 'armor', 40)).toBe(false);
  });

  it('grows efficiency on a steady line and resets it on a switch', () => {
    const w = world();
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const line = () => w.factoryLines[usa][0];
    expect(setLineItem(w, usa, 0, 'armor').ok).toBe(true);
    expect(line().efficiency).toBe(NEW_LINE_EFFICIENCY);
    weeklyEquipmentProductionTick(w);
    weeklyEquipmentProductionTick(w);
    expect(line().efficiency).toBe(NEW_LINE_EFFICIENCY + 2 * EFFICIENCY_PER_WEEK);
    setLineItem(w, usa, 0, 'artillery');
    expect(line().efficiency).toBe(NEW_LINE_EFFICIENCY);
  });
});
