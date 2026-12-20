import { describe, expect, it } from 'vitest';
import {
  createWorld,
  exportWorldState,
  hashWorld,
  importWorldState,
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

  it('skips scripted historical crisis chapters in sandbox mode', () => {
    const w = createWorld(20000777, undefined, 'sandbox');
    w.player = w.index['SAU'] ?? 0;
    // Advance past 2003 crisis chapter date (year 2004 = ~1460 days)
    runDays(w, 1500);
    expect(w.crisisChaptersTriggered.length).toBe(0);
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
