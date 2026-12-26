import { projectLimit } from '../construction';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { aiForces } from '../ai/forcesAi';
import { createWorld, startWar } from '../index';

describe('3E.2 — AI buildings, navy, air and mercenaries', () => {
  it('uses all of them at war under the player rules, and stands down at peace', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = -1;
    startWar(w, sau, irq, [], 0.8);
    w.treasury[sau] = 500;
    w.debtToGdp[sau] = 30;
    while (w.divisions[sau].length > 1) w.divisions[sau].pop();
    const treasury = w.treasury[sau];

    aiForces(w, sau);
    // Every project it can work on at the same time, and none that would wait (N2.1).
    expect(w.buildQueue[sau].length).toBe(projectLimit(w, sau));
    expect(w.fleets.some((f) => f.countryIndex === sau)).toBe(true);
    expect(w.airAssignments.some((a) => a.countryIndex === sau)).toBe(true);
    expect(w.mercenaryContracts.some((m) => m.countryIndex === sau && m.active)).toBe(true);
    expect(w.treasury[sau]).toBeLessThan(treasury);

    w.wars = [];
    aiForces(w, sau);
    expect(w.airAssignments.some((a) => a.countryIndex === sau)).toBe(false);
    expect(w.mercenaryContracts.some((m) => m.countryIndex === sau && m.active)).toBe(false);
  });
});
