import type { SimSpeed } from './protocol';

export interface SpeedState {
  speed: SimSpeed;
  paused: boolean;
  lastActiveSpeed: Exclude<SimSpeed, 0>;
  pauseLocked: boolean;
  resumeSpeedBeforeLock: SimSpeed | null;
  resumePausedBeforeLock: boolean | null;
}

/**
 * Speed change. A speed button also resumes the clock; `keepPaused` (the + and -
 * keys) only changes the speed, so a paused game stays paused, also once an
 * open modal releases its pause lock.
 */
export function applySetSpeed(state: SpeedState, speed: SimSpeed, keepPaused = false): SpeedState {
  if (speed === 0) return { ...state, speed, paused: true };
  const next = { ...state, speed, lastActiveSpeed: speed };
  if (state.pauseLocked) {
    next.resumeSpeedBeforeLock = speed;
    if (!keepPaused) next.resumePausedBeforeLock = false;
    next.paused = true;
  } else if (!keepPaused) {
    next.paused = false;
  }
  return next;
}
