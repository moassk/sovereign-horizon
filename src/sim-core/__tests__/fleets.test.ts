import { dailyNavalMoveTick } from '../naval';
import { describe, expect, it } from 'vitest';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../../data';
import {
  SEA_ZONE_DEFS,
  createResourceTrade,
  createWorld,
  deployFleet,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getDeployedFleetShips,
  getNavalSupremacy,
  hashWorld,
  importWorldState,
  primarySeaZoneForCountry,
  runDays,
  setFleetMission,
  weeklyNavalTick,
} from '../index';

describe('P3.2 — Naval fleets creation, sea-zone movement & regional convoy routing', () => {
  it('deploys a new fleet via deployFleet and moves it between sea zones with setFleetMission', () => {
    const w = createWorld(20260510);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const che = COUNTRY_INDEX_BY_ID['CHE'];
    w.player = sau;

    // Landlocked nation cannot deploy a fleet
    const landlocked = deployFleet(w, che, 'mediterranean', 2, 0, 'supremacy');
    expect(landlocked).toBeNull();
    expect(w.lastCommandError?.code).toBe('FLEET_LANDLOCKED');

    // Deploy a new SAU fleet into red_sea via confirmed command
    const beforeCount = w.fleets.filter((f) => f.countryIndex === sau).length;
    const beforeDeployed = getDeployedFleetShips(w, sau);

    enqueueCommand(w, {
      type: 'deployFleet',
      country: sau,
      seaZoneId: 'red_sea',
      warships: 4,
      transportShips: 2,
      mission: 'escortConvoys',
      nameAr: 'أسطول البحر الأحمر التجريبي',
    });
    flushCommands(w);

    const sauFleets = w.fleets.filter((f) => f.countryIndex === sau);
    expect(sauFleets.length).toBe(beforeCount + 1);
    const created = sauFleets.find((f) => f.nameAr === 'أسطول البحر الأحمر التجريبي')!;
    expect(created).toBeDefined();
    expect(created.seaZoneId).toBe('red_sea');
    expect(created.lng).toBe(SEA_ZONE_DEFS.red_sea.lng);
    expect(created.lat).toBe(SEA_ZONE_DEFS.red_sea.lat);
    expect(getDeployedFleetShips(w, sau).warships).toBe(beforeDeployed.warships + created.warships);
    expect(getNavalSupremacy(w, sau, 'red_sea')).toBeGreaterThan(0);

    // Move the fleet to bab_el_mandeb via confirmed setFleetMission command
    enqueueCommand(w, {
      type: 'setFleetMission',
      country: sau,
      fleetId: created.id,
      mission: 'supremacy',
      seaZoneId: 'bab_el_mandeb',
    });
    flushCommands(w);
    for (let day = 0; day < 20 && created.path; day++) dailyNavalMoveTick(w);

    expect(created.seaZoneId).toBe('bab_el_mandeb');
    expect(created.mission).toBe('supremacy');
    expect(created.lng).toBe(SEA_ZONE_DEFS.bab_el_mandeb.lng);
    expect(created.lat).toBe(SEA_ZONE_DEFS.bab_el_mandeb.lat);
    expect(getNavalSupremacy(w, sau, 'bab_el_mandeb')).toBeGreaterThan(0);

    // Reject deploying with zero ships
    const zeroFleet = deployFleet(w, sau, 'indian_ocean', 0, 0, 'supremacy');
    expect(zeroFleet).toBeNull();
    expect(w.lastCommandError?.code).toBe('FLEET_NO_SHIPS');

    // Reject moving a non-existent fleet
    expect(setFleetMission(w, sau, 999999, 'supremacy', 'red_sea')).toBe(false);
    expect(w.lastCommandError?.code).toBe('FLEET_NOT_FOUND');
  });

  it('uses each country geoRegion (not hard-coded mena) in weeklyNavalTick convoy routing', () => {
    const w = createWorld(20260511);
    // Find a coastal European country not in the explicit switch cases of primarySeaZoneForCountry
    // so its sea zone depends on its geoRegion ('europe' -> 'mediterranean', not 'mena' -> 'red_sea')
    const prt = COUNTRY_INDEX_BY_ID['PRT'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    expect(COUNTRIES[prt].geoRegion).toBe('europe');
    expect(primarySeaZoneForCountry('PRT', 'europe')).toBe('mediterranean');
    expect(primarySeaZoneForCountry('PRT', 'mena')).toBe('red_sea');

    w.treasury[prt] = 200;
    const trade = createResourceTrade(w, prt, usa, 'aluminum', 10);
    expect(trade).not.toBeNull();

    weeklyNavalTick(w);
    const prtRoute = w.convoyRoutes.find((r) => r.ownerIndex === prt && r.partnerIndex === usa);
    expect(prtRoute).toBeDefined();
    expect(prtRoute!.seaZoneId).toBe('mediterranean');
  });

  it('preserves determinism and save/load equivalence across fleet deployment and movement', () => {
    const w1 = createWorld(20260512);
    const w2 = createWorld(20260512);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w1.player = sau;
    w2.player = sau;

    for (const w of [w1, w2]) {
      enqueueCommand(w, {
        type: 'deployFleet',
        country: sau,
        seaZoneId: 'red_sea',
        warships: 3,
        transportShips: 2,
        mission: 'supremacy',
      });
      flushCommands(w);
      runDays(w, 5);
      const newest = w.fleets.filter((f) => f.countryIndex === sau).at(-1)!;
      enqueueCommand(w, {
        type: 'setFleetMission',
        country: sau,
        fleetId: newest.id,
        mission: 'escortConvoys',
        seaZoneId: 'strait_of_hormuz',
      });
      flushCommands(w);
      runDays(w, 5);
    }

    expect(hashWorld(w1)).toBe(hashWorld(w2));

    const restored = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w1))));
    expect(hashWorld(restored)).toBe(hashWorld(w1));
    runDays(w1, 30);
    runDays(restored, 30);
    expect(hashWorld(restored)).toBe(hashWorld(w1));
  });
});
