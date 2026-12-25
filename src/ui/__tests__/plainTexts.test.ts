import { describe, expect, it } from 'vitest';
import { formatCausalEventAr, LENS_LEGEND_AR, moneyAr, monthsAr, PEACE_AR, PLEDGE_AR } from '../../i18n/ar';
import { CONFLICT_HEAT, conflictHeatColor, ECON_HEAT, econHeatColor } from '../../map/lensColors';
import { COUNTRY_INDEX_BY_ID } from '../../data/countries';
import type { CausalEvent } from '../../sim-core';
import { lootAction, scorchedEarthAction } from '../confirmActions';

describe('texts the player reads', () => {
  it('names the place instead of a zone id in the causality log', () => {
    const text = formatCausalEventAr({
      kind: 'cas_strike',
      countryIndex: COUNTRY_INDEX_BY_ID.SAU,
      label: 'YEM_capital',
      value: 44,
    } as unknown as CausalEvent);
    expect(text).not.toMatch(/[A-Z]{3}_/);
    expect(text).toContain('اليمن');
  });

  it('writes money and months as a person would', () => {
    expect(moneyAr(0.52)).toContain('520 مليون');
    expect(moneyAr(3)).toContain('3.0 مليار');
    expect([1, 2, 5, 17].map(monthsAr)).toEqual(['شهر واحد', 'شهران', '5 أشهر', '17 شهرًا']);
    expect(PLEDGE_AR.pledge(10, 12)).toContain('12 شهرًا');
    expect(PEACE_AR.deadline(29)).toContain('29 يومًا');
  });

  it('explains every colour of the economy and relations lenses', () => {
    expect(Object.keys(LENS_LEGEND_AR.economy.items)).toEqual(Object.keys(ECON_HEAT));
    expect(Object.keys(LENS_LEGEND_AR.conflict.items)).toEqual(Object.keys(CONFLICT_HEAT));
    expect(econHeatColor(10000, 80)).toBe(ECON_HEAT.strong);
    expect(econHeatColor(5, 10)).toBe(ECON_HEAT.distressed);
    expect(conflictHeatColor(0, true, true, false)).toBe(CONFLICT_HEAT.war);
    expect(conflictHeatColor(-60, false, false, false)).toBe(CONFLICT_HEAT.hostile);
  });

  it('asks before looting or burning a zone', () => {
    expect(lootAction(1, 'YEM_capital', 'صنعاء').command.type).toBe('lootZone');
    expect(scorchedEarthAction(1, 'YEM_capital', 'صنعاء').body).toContain('لا يمكن التراجع');
  });
});
