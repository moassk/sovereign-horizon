import { describe, expect, it } from 'vitest';
import {
  CONTENT_PACK_BY_ID,
  CONTENT_PACK_NATIONS,
  getAllContentPackPortraitIds,
  getContentPackCommanders,
  getContentPackLeaderForYear,
  getContentPackMinistersForYear,
  getGlobalEventsForEra,
  getNationContentPack,
  GLOBAL_EVENTS_2000_2026,
} from '../contentPacks';

const EXPECTED_NATIONS = ['sau', 'irq', 'egy', 'tur', 'irn', 'are', 'usa', 'rus', 'chn'] as const;

describe('contentPacks — unified deterministic pack registry', () => {
  it('registers all 9 nation packs, GLOBAL_EVENTS_2000_2026, and deterministic lookup helpers', () => {
    expect(CONTENT_PACK_NATIONS).toHaveLength(9);
    for (const id of EXPECTED_NATIONS) {
      expect(CONTENT_PACK_BY_ID[id]).toBeDefined();
      expect(getNationContentPack(id.toUpperCase())?.id).toBe(id);
      expect(getContentPackLeaderForYear(id, 2000)).toBeDefined();
      expect(getContentPackCommanders(id).length).toBeGreaterThan(0);
    }

    expect(GLOBAL_EVENTS_2000_2026.length).toBeGreaterThan(0);
    const firstEra = GLOBAL_EVENTS_2000_2026[0].era;
    expect(getGlobalEventsForEra(firstEra).length).toBeGreaterThan(0);
    expect(getContentPackMinistersForYear('sau', 2000).length).toBeGreaterThanOrEqual(0);

    const portraitsA = getAllContentPackPortraitIds();
    const portraitsB = getAllContentPackPortraitIds();
    expect(portraitsA.length).toBeGreaterThanOrEqual(9);
    expect(portraitsA).toEqual(portraitsB);
  });
});
