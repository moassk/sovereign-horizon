import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { COUNTRY_INDEX_BY_ID } from '../../data';
import { computeZoneAnnexBaseCost, getCountryStrategicZones } from '../../sim-core';
import { spoilsInOrder } from '../PeaceConferenceModal';
import { justEnded } from '../WarSummaryWindow';
import { LOSS_ROWS } from '../WarWindow';

describe('M4: war windows', () => {
  it('lists the spoils by importance: own first, then free land, then an ally\'s, each by worth', () => {
    const [me, loser, ally] = ['SAU', 'IRQ', 'USA'].map((id) => COUNTRY_INDEX_BY_ID[id]);
    const zones = getCountryStrategicZones(loser).map((z) => z.id);
    expect(zones.length).toBeGreaterThan(3);
    const worth = (id: string) => computeZoneAnnexBaseCost(id, loser);
    const holder = (i: number) => (i < 2 ? me : i < 4 ? loser : ally);
    const zoneOccupiers = Object.fromEntries(zones.map((id, i) => [id, holder(i)]));
    const order = spoilsInOrder({ zoneOccupiers, loserIndex: loser }, me);
    expect([...order].sort()).toEqual([...zones].sort());
    const rank = (id: string) => [me, loser, ally].indexOf(zoneOccupiers[id]);
    for (let i = 1; i < order.length; i++) {
      const [a, b] = [order[i - 1], order[i]];
      expect(rank(a)).toBeLessThanOrEqual(rank(b));
      if (rank(a) === rank(b)) expect(worth(a)).toBeGreaterThanOrEqual(worth(b));
    }
  });

  it('opens the summary of a war that has just ended, never an old one', () => {
    const war = (warId: number, endDay: number) => ({ warId, endDay }) as never;
    expect(justEnded(null, [war(1, 10)], 12)).toBeNull();
    expect(justEnded(new Set(), [war(1, 10)], 12)).toBe(1);
    expect(justEnded(new Set([1]), [war(2, 90), war(1, 10)], 91)).toBe(2);
    expect(justEnded(new Set([1]), [war(1, 10)], 12)).toBeNull();
    expect(justEnded(new Set(), [war(1, 10)], 3000)).toBeNull();
  });

  it('shows the dead first and never invents a figure', () => {
    expect(LOSS_ROWS[0].of({ losses: { killed: [1, 2, 3] } } as never)).toEqual([1, 2, 3]);
    expect(LOSS_ROWS.every((r) => r.of({} as never) === undefined)).toBe(true);
  });
});
