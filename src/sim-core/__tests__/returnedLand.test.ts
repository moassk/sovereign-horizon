import { describe, expect, it } from 'vitest';
import { getZoneTiles } from '../../data/tiles';
import { startWar } from '../actions';
import { decideSeizedNations, ensureZoneOccupation, hasFallen, seizeTile } from '../occupation';
import { createWorld, getCountryStrategicZones, getZoneOwner } from '../index';
import { getTileOwner } from '../theater';
import type { WorldState } from '../types';

/** The Saudis and the Americans fight Iraq, which holds one zone that is Saudi by birth or by treaty. */
function world(land: 'home' | 'annexed', playerId: string | null) {
  const w = createWorld(20261224);
  const [sau, irq, usa] = ['SAU', 'IRQ', 'USA'].map((id) => w.index[id]);
  w.player = playerId === null ? -1 : w.index[playerId];
  const zoneId = land === 'home' ? getCountryStrategicZones(sau)[1].id : getCountryStrategicZones(w.index['KWT']).at(-1)!.id;
  if (land === 'annexed') w.annexedZones[zoneId] = { owner: sau, from: w.index['KWT'], day: 0 };
  startWar(w, irq, sau, [], 0.8, true);
  startWar(w, usa, irq, [], 0.8, true);
  w.zoneControl[zoneId] = irq;
  ensureZoneOccupation(w, zoneId);
  return { w, sau, irq, usa, zoneId };
}
const takeAll = (w: WorldState, zoneId: string, captor: number, enemy: number) => {
  for (const t of getZoneTiles(zoneId)) if (getTileOwner(w, t.id) === enemy) seizeTile(w, t.id, captor, enemy);
};

describe('land that a partner takes back', () => {
  for (const land of ['home', 'annexed'] as const) {
    for (const player of ['SAU', null] as const) {
      it(`returns to its owner at once and binds nobody: ${land}, ${player ? 'player' : 'AI'}`, () => {
        const { w, sau, irq, usa, zoneId } = world(land, player);
        expect(hasFallen(w, sau)).toBe(false);
        takeAll(w, zoneId, usa, irq);
        expect(getZoneOwner(w, zoneId)).toBe(sau);
        expect(getZoneTiles(zoneId).every((t) => getTileOwner(w, t.id) === sau)).toBe(true);
        expect(w.zoneOccupation[zoneId]).toBeUndefined();
        expect(decideSeizedNations(w, usa)).toEqual([]);
        expect(w.puppets.filter((p) => p.active)).toHaveLength(0);
      });
    }
  }

  it('leaves the enemy the tiles it still holds', () => {
    const { w, sau, irq, usa, zoneId } = world('home', 'SAU');
    const tiles = getZoneTiles(zoneId);
    expect(tiles.length).toBeGreaterThan(3);
    for (const t of tiles) {
      if (getZoneOwner(w, zoneId) === sau) break;
      seizeTile(w, t.id, usa, irq);
    }
    expect(getZoneOwner(w, zoneId)).toBe(sau);
    const left = tiles.filter((t) => getTileOwner(w, t.id) === irq);
    expect(left.length).toBeGreaterThan(0);
    seizeTile(w, left[0].id, usa, irq);
    expect(getTileOwner(w, left[0].id)).toBe(sau);
  });

  it('never makes a nation that still stands a subject, also when a third power took the land', () => {
    for (const land of ['home', 'annexed'] as const) {
      const { w, sau, usa, zoneId } = world(land, 'SAU');
      // As the old rule left it: the great power holds the zone.
      w.relations[usa * w.n + sau] = 60;
      w.zoneControl[zoneId] = usa;
      ensureZoneOccupation(w, zoneId);
      expect(decideSeizedNations(w, usa)).toEqual([{ nation: sau, outcome: 'freed' }]);
      expect(getZoneOwner(w, zoneId)).toBe(sau);
      expect(w.puppets.filter((p) => p.active)).toHaveLength(0);
    }
  });
});
