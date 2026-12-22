import { describe, expect, it } from 'vitest';
import { createWorld } from '../world';

describe('P1.6 starting world tension', () => {
  it('starts historical campaign at 6% world tension', () => {
    const w = createWorld(20000101);
    expect(w.worldTension).toBe(6);
    expect(w.tension).toBe(6);
  });
});
