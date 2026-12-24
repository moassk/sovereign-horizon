import { describe, expect, it } from 'vitest';
import {
  CONTENT_PACK_BY_ID,
  createWorld,
  exportWorldState,
  getActiveLeadershipView,
  importWorldState,
  resolveLeaderForYear,
} from '../index';

const EXPECTED: Record<string, readonly [string, string, string]> = {
  sau: ['sau_king_fahd', 'sau_king_abdullah', 'sau_king_salman'],
  irn: ['irn_khamenei', 'irn_khamenei', 'irn_khamenei'],
  tur: ['tur_bulent_ecevit', 'tur_erdogan', 'tur_erdogan'],
  rus: ['rus_putin', 'rus_medvedev', 'rus_putin_2012'],
  chn: ['chn_jiang', 'chn_hu', 'chn_xi'],
};

describe('leader data — one ruler per period', () => {
  it('resolves the expected ruler in 2000, 2010 and 2020', () => {
    for (const [nation, ids] of Object.entries(EXPECTED)) {
      const actual = [2000, 2010, 2020].map((year) => resolveLeaderForYear(nation, year)?.id);
      expect(actual, nation).toEqual(ids);
    }
  });

  it('keeps leader terms from overlapping beyond the handover year', () => {
    for (const nation of Object.keys(EXPECTED)) {
      const terms = [...CONTENT_PACK_BY_ID[nation].leaders].sort((a, b) => a.startYear - b.startYear);
      for (let i = 1; i < terms.length; i++) {
        const prevEnd = terms[i - 1].endYear;
        expect(prevEnd, `${nation} ${terms[i - 1].id}`).not.toBeNull();
        expect(prevEnd!, `${nation} ${terms[i].id}`).toBeLessThanOrEqual(terms[i].startYear);
      }
    }
  });

  it('loads an old save that stored an office holder as leader', () => {
    const stale: Record<string, string> = {
      SAU: 'sau_mbs',
      IRN: 'irn_ahmadinejad',
      TUR: 'tur_ahmet_davutoglu',
    };
    const w = createWorld(2024);
    const data = exportWorldState(w);
    const activeLeaderIds = w.activeLeaderIds.slice();
    for (const [code, id] of Object.entries(stale)) activeLeaderIds[w.index[code]] = id;

    const loaded = importWorldState({ ...data, version: 13, activeLeaderIds });

    expect(getActiveLeadershipView(loaded, loaded.index['SAU']).leader?.id).toBe('sau_king_fahd');
    expect(getActiveLeadershipView(loaded, loaded.index['IRN']).leader?.id).toBe('irn_khamenei');
    expect(getActiveLeadershipView(loaded, loaded.index['TUR']).leader?.id).toBe('tur_bulent_ecevit');
  });
});
