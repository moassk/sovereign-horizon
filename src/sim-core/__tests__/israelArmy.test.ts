import { describe, expect, it } from 'vitest';
import { aiTrainDivision } from '../ai/warAi';
import { addEquipment } from '../equipment';
import { computeForceUpkeep, createWorld, getEquipmentCount, isAtWar, resolveNewspaperChoice, stepDay } from '../index';

describe('an AI army in peace', () => {
  it('is not sent home for what stored ships and aircraft cost', () => {
    const w = createWorld(1);
    const isr = w.index['ISR'];
    for (const type of ['fighters', 'casBombers', 'warships'] as const) addEquipment(w, isr, type, 20_000);
    w.monthlyNet[isr] = -1;
    const upkeep = computeForceUpkeep(w, isr);
    expect(upkeep.extraB).toBeGreaterThan(0);
    expect(upkeep.divisionsB).toBeLessThan(upkeep.budgetB);
    const [divisions, fighters] = [w.divisions[isr].length, getEquipmentCount(w, isr, 'fighters')];
    aiTrainDivision(w, isr);
    expect(w.divisions[isr]).toHaveLength(divisions);
    expect(getEquipmentCount(w, isr, 'fighters')).toBe(fighters);
  });

  it('still shrinks when the soldiers themselves are too many for the budget', () => {
    const w = createWorld(1);
    const isr = w.index['ISR'];
    w.milSpendPct[isr] = 1;
    w.monthlyNet[isr] = -1;
    const before = w.divisions[isr].length;
    aiTrainDivision(w, isr);
    expect(w.divisions[isr].length).toBeLessThan(before);
    // Lean years stop at four fifths of the army of 2000, while the nation can still borrow.
    for (let m = 0; m < 24; m++) aiTrainDivision(w, isr);
    expect(w.divisions[isr]).toHaveLength(12);
  });

  it.each([1, 7, 20000101])('Israel has at least 8 divisions in 2010, seed %i', (seed) => {
    const w = createWorld(seed);
    w.player = w.index['SAU'];
    const isr = w.index['ISR'];
    while (w.day < 3653) {
      stepDay(w);
      if (w.activeNewspaper) resolveNewspaperChoice(w, w.player, w.activeNewspaper.id, w.activeNewspaper.choices[0].id);
    }
    expect(isAtWar(w, isr)).toBe(false);
    expect(w.divisions[isr].length).toBeGreaterThanOrEqual(8);
    // Production goes on and the stores are kept.
    expect(getEquipmentCount(w, isr, 'fighters')).toBeGreaterThan(1000);
  }, 60_000);
});
