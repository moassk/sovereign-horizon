import { describe, expect, it } from 'vitest';
import { NATION_TREES } from '../../data/trees';
import { startFocus } from '../actions';
import { createWorld, runDays } from '../index';
import { conditionHolds, isoDate } from '../systems/treeRules';
import { dailyFocusTick } from '../systems/focus';
import type { WorldState } from '../types';

const dayOf = (iso: string) => {
  let day = 0;
  while (isoDate(day) < iso) day++;
  return day;
};

/** Finishes a decision without waiting for its days. */
function take(w: WorldState, c: number, id: string): boolean {
  if (!startFocus(w, c, id)) return false;
  w.activeFocus[c] = null;
  w.completedFocuses[c].push(id);
  return true;
}

function setup(date = '2000-01-01') {
  const w = createWorld(20261224);
  w.player = w.index['SAU'];
  w.day = dayOf(date);
  return { w, sau: w.index['SAU'], irq: w.index['IRQ'], irn: w.index['IRN'] };
}

describe('5F0.1 — tree files and their rules', () => {
  it('loads every decision of the files', () => {
    expect(NATION_TREES.SAU.decisions).toHaveLength(46);
    expect(NATION_TREES.IRQ.decisions).toHaveLength(37);
    expect(NATION_TREES.IRN.decisions).toHaveLength(38);
  });

  it('takes time only and locks the rest of a choice group', () => {
    const { w, sau } = setup('2000-01-01');
    w.treasury[sau] = 0;
    w.politicalPower[sau] = 0;
    expect(take(w, sau, 'sau_council')).toBe(true);
    expect(take(w, sau, 'sau_debt')).toBe(true);
    expect(startFocus(w, sau, 'sau_spend')).toBe(false);
  });

  it('lets one Saudi choice lock the matching Iranian one', () => {
    const contain = setup('2007-01-01');
    take(contain.w, contain.sau, 'sau_contain');
    expect(startFocus(contain.w, contain.irn, 'irn_detente')).toBe(false);
    const approach = setup('2007-01-01');
    take(approach.w, approach.sau, 'sau_approach');
    expect(startFocus(approach.w, approach.irn, 'irn_compete')).toBe(false);
  });

  it('takes the default choice when a group closes without one', () => {
    const { w, sau, irq } = setup('2003-03-01');
    dailyFocusTick(w);
    expect(w.completedFocuses[irq]).not.toContain('irq_coop_half');
    w.day = dayOf('2003-03-02');
    dailyFocusTick(w);
    expect(w.completedFocuses[irq]).toContain('irq_coop_half');
    w.day = dayOf('2003-03-20');
    dailyFocusTick(w);
    expect(w.completedFocuses[sau]).toContain('sau_iraq_mid');
  });

  it('can finish the local arms industry before 2003', () => {
    const { w, sau } = setup();
    for (const id of ['sau_land', 'sau_council', 'sau_sabic', 'sau_sami']) {
      expect(startFocus(w, sau, id)).toBe(true);
      while (w.activeFocus[sau]) runDays(w, 5);
      expect(w.completedFocuses[sau]).toContain(id);
    }
    expect(isoDate(w.day) < '2003-01-01').toBe(true);
  });

  it('knows every condition the files use and ignores unknown ids in a save', () => {
    const { w, sau } = setup();
    expect(conditionHolds(w, sau, 'iraq_crisis_active')).toBe(true);
    expect(conditionHolds(w, sau, 'regime:IRQ=old')).toBe(true);
    expect(conditionHolds(w, sau, 'no_such_condition')).toBe(false);
    w.completedFocuses[sau].push('deleted_decision');
    runDays(w, 30);
    expect(w.completedFocuses[sau]).toContain('deleted_decision');
  });
});
