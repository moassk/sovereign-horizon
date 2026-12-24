import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createViewer, estimate, intelLevel } from '../fogOfWar';
import { createDiffTracker, createWorld, startWar } from '../index';
import { SAT_BIT } from '../types';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irn = COUNTRY_INDEX_BY_ID['IRN'];
  w.player = sau;
  startWar(w, sau, irn, [], 0.8);
  return { w, sau, irn };
}

describe('4C.1 — fog of war', () => {
  it('leaves a hidden enemy unit out of what the UI receives, until a satellite reveals it', () => {
    const { w, sau, irn } = setup();
    const hidden = w.divisions[irn].find((d) => !createViewer(w, sau).seesDivision(d))!;
    expect(hidden).toBeDefined();
    const sent = () =>
      createDiffTracker().snapshot(w, irn).playerDetail!.enemyForces!.flatMap((f) => f.divisions.map((d) => d.id));
    expect(sent()).not.toContain(hidden.id);
    expect(createDiffTracker().snapshot(w, irn).selectedDetail!.divisions.map((d) => d.id)).not.toContain(hidden.id);
    w.satellites[sau] |= SAT_BIT.sigint;
    expect(sent()).toContain(hidden.id);
  });

  it('knows foreign figures as ranges that narrow with intelligence, and its own exactly', () => {
    const { w, sau, irn } = setup();
    const vague = estimate(w, sau, irn, 1000);
    expect(vague.low).toBeLessThanOrEqual(1000);
    expect(vague.high).toBeGreaterThanOrEqual(1000);
    const before = intelLevel(w, sau, irn);
    w.satellites[sau] |= SAT_BIT.sigint;
    expect(intelLevel(w, sau, irn)).toBeGreaterThan(before);
    const sharp = estimate(w, sau, irn, 1000);
    expect(sharp.high - sharp.low).toBeLessThan(vague.high - vague.low);
    expect(estimate(w, sau, sau, 1000)).toEqual({ guess: 1000, low: 1000, high: 1000 });
  });
});
