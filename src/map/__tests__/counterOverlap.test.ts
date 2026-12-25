import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getCountryStrategicZones } from '../../sim-core';
import type { DivisionUnit } from '../../sim-core';
import { overlaps } from '../markerLayout';
import { buildScene, type DivisionStack } from '../markerScene';

function fakeDiv(id: number, owner: number, zoneId: string): DivisionUnit {
  return {
    id,
    nameAr: `فرقة ${id}`,
    countryIndex: owner,
    templateId: 'infantry_div',
    zoneId,
    tileId: null,
    targetZoneId: null,
    targetTileId: null,
    moveProgress: 0,
    moveSeaZoneId: null,
    airdrop: false,
    railRedeploy: false,
    organization: 80,
    strength: 100,
    entrenchment: 0,
    supplyStatus: 100,
    generalId: null,
    experience: 0,
    stats: {
      softAttack: 10,
      hardAttack: 5,
      defense: 12,
      breakthrough: 8,
      armor: 0,
      piercing: 4,
      organization: 80,
      speed: 4,
      supplyUse: 1,
      combatWidth: 20,
    },
  } as unknown as DivisionUnit;
}

describe('Crowded front counter overlap (Yemen)', () => {
  it('places crowded Saudi and Yemen counters without any overlapping boxes at mid and near zoom', () => {
    const SAU = COUNTRY_INDEX_BY_ID.SAU;
    const YEM = COUNTRY_INDEX_BY_ID.YEM;
    const yemZones = getCountryStrategicZones(YEM);
    const z0 = yemZones[0]!;
    const stacks: DivisionStack[] = [
      { zone: z0, ownerIndex: SAU, divs: [fakeDiv(1, SAU, z0.id)] },
      { zone: { ...z0, id: 'y1', lng: z0.lng + 0.05, lat: z0.lat + 0.03 }, ownerIndex: YEM, divs: [fakeDiv(2, YEM, z0.id)] },
      { zone: { ...z0, id: 'y2', lng: z0.lng - 0.04, lat: z0.lat + 0.02 }, ownerIndex: YEM, divs: [fakeDiv(3, YEM, z0.id)] },
      { zone: { ...z0, id: 's2', lng: z0.lng + 0.02, lat: z0.lat - 0.04 }, ownerIndex: SAU, divs: [fakeDiv(4, SAU, z0.id)] },
    ];

    // Linear projection around Yemen so 0.05 deg is ~4-8 px
    for (const zoom of [5.0, 7.5]) {
      const scale = zoom * 22;
      const project = (lng: number, lat: number) => ({
        x: 640 + (lng - z0.lng) * scale,
        y: 360 - (lat - z0.lat) * scale,
      });
      const placed = buildScene(
        {
          playerCountry: SAU,
          battles: [],
          stacks,
          selectedDivisionIds: [],
          playerName: null,
          targets: [],
          etas: [],
          air: [],
          fleets: [],
          convoys: [],
          day: 10,
          navyLens: false,
          unitLens: 'army',
        },
        zoom,
        project,
      ).filter((m) => m.data.kind === 'counter');

      expect(placed.length).toBeGreaterThanOrEqual(2);
      for (let i = 0; i < placed.length; i++) {
        for (let j = i + 1; j < placed.length; j++) {
          expect(overlaps(placed[i]!.box, placed[j]!.box)).toBe(false);
        }
      }
    }
  });
});
