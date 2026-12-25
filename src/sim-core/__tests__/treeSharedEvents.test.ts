import { describe, expect, it } from 'vitest';
import { NATION_TREES } from '../../data/trees';
import { createWorld } from '../index';
import { treeEventsDailyTick } from '../systems/treeEvents';
import { isoDate } from '../systems/treeRules';

const entriesOf = (date: string) => Object.values(NATION_TREES).flatMap((t) => t.events.filter((e) => e.date === date)).length;

const dayOf = (iso: string) => {
  let day = 0;
  while (isoDate(day) < iso) day++;
  return day;
};

/** The world tension and oil price a day of tree events adds, with every earlier one behind. */
function newsOf(date: string) {
  const w = createWorld(20261225);
  w.player = -1;
  w.day = dayOf(date) - 1;
  treeEventsDailyTick(w);
  for (const tree of Object.values(NATION_TREES)) {
    // Decisions that events of the file depend on.
    for (const e of tree.events) {
      const need = /^decision:(\w+)\.(\w+)$/.exec(e.showIf ?? '');
      if (need) w.completedFocuses[w.index[need[1]]].push(need[2]);
    }
  }
  // The declarations of war add their own tension: only the news is measured here.
  w.treeState.fired['irq_ev_invasion'] = -1;
  w.worldTension = w.tension = 20;
  w.oilPrice = 30;
  w.day++;
  treeEventsDailyTick(w);
  return { tension: w.worldTension - 20, oil: w.oilPrice };
}

describe('5F1.3 — a happening in several files shakes the world once', () => {
  // Strongest entry of each date: USA 5, SAU 8, ARE 3 → 8; USA 5, RUS 5 → 5; USA 12 × 0.75, ARE 5 → 9.
  it.each([
    ['2003-03-20', 8],
    ['2026-02-05', 5],
    ['2026-02-28', 9],
  ] as const)('%s: tension rises by %i, not by the sum of the files', (date, rise) => {
    expect(entriesOf(date)).toBeGreaterThan(1);
    expect(newsOf(date).tension).toBeCloseTo(rise);
  });

  it('moves the oil price once for one date', () => {
    // Saudi file: +15% for the invasion.
    expect(newsOf('2003-03-20').oil).toBeCloseTo(34.5, 1);
  });
});
