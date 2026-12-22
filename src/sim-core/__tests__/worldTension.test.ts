import { describe, expect, it } from 'vitest';
import { adjustWorldTension } from '../util';
import { createWorld } from '../world';

describe('P1.6 starting world tension', () => {
  it('starts historical campaign at 6% world tension', () => {
    const w = createWorld(20000101);
    expect(w.worldTension).toBe(6);
    expect(w.tension).toBe(6);
  });
});

describe('P2.12 single world-tension adjuster', () => {
  it('updates both worldTension and tension immediately and clamps to [0, 100]', () => {
    const w = createWorld(20000101);
    const raised = adjustWorldTension(w, 7.25, 'test_spike');
    expect(raised).toBe(13.25);
    expect(w.worldTension).toBe(13.25);
    expect(w.tension).toBe(13.25);

    const lowered = adjustWorldTension(w, -50, 'test_cool');
    expect(lowered).toBe(0);
    expect(w.worldTension).toBe(0);
    expect(w.tension).toBe(0);

    const capped = adjustWorldTension(w, 150, 'test_cap');
    expect(capped).toBe(100);
    expect(w.worldTension).toBe(100);
    expect(w.tension).toBe(100);
  });
});
