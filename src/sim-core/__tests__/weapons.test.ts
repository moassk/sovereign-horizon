import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { assignAirMission, computeCasBattleEffect } from '../air';
import { divisionTerrainPenalties } from '../combat';
import { createWorld } from '../index';
import { getNavalSupremacy } from '../naval';
import { raidedDeliveryShare } from '../strategicResources';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT, type ActiveBattle, type EquipmentType, type WorldState } from '../types';
import { upgradeAntiShip, weaponMultiplier } from '../weapons';
import { getTile, getLandTiles } from '../../data/tiles';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  return { w, sau, irq };
}
const set = (w: WorldState, c: number, type: EquipmentType, v: number) => {
  w.equipmentStockpile[c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[type]] = v;
};

describe('5E2.1 — weapon classes', () => {
  it('anti-tank guns beat armor and attack helicopters support battles', () => {
    const { w, sau, irq } = setup();
    const armored = w.divisions[sau].filter((d) => d.stats.equipmentCost.armor > 0).map((d) => d.id);
    set(w, sau, 'attackHeli', 0);
    set(w, irq, 'antiTank', 0);
    const base = weaponMultiplier(w, sau, irq, armored, true);
    set(w, irq, 'antiTank', 5000);
    expect(weaponMultiplier(w, sau, irq, armored, true)).toBeLessThan(base);
    set(w, sau, 'attackHeli', 500);
    set(w, irq, 'antiTank', 0);
    expect(weaponMultiplier(w, sau, irq, armored, true)).toBeGreaterThan(base);
  });

  it('anti-air guns weaken aircraft', () => {
    const { w, sau, irq } = setup();
    set(w, sau, 'casBombers', 100);
    assignAirMission(w, sau, 'IRQ_baghdad', 'cas', 0, 40);
    set(w, irq, 'antiAir', 0);
    const bare = computeCasBattleEffect(w, sau, irq, 'IRQ_baghdad');
    set(w, irq, 'antiAir', 1000);
    const covered = computeCasBattleEffect(w, sau, irq, 'IRQ_baghdad');
    expect(covered.damageBonus).toBeLessThan(bare.damageBonus);
  });

  it('transport helicopters carry infantry over mountains', () => {
    const { w, sau } = setup();
    const target = getLandTiles().find((t) => t.terrain === 'mountain')!;
    const from = getTile(target.neighbors[0])!;
    const template = w.divisionTemplates[sau].find((t) => t.battalions.filter((b) => b === 'infantry').length > t.battalions.length / 2)!;
    const div = { ...w.divisions[sau][0], templateId: template.id, zoneId: from.zoneId, tileId: from.id };
    const battle = { tileId: target.id, zoneId: target.zoneId, attackerIndex: sau } as ActiveBattle;
    const penalty = () => divisionTerrainPenalties(w, div, battle).find((p) => p.obstacle === 'mountain')!.penaltyPct;
    set(w, sau, 'transportHeli', 0);
    set(w, sau, 'attackHeli', 0);
    const walking = penalty();
    set(w, sau, 'transportHeli', 500);
    expect(walking - penalty()).toBe(10);
  });

  it('multirole fighters fly air missions and can carry anti-ship missiles', () => {
    const { w, sau, irq } = setup();
    set(w, sau, 'fighters', 0);
    set(w, sau, 'multirole', 50);
    expect(assignAirMission(w, sau, 'IRQ_baghdad', 'airSuperiority', 30, 0)?.fighters).toBe(30);
    const zone = w.fleets.find((f) => f.countryIndex === sau && f.warships > 0)!.seaZoneId;
    w.fleets.push({ ...w.fleets[0], id: 999, countryIndex: irq, seaZoneId: zone, warships: 20, mission: 'supremacy' });
    w.relations[sau * w.n + irq] = -80;
    const before = getNavalSupremacy(w, sau, zone);
    w.treasury[sau] = 10;
    expect(upgradeAntiShip(w, sau).ok).toBe(true);
    expect(getNavalSupremacy(w, sau, zone)).toBeGreaterThan(before);
  });

  it('transport planes fly goods past a sea raid', () => {
    const { w, sau, irq } = setup();
    w.convoyRoutes = [{ kind: 'trade', status: 'raided', ownerIndex: sau, partnerIndex: irq, efficiency: 0.4 } as never];
    set(w, sau, 'transportPlanes', 0);
    expect(raidedDeliveryShare(w, sau, irq)).toBeCloseTo(0.4);
    set(w, sau, 'transportPlanes', 100);
    expect(raidedDeliveryShare(w, sau, irq)).toBeCloseTo(0.7);
  });
});
