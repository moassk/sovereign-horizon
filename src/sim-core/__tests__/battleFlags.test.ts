import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick } from '../combat';
import { createWorld, getCountryStrategicZones, startWar } from '../index';

/** One SAU attacker next to one IRQ defender, at war, with no other divisions on either side. */
function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);

  const irqZoneIds = new Set(getCountryStrategicZones(irq).map((z) => z.id));
  const from = getCountryStrategicZones(sau).find((z) => z.landNeighbors.some((id) => irqZoneIds.has(id)))!;
  const targetZoneId = from.landNeighbors.find((id) => irqZoneIds.has(id))!;

  const attacker = w.divisions[sau][0];
  const defender = w.divisions[irq][0];
  w.divisions[sau] = [attacker];
  w.divisions[irq] = [defender];
  Object.assign(attacker, { zoneId: from.id, targetZoneId, moveProgress: 99, moveSeaZoneId: null });
  Object.assign(defender, { zoneId: targetZoneId, targetZoneId: null, moveProgress: 0, moveSeaZoneId: null });
  return { w, attacker, defender };
}

describe('FIX — defender recovery and airdrop flag in ground battles', () => {
  it('gives a defender no stationary organization recovery during a battle', () => {
    const { w, attacker, defender } = setup();
    dailyTheaterAndCombatTick(w);
    expect(w.activeBattles).toHaveLength(1);

    defender.organization = defender.stats.organization - 20;
    const defenderBefore = defender.organization;
    const attackerBefore = attacker.organization;
    dailyTheaterAndCombatTick(w);

    // Both organization losses of one battle day add up to 9, so any recovery would show here.
    const attackerLoss = attackerBefore - attacker.organization;
    const defenderLoss = defenderBefore - defender.organization;
    expect(attackerLoss + defenderLoss).toBeCloseTo(9, 0);
  });

  it('does not flag an ordinary land attack as an airdrop on day 2', () => {
    const { w } = setup();
    dailyTheaterAndCombatTick(w);
    expect(w.activeBattles[0].isAirdrop).toBe(false);
    dailyTheaterAndCombatTick(w);
    expect(w.activeBattles[0].isAirdrop).toBe(false);
  });

  it('keeps the airdrop flag on a real airdrop', () => {
    const { w, attacker } = setup();
    attacker.moveProgress = 100; // the state the airdrop order leaves behind
    dailyTheaterAndCombatTick(w);
    expect(w.activeBattles[0].isAirdrop).toBe(true);
    dailyTheaterAndCombatTick(w);
    expect(w.activeBattles[0].isAirdrop).toBe(true);
  });
});
