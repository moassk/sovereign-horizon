import { describe, expect, it } from 'vitest';
import { choiceFrames } from '../choiceFrames';

const card = (id: string, x: number, y = 0) => ({ id, x, y });

describe('the frame of a «choose one» group', () => {
  it('is one frame when its cards stand together', () => {
    const { frames, bridges } = choiceFrames([card('a', 0), card('b', 200)], [card('a', 0), card('b', 200), card('c', 400)], 100, 50);
    expect(frames).toEqual([{ x: -7, y: -7, width: 314, height: 64 }]);
    expect(bridges).toEqual([]);
  });
  it('never takes in a card that is no part of the choice', () => {
    const all = [card('a', 0), card('other', 200), card('b', 400)];
    const { frames, bridges } = choiceFrames([all[0], all[2]], all, 100, 50);
    expect(frames).toHaveLength(2);
    for (const f of frames) expect(f.x >= 300 || f.x + f.width <= 200).toBe(true);
    expect(bridges).toEqual([{ x1: 107, x2: 393, y: -7 }]);
  });
});
