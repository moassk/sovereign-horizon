import { describe, expect, it, vi } from 'vitest';
import { buildCountryDetail, createDiffTracker } from '../../sim-core/diff';
import { createWorld } from '../../sim-core';
import { getLandTiles } from '../../data/tiles';
import { COUNTRY_INDEX_BY_ID } from '../../data';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

describe('enemy divisions on the map', () => {
  it('stay visible whichever country is selected', async () => {
    const { visibleDivisionList } = await import('../TacticalMapOverlay');
    const SAU = COUNTRY_INDEX_BY_ID.SAU;
    const YEM = COUNTRY_INDEX_BY_ID.YEM;
    const w = createWorld(7);
    w.player = SAU;
    w.wars.push({
      id: 1, attacker: SAU, defender: YEM, startDay: 0, front: 0, intensity: 1, expeditionary: false,
      lastMilestone: 0, attackerLosses: 0, defenderLosses: 0, eventId: -1,
    });
    const borderTile = getLandTiles().find((t) => t.id.startsWith('YEM_') && t.neighbors.some((n) => n.startsWith('SAU_')));
    if (borderTile) {
      for (const d of w.divisions[YEM]) {
        d.tileId = borderTile.id;
        d.zoneId = borderTile.zoneId;
      }
    }

    const snap = createDiffTracker().snapshot(w, SAU);
    const enemy = snap.playerDetail!.enemyForces!;
    expect(enemy.map((f) => f.countryIndex)).toEqual([YEM]);
    expect(enemy[0].divisions.length).toBe(w.divisions[YEM].length);

    const shown = visibleDivisionList(snap.playerDetail, snap.selectedDetail, SAU, SAU);
    expect(shown.filter((d) => d.countryIndex === YEM).length).toBe(w.divisions[YEM].length);

    // Selecting the enemy itself does not draw its divisions twice.
    const again = visibleDivisionList(snap.playerDetail, buildCountryDetail(w, YEM), YEM, SAU);
    expect(again.length).toBe(shown.length);
  });

  it('shows no foreign divisions in peace', async () => {
    const { visibleDivisionList } = await import('../TacticalMapOverlay');
    const w = createWorld(7);
    w.player = COUNTRY_INDEX_BY_ID.SAU;
    const snap = createDiffTracker().snapshot(w, w.player);
    expect(visibleDivisionList(snap.playerDetail, null, w.player, w.player)).toEqual(snap.playerDetail!.divisions);
  });
});
