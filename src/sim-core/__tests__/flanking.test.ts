import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { computeFlankingBonus, dailyTheaterAndCombatTick } from '../combat';
import { dailyDivisionLifecycleTick } from '../divisions';
import { getTile, getZoneTiles } from '../../data/tiles';
import { createWorld, getCountryStrategicZones, startWar } from '../index';
import { getStrategicZoneById } from '../theater';
import type { ActiveBattle, DivisionUnit } from '../types';

/** SAU attacks one IRQ division in the IRQ zone with the most land neighbours. */
function front() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);
  const zone = getCountryStrategicZones(irq)
    .slice(1)
    .filter((z) => !z.hasPort)
    .sort((a, b) => b.landNeighbors.length - a.landNeighbors.length)[0];
  const template = w.divisions[sau][0];
  const attackers: DivisionUnit[] = [0, 1, 2, 3].map((i) => ({
    ...template,
    id: 9000 + i,
    zoneId: zone.landNeighbors[0],
    targetZoneId: zone.id,
    moveProgress: 100,
    strength: 100,
  }));
  w.divisions[sau] = attackers;
  const defender: DivisionUnit = { ...w.divisions[irq][0], id: 9100, zoneId: zone.id, targetZoneId: null, strength: 100 };
  w.divisions[irq] = [defender];
  const battle: ActiveBattle = {
    id: 1,
    zoneId: zone.id,
    lng: zone.lng,
    lat: zone.lat,
    attackerIndex: sau,
    defenderIndex: irq,
    attackerDivisionIds: attackers.map((d) => d.id),
    defenderDivisionIds: [defender.id],
    progress: 50,
    isAmphibious: false,
    isAirdrop: false,
    startedDay: w.day,
    attackerCasualties: 0,
    defenderCasualties: 0,
  };
  return { w, sau, irq, zone, attackers, defender, battle };
}

/** Puts a division on a given tile. */
function place(d: DivisionUnit, tileId: string) {
  d.tileId = tileId;
  d.zoneId = getTile(tileId)!.zoneId;
}

/** The zones that touch a zone on the tile map. */
function zonesAround(zoneId: string): string[] {
  const around = new Set(getZoneTiles(zoneId).flatMap((t) => t.neighbors.map((n) => getTile(n)!.zoneId)));
  around.delete(zoneId);
  return [...around];
}

/** Surrounds the defender: every neighbouring zone belongs to the attacker. */
function encircle(f: ReturnType<typeof front>) {
  for (const n of [...f.zone.landNeighbors, ...zonesAround(f.zone.id)]) f.w.zoneControl[n] = f.sau;
}

/** Moves the battle from the city, on the edge of its zone, to a tile open on four sides or more. */
function openGround(f: ReturnType<typeof front>): readonly string[] {
  const tile = getZoneTiles(f.zone.id).reduce((a, b) => (b.neighbors.length > a.neighbors.length ? b : a));
  place(f.defender, tile.id);
  f.battle.tileId = tile.id;
  return tile.neighbors;
}

describe('P3C2.1 — flanking and surrender', () => {
  it('gives rising bonuses from 1, 2, 3 and 4 directions', () => {
    const f = front();
    const around = openGround(f);
    expect(around.length).toBeGreaterThanOrEqual(4);
    const bonuses = [1, 2, 3, 4].map((directions) => {
      f.attackers.forEach((d, i) => place(d, around[Math.min(i, directions - 1)]));
      return computeFlankingBonus(f.w, f.battle);
    });
    expect(bonuses).toEqual([0, 0.15, 0.3, 0.6]);
  });

  it('is cancelled when the defender has more than twice the strength', () => {
    const f = front();
    const around = openGround(f);
    f.attackers.forEach((d, i) => place(d, around[i]));
    for (const d of f.attackers) d.strength = 1;
    expect(computeFlankingBonus(f.w, f.battle)).toBe(0);
  });

  it('counts a full encirclement as the top bonus', () => {
    const f = front();
    encircle(f);
    expect(f.zone.landNeighbors.every((n) => getStrategicZoneById(n))).toBe(true);
    expect(computeFlankingBonus(f.w, f.battle)).toBe(0.6);
  });

  it('makes an encircled division surrender once its organization is gone', () => {
    const f = front();
    encircle(f);
    f.defender.organization = 0;
    dailyDivisionLifecycleTick(f.w);
    expect(f.w.divisions[f.irq]).toHaveLength(0);
  });

  it('does not let an encircled, beaten division retreat', () => {
    const f = front();
    // Friendly pocket next door with no capital or port: still encircled.
    encircle(f);
    const pocket = 'IRQ_erbil'; // borders only the battle zone, other lost zones and neutrals
    expect(zonesAround(f.zone.id)).toContain(pocket);
    delete f.w.zoneControl[pocket];
    // The attacker already holds the other tiles of the zone, so winning the city flips it.
    for (const t of getZoneTiles(f.zone.id)) if (!t.main) f.w.tileControl[t.id] = f.sau;
    f.battle.progress = 100;
    f.w.activeBattles = [f.battle];
    dailyTheaterAndCombatTick(f.w);
    expect(f.w.divisions[f.irq]).toHaveLength(0);
    expect(f.w.zoneControl[f.zone.id]).toBe(f.sau);
  });
});
