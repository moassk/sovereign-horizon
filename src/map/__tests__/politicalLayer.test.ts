import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { countryFillPaint, playerEnemies, softenColor } from '../WorldMap';

const spread = (hex: string) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...v) - Math.min(...v);
};

describe('political layer', () => {
  it('softens colours: lighter and less saturated, still distinct', () => {
    expect(spread(softenColor('#c0392b'))).toBeLessThan(spread('#c0392b'));
    expect(spread(softenColor('#c0392b'))).toBeGreaterThan(40);
    expect(softenColor('#c0392b')).not.toBe(softenColor('#2b6cc0'));
  });

  it('marks only the player’s enemies', () => {
    const others = [{ attacker: 3, defender: 4 }];
    expect(playerEnemies(others, 1).size).toBe(0);
    const mine = [...others, { attacker: 1, defender: 7 }, { attacker: 9, defender: 1 }];
    expect([...playerEnemies(mine, 1)].sort()).toEqual([7, 9]);
  });

  it('leaves the ground bare in the normal view and colours it only on request', () => {
    const bare = countryFillPaint('political', false);
    expect(bare.opacity).toEqual(['case', expect.anything(), 0.14, 0]);
    expect(countryFillPaint('political', true).color).toEqual(['get', 'softColor']);
    for (const lens of ['economy', 'conflict'] as const) {
      expect(JSON.stringify(countryFillPaint(lens, false).color)).toContain('feature-state');
    }
  });
});
