import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applySetSpeed, type SpeedState } from '../speed';

const paused: SpeedState = {
  speed: 2,
  paused: true,
  lastActiveSpeed: 2,
  pauseLocked: false,
  resumeSpeedBeforeLock: null,
  resumePausedBeforeLock: null,
};

describe('changing speed', () => {
  it('keeps a paused game paused for + and -', () => {
    expect(applySetSpeed(paused, 3, true)).toMatchObject({ speed: 3, paused: true, lastActiveSpeed: 3 });
  });

  it('still resumes from a speed button', () => {
    expect(applySetSpeed(paused, 3)).toMatchObject({ speed: 3, paused: false });
  });

  it('leaves a running game running', () => {
    expect(applySetSpeed({ ...paused, paused: false }, 1, true)).toMatchObject({ speed: 1, paused: false });
  });

  it('does not resume after a modal closes, for + and -', () => {
    const locked = { ...paused, pauseLocked: true, resumeSpeedBeforeLock: 2 as const, resumePausedBeforeLock: true };
    expect(applySetSpeed(locked, 4, true)).toMatchObject({
      paused: true,
      resumeSpeedBeforeLock: 4,
      resumePausedBeforeLock: true,
    });
  });

  it('is what the keyboard shortcuts ask for', () => {
    const app = readFileSync(new URL('../../App.tsx', import.meta.url), 'utf8');
    expect(app.match(/setSpeed\(next, true\)/g)).toHaveLength(2);
  });
});
