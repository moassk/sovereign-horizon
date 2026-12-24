import { EQUIPMENT_TYPE_COUNT } from '../types';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { computeDivisionStats } from '../divisions';
import { createWorld, runDays } from '../index';
import { armyBattalions, armyUpkeepCeiling, canAiRaiseDivision } from '../systems/military';

describe('P2.6 — AI army upkeep ceiling', () => {
  it('keeps every AI army at or under its ceiling in every year', () => {
    const w = createWorld(20261224);
    w.player = -1;
    for (let year = 0; year <= 10; year++) {
      const above = w.ids.filter((_, c) => armyBattalions(w, c) > armyUpkeepCeiling(w, c));
      expect([year, above]).toEqual([year, []]);
      runDays(w, 365);
    }
  });

  it('refuses a new division at the ceiling, without money, men or equipment', () => {
    const w = createWorld(20261224);
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const stats = computeDivisionStats(w.divisionTemplates[usa][0]);
    expect(canAiRaiseDivision(w, usa, stats)).toBe(true);

    const room = armyUpkeepCeiling(w, usa) - armyBattalions(w, usa);
    expect(canAiRaiseDivision(w, usa, { ...stats, totalBattalions: room + 1 })).toBe(false);

    const treasury = w.treasury[usa];
    w.treasury[usa] = 0;
    expect(canAiRaiseDivision(w, usa, stats)).toBe(false);
    w.treasury[usa] = treasury;

    w.manpowerPool[usa] = 0;
    expect(canAiRaiseDivision(w, usa, stats)).toBe(false);
    w.manpowerPool[usa] = 1e6;
    w.equipmentStockpile[usa * EQUIPMENT_TYPE_COUNT] = 0;
    expect(canAiRaiseDivision(w, usa, stats)).toBe(false);
  });
});
