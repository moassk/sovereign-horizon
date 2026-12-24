import { describe, expect, it, vi } from 'vitest';
import { divisionCounterTitleAr, formatSoldiersApproxAr, formatSoldiersAr } from '../../i18n/ar';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld } from '../../sim-core';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

describe('division counter', () => {
  it('counts the soldiers in the division data at their current strength', async () => {
    const { stackSoldiers } = await import('../TacticalMapOverlay');
    const w = createWorld(7);
    const divs = w.divisions[COUNTRY_INDEX_BY_ID.SAU]!;
    expect(divs.length).toBeGreaterThan(0);
    const byHand = Math.round(divs.reduce((s, d) => s + (d.stats.manpowerCost * d.strength) / 100, 0));
    expect(stackSoldiers(divs)).toBe(byHand);
    expect(stackSoldiers([{ ...divs[0]!, strength: 50 }])).toBe(Math.round(divs[0]!.stats.manpowerCost / 2));
  });

  it('leaves mercenaries out of the soldier figure', async () => {
    const { stackSoldiers } = await import('../TacticalMapOverlay');
    const [regular] = createWorld(7).divisions[COUNTRY_INDEX_BY_ID.SAU]!;
    const hired = { ...regular!, isMercenary: true, stats: { ...regular!.stats, manpowerCost: 0 } };
    expect(stackSoldiers([hired])).toBe(0);
    expect(stackSoldiers([hired, regular!])).toBe(stackSoldiers([regular!]));
  });

  it('writes short Arabic figures, exact for the player and rounded with ~ for others', () => {
    expect([850, 5_000, 9_500, 12_000, 12_400, 1_250_000].map(formatSoldiersAr)).toEqual([
      '850', '5 آلاف', '9.5 ألف', '12 ألف', '12 ألف', '1.3 مليون',
    ]);
    const plain = (s: string) => s.replace(/[\u2066\u2069]/g, '');
    expect([430, 9_400, 12_400, 43_900].map((n) => plain(formatSoldiersApproxAr(n)))).toEqual([
      '~400', '~9 آلاف', '~10 آلاف', '~45 ألف',
    ]);
  });

  it('moves the strength percentage to the tooltip, rounded for another army', () => {
    const base = { name: 'الفرقة', zones: 'الرياض', strengthPct: 85, divisions: 2, soldiers: 12_400 };
    expect(divisionCounterTitleAr({ ...base, own: true })).toContain('القوة 85%');
    const foreign = divisionCounterTitleAr({ ...base, own: false }).replace(/[\u2066\u2069]/g, '');
    expect(foreign).toContain('القوة ~90%');
    expect(foreign).toContain('~10 آلاف');
  });
});
