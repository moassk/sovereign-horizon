import { describe, expect, it } from 'vitest';
import { enqueueCommand, flushCommands } from '../engine';
import { BUILDING_DEFS, buildingPriceB, getCountryBuildingsRecord } from '../construction';
import { createWorld } from '../world';

const PLAYER = 0;

function world() {
  const w = createWorld(7);
  w.player = PLAYER;
  // Both need research since the generations came (generations.test.ts).
  w.research[PLAYER].done.push('fixed_radar', 'fixed_air_defense');
  w.treasury[PLAYER] = 100;
  return w;
}

function order(w: ReturnType<typeof world>, extra: { max?: boolean; toTop?: boolean }, buildingType: 'radar' | 'antiAir') {
  enqueueCommand(w, { type: 'queueBuilding', country: PLAYER, buildingType, ...extra });
  flushCommands(w);
}

describe('quick build orders', () => {
  it('queues the maximum and charges every project', () => {
    const w = world();
    const cost = buildingPriceB(w, PLAYER, 'radar');
    const room = Math.min(8, BUILDING_DEFS.radar.maxCount - getCountryBuildingsRecord(w, PLAYER).radar);
    order(w, { max: true }, 'radar');
    expect(w.buildQueue[PLAYER]).toHaveLength(room);
    expect(w.treasury[PLAYER]).toBeCloseTo(100 - room * cost, 5);
  });

  it('stops the maximum order when the money runs out', () => {
    const w = world();
    w.treasury[PLAYER] = buildingPriceB(w, PLAYER, 'radar') * 2 + 0.1;
    order(w, { max: true }, 'radar');
    expect(w.buildQueue[PLAYER]).toHaveLength(2);
    expect(w.treasury[PLAYER]).toBeCloseTo(0.1, 5);
  });

  it('puts a top order ahead of the queue without touching its progress', () => {
    const w = world();
    order(w, {}, 'antiAir');
    w.buildQueue[PLAYER][0].progress = 50;
    order(w, { toTop: true }, 'radar');
    expect(w.buildQueue[PLAYER].map((q) => q.type)).toEqual(['radar', 'antiAir']);
    expect(w.buildQueue[PLAYER][1].progress).toBe(50);
  });

  it('reports a refused order and charges nothing', () => {
    const w = world();
    w.treasury[PLAYER] = 0;
    order(w, { max: true, toTop: true }, 'radar');
    expect(w.buildQueue[PLAYER]).toHaveLength(0);
    expect(w.treasury[PLAYER]).toBe(0);
    expect(w.lastCommandError?.code).toBe('BUILD_REJECTED');
  });
});
