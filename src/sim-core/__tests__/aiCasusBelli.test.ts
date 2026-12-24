import { describe, expect, it } from 'vitest';
import { createWorld, stepDay } from '../index';

describe('3E.3 — the AI follows casus belli rules', () => {
  it('records a casus belli for every AI war over ten years', () => {
    // Some ten-year worlds stay at peace, so two are run.
    let wars = 0;
    for (const seed of [20261224, 1]) {
    const w = createWorld(seed);
    w.player = -1;
    const seen = new Set<number>();
    for (let day = 0; day < 3650; day++) {
      stepDay(w);
      for (const war of w.wars) {
        if (seen.has(war.id)) continue;
        seen.add(war.id);
        expect([w.ids[war.attacker], w.ids[war.defender], Boolean(war.casusBelliType)]).toEqual([
          w.ids[war.attacker],
          w.ids[war.defender],
          true,
        ]);
      }
    }
    wars += seen.size;
    }
    expect(wars).toBeGreaterThan(0);
  }, 120_000);
});
