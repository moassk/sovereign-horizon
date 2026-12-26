import { describe, expect, it } from 'vitest';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld, resolveMinistersForYear } from '../../sim-core';
import { startCamera } from '../../map/WorldMap';
import { inviteCandidates } from '../blocInvites';
import { buildConstructionView, queueBuilding, setProjectFactories } from '../../sim-core/construction';
import { crewOfNew, daysWith } from '../buildDays';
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

  it('gives a project the same days as the engine, for every crew from 1 to 10', () => {
    const w = createWorld(3);
    w.player = COUNTRY_INDEX_BY_ID.CHN;
    w.treasury[w.player] = 500;
    const item = queueBuilding(w, w.player, 'civilianFactory')!;
    for (let n = 1; n <= 10; n++) {
      expect(setProjectFactories(w, w.player, item.id, n).ok).toBe(true);
      const view = buildConstructionView(w, w.player);
      expect(view.projects[0].factories).toBe(n);
      expect(daysWith(n, item.cost - item.progress, view.pointsPerFactory)).toBe(view.projects[0].daysLeft);
    }
    expect(daysWith(0, 100, 10)).toBeNull();
  });

  it('foretells the crew of the next project, and that it waits past the limit', () => {
    const w = createWorld(3);
    w.player = COUNTRY_INDEX_BY_ID.SAU;
    w.treasury[w.player] = 500;
    for (const chosen of [null, 4, null, null, null, 2]) {
      const before = buildConstructionView(w, w.player);
      const expected = crewOfNew(before, chosen);
      const item = queueBuilding(w, w.player, 'civilianFactory')!;
      if (chosen !== null) setProjectFactories(w, w.player, item.id, chosen);
      const after = buildConstructionView(w, w.player);
      if (chosen === null || expected === 0) expect(after.projects.at(-1)!.factories).toBe(expected);
      else expect(after.projects.at(-1)!.factories).toBeGreaterThanOrEqual(expected);
    }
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
