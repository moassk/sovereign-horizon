import { describe, expect, it } from 'vitest';
import { endWar, startWar } from '../actions';
import { AI_TRUCE_DAYS, aiWarMakesSense, monthlyOldQuarrelsTick } from '../ai/warSense';
import { pickBestCasusBelliTypeForAi, setWorldTension, triggerGuaranteesAndCoalitions } from '../diplomacyWar';
import { createWorld, exportWorldState, hashWorld, importWorldState, stepDay } from '../index';
import { isoDate } from '../systems/treeRules';
import { findWar, rel } from '../util';

function world() {
  const w = createWorld(20261225);
  w.player = -1;
  return w;
}

describe('AI wars that make sense', () => {
  it('keeps a peace for three years, through a save', () => {
    const w = world();
    const [isr, syr] = [w.index['ISR'], w.index['SYR']];
    expect(aiWarMakesSense(w, isr, syr)).toBe(true);
    endWar(w, startWar(w, isr, syr, [], 0.8, true)!, 'peace');
    const back = importWorldState(exportWorldState(w));
    expect(hashWorld(back)).toBe(hashWorld(w));
    expect(aiWarMakesSense(back, isr, syr)).toBe(false);
    expect(aiWarMakesSense(back, syr, isr)).toBe(false);
    back.day += AI_TRUCE_DAYS;
    expect(aiWarMakesSense(back, isr, syr)).toBe(true);
  });

  it('leaves frozen conflicts cold until the world is at the edge', () => {
    const w = world();
    const [usa, cub] = [w.index['USA'], w.index['CUB']];
    setWorldTension(w, 60);
    expect(aiWarMakesSense(w, usa, cub)).toBe(false);
    setWorldTension(w, 95);
    expect(aiWarMakesSense(w, usa, cub)).toBe(true);
  });

  it('claims to deter aggression only against a real aggressor', () => {
    const w = world();
    const [isr, syr, lbn] = [w.index['ISR'], w.index['SYR'], w.index['LBN']];
    setWorldTension(w, 80);
    expect(pickBestCasusBelliTypeForAi(w, isr, syr)).toBe('borderDispute');
    // Syria helping a victim is no aggressor either.
    const help = startWar(w, syr, w.index['TUR'], [], 0.8, true, { casusBelliType: 'defensiveCoalition' })!;
    expect(pickBestCasusBelliTypeForAi(w, isr, syr)).toBe('borderDispute');
    endWar(w, help, 'peace');
    startWar(w, syr, lbn, [], 0.8, true, { casusBelliType: 'borderDispute' });
    expect(pickBestCasusBelliTypeForAi(w, isr, syr)).toBe('defensiveCoalition');
  });

  it('sends no volunteer against a stronger attacker', () => {
    const w = world();
    const [usa, prk] = [w.index['USA'], w.index['PRK']];
    setWorldTension(w, 90);
    startWar(w, usa, prk, [], 0.8, true, { casusBelliType: 'borderDispute' });
    expect(triggerGuaranteesAndCoalitions(w, usa, prk, 0)).toEqual([]);
  });

  it('lets an old quarrel come back after the truce, but never touches the player', () => {
    const w = world();
    const [isr, syr] = [w.index['ISR'], w.index['SYR']];
    endWar(w, startWar(w, isr, syr, [], 0.8, true)!, 'peace');
    const after = rel(w, isr, syr);
    monthlyOldQuarrelsTick(w);
    expect(rel(w, isr, syr)).toBe(after);
    w.day += AI_TRUCE_DAYS;
    w.player = syr;
    monthlyOldQuarrelsTick(w);
    expect(rel(w, isr, syr)).toBe(after);
    w.player = -1;
    for (let m = 0; m < 12; m++) monthlyOldQuarrelsTick(w);
    expect(rel(w, isr, syr)).toBeLessThan(after);
    expect(w.events.filter((e) => e.kind === 'border_incident' && [isr, syr].includes(e.countryIndex)).length).toBe(1);
  });

  it('keeps the 2003 war on Iraq, once, and shakes the world once for it', () => {
    const w = world();
    const [usa, irq] = [w.index['USA'], w.index['IRQ']];
    let before = 0;
    while (isoDate(w.day) < '2003-03-20') {
      before = w.worldTension;
      stepDay(w);
      expect(findWar(w, usa, irq)).toBeUndefined();
    }
    // The US decision has its own tension cost; it is not part of what this day's news adds.
    if (!w.completedFocuses[usa].some((id) => id === 'usa_invade' || id === 'usa_contain')) {
      w.completedFocuses[usa].push('usa_invade');
    }
    before = w.worldTension;
    stepDay(w);
    expect(findWar(w, usa, irq)).toBeDefined();
    // Strongest entry (8) + two declarations (at most 8 each), not 8 + 5 as well.
    expect(w.worldTension - before).toBeLessThanOrEqual(24);
  }, 60_000);
});
