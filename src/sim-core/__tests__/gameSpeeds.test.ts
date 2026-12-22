import { describe, expect, it } from 'vitest';
import { createWorld, hashWorld, stepDay } from '..';
import type { SimSpeed } from '../../worker/protocol';
import { advanceDayAccumulator, DAYS_PER_SECOND, SECONDS_PER_DAY } from '../../worker/sim.worker';

const LOOP_TICK_SEC = 0.04; // 40ms worker loop interval

describe('P2.1 re-timed game speeds', () => {
  const expectedSecondsPerDay: Array<[Exclude<SimSpeed, 0>, number]> = [
    [1, 3],
    [2, 2],
    [3, 1],
    [4, 0.75],
    [5, 0.5],
  ];

  it('matches target real-time seconds per day and ticks per second within 10% for every speed', () => {
    expect(DAYS_PER_SECOND[0]).toBe(0);

    for (const [speed, targetSecPerDay] of expectedSecondsPerDay) {
      expect(SECONDS_PER_DAY[speed]).toBe(targetSecPerDay);
      const expectedDaysPerSec = 1 / targetSecPerDay;

      // Simulate 60 real-time seconds of 40ms worker loop ticks
      const durationSec = 60;
      const tickCount = Math.round(durationSec / LOOP_TICK_SEC);
      let acc = 0;
      let totalDays = 0;

      for (let i = 0; i < tickCount; i++) {
        const res = advanceDayAccumulator(acc, LOOP_TICK_SEC, speed);
        totalDays += res.steps;
        acc = res.nextAccumulator;
      }

      const measuredDaysPerSec = totalDays / durationSec;
      const relError = Math.abs(measuredDaysPerSec - expectedDaysPerSec) / expectedDaysPerSec;
      expect(relError).toBeLessThanOrEqual(0.1);
    }
  });

  it('produces the exact same world hash at 1x and 5x for the same seed and day count', () => {
    const seed = 20000101;
    const targetDays = 60;

    const runAtSpeed = (speed: Exclude<SimSpeed, 0>): string => {
      const w = createWorld(seed);
      let acc = 0;
      while (w.day < targetDays) {
        const res = advanceDayAccumulator(acc, LOOP_TICK_SEC, speed);
        acc = res.nextAccumulator;
        for (let i = 0; i < res.steps && w.day < targetDays; i++) {
          stepDay(w);
        }
      }
      return hashWorld(w);
    };

    const hash1x = runAtSpeed(1);
    const hash5x = runAtSpeed(5);
    expect(hash1x).toBe(hash5x);
  });
});
