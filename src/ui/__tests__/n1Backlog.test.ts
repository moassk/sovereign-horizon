import { describe, expect, it } from 'vitest';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld, resolveMinistersForYear } from '../../sim-core';
import { startCamera } from '../../map/WorldMap';
import { inviteCandidates } from '../blocInvites';
import { queueDays } from '../buildDays';
import { ministersInOffice } from '../ministers';

const summaries = (year: number) =>
  resolveMinistersForYear('USA', year).map((m) => ({ id: m.id, nameAr: m.name, roleAr: m.role, portraitId: '' }));

describe('N1: the backlog of ENGINE_TO_UI.md', () => {
  it('never shows ministers of later years in 2000', () => {
    const names = ministersInOffice('USA', 2000, summaries(2000)).map((m) => m.nameAr);
    expect(names).toContain('مادلين أولبرايت');
    expect(names.join()).not.toMatch(/باول|غيتس/);
    expect(ministersInOffice('USA', 2002, summaries(2002)).map((m) => m.nameAr)).toEqual(['كولن باول']);
  });

  it('offers only nations that the bloc accepts', () => {
    const friendly = COUNTRIES.map(() => 60);
    const blocs = createWorld(1).blocs;
    const ids = (blocId: string) =>
      inviteCandidates(blocs.find((b) => b.id === blocId)!, friendly).map((i) => COUNTRIES[i].countryId);
    expect(ids('nato')).not.toContain('RUS');
    expect(ids('nato')).not.toContain('EGY');
    expect(ids('nato')).toContain('SWE');
    expect(ids('opec_plus')).toContain('KWT');
    expect(ids('opec_plus')).not.toContain('JPN');
    expect(ids('gcc_shield').every((id) => ['SAU', 'ARE', 'KWT', 'QAT', 'OMN', 'BHR'].includes(id))).toBe(true);
    expect(inviteCandidates(blocs.find((b) => b.id === 'nato')!, COUNTRIES.map(() => 0))).toEqual([]);
  });

  it('counts at most five factories on a project and hands them on when it ends', () => {
    const job = { cost: 1000, progress: 0 };
    expect(queueDays([job], 12, 10)).toEqual([20]);
    expect(queueDays([job, job, job], 12, 10)).toEqual([20, 20, 32]);
    expect(queueDays([job, job], 5, 10)).toEqual([20, 40]);
    expect(queueDays([job], 0, 10)).toEqual([null]);
  });

  it('keeps the player country in the uncovered part of the screen', () => {
    for (const width of [1280, 1920]) {
      const { zoom, offset } = startCamera(21, width, true);
      expect((512 * 2 ** zoom * 21) / 360).toBeLessThan(width - 696);
      expect(Math.abs(offset[0])).toBeLessThan(10);
      expect(startCamera(21, width, false).offset[0]).toBeLessThan(-50);
    }
    expect(COUNTRY_INDEX_BY_ID.PSE).toBeDefined();
  });
});
