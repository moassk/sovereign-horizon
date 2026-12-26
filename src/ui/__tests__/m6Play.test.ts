import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { freshDecision } from '../FocusCompleteCard';

describe('M6: found while playing', () => {
  it('celebrates a decision only on the day it ends, never after a load or a time jump', () => {
    const before = new Set(['a']);
    expect(freshDecision(before, ['a', 'b'], 1)).toBe('b');
    expect(freshDecision(before, ['a'], 1)).toBeNull();
    expect(freshDecision(new Set(), ['a', 'b'], 3653)).toBeNull();
    expect(freshDecision(new Set(), ['a'], -200)).toBeNull();
  });
});
