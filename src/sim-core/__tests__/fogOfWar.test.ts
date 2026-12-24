import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { aiWarOrders } from '../ai/warAi';
import { powerRatio } from '../ai/assess';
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

describe('4C.2 — the AI decides under fog', () => {
  it('gives the same orders whether or not a unit it cannot see exists', () => {
    const orders = (removeHidden: boolean) => {
      const { w, sau, irn } = setup();
      w.player = -1;
      if (removeHidden) w.divisions[sau] = w.divisions[sau].filter((d) => createViewer(w, irn).seesDivision(d));
      aiWarOrders(w, irn);
      return w.divisions[irn].map((d) => [d.id, d.targetZoneId, d.path?.at(-1) ?? null]);
    };
    const { w, sau, irn } = setup();
    expect(w.divisions[sau].some((d) => !createViewer(w, irn).seesDivision(d))).toBe(true);
    expect(orders(true)).toEqual(orders(false));
  });

  it('judges a foreign army by an estimate, not the true figure', () => {
    const { w, sau, irn } = setup();
    const own = powerRatio(w, irn, sau);
    w.satellites[irn] |= SAT_BIT.sigint;
    expect(powerRatio(w, irn, sau)).not.toBe(own);
  });
});
