import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createDiffTracker, createWorld } from '../../sim-core';
import { SAT_BIT } from '../../sim-core/types';
import { formatRange } from '../IntelSection';

describe('4C.3 — foreign figures are ranges', () => {
  it('shows a range that narrows when intelligence improves', () => {
    const w = createWorld(20261224);
    w.player = COUNTRY_INDEX_BY_ID['SAU'];
    const irn = COUNTRY_INDEX_BY_ID['IRN'];
    const width = () => {
      const intel = createDiffTracker().snapshot(w, irn).selectedDetail!.intel!;
      return intel.militaryPower[2] - intel.militaryPower[0];
    };
    const vague = width();
    w.satellites[w.player] |= SAT_BIT.sigint;
    expect(width()).toBeLessThan(vague);
    expect(createDiffTracker().snapshot(w, w.player).playerDetail!.intel).toBeUndefined();
    expect(formatRange([900, 1000, 1100])).toContain('900–1,100');
  });
});
