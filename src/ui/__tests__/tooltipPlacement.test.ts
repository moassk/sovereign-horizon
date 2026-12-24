import { describe, expect, it } from 'vitest';
import { placeTooltip } from '../components/InstantTooltip';

const size = { width: 240, height: 180 };
const viewport = { width: 1280, height: 720 };
type Box = { left: number; top: number; right: number; bottom: number };

function overlaps(pos: { left: number; top: number }, b: Box) {
  return (
    pos.left < b.right && pos.left + size.width > b.left && pos.top < b.bottom && pos.top + size.height > b.top
  );
}

describe('cursor tooltip placement', () => {
  it('never covers the hovered control and stays on screen', () => {
    for (const x of [20, 300, 900, 1260]) {
      for (const y of [20, 200, 360, 520, 700]) {
        const button = { left: x - 60, right: x + 60, top: y - 16, bottom: y + 16 };
        const pos = placeTooltip({ x, y }, button, size, viewport);
        expect(overlaps(pos, button)).toBe(false);
        expect(pos.left).toBeGreaterThanOrEqual(0);
        expect(pos.top).toBeGreaterThanOrEqual(0);
        expect(pos.left + size.width).toBeLessThanOrEqual(viewport.width);
        expect(pos.top + size.height).toBeLessThanOrEqual(viewport.height);
      }
    }
  });

  it('opens to the left of the cursor in RTL and flips at the left edge', () => {
    expect(placeTooltip({ x: 900, y: 100 }, null, size, viewport).left).toBeLessThan(900);
    expect(placeTooltip({ x: 40, y: 100 }, null, size, viewport).left).toBeGreaterThan(40);
  });
});
