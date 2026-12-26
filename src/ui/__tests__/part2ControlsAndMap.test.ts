import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getCountryStrategicZones, type DivisionTemplate, type DivisionUnit } from '../../sim-core';
import { buildScene, type DivisionStack } from '../../map/markerScene';
import { summarizeDivisionEquipment } from '../../map/TacticalDivisionCounters';
import { computeDragPanDelta, panDirectionFromKey, shouldEdgePan } from '../../map/TacticalMapOverlay';
import { usePoliticalColorsStore } from '../../map/worldMapLayers';
import { getNationDecisionCount } from '../FileTreeModal';
import { isTypingTarget } from '../keyboard';
import { selectUnitLens, useUnitLens } from '../LensBar';
import { useSimStore } from '../store';
import { DEFAULT_SETTINGS } from '../storeSettings';

function fakeDiv(id: number, owner: number, zoneId: string): DivisionUnit {
  return {
    id,
    nameAr: `فرقة ${id}`,
    countryIndex: owner,
    templateId: 'armor_div',
    zoneId,
    targetZoneId: null,
    moveProgress: 0,
    moveSeaZoneId: null,
    organization: 80,
    strength: 100,
    supplyStatus: 100,
    generalId: null,
    experience: 0,
    createdDay: 0,
    stats: {
      softAttack: 10,
      hardAttack: 8,
      defense: 12,
      breakthrough: 8,
      armor: 10,
      piercing: 8,
      organization: 80,
      speed: 6,
      supplyUse: 1,
      combatWidth: 20,
      manpower: 5000,
    },
  } as unknown as DivisionUnit;
}

describe('Part 2 — Controls, Map Counters, Zoom Tiers & Saudi Tree Count', () => {
  it('item 3: F1 resets map lens to political and disables political coloring', () => {
    useSimStore.getState().setLens('economy');
    usePoliticalColorsStore.getState().setOn(true);
    useUnitLens.getState().setLens('navy');

    selectUnitLens('army');

    expect(useUnitLens.getState().lens).toBe('army');
    expect(useSimStore.getState().lens).toBe('political');
    expect(usePoliticalColorsStore.getState().on).toBe(false);
  });

  it('item 4: supports WASD (including Arabic layout physical codes) and Arrow keys, blocked when typing', () => {
    expect(panDirectionFromKey('w', 'KeyW')).toBe('up');
    expect(panDirectionFromKey('ص', 'KeyW')).toBe('up');
    expect(panDirectionFromKey('س', 'KeyS')).toBe('down');
    expect(panDirectionFromKey('ش', 'KeyA')).toBe('left');
    expect(panDirectionFromKey('ي', 'KeyD')).toBe('right');
    expect(panDirectionFromKey('ArrowUp', 'ArrowUp')).toBe('up');
    expect(panDirectionFromKey('ArrowRight', 'ArrowRight')).toBe('right');
    expect(isTypingTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isTypingTarget({ tagName: 'TEXTAREA' })).toBe(true);
    expect(isTypingTarget({ tagName: 'CANVAS' })).toBe(false);
  });

  it('item 5: gentler default right-drag speed (0.55) and disables edge-pan while dragging', () => {
    expect(DEFAULT_SETTINGS.mapDragSpeed).toBe(0.55);
    const [dx, dy] = computeDragPanDelta(100, -40, 0.55);
    expect(dx).toBeCloseTo(-55, 5);
    expect(dy).toBeCloseTo(22, 5);
    expect(shouldEdgePan({ legacyMapControls: false, pointerActive: true, isDragging: false, buttons: 0 })).toBe(true);
    expect(shouldEdgePan({ legacyMapControls: false, pointerActive: true, isDragging: true, buttons: 0 })).toBe(false);
    expect(shouldEdgePan({ legacyMapControls: false, pointerActive: true, isDragging: false, buttons: 2 })).toBe(false);
  });

  it('item 6 & 7: hides units at far zoom, merges at middle zoom, separates each division with equipment at near zoom', () => {
    const SAU = COUNTRY_INDEX_BY_ID.SAU;
    const z0 = getCountryStrategicZones(SAU)[0]!;
    const stacks: DivisionStack[] = [
      { zone: z0, ownerIndex: SAU, divs: [fakeDiv(1, SAU, z0.id), fakeDiv(2, SAU, z0.id), fakeDiv(3, SAU, z0.id)] },
    ];
    const project = () => ({ x: 640, y: 360 });
    const baseInput = {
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
      day: 1,
      navyLens: false,
      unitLens: 'army' as const,
    };

    // Far zoom: hidden
    expect(buildScene(baseInput, 1.5, project).filter((m) => m.data.kind === 'counter')).toHaveLength(0);

    // Middle zoom: merged into 1 counter with 3 divisions
    const midCounters = buildScene(baseInput, 3.0, project).filter((m) => m.data.kind === 'counter');
    expect(midCounters).toHaveLength(1);
    if (midCounters[0]!.data.kind === 'counter') {
      expect(midCounters[0]!.data.stack.divs).toHaveLength(3);
    }

    // Near zoom: separated into 3 individual division cards
    const nearCounters = buildScene(baseInput, 5.0, project).filter((m) => m.data.kind === 'counter');
    expect(nearCounters).toHaveLength(3);
    for (const c of nearCounters) {
      if (c.data.kind === 'counter') expect(c.data.stack.divs).toHaveLength(1);
    }

    // Equipment summary
    const tpl: DivisionTemplate = {
      id: 'armor_div',
      nameAr: 'مدرعة',
      battalions: ['armor', 'armor', 'infantry', 'artillery'],
      supportCompanies: [],
    };
    expect(summarizeDivisionEquipment(tpl, 'armor')).toEqual([
      { kind: 'armor', count: 2 },
      { kind: 'artillery', count: 1 },
      { kind: 'infantry', count: 1 },
    ]);
  });

  it('item 8: Saudi decision count is unified at 49 (46 tree + 3 satellites)', () => {
    expect(getNationDecisionCount('SAU')).toBe(49);
  });
});
