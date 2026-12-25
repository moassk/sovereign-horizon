import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { startWar } from '../actions';
import { deleteFrontPlan, plansOf, setFrontPlan, startFrontPlan } from '../frontPlans';
import { createDiffTracker, createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, stepDay } from '../index';
import { divisionTileId, getBorderTiles, getTileOwner } from '../theater';
import type { PlayerCommand } from '../index';
import type { CommandErrorNotice, WorldState } from '../types';

const [SAU, YEM] = [COUNTRY_INDEX_BY_ID['SAU'], COUNTRY_INDEX_BY_ID['YEM']];

function world(atWar: boolean): WorldState {
  const w = createWorld(20261225);
  w.player = SAU;
  if (atWar) startWar(w, SAU, YEM, [], 0.8, true);
  const [first, second] = w.generals[SAU].filter((g) => g.role === 'general');
  const ids = w.divisions[SAU].map((d) => d.id);
  first.assignedDivisionIds = ids.slice(0, 4);
  second.assignedDivisionIds = ids.slice(4, 8);
  return w;
}

const generals = (w: WorldState) => w.generals[SAU].filter((g) => g.role === 'general' && g.assignedDivisionIds.length > 0).map((g) => g.id);

function send(w: WorldState, command: PlayerCommand): string | undefined {
  w.lastCommandError = null;
  enqueueCommand(w, command);
  flushCommands(w);
  return (w.lastCommandError as CommandErrorNotice | null)?.messageAr;
}

const taken = (w: WorldState) =>
  Object.values(w.tileControl).filter((o) => o === SAU).length + Object.values(w.zoneControl).filter((o) => o === SAU).length;

describe('E3 — front plans', () => {
  it('spreads the divisions evenly along the front, in peace too', () => {
    const w = world(false);
    expect(send(w, { type: 'setFrontPlan', country: SAU, targetCountry: YEM, generalIds: generals(w) })).toBeUndefined();
    const plan = plansOf(w, SAU)[0];
    expect(plan.commanderId).toBe(w.fieldMarshals[SAU].id);
    expect(plan.frontTiles.slice().sort()).toEqual([...new Set(getBorderTiles(w, SAU, YEM))].sort());
    for (let i = 0; i < 60; i++) stepDay(w);
    const ids = new Set(w.generals[SAU].filter((g) => plan.generalIds.includes(g.id)).flatMap((g) => g.assignedDivisionIds));
    const posts = w.divisions[SAU].filter((d) => ids.has(d.id)).map(divisionTileId).filter((t) => plan.frontTiles.includes(t));
    // The line is covered before any tile gets a second division.
    expect(new Set(posts).size).toBe(Math.min(plan.frontTiles.length, posts.length));
    expect(posts.length).toBeGreaterThanOrEqual(ids.size - Math.ceil(ids.size * 0.25));
    expect(plan.bonusPct).toBeGreaterThan(0);
    expect(send(w, { type: 'startFrontPlan', country: SAU, planId: plan.id })).toContain('حرب');
  });

  it('takes ground without orders by hand, and stops when paused', () => {
    const w = world(true);
    w.divisions[YEM] = w.divisions[YEM].slice(0, 1);
    setFrontPlan(w, SAU, { targetCountry: YEM, generalIds: generals(w) });
    const plan = plansOf(w, SAU)[0];
    for (let i = 0; i < 10; i++) stepDay(w);
    expect(taken(w)).toBe(0);
    expect(send(w, { type: 'startFrontPlan', country: SAU, planId: plan.id })).toBeUndefined();
    const goals = plan.goalTiles.slice();
    for (let i = 0; i < 90 && w.wars.length > 0; i++) stepDay(w);
    expect(taken(w)).toBeGreaterThan(0);
    expect(goals.some((t) => getTileOwner(w, t) === SAU)).toBe(true);

    if (w.wars.length > 0 && plansOf(w, SAU).length > 0) {
      send(w, { type: 'pauseFrontPlan', country: SAU, planId: plan.id });
      const before = taken(w);
      for (let i = 0; i < 20; i++) stepDay(w);
      expect(taken(w)).toBeLessThanOrEqual(before);
    }
  });

  it('lets an order given by hand win until the plan starts again', () => {
    const w = world(true);
    setFrontPlan(w, SAU, { targetCountry: YEM, generalIds: generals(w) });
    const plan = plansOf(w, SAU)[0];
    const div = w.divisions[SAU].find((d) => w.generals[SAU].some((g) => g.assignedDivisionIds.includes(d.id)))!;
    send(w, { type: 'moveDivision', country: SAU, divisionId: div.id, targetZoneId: 'SAU_tabuk' });
    expect(plansOf(w, SAU)[0].releasedDivisionIds).toEqual([div.id]);
    for (let i = 0; i < 40; i++) stepDay(w);
    expect(div.zoneId).toBe('SAU_tabuk');
    expect(startFrontPlan(w, SAU, plan.id).ok).toBe(true);
    expect(plansOf(w, SAU)[0].releasedDivisionIds).toBeUndefined();
  });

  it('frees the divisions when deleted, and says why an order is refused', () => {
    const w = world(true);
    setFrontPlan(w, SAU, { targetCountry: YEM, generalIds: generals(w) });
    const plan = plansOf(w, SAU)[0];
    expect(deleteFrontPlan(w, SAU, plan.id).ok).toBe(true);
    expect(plansOf(w, SAU)).toEqual([]);
    expect(w.generals[SAU].every((g) => g.planTargetIndex === undefined)).toBe(true);
    expect(send(w, { type: 'pauseFrontPlan', country: SAU, planId: plan.id })).toContain('غير موجودة');
    expect(send(w, { type: 'setFrontPlan', country: SAU, targetCountry: COUNTRY_INDEX_BY_ID['EGY'], generalIds: generals(w) })).toContain('حدود');
  });

  it('gives a general to one plan at a time and shows the plans to the player only', () => {
    const w = world(true);
    const ids = generals(w);
    setFrontPlan(w, SAU, { targetCountry: YEM, generalIds: ids });
    setFrontPlan(w, SAU, { targetCountry: COUNTRY_INDEX_BY_ID['IRQ'], generalIds: [ids[0]] });
    expect(plansOf(w, SAU).map((p) => p.generalIds)).toEqual([ids.slice(1), [ids[0]]]);
    stepDay(w);
    expect(createDiffTracker().snapshot(w).playerDetail!.frontPlans!.every((p) => p.countryIndex === SAU)).toBe(true);
  });

  it('goes on the same after a save in the middle of an attack', () => {
    const w = world(true);
    setFrontPlan(w, SAU, { targetCountry: YEM, generalIds: generals(w) });
    startFrontPlan(w, SAU, plansOf(w, SAU)[0].id);
    for (let i = 0; i < 20; i++) stepDay(w);
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    for (let i = 0; i < 20; i++) {
      stepDay(w);
      stepDay(copy);
    }
    expect(hashWorld(copy)).toBe(hashWorld(w));
  });
});
