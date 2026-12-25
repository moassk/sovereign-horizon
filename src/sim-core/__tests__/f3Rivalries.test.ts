import { describe, expect, it } from 'vitest';
import { RIVALRIES } from '../../data/rivalries';
import { assessWar } from '../ai/warRisk';
import { createDiffTracker, createWorld, exportWorldState, importWorldState, runDays, stepDay } from '../index';
import { asHistory, freshTension, historicalRivals, rivalHeat, rivalryDepth, rivalTension } from '../rivalry';
import type { WorldState } from '../types';
import { adjustWorldTension, setWorldTension } from '../util';

function world(seed = 3301): WorldState {
  const w = createWorld(seed);
  w.player = -1;
  return w;
}
const c = (w: WorldState, id: string) => w.index[id];

describe('F3 — old rivalries', () => {
  it('names real nations, each pair with a depth', () => {
    const w = world();
    for (const r of RIVALRIES) {
      expect(r.depth, r.noteAr).toBeGreaterThan(0);
      expect(r.depth, r.noteAr).toBeLessThanOrEqual(1);
      for (const id of [...r.a, ...r.b]) expect(w.index[id], `${r.noteAr}: ${id}`).toBeDefined();
    }
    for (const [a, b] of [['USA', 'RUS'], ['GBR', 'RUS'], ['SYR', 'ISR'], ['SAU', 'ISR'], ['SAU', 'IRN'], ['IND', 'PAK'], ['KOR', 'PRK'], ['CHN', 'TWN']]) {
      expect(rivalryDepth(w, c(w, a), c(w, b)), `${a}-${b}`).toBeGreaterThan(0);
      expect(historicalRivals(w, c(w, b))).toContain(c(w, a));
    }
    // Egypt and Jordan made peace with Israel.
    for (const id of ['EGY', 'JOR']) expect(rivalryDepth(w, c(w, id), c(w, 'ISR'))).toBeLessThan(rivalryDepth(w, c(w, 'SYR'), c(w, 'ISR')));
    expect(rivalryDepth(w, c(w, 'USA'), c(w, 'GBR'))).toBe(0);
  });

  it('sleeps in a quiet world and wakes as tension rises', () => {
    const w = world();
    const [syr, isr] = [c(w, 'SYR'), c(w, 'ISR')];
    const at = (t: number) => (setWorldTension(w, t), rivalHeat(w, isr, syr));
    expect(at(30)).toBe(0);
    expect(at(55)).toBeGreaterThan(0);
    expect(at(80)).toBeGreaterThan(at(55));
  });

  it('makes a war between rivals more attractive as tension rises, and between others less', () => {
    const w = world();
    const net = (a: string, b: string, t: number) => (setWorldTension(w, t), assessWar(w, c(w, a), c(w, b)));
    const calm = net('ISR', 'SYR', 25);
    const tense = net('ISR', 'SYR', 85);
    expect(calm.go).toBe(false);
    expect(tense.go).toBe(true);
    expect(tense.net).toBeGreaterThan(calm.net);
    expect(net('TUR', 'BGR', 85).net).toBeLessThanOrEqual(net('TUR', 'BGR', 25).net);
  });

  it('keeps historical tension apart from the rest', () => {
    const w = world();
    asHistory(w, () => adjustWorldTension(w, 60));
    expect(freshTension(w)).toBeLessThan(0.1);
    expect(rivalTension(w)).toBeLessThan(35);
    expect(rivalHeat(w, c(w, 'ISR'), c(w, 'SYR'))).toBe(0);
    adjustWorldTension(w, 20);
    expect(freshTension(w)).toBeCloseTo(20, 1);
    // Both parts cool together.
    setWorldTension(w, w.worldTension / 2);
    expect(freshTension(w)).toBeCloseTo(10, 0);
  });

  it('never tells the interface about the hostility', () => {
    const w = world();
    w.player = c(w, 'SAU');
    setWorldTension(w, 80);
    const text = JSON.stringify(createDiffTracker().snapshot(w, c(w, 'IRN')));
    expect(text).not.toContain('scriptedTension');
    expect(text).not.toContain('rivalr');
  });

  it('starts wars between rivals in a tense world, and none in a quiet one', () => {
    const chosen = (hold: number) => {
      const w = world(3302);
      const wars = new Set<string>();
      while (w.day < 900) {
        if (hold && w.worldTension < hold) adjustWorldTension(w, Math.min(2, hold - w.worldTension));
        stepDay(w);
        for (const x of w.wars) if (x.aiRisk) wars.add(`${w.ids[x.attacker]}>${w.ids[x.defender]}`);
      }
      return wars.size;
    };
    expect(chosen(0)).toBe(0);
    expect(chosen(75)).toBeGreaterThanOrEqual(2);
  }, 60_000);

  it('saves the historical part', () => {
    const w = world();
    asHistory(w, () => adjustWorldTension(w, 30));
    runDays(w, 5);
    const data = JSON.parse(JSON.stringify(exportWorldState(w)));
    expect(importWorldState(data).scriptedTension).toBe(w.scriptedTension);
  });
});
