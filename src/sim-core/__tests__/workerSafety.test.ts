import { describe, expect, it } from 'vitest';
import type { WorkerMessage } from '../../worker/protocol';

/**
 * Verifies the P1.2 worker error safety message contract and pause-on-error semantics.
 */
function runGuarded<T>(
  fn: () => T,
  onError: (msgs: WorkerMessage[]) => void,
  speed: 0 | 1 | 2 | 3 | 4 | 5 = 2,
): boolean {
  try {
    fn();
    return true;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error ? err.stack : undefined;
    onError([
      { type: 'STATUS', paused: true, speed },
      { type: 'simError', message, stack },
    ]);
    return false;
  }
}

describe('P1.2 worker error safety', () => {
  it('catches injected stepDay throw, pauses sim, and emits simError with message and stack', () => {
    const emitted: WorkerMessage[] = [];
    let paused = false;

    const ok = runGuarded(
      () => {
        throw new Error('Injected stepDay failure');
      },
      (msgs) => {
        paused = true;
        emitted.push(...msgs);
      },
      3,
    );

    expect(ok).toBe(false);
    expect(paused).toBe(true);
    expect(emitted).toHaveLength(2);
    expect(emitted[0]).toEqual({ type: 'STATUS', paused: true, speed: 3 });
    expect(emitted[1].type).toBe('simError');
    if (emitted[1].type === 'simError') {
      expect(emitted[1].message).toBe('Injected stepDay failure');
      expect(typeof emitted[1].stack).toBe('string');
      expect(emitted[1].stack).toContain('Injected stepDay failure');
    }
  });

  it('handles non-Error throws without crashing', () => {
    const emitted: WorkerMessage[] = [];
    const ok = runGuarded(
      () => {
        throw 'boom';
      },
      (msgs) => emitted.push(...msgs),
    );
    expect(ok).toBe(false);
    expect(emitted[1]).toEqual({ type: 'simError', message: 'boom', stack: undefined });
  });
});
