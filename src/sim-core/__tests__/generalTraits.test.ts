import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getGeneralPortraitSrc } from '../../map/unitSprites';
import { dailyTheaterAndCombatTick } from '../combat';
import { createWorld, getCountryStrategicZones, startWar } from '../index';
import type { GeneralTraitId } from '../types';

/** One day of a supply-starved SAU attack on IRQ under a general with the given traits. */
function battleDay(traits: GeneralTraitId[]) {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);
  w.fieldMarshals[sau].traits = [];
  const general = w.generals[sau][0];
  general.traits = traits;
  const zone = getCountryStrategicZones(irq)[0];
  const attacker = { ...w.divisions[sau][0], generalId: general.id, zoneId: zone.landNeighbors[0] };
  Object.assign(attacker, { targetZoneId: zone.id, moveProgress: 99 });
  const defender = { ...w.divisions[irq][0], zoneId: zone.id, targetZoneId: null };
  w.divisions[sau] = [attacker];
  w.divisions[irq] = [defender];
  dailyTheaterAndCombatTick(w);
  return { progress: w.activeBattles[0].progress, organization: defender.organization };
}

describe('P3.10 — general traits', () => {
  it('changes the result of the same battle', () => {
    const plain = battleDay([]);
    for (const trait of ['armorExpert', 'desertFox'] as const) {
      expect(battleDay([trait]).organization).toBeLessThan(plain.organization);
    }
  });

  it('gets a division there sooner', () => {
    const arrival = (traits: GeneralTraitId[]) => {
      const w = createWorld(20261224);
      const sau = COUNTRY_INDEX_BY_ID['SAU'];
      w.fieldMarshals[sau].traits = [];
      const general = w.generals[sau][0];
      general.traits = traits;
      const div = w.divisions[sau].find((d) => d.generalId === general.id)!;
      const next = getCountryStrategicZones(sau).find((z) => z.id === div.zoneId)!.landNeighbors[0];
      Object.assign(div, { targetZoneId: next, moveProgress: 0 });
      dailyTheaterAndCombatTick(w);
      return div.moveProgress;
    };
    expect(arrival(['desertFox'])).toBeGreaterThan(arrival([]));
  });

  it('shows a portrait that matches the trait', () => {
    expect(getGeneralPortraitSrc(false, 1, ['logisticsWizard'])).toContain('gen_logistics');
    expect(getGeneralPortraitSrc(false, 0, ['armorExpert'])).toContain('gen_armor');
    expect(getGeneralPortraitSrc(false, 0, ['desertFox'])).toContain('gen_desert');
  });
});
