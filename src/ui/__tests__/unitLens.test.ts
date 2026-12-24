import { describe, expect, it } from 'vitest';
import { keyboardManager } from '../keyboard';
import { registerUnitLensKeys, useUnitLens } from '../LensBar';

describe('F1–F4 lenses', () => {
  it('switches through the central keyboard manager and unregisters', () => {
    const off = registerUnitLensKeys();
    for (const [key, lens] of [['F2', 'navy'], ['F3', 'air'], ['F4', 'supply'], ['F1', 'army']] as const) {
      expect(keyboardManager.handleKeyDown({ key })).toBe(true);
      expect(useUnitLens.getState().lens).toBe(lens);
    }
    off();
    expect(keyboardManager.handleKeyDown({ key: 'F2' })).toBe(false);
    expect(useUnitLens.getState().lens).toBe('army');
  });
});
