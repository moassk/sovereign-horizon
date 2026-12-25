import { describe, expect, it } from 'vitest';
import type { NavalFleet } from '../../sim-core';
import { layoutMarkers, overlaps, placeBox, type Box, type Marker } from '../markerLayout';
import { buildScene, type SceneInput } from '../markerScene';

const box = (x: number, y: number, w = 76, h = 38): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];

describe('marker layout', () => {
  it('leaves a free box where it is and moves a covered one by the smallest step', () => {
    expect(placeBox(box(0, 0), [box(200, 0)], 100)).toEqual({ dx: 0, dy: 0 });
    // Five pixels of overlap at the bottom: it goes up, not sideways.
    expect(placeBox(box(0, 0), [box(10, 33)], 100)).toEqual({ dx: 0, dy: -8 });
    expect(placeBox(box(0, 0), [box(0, 0, 500, 500)], 100)).toBeNull();
  });

  it('places a crowd without any overlap, and keeps the first marker home', () => {
    const crowd: Marker<number>[] = Array.from({ length: 9 }, (_, i) => ({
      x: i * 6,
      y: i * 4,
      box: box(i * 6, i * 4),
      maxShift: 200,
      data: i,
    }));
    const placed = layoutMarkers(crowd);
    expect(placed).toHaveLength(9);
    expect(placed[0]).toMatchObject({ dx: 0, dy: 0 });
    placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => expect(overlaps(a.box, b.box)).toBe(false)));
  });

  it('drops an optional marker that has no room', () => {
    const big: Marker<string> = { x: 0, y: 0, box: box(0, 0, 400, 400), maxShift: 0, data: 'big' };
    const small = { ...big, box: box(0, 0), maxShift: 20, data: 'small' };
    expect(layoutMarkers([big, { ...small, optional: true }]).map((m) => m.data)).toEqual(['big']);
    expect(layoutMarkers([big, small]).map((m) => m.data)).toEqual(['big', 'small']);
  });
});

describe('map scene', () => {
  const fleet = (id: number, lng: number) =>
    ({ id, countryIndex: 1, nameAr: 'أسطول', warships: 6, transportShips: 10, lng, lat: 0, seaZoneId: 'red_sea', mission: 'supremacy' }) as unknown as NavalFleet;
  const input: SceneInput = {
    playerCountry: 1, battles: [], stacks: [], selectedDivisionIds: [], playerName: { lon: 0, lat: 0, nameAr: 'السعودية' },
    targets: [], etas: [], air: [], fleets: [fleet(1, 0), fleet(2, 2)], convoys: [], day: 0, navyLens: false,
  };
  const project = (lng: number, lat: number) => ({ x: lng * 10, y: lat * 10 });

  it('shows fleets from zoom 3, or in the navy lens, clear of each other and of the name', () => {
    expect(buildScene(input, 2.5, project).map((m) => m.data.kind)).toEqual(['name']);
    expect(buildScene({ ...input, navyLens: true }, 2.5, project)).toHaveLength(3);
    const scene = buildScene(input, 4.5, project);
    expect(scene).toHaveLength(3);
    scene.forEach((a, i) => scene.slice(i + 1).forEach((b) => expect(overlaps(a.box, b.box)).toBe(false)));
  });
});
