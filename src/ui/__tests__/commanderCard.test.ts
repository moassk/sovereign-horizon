import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { COMMANDER_AR } from '../../i18n/ar';
import { createWorld } from '../../sim-core';
import { commanderStatus } from '../commanderCard';

describe('CTRL.2 — commander card', () => {
  it('shows division count, front, order, readiness and supply', () => {
    const w = createWorld(20261224);
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const divisions = w.divisions[COUNTRY_INDEX_BY_ID['SAU']].slice(0, 3);
    for (const d of divisions) Object.assign(d, { strength: 80, organization: d.stats.organization, supplyStatus: 60 });
    const idle = commanderStatus(divisions, [], [], new Set());
    expect(idle).toEqual({ divisions: 3, front: COMMANDER_AR.noFront, order: COMMANDER_AR.orders.holding, readiness: 80, supply: 60 });
    const war = commanderStatus(divisions, [irq], [], new Set([irq]));
    expect(war.order).toBe(COMMANDER_AR.orders.attacking);
    expect(war.front).not.toBe(COMMANDER_AR.noFront);
    expect(commanderStatus(divisions, [irq], [], new Set()).order).toBe(COMMANDER_AR.orders.guarding);
    expect(commanderStatus([], [], [], new Set()).order).toBe(COMMANDER_AR.orders.none);
  });
});
