import { expect, it } from 'vitest';
import { createWorld } from '../index';
import { hashWorld } from '../hash';

it('hashes -0 as 0, because a save file cannot keep the difference, and still sees real changes', () => {
  const w = createWorld(20261225);
  w.treasury[3] = 0;
  const hash = hashWorld(w);
  w.treasury[3] = -0;
  expect(hashWorld(w)).toBe(hash);
  w.treasury[3] = 0.01;
  expect(hashWorld(w)).not.toBe(hash);
});
