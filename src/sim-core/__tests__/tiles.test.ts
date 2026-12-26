import { describe, expect, it } from 'vitest';
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-50m.json';
import { COUNTRIES } from '../../data';
import generated from '../../data/generated/tiles.json';
import { getLandTiles, getTile, getZoneTiles } from '../../data/tiles';
import { getStrategicZoneGraph } from '../theater';

const tiles = getLandTiles();
const zones = getStrategicZoneGraph().zones;

/** Even-odd test against every ring of a country's atlas polygons. */
function inCountry(point: number[], isoNumeric: string): boolean {
  const topo = worldAtlas as never as Parameters<typeof feature>[0] & { objects: { countries: never } };
  const features = (feature(topo, topo.objects.countries) as never as { features: any[] }).features;
  return features
    .filter((f) => String(f.id) === isoNumeric)
    .some((f) => {
      const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      return polygons.some((rings: number[][][]) => {
        let inside = false;
        for (const ring of rings) {
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [x1, y1] = ring[j];
            const [x2, y2] = ring[i];
            if (y1 > point[1] !== y2 > point[1] && point[0] < x1 + ((point[1] - y1) / (y2 - y1)) * (x2 - x1)) {
              inside = !inside;
            }
          }
        }
        return inside;
      });
    });
}

describe('3D2.1 — land tiles', () => {
  it('has symmetric neighbors', () => {
    const bad = tiles.flatMap((t) => t.neighbors.filter((n) => !getTile(n)?.neighbors.includes(t.id)));
    expect(bad).toEqual([]);
  });

  it('leaves no split tile cut off from its country', () => {
    const countries = new Set(generated.tiles.map((t) => t.countryId));
    for (const id of countries) {
      const mine = new Set(generated.tiles.filter((t) => t.countryId === id).map((t) => t.id));
      const seen = new Set<string>([[...mine][0]]);
      const open = [...seen];
      while (open.length) {
        for (const n of getTile(open.pop()!)!.neighbors) {
          if (mine.has(n) && !seen.has(n)) {
            seen.add(n);
            open.push(n);
          }
        }
      }
      // Gaza and the West Bank are two pieces of one nation, with nothing but the land of others between.
      const whole = id === 'PSE' ? new Set([...mine].filter((t) => t.startsWith('PSE_gaza') === [...mine][0].startsWith('PSE_gaza'))) : mine;
      expect([id, [...seen].sort()]).toEqual([id, [...whole].sort()]);
    }
  });

  it('gives every zone exactly one main-city tile with the zone id', () => {
    for (const z of zones) {
      const main = getZoneTiles(z.id).filter((t) => t.main);
      expect([z.id, main.map((t) => t.id)]).toEqual([z.id, [z.id]]);
    }
  });

  it('keeps every split tile centre inside its country', () => {
    const iso = new Map(COUNTRIES.map((c) => [c.countryId as string, c.isoNumeric]));
    const outside = generated.tiles.filter((t) => !inCountry(t.center, iso.get(t.countryId)!)).map((t) => t.id);
    expect(outside).toEqual([]);
  });

  it('splits large zones into several tiles and marks river crossings', () => {
    expect(getZoneTiles('SAU_riyadh').length).toBeGreaterThanOrEqual(4);
    expect(getZoneTiles('SAU_riyadh').length).toBeLessThanOrEqual(16);
    expect(tiles.some((t) => t.riverNeighbors.length > 0)).toBe(true);
  });

  it('takes 3 to 4 steps from the Eastern Province to Riyadh', () => {
    const distance = (from: string, to: string) => {
      const seen = new Map([[from, 0]]);
      const open = [from];
      while (open.length) {
        const id = open.shift()!;
        for (const n of getTile(id)!.neighbors) {
          if (seen.has(n)) continue;
          seen.set(n, seen.get(id)! + 1);
          open.push(n);
        }
      }
      return seen.get(to)!;
    };
    expect(distance('SAU_eastern', 'SAU_riyadh')).toBeGreaterThanOrEqual(3);
    expect(distance('SAU_eastern', 'SAU_riyadh')).toBeLessThanOrEqual(4);
  });
});
