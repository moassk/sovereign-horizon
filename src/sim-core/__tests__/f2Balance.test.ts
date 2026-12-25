import { describe, expect, it } from 'vitest';
import { measureEqualBattles, SCENARIOS } from '../battleLab';

const win = (id: string) => measureEqualBattles(SCENARIOS.find((s) => s.id === id)!, 300).attackerWinPct;

describe('F2 — battles between equal armies', () => {
  it('gives an equal attacker 40 to 55% on open ground', () => {
    const plains = win('plains');
    expect(plains).toBeGreaterThanOrEqual(40);
    expect(plains).toBeLessThanOrEqual(55);
  });

  it('gives it less against trenches, rivers, mountains, deserts, cities and coasts, and more with the right equipment', () => {
    const plains = win('plains');
    for (const ground of ['entrenched', 'river', 'mountain', 'desert', 'urban', 'coastal', 'landing']) {
      const bare = win(ground);
      const equipped = win(`${ground}+equipped`);
      expect(bare, ground).toBeLessThan(plains);
      expect(equipped, ground).toBeGreaterThan(bare + 15);
      expect(equipped, ground).toBeGreaterThanOrEqual(28);
    }
  }, 60_000);

  it('is the same every time', () => {
    const river = SCENARIOS.find((s) => s.id === 'river+equipped')!;
    expect(measureEqualBattles(river, 40, 7)).toEqual(measureEqualBattles(river, 40, 7));
  });
});
