import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { findSeaPath, getSeaTile, getSeaTiles } from '../../data/tiles';
import { createWorld, deployFleet, setFleetMission, startWar } from '../index';
import { dailyNavalMoveTick, fleetTileId, weeklyNavalTick } from '../naval';
import { createResourceTrade } from '../strategicResources';

describe('3D3.1 — sea tiles', () => {
  it('has symmetric, fully connected sea tiles', () => {
    for (const t of getSeaTiles()) {
      for (const n of t.neighbors) expect([n, getSeaTile(n)?.neighbors.includes(t.id)]).toEqual([n, true]);
      expect([t.id, t.id === 'arabian_gulf' || findSeaPath('arabian_gulf', t.id).length > 0]).toEqual([t.id, true]);
    }
  });

  it('sails a fleet across the Gulf in several steps', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const fleet = deployFleet(w, sau, 'arabian_gulf', 3, 0, 'supremacy')!;
    fleet.tileId = 'arabian_gulf.2';
    expect(setFleetMission(w, sau, fleet.id, 'supremacy', 'strait_of_hormuz')).toBe(true);
    let days = 0;
    const seen: string[] = [];
    while (fleet.path && days < 30) {
      dailyNavalMoveTick(w);
      seen.push(fleetTileId(fleet));
      days++;
    }
    expect(days).toBeGreaterThanOrEqual(3);
    expect(seen.at(-1)).toBe('strait_of_hormuz');
    expect(fleet.seaZoneId).toBe('strait_of_hormuz');
  });

  it('lets a hostile fleet at Hormuz raid convoys passing through', () => {
    const run = (raiderTile: 'strait_of_hormuz' | 'red_sea') => {
      const w = createWorld(20261224);
      const sau = COUNTRY_INDEX_BY_ID['SAU'];
      const irn = COUNTRY_INDEX_BY_ID['IRN'];
      const usa = COUNTRY_INDEX_BY_ID['USA'];
      w.treasury[sau] = 200;
      w.fleets = [];
      createResourceTrade(w, sau, usa, 'rareEarths', 10);
      startWar(w, irn, sau, [], 0.8);
      deployFleet(w, irn, raiderTile, 12, 0, 'raidConvoys');
      weeklyNavalTick(w);
      return w.convoyRoutes.find((r) => r.ownerIndex === sau)!;
    };
    const route = run('strait_of_hormuz');
    expect(route.path).toContain('strait_of_hormuz');
    expect(route.status).toBe('raided');
    expect(run('red_sea').status).not.toBe('raided');
  });
});
