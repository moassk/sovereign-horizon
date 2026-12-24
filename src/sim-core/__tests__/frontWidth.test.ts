import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { attackerWidth, dailyTheaterAndCombatTick, DEFENDER_WIDTH } from '../combat';
import { getTile } from '../../data/tiles';
import { createWorld, getCountryStrategicZones, startWar } from '../index';
import type { ActiveBattle, DivisionUnit } from '../types';

/** `count` SAU divisions attack `count` IRQ divisions in one zone. */
function setup(count: number) {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);
  const zone = getCountryStrategicZones(irq)[0];
  const side = (c: number, base: number, patch: Partial<DivisionUnit>) =>
    Array.from({ length: count }, (_, i) => ({ ...w.divisions[c][0], id: base + i, strength: 100, ...patch }));
  const attackers = side(sau, 9000, { zoneId: zone.landNeighbors[0], targetZoneId: zone.id, moveProgress: 100 });
  const defenders = side(irq, 9100, { zoneId: zone.id, targetZoneId: null });
  w.divisions[sau] = attackers;
  w.divisions[irq] = defenders;
  const battle: ActiveBattle = {
    id: 1,
    zoneId: zone.id,
    lng: zone.lng,
    lat: zone.lat,
    attackerIndex: sau,
    defenderIndex: irq,
    attackerDivisionIds: attackers.map((d) => d.id),
    defenderDivisionIds: defenders.map((d) => d.id),
    progress: 50,
    isAmphibious: false,
    isAirdrop: false,
    startedDay: w.day,
    attackerCasualties: 0,
    defenderCasualties: 0,
  };
  w.activeBattles = [battle];
  return { w, zone, attackers, defenders, battle };
}

const engaged = (divs: DivisionUnit[], before: number[]) => divs.filter((d, i) => d.organization < before[i]).length;

describe('COMB.2 — frontline width', () => {
  it('lets only four of ten divisions fight on each side', () => {
    const { w, attackers, defenders } = setup(10);
    const att = attackers.map((d) => d.organization);
    const def = defenders.map((d) => d.organization);
    dailyTheaterAndCombatTick(w);
    expect(engaged(attackers, att)).toBe(4);
    expect(engaged(defenders, def)).toBe(DEFENDER_WIDTH);
    expect(defenders.slice(4).every((d) => d.strength === 100)).toBe(true);
  });

  it('lets two more attackers in from a second direction', () => {
    const { w, zone, attackers, battle } = setup(10);
    expect(attackerWidth(w, battle)).toBe(4);
    const tiles = getTile(zone.id)!.neighbors;
    attackers.forEach((d, i) => {
      d.tileId = tiles[i < 5 ? 0 : 1];
      d.zoneId = getTile(d.tileId)!.zoneId;
    });
    expect(attackerWidth(w, battle)).toBe(6);
    const att = attackers.map((d) => d.organization);
    dailyTheaterAndCombatTick(w);
    expect(engaged(attackers, att)).toBe(6);
  });

  it('brings in a reserve when a division drops out', () => {
    const { w, defenders } = setup(6);
    defenders[0].organization = 0;
    const def = defenders.map((d) => d.organization);
    dailyTheaterAndCombatTick(w);
    expect(defenders[4].organization).toBeLessThan(def[4]);
    expect(defenders[5].organization).toBe(def[5]);
  });
});
