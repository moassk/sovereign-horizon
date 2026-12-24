import { describe, expect, it } from 'vitest';
import { createWorld, stepDay } from '../index';

describe('3E.3 — the AI follows casus belli rules', () => {
  it('records a casus belli for every AI war over ten years', () => {
    const w = createWorld(20261224);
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
    expect(seen.size).toBeGreaterThan(0);
  }, 60_000);
});
