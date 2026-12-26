/** Bahrain on the map (N3.5c), and saves from before it. */
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getTile } from '../../data/tiles';
import { createWorld, moveDivision, stepDay } from '../index';
import { exportWorldState, importWorldState, type SerializedWorldState } from '../serialize';
import { getStrategicZoneById } from '../theater';

const BHR = COUNTRY_INDEX_BY_ID.BHR;

/** The save as the game wrote it before the last nation of the table was added. */
function withoutLast(save: SerializedWorldState): SerializedWorldState {
  const n = save.gdpBillions.length;
  const out: Record<string, unknown> = { ...save, version: 60 };
  for (const [key, value] of Object.entries(save)) {
    if (!Array.isArray(value) || value.length === 0 || ['events', 'causalLinks', 'fleets'].includes(key)) continue;
    if (value.length === n * n) out[key] = value.filter((_, i) => i % n < n - 1 && i < n * (n - 1));
    else if (value.length % n === 0) out[key] = value.slice(0, (value.length / n) * (n - 1));
  }
  out.blocs = save.blocs!.map((b) => ({ ...b, members: b.members.filter((c) => c !== n - 1) }));
  return out as unknown as SerializedWorldState;
}

describe('Bahrain', () => {
  it('is the last nation of the table, in the cooperation council and friendly with Saudi Arabia', () => {
    const w = createWorld(7);
    expect(BHR).toBe(w.n - 1);
    expect(w.blocs.find((b) => b.id === 'gcc_shield')!.members).toContain(BHR);
    expect(w.relations[BHR * w.n + w.index.SAU]).toBeGreaterThan(60);
    expect(w.divisions[BHR]).toHaveLength(1);
  });

  it('is joined to Saudi Arabia by the causeway, for zones and tiles alike', () => {
    expect(getStrategicZoneById('BHR_capital')!.landNeighbors).toEqual(['SAU_eastern']);
    expect(getTile('BHR_capital')!.neighbors.map((t) => getTile(t)!.zoneId)).toEqual(['SAU_eastern']);
    const w = createWorld(7);
    const d = w.divisions[BHR][0];
    w.alliances[BHR * w.n + w.index.SAU] = w.alliances[w.index.SAU * w.n + BHR] = 1;
    expect(moveDivision(w, BHR, d.id, 'SAU_eastern').ok).toBe(true);
    for (let i = 0; i < 20; i++) stepDay(w);
    expect(d.zoneId).toBe('SAU_eastern');
  });
});

it('a save from before Bahrain is refused with a clear message, never half-loaded', () => {
  const old = withoutLast(exportWorldState(createWorld(7)));
  expect(old.gdpBillions).toHaveLength(BHR);
  expect(() => importWorldState(JSON.parse(JSON.stringify(old)))).toThrow('ملف الحفظ قديم');
});
