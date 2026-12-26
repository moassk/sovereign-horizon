import { describe, expect, it } from 'vitest';
import type { SceneMarker } from '../markerScene';
import { freeNamePlace } from '../TacticalSvgLayer';

const marker = (box: [number, number, number, number]) => ({ box }) as unknown as SceneMarker;

describe('the name of an army beside its front line', () => {
  it('sits just above the line when nothing is there', () => {
    expect(freeNamePlace({ x: 200, y: 200 }, '6 فرق · الجيش 1', [])).toEqual({ x: 200, y: 184 });
  });
  it('moves off an arrival label instead of lying under it', () => {
    const at = freeNamePlace({ x: 200, y: 200 }, '6 فرق · الجيش 1', [marker([150, 170, 250, 190])]);
    expect(at).not.toBeNull();
    expect(at!.y + 4 <= 170 || at!.y - 12 >= 190).toBe(true);
  });
  it('is left out when every place is taken', () => {
    expect(freeNamePlace({ x: 200, y: 200 }, '6 فرق · الجيش 1', [marker([0, 0, 400, 400])])).toBeNull();
  });
});
