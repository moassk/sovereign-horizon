import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld, deployFleet, startWar } from '../index';
import { weeklyNavalTick } from '../naval';
import { createResourceTrade, recomputeStrategicResources } from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCE_INDEX } from '../types';

describe('3G.3 — convoy raiding', () => {
  it('cuts the imports of the nation whose convoys are sunk', () => {
    const run = (raid: boolean) => {
      const w = createWorld(20261224);
      const sau = COUNTRY_INDEX_BY_ID['SAU'];
      const usa = COUNTRY_INDEX_BY_ID['USA'];
      const irn = COUNTRY_INDEX_BY_ID['IRN'];
      w.treasury[sau] = 200;
      w.fleets = [];
      expect(createResourceTrade(w, sau, usa, 'rareEarths', 10)).not.toBeNull();
      startWar(w, irn, sau, [], 0.8);
      if (raid) deployFleet(w, irn, 'strait_of_hormuz', 20, 0, 'raidConvoys');
      weeklyNavalTick(w);
      recomputeStrategicResources(w);
      const i = sau * STRATEGIC_RESOURCE_COUNT + STRATEGIC_RESOURCE_INDEX.rareEarths;
      return w.resourceNet[i] - w.resourceProd[i] + w.resourceCons[i];
    };
    expect(run(false)).toBeCloseTo(10, 1);
    expect(run(true)).toBeLessThan(9.5);
  });
});
