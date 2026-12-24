import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createWorld } from '../index';
import { launchCyberOperation, previewCyberOp } from '../shadowWar';

describe('3G.4 — shadow war attribution', () => {
  it('never shows the victim the true actor of a false flag that holds, or of an unattributed attack', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irn = COUNTRY_INDEX_BY_ID['IRN'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    let hidden = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const w = createWorld(seed);
      w.player = sau;
      const op = launchCyberOperation(w, irn, sau, 'INTEL_LEAK', irq)!;
      if (op.falseFlagExposed) continue;
      hidden++;
      const seen = w.events.filter((e) => e.targetIndex === sau && /cyber|shadow/.test(e.kind));
      expect(seen.length).toBeGreaterThan(0);
      expect(seen.some((e) => e.countryIndex === irn)).toBe(false);
      expect(seen[0].countryIndex).toBe(irq);
    }
    expect(hidden).toBeGreaterThan(0);
  });

  it('previews the real chance of being named', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irn = COUNTRY_INDEX_BY_ID['IRN'];
    let named = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const w = createWorld(seed);
      w.player = sau;
      if (launchCyberOperation(w, sau, irn, 'INTEL_LEAK')!.apparentActorIndex === sau) named++;
    }
    const preview = previewCyberOp(createWorld(1), sau, irn, 'INTEL_LEAK').exposure;
    expect(Math.abs(named / 4 - preview)).toBeLessThan(8);
  }, 120_000);
});
