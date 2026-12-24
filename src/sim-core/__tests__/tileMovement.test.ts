import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getTile, getZoneTiles } from '../../data/tiles';
import { dailyTheaterAndCombatTick } from '../combat';
import {
  createWorld,
  exportWorldState,
  hashWorld,
  importWorldState,
  moveDivision,
  startWar,
  stepDay,
} from '../index';
import { captureTile, cleanTileControl, getTileOwner, getZoneOwner } from '../theater';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  const div = w.divisions[sau][0];
  w.divisions[sau] = [div];
  Object.assign(div, { zoneId: 'SAU_eastern', targetZoneId: null, moveProgress: 0 });
  return { w, sau, irq, div };
}

describe('3D2.2 — tile movement and ownership', () => {
  it('walks from the Eastern Province to Riyadh in 3 to 4 tile steps', () => {
    const { w, sau, div } = setup();
    expect(moveDivision(w, sau, div.id, 'SAU_riyadh').ok).toBe(true);
    const steps = div.path!.length;
    expect(steps).toBeGreaterThanOrEqual(3);
    expect(steps).toBeLessThanOrEqual(4);
    const visited = new Set<string>();
    for (let day = 0; day < 30 && div.targetZoneId; day++) {
      dailyTheaterAndCombatTick(w);
      if (div.tileId) visited.add(div.tileId);
    }
    expect(visited.size).toBe(steps);
    expect([div.zoneId, div.tileId, div.targetZoneId]).toEqual(['SAU_riyadh', 'SAU_riyadh', null]);
  });

  it('flips a zone only with its city tile and more than half of its tiles', () => {
    const { w, sau, irq } = setup();
    startWar(w, sau, irq, [], 0.8);
    const tiles = getZoneTiles('IRQ_mosul');
    const others = tiles.filter((t) => !t.main);
    const half = Math.floor(tiles.length / 2);
    for (const t of others) captureTile(w, t.id, sau);
    expect(others.length).toBeGreaterThan(half);
    expect(getZoneOwner(w, 'IRQ_mosul')).toBe(irq); // the city still holds
    for (const t of others) captureTile(w, t.id, irq);
    captureTile(w, 'IRQ_mosul', sau);
    expect(getZoneOwner(w, 'IRQ_mosul')).toBe(irq); // the city alone is not enough
    let flipped = false;
    for (const t of others.slice(0, half)) flipped = captureTile(w, t.id, sau) || flipped;
    expect(flipped).toBe(true);
    expect(getZoneOwner(w, 'IRQ_mosul')).toBe(sau);
    // The tiles never taken stay with their holder.
    for (const t of others.slice(half)) expect(getTileOwner(w, t.id)).toBe(irq);
  });

  it('gives tiles back when the war is over', () => {
    const { w, sau, irq } = setup();
    startWar(w, sau, irq, [], 0.8);
    const tile = getZoneTiles('IRQ_mosul').find((t) => !t.main)!;
    captureTile(w, tile.id, sau);
    w.wars = [];
    cleanTileControl(w);
    expect(getTileOwner(w, tile.id)).toBe(irq);
  });

  it('keeps tiles and paths through save and load, and stays deterministic', () => {
    const run = () => {
      const { w, sau, irq, div } = setup();
      startWar(w, sau, irq, [], 0.8);
      moveDivision(w, sau, div.id, 'SAU_riyadh');
      captureTile(w, getZoneTiles('IRQ_mosul')[1].id, sau);
      for (let d = 0; d < 3; d++) stepDay(w);
      return w;
    };
    const w = run();
    expect(hashWorld(run())).toBe(hashWorld(w));
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    for (let d = 0; d < 10; d++) {
      stepDay(w);
      stepDay(loaded);
    }
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });

  it('keeps every tile id resolvable', () => {
    expect(getTile('SAU_riyadh.3')?.zoneId).toBe('SAU_riyadh');
  });
});
