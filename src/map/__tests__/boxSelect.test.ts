import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { getCountryStrategicZones, type DivisionUnit, type NavalFleet, type StrategicZoneDef } from '../../sim-core';
import { boxBetween, classifyPointerGesture, divisionsInBox, DRAG_THRESHOLD_PX, isDragGesture } from '../boxSelect';
import { buildScene, mergeFleetsBySeaZone, type SceneInput } from '../markerScene';

describe('U3 — box selection, click vs drag, unit lenses, and fleet frames', () => {
  it('classifies short clicks vs drags around the pixel threshold', () => {
    expect(isDragGesture({ x: 100, y: 100 }, { x: 103, y: 103 })).toBe(false);
    expect(classifyPointerGesture({ x: 100, y: 100 }, { x: 102, y: 101 })).toBe('click');
    expect(isDragGesture({ x: 100, y: 100 }, { x: 100 + DRAG_THRESHOLD_PX, y: 100 })).toBe(true);
    expect(classifyPointerGesture({ x: 100, y: 100 }, { x: 120, y: 115 })).toBe('drag');
  });

  it('selects all own divisions whose projected position lies inside the drag box', () => {
    const zones = getCountryStrategicZones(0);
    const z1 = zones[0]!;
    const z2 = zones[zones.length - 1]!;
    const divs = [
      { id: 1, zoneId: z1.id },
      { id: 2, zoneId: z2.id },
    ] as unknown as DivisionUnit[];

    const project = (lng: number, lat: number) => ({ x: lng * 10, y: lat * 10 });
    const box = boxBetween(
      { x: z1.lng * 10 - 5, y: z1.lat * 10 - 5 },
      { x: z1.lng * 10 + 5, y: z1.lat * 10 + 5 },
    );
    const picked = divisionsInBox(divs, box, project);
    expect(picked).toContain(1);
    if (Math.abs(z1.lng - z2.lng) > 1 || Math.abs(z1.lat - z2.lat) > 1) {
      expect(picked).not.toContain(2);
    }
  });

  it('filters map markers strictly by F1 (land), F2 (navy), F3 (air), F4 (supply)', () => {
    const zone = { id: 'SAU_RIYADH', nameAr: 'الرياض', lng: 46.7, lat: 24.7, countryIndex: 1 } as StrategicZoneDef;
    const fleet1 = { id: 1, countryIndex: 1, nameAr: 'أسطول 1', warships: 4, transportShips: 2, lng: 50, lat: 27, seaZoneId: 'arabian_gulf', mission: 'supremacy' } as unknown as NavalFleet;
    const fleet2 = { id: 2, countryIndex: 1, nameAr: 'أسطول 2', warships: 3, transportShips: 1, lng: 50.5, lat: 27.2, seaZoneId: 'arabian_gulf', mission: 'supremacy' } as unknown as NavalFleet;
    const base: SceneInput = {
      playerCountry: 1,
      battles: [],
      stacks: [{ zone, ownerIndex: 1, divs: [{ id: 10, supplyStatus: 90 } as DivisionUnit] }],
      selectedDivisionIds: [],
      playerName: null,
      targets: [],
      etas: [],
      air: [{ zoneId: 'SAU_RIYADH', coords: { lng: 46.7, lat: 24.7, nameAr: 'الرياض' }, fighters: 12, cas: 4, playerHas: true }],
      fleets: [fleet1, fleet2],
      convoys: [],
      day: 0,
      navyLens: false,
    };
    const project = (lng: number, lat: number) => ({ x: lng * 10, y: lat * 10 });

    const f1 = buildScene({ ...base, unitLens: 'army' }, 4.5, project).map((m) => m.data.kind);
    expect(f1).toEqual(['counter']);

    const f2 = buildScene({ ...base, unitLens: 'navy', navyLens: true }, 4.5, project);
    expect(f2.map((m) => m.data.kind)).toEqual(['fleet']);
    // Two fleets in the same sea zone merge into one marker with summed ships
    const merged = f2[0]!.data;
    expect(merged.kind === 'fleet' && merged.fleet.warships).toBe(7);
    expect(merged.kind === 'fleet' && merged.mergedCount).toBe(2);

    const f3 = buildScene({ ...base, unitLens: 'air' }, 4.5, project).map((m) => m.data.kind);
    expect(f3).toEqual(['air']);

    const f4 = buildScene({ ...base, unitLens: 'supply' }, 4.5, project).map((m) => m.data.kind);
    expect(f4).toEqual([]);

    expect(mergeFleetsBySeaZone([fleet1, fleet2])).toHaveLength(1);
  });

  it('never gives friendly foreign fleets a red frame', async () => {
    const { fleetBadgeShape } = await import('../TacticalMapOverlay');
    expect(fleetBadgeShape(false, false, false)).not.toContain('contested-red');
    expect(fleetBadgeShape(false, true, false)).not.toContain('contested-red');
    expect(fleetBadgeShape(false, false, true)).toContain('contested-red');
  });

  it('sends occupyZone with all selected divisions on right-click of an enemy zone at war', async () => {
    const { buildRightClickZoneCommands } = await import('../boxSelect');
    const enemyCmds = buildRightClickZoneCommands({
      playerCountry: 1,
      divisionIds: [10, 11, 12],
      targetZoneId: 'YEM_SANAA',
      targetTileId: 'YEM_SANAA_0',
      zoneOwner: 2,
      wars: [{ attacker: 1, defender: 2 }],
    });
    expect(enemyCmds).toEqual([
      { type: 'occupyZone', country: 1, divisionIds: [10, 11, 12], zoneId: 'YEM_SANAA' },
    ]);

    const friendlyCmds = buildRightClickZoneCommands({
      playerCountry: 1,
      divisionIds: [10, 11],
      targetZoneId: 'SAU_RIYADH',
      targetTileId: 'SAU_RIYADH_0',
      zoneOwner: 1,
      wars: [{ attacker: 1, defender: 2 }],
    });
    expect(friendlyCmds).toEqual([
      { type: 'moveDivision', country: 1, divisionId: 10, targetZoneId: 'SAU_RIYADH', targetTileId: 'SAU_RIYADH_0' },
      { type: 'moveDivision', country: 1, divisionId: 11, targetZoneId: 'SAU_RIYADH', targetTileId: 'SAU_RIYADH_0' },
    ]);
  });
});
