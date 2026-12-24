import { describe, expect, it } from 'vitest';
import { getZoneTiles, getTile } from '../../data/tiles';
import { divisionTerrainPenalties } from '../combat';
import { buildZoneWork, zoneNeedsWork, ZONE_WORK_DEFS } from '../construction';
import { createWorld, hashWorld, stepDay } from '../index';
import { exportWorldState, importWorldState } from '../serialize';
import { getCountryStrategicZones } from '../theater';
import type { ActiveBattle } from '../types';

describe('4D2.2 — bridges and military roads', () => {
  it('takes 20 points off the river penalty once finished, not before', () => {
    const w = createWorld(20261224);
    w.player = 0;
    const found = w.ids
      .flatMap((_, c) => getCountryStrategicZones(c).map((z) => ({ c, z })))
      .find(({ z }) => zoneNeedsWork(z.id, 'bridge'))!;
    const { c, z } = found;
    const from = getZoneTiles(z.id).find((t) => t.neighbors.some((n) => getTile(n)!.zoneId !== z.id && getTile(n)!.riverNeighbors.includes(t.id)))!;
    const target = getTile(from.neighbors.find((n) => getTile(n)!.zoneId !== z.id && getTile(n)!.riverNeighbors.includes(from.id))!)!;
    const div = { ...w.divisions[c][0], zoneId: z.id, tileId: from.id };
    const battle = { tileId: target.id, zoneId: target.zoneId, attackerIndex: c } as ActiveBattle;
    const river = () => divisionTerrainPenalties(w, div, battle).find((p) => p.obstacle === 'river')!.penaltyPct;
    const before = river();

    w.treasury[c] = 100;
    expect(buildZoneWork(w, c, z.id, 'bridge').ok).toBe(true);
    for (let i = 0; i < ZONE_WORK_DEFS.bridge.days - 1; i++) stepDay(w);
    expect(river()).toBe(before);
    stepDay(w);
    expect(before - river()).toBe(20);
    expect(hashWorld(importWorldState(exportWorldState(w)))).toBe(hashWorld(w));
  });
});
