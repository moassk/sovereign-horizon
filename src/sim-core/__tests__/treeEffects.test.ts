import { describe, expect, it } from 'vitest';
import { NATION_TREES, type TreeEffects } from '../../data/trees';
import { createWorld } from '../index';
import { getImportQuote } from '../imports';
import { canProduceLocally } from '../production';
import { applyTreeEffects, INSTANT_KEYS, MODIFIER_KEYS, PENDING_KEYS, treeModsDailyTick } from '../systems/treeEffects';

const setup = () => {
  const w = createWorld(20261224);
  return { w, sau: w.index['SAU'], usa: w.index['USA'] };
};

describe('5F0.2 — tree effects', () => {
  it('has a handler or a pending mark for every key in every file', () => {
    const keys = new Set<string>();
    const add = (e: TreeEffects = {}) => Object.keys(e).forEach((k) => keys.add(k));
    for (const tree of Object.values(NATION_TREES)) {
      tree.decisions.forEach((d) => add(d.effects));
      tree.events.forEach((e) => {
        add(e.effects);
        e.options?.forEach((o) => add(o.effects));
      });
    }
    const known = [...INSTANT_KEYS, ...MODIFIER_KEYS, ...PENDING_KEYS];
    expect([...keys].filter((k) => !known.includes(k))).toEqual([]);
  });

  it('moves stability and relations', () => {
    const { w, sau, usa } = setup();
    w.stability[sau] = 50;
    w.relations[sau * w.n + usa] = 0;
    applyTreeEffects(w, sau, { stability: 3, relations: { USA: 10 } });
    expect(w.stability[sau]).toBe(53);
    expect(w.relations[sau * w.n + usa]).toBe(10);
  });

  it('cheapens imports from the named seller only', () => {
    const { w, sau, usa } = setup();
    w.relations[sau * w.n + usa] = w.relations[usa * w.n + sau] = 90;
    const before = getImportQuote(w, sau, 'armor', 80);
    expect(before.supplier).toBe(usa);
    applyTreeEffects(w, sau, { importPrice: [{ from: 'USA', item: 'all', pct: -10 }] });
    expect(getImportQuote(w, sau, 'armor', 80).costB).toBeCloseTo(before.costB * 0.9, 1);
  });

  it('unlocks local arms', () => {
    const { w, sau } = setup();
    expect(canProduceLocally(w, sau, 'armor')).toBe(false);
    applyTreeEffects(w, sau, { unlockLocalArms: true });
    expect(canProduceLocally(w, sau, 'armor')).toBe(true);
  });

  it('applies timed effects for their days, and late ones after theirs', () => {
    const { w, sau } = setup();
    w.stability[sau] = 50;
    applyTreeEffects(w, sau, { timed: [{ effect: { stability: -4 }, forDays: 10 }, { effect: { stability: 6 }, afterDays: 20 }] });
    expect(w.stability[sau]).toBe(46);
    w.day += 10;
    treeModsDailyTick(w, false);
    expect(w.stability[sau]).toBe(50);
    w.day += 10;
    treeModsDailyTick(w, false);
    expect(w.stability[sau]).toBe(56);
  });
});
