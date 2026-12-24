import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { divisionCapabilities } from '../combat';
import { createWorld, hashWorld, stepDay } from '../index';
import { exportWorldState, importWorldState } from '../serialize';
import { terrainPenalty } from '../terrainPenalty';
import { assignTerrainKit, purchaseTerrainKit, startTerrainTraining, TRAINING_DAYS } from '../terrainPrep';

describe('4D2.1 — terrain training and equipment', () => {
  it('takes time and Army XP, and lowers the river penalty with amphibious equipment', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;
    const div = w.divisions[sau][0];
    const river = () => {
      const { heavyShare, capabilities } = divisionCapabilities(w, div);
      return terrainPenalty('river', heavyShare, capabilities).penaltyPct;
    };
    const before = river();
    const xp = w.armyXp[sau];
    expect(startTerrainTraining(w, sau, div.id, 'river').ok).toBe(true);
    expect(w.armyXp[sau]).toBeLessThan(xp);
    for (let i = 0; i < TRAINING_DAYS - 1; i++) stepDay(w);
    expect(div.terrainTraining).toBeUndefined();
    stepDay(w);
    expect(div.terrainTraining).toBe('river');

    expect(purchaseTerrainKit(w, sau, 'river', 500).ok).toBe(true);
    expect(assignTerrainKit(w, sau, div.id, 'river').ok).toBe(true);
    // Floors cap it: this division already has an engineer company.
    expect(before - river()).toBeGreaterThanOrEqual(20);
    expect(river()).toBeLessThanOrEqual(2);
    expect(hashWorld(importWorldState(exportWorldState(w)))).toBe(hashWorld(w));
  });
});
