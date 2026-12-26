import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getZoneTiles } from '../../data/tiles';
import { createWorld } from '../../sim-core';
import { getBorderTiles, getCountryStrategicZones } from '../../sim-core/theater';
import { buildFrontier, frontPlanLines, holderLookup, joinEdges, tileEdges } from '../frontierLines';
import { thinOut } from '../frontPlanDraw';

const SAU = COUNTRY_INDEX_BY_ID.SAU;
const YEM = COUNTRY_INDEX_BY_ID.YEM;

describe('M4: lines that follow the ground', () => {
  it('draws nothing in peace, and a border around land taken in war', () => {
    expect(buildFrontier({}, {}).features).toEqual([]);
    const tile = getCountryStrategicZones(YEM)
      .flatMap((z) => getZoneTiles(z.id))
      .find((t) => tileEdges(t).some((e) => e.across.startsWith('YEM_')))!;
    const lines = buildFrontier({}, { [tile.id]: SAU }).features[0].geometry.coordinates;
    // Only the edges toward land that is still Yemeni: the old border behind the tile is not redrawn.
    expect(lines.length).toBe(tileEdges(tile).filter((e) => !e.across.startsWith('SAU_')).length);
    // The whole nation taken: the new border has moved on to its other neighbours.
    const all = Object.fromEntries(getCountryStrategicZones(YEM).map((z) => [z.id, SAU]));
    const outer = buildFrontier(all, {}).features[0]?.geometry.coordinates ?? [];
    expect(outer.length).toBeLessThan(200);
  });

  it('puts a front plan on the real border of the two nations', () => {
    const w = createWorld(1);
    const tiles = getBorderTiles(w, SAU, YEM);
    const lines = frontPlanLines(tiles, YEM, holderLookup({}, {}));
    expect(lines.length).toBeGreaterThan(0);
    for (const [lng, lat] of lines.flat()) {
      expect(lng).toBeGreaterThan(42);
      expect(lng).toBeLessThan(53);
      expect(lat).toBeGreaterThan(15.5);
      expect(lat).toBeLessThan(20);
    }
    expect(frontPlanLines(tiles, COUNTRY_INDEX_BY_ID.EGY, holderLookup({}, {}))).toEqual([]);
  });

  it('joins loose edges and thins a jagged line', () => {
    const e = (a: number, b: number) => ({ a: [a, 0], b: [b, 0] });
    expect(joinEdges([e(2, 3), e(0, 1), e(2, 1), e(9, 10)]).map((l) => l.length).sort()).toEqual([2, 4]);
    expect(thinOut([0, 2, 4, 20, 21, 22].map((x) => ({ x, y: 0 })), 10).map((p) => p.x)).toEqual([0, 20, 22]);
  });
});
