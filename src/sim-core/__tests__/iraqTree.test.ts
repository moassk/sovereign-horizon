/** The wider trees of Iraq and Iran (N3.6): always something to decide, and every decision changes the game. */
import { describe, expect, it } from 'vitest';
import { NATION_TREES } from '../../data/trees';
import { startFocus } from '../actions';
import { createWorld } from '../index';
import { dailyFocusTick } from '../systems/focus';
import { INSTANT_KEYS, MODIFIER_KEYS } from '../systems/treeEffects';
import { isoDate } from '../systems/treeRules';

/** The longest stretch of days with nothing to start, for a player who starts a decision whenever one is free. */
function longestGap(nation: 'IRQ' | 'IRN', until: string, avoid: string[] = []): number {
  const w = createWorld(20000101);
  const c = w.index[nation];
  w.player = c;
  let idle = 0;
  let longest = 0;
  for (; isoDate(w.day) < until; w.day++) {
    dailyFocusTick(w);
    if (!w.activeFocus[c]) {
      const started = NATION_TREES[nation].decisions.some((d) => !avoid.includes(d.id) && !w.completedFocuses[c].includes(d.id) && startFocus(w, c, d.id));
      idle = started ? 0 : idle + 1;
      longest = Math.max(longest, idle);
    }
  }
  return longest;
}

describe('Iraq', () => {
  it('always has something to decide between 2000 and the inspectors', () => {
    expect(longestGap('IRQ', '2003-05-01', ['irq_refuse', 'irq_coop_half'])).toBe(0);
  });

  it('keeps decisions of the old regime away from the new one', () => {
    for (const d of NATION_TREES.IRQ.decisions) {
      if (d.branch === 'survive') expect(d.showIf).toContain('regime:IRQ=old');
      if (d.branch === 'newstate') expect(d.showIf).toContain('regime:IRQ=new');
    }
  });
});

it('Iran always has something to decide in its first four years', () => {
  expect(longestGap('IRN', '2004-01-01')).toBe(0);
});

it.each(['IRQ', 'IRN'] as const)('%s: every decision has a real effect, and what it says is what it does', (nation) => {
  for (const d of NATION_TREES[nation].decisions) {
    const keys = Object.keys(d.effects ?? {});
    expect(keys.length, d.id).toBeGreaterThan(0);
    for (const k of keys) expect([...MODIFIER_KEYS, ...INSTANT_KEYS] as string[], d.id).toContain(k);
    // The percentages of growth, stability and debt in the text are those of the effects.
    const text = `${d.gives} ${d.cost}`;
    const fx = d.effects as Record<string, unknown>;
    if (typeof fx.growth === 'number') expect(text, d.id).toContain(`نمو ${fx.growth > 0 ? '+' : ''}${fx.growth}%`);
    if (typeof fx.stability === 'number') expect(text, d.id).toContain(`استقرار ${fx.stability > 0 ? '+' : ''}${fx.stability}`);
    if (typeof fx.debt === 'number') expect(text, d.id).toContain(`الدين ${fx.debt > 0 ? '+' : ''}${fx.debt}%`);
  }
});
