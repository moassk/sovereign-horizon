import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick, entrenchmentScale, MAX_ENTRENCH_DAYS } from '../combat';
import {
  createWorld,
  exportWorldState,
  getCountryStrategicZones,
  hashWorld,
  importWorldState,
  startWar,
} from '../index';
import type { ActiveBattle } from '../types';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  startWar(w, sau, irq, [], 0.8);
  const zone = getCountryStrategicZones(irq)[0];
  const attacker = { ...w.divisions[sau][0], zoneId: zone.landNeighbors[0], targetZoneId: zone.id, moveProgress: 100 };
  const defender = { ...w.divisions[irq][0], zoneId: zone.id, targetZoneId: null as string | null };
  w.divisions[sau] = [attacker];
  w.divisions[irq] = [defender];
  const battle: ActiveBattle = {
    id: 1,
    zoneId: zone.id,
    lng: zone.lng,
    lat: zone.lat,
    attackerIndex: sau,
    defenderIndex: irq,
    attackerDivisionIds: [attacker.id],
    defenderDivisionIds: [defender.id],
    progress: 50,
    isAmphibious: false,
    isAirdrop: false,
    startedDay: w.day,
    attackerCasualties: 0,
    defenderCasualties: 0,
  };
  return { w, sau, irq, zone, attacker, defender, battle };
}

describe('P3C2.2 — entrenchment and retreat shock', () => {
  it('grows while standing, stops at 30% and resets on moving', () => {
    const { w, zone, defender } = setup();
    for (let d = 0; d < 5; d++) dailyTheaterAndCombatTick(w);
    expect(defender.entrenchDays).toBe(5);
    for (let d = 0; d < 40; d++) dailyTheaterAndCombatTick(w);
    expect(defender.entrenchDays).toBe(MAX_ENTRENCH_DAYS);
    defender.targetZoneId = zone.landNeighbors[0];
    dailyTheaterAndCombatTick(w);
    expect(defender.entrenchDays).toBe(0);
  });

  it('falls with enemy air superiority, stronger artillery and encirclement', () => {
    const f = setup();
    f.attacker.stats = { ...f.attacker.stats, equipmentCost: { ...f.attacker.stats.equipmentCost, artillery: 0 } };
    expect(entrenchmentScale(f.w, f.battle)).toBe(1);

    f.w.airAssignments = [
      { id: 1, countryIndex: f.sau, targetZoneId: f.zone.id, fighters: 50, casBombers: 0, mission: 'airSuperiority' },
    ];
    expect(entrenchmentScale(f.w, f.battle)).toBe(0.5);

    f.attacker.stats.equipmentCost.artillery = 100_000;
    expect(entrenchmentScale(f.w, f.battle)).toBe(0.25);

    for (const n of f.zone.landNeighbors) f.w.zoneControl[n] = f.sau;
    f.w.zoneControl[f.zone.id] = f.irq;
    const inland = getCountryStrategicZones(f.irq).find((z) => !z.hasPort && z.id !== f.zone.id && z.id === 'IRQ_anbar')!;
    for (const n of inland.landNeighbors) f.w.zoneControl[n] = f.sau;
    expect(entrenchmentScale(f.w, { ...f.battle, zoneId: inland.id })).toBe(0);
  });

  it('stops recovery for 3 days after a quick defeat', () => {
    const { w, attacker, battle } = setup();
    battle.progress = 0;
    attacker.strength = 10; // far too weak to push back from 0: beaten on the first day
    w.activeBattles = [battle];
    dailyTheaterAndCombatTick(w);
    expect(w.activeBattles).toHaveLength(0);
    attacker.organization = 1;
    for (let d = 0; d < 3; d++) {
      w.day++;
      dailyTheaterAndCombatTick(w);
      expect(attacker.organization).toBe(1);
    }
    w.day++;
    dailyTheaterAndCombatTick(w);
    expect(attacker.organization).toBeGreaterThan(1);
  });

  it('keeps entrenchment and shock through save and load', () => {
    const { w, irq, defender } = setup();
    defender.entrenchDays = 7;
    defender.noRecoveryUntilDay = 12;
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.divisions[irq][0]).toMatchObject({ entrenchDays: 7, noRecoveryUntilDay: 12 });
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
