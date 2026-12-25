import { describe, expect, it } from 'vitest';
import {
  createWorld,
  exportWorldState,
  hashWorld,
  importWorldState,
  monthlyCrisesTick,
  runDays,
} from '..';

describe('M4 Final Polish — Sandbox / Open Chaos Mode & Determinism', () => {
  it('defaults to historical campaignMode and stays byte-identical for identical seeds', () => {
    const a = createWorld(20000101);
    const b = createWorld(20000101, undefined, 'historical');
    expect(a.campaignMode).toBe('historical');
    expect(b.campaignMode).toBe('historical');
    runDays(a, 180);
    runDays(b, 180);
    expect(hashWorld(a)).toBe(hashWorld(b));
  });

  it('produces deterministic runs in sandbox mode for identical seeds and diverges from historical', () => {
    const s1 = createWorld(20000101, undefined, 'sandbox');
    const s2 = createWorld(20000101, undefined, 'sandbox');
    const h = createWorld(20000101, undefined, 'historical');

    expect(s1.campaignMode).toBe('sandbox');
    expect(s1.tension).toBeGreaterThan(h.tension);
    expect(hashWorld(s1)).toBe(hashWorld(s2));
    expect(hashWorld(s1)).not.toBe(hashWorld(h));

    runDays(s1, 365);
    runDays(s2, 365);
    expect(hashWorld(s1)).toBe(hashWorld(s2));

    // Verify no NaN values across core numeric arrays
    for (let i = 0; i < s1.n; i++) {
      expect(Number.isFinite(s1.gdpBillions[i])).toBe(true);
      expect(Number.isFinite(s1.stability[i])).toBe(true);
      expect(Number.isFinite(s1.debtToGdp[i])).toBe(true);
    }
  });

  it('has no crisis tied to a date in sandbox mode: with no country in trouble none starts', () => {
    const w = createWorld(20000777, undefined, 'sandbox');
    w.player = w.index['SAU'] ?? 0;
    // Past 2003, where the first scripted chapter used to come
    for (let m = 0; m < 50; m++) {
      w.stability.fill(95);
      w.debtToGdp.fill(20);
      w.wars = [];
      w.tension = w.worldTension = 10;
      w.crises.newRulerDay = {};
      w.day += 30;
      monthlyCrisesTick(w);
    }
    expect(w.crises.nextId).toBe(1);
  });

  it('preserves campaignMode and exact PRNG state across save/load roundtrip', () => {
    const w = createWorld(20004242, undefined, 'sandbox');
    w.player = w.index['SAU'] ?? 0;
    runDays(w, 200);

    const saved = exportWorldState(w);
    expect(saved.campaignMode).toBe('sandbox');

    const restored = importWorldState(saved);
    expect(restored.campaignMode).toBe('sandbox');
    expect(hashWorld(restored)).toBe(hashWorld(w));

    runDays(w, 120);
    runDays(restored, 120);
    expect(hashWorld(restored)).toBe(hashWorld(w));
  });
});
