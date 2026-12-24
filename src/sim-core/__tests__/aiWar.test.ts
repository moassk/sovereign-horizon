import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getTile } from '../../data/tiles';
import { aiWarOrders, AI_RESERVE_SHARE } from '../ai/warAi';
import { createWorld, startWar } from '../index';
import { captureTile, divisionTileId, getBorderTiles, getTileOwner } from '../theater';
import type { DivisionUnit, WorldState } from '../types';

function warWithArmy(count: number) {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  startWar(w, sau, irq, [], 0.8);
  const model = w.divisions[irq][0];
  w.divisions[irq] = Array.from({ length: count }, (_, i) => ({ ...model, id: 9000 + i }));
  return { w, sau, irq };
}

const post = (d: DivisionUnit) => (d.targetZoneId ? d.path!.at(-1)! : divisionTileId(d));
/** Puts every division where it was ordered to go. */
function arrive(w: WorldState, c: number): void {
  for (const d of w.divisions[c]) {
    const tile = post(d);
    d.zoneId = getTile(tile)!.zoneId;
    if (tile === d.zoneId) delete d.tileId;
    else d.tileId = tile;
    d.targetZoneId = null;
    delete d.path;
  }
}

describe('3E.1 — AI armies', () => {
  it('leaves no hostile border empty and keeps a reserve behind the front', () => {
    const { w, sau, irq } = warWithArmy(20);
    const border = getBorderTiles(w, irq, sau);
    expect(border.length).toBeGreaterThan(0);
    aiWarOrders(w, irq);
    const posts = w.divisions[irq].map(post);
    // Every border tile is held, or attacked past by a division that faced nothing else.
    const held = (tile: string) =>
      posts.includes(tile) ||
      getTile(tile)!.neighbors.some((n) => getTileOwner(w, n) === sau && posts.includes(n));
    for (const tile of border) expect([tile, held(tile)]).toEqual([tile, true]);
    const behind = posts.filter((p) => !border.includes(p)).length;
    expect(behind).toBeGreaterThanOrEqual(Math.min(20 - border.length, Math.floor(20 * AI_RESERVE_SHARE)));
  });

  it('meets a breakthrough with its reserve', () => {
    const { w, sau, irq } = warWithArmy(20);
    aiWarOrders(w, irq);
    arrive(w, irq);
    const lost = getBorderTiles(w, irq, sau)[0];
    w.divisions[irq] = w.divisions[irq].filter((d) => divisionTileId(d) !== lost);
    captureTile(w, lost, sau);
    aiWarOrders(w, irq);
    expect(w.divisions[irq].some((d) => d.targetZoneId && post(d) === lost)).toBe(true);
  });
});
