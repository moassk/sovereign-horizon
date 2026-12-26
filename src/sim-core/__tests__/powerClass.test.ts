/** The three classes of nations in 2000 (N1.2): what they know, their factories and their armies. */
import { describe, expect, it } from 'vitest';
import { powerClassOf } from '../../data/powerClass';
import { getBuildingCount } from '../construction';
import { createWorld, runDays } from '../index';
import { researchValue } from '../researchValues';
import type { WorldState } from '../types';

const civ = (w: WorldState, id: string) => getBuildingCount(w, w.index[id], 'civilianFactory');
const mil = (w: WorldState, id: string) => getBuildingCount(w, w.index[id], 'militaryFactory');
const knows = (w: WorldState, id: string, item: string) => w.research[w.index[id]].done.includes(item);
const GENERATIONS = ['arms', 'vehicles', 'support', 'tanks', 'artillery', 'industry', 'construction'];

describe('classes of 2000', () => {
  it('sorts the nations the user named', () => {
    expect(['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'DEU', 'ESP'].map(powerClassOf)).toEqual(Array(7).fill(1));
    expect(['ISR', 'JPN', 'IND', 'BRA'].map(powerClassOf)).toEqual(Array(4).fill(2));
    expect(['SAU', 'ARE', 'QAT', 'IRQ', 'SYR', 'JOR'].map(powerClassOf)).toEqual(Array(6).fill(3));
  });

  it('starts the first class with 1995, the second with 1995 in what it makes, the third with 1985', () => {
    const w = createWorld(1);
    for (const g of GENERATIONS) {
      for (const id of ['USA', 'ESP', 'DEU']) expect(knows(w, id, `gen_${g}_1995`), `${id} ${g}`).toBe(true);
      for (const id of ['SAU', 'IRQ', 'QAT']) {
        expect(knows(w, id, `gen_${g}_1985`)).toBe(true);
        expect(knows(w, id, `gen_${g}_1995`), `${id} ${g}`).toBe(false);
      }
    }
    expect([knows(w, 'ISR', 'gen_tanks_1995'), knows(w, 'ISR', 'gen_construction_1995')]).toEqual([true, false]);
    expect([knows(w, 'BRA', 'gen_vehicles_1995'), knows(w, 'BRA', 'gen_tanks_1995')]).toEqual([true, false]);
    // Radars and fixed air defense: bought by the third class, made by the others.
    expect([knows(w, 'USA', 'fixed_radar'), knows(w, 'ISR', 'fixed_air_defense'), knows(w, 'SAU', 'fixed_radar')]).toEqual([true, true, false]);
    for (let c = 0; c < w.n; c++) expect(researchValue(w, c, 'tankPower')).toBeLessThanOrEqual(30 + 1e-9);
  });

  it('gives factories by class and size', () => {
    const w = createWorld(1);
    expect(civ(w, 'USA')).toBeGreaterThan(civ(w, 'SYR') * 8);
    expect(civ(w, 'SAU')).toBeGreaterThan(civ(w, 'SYR'));
    expect(civ(w, 'DEU')).toBeGreaterThan(civ(w, 'ESP'));
    expect(mil(w, 'USA')).toBeGreaterThan(mil(w, 'GBR'));
    expect(mil(w, 'ISR')).toBeGreaterThan(mil(w, 'SAU'));
    for (let c = 0; c < w.n; c++) expect(getBuildingCount(w, c, 'civilianFactory')).toBeGreaterThanOrEqual(2);
  });

  it('gives the neighbours of Israel and Saudi Arabia real armies', () => {
    const w = createWorld(1);
    const army = (id: string) => w.divisions[w.index[id]].length;
    expect(['SYR', 'JOR', 'LBN', 'YEM', 'KWT', 'QAT'].map(army)).toEqual([11, 4, 3, 5, 2, 1]);
    for (let c = 0; c < w.n; c++) expect(w.manpowerPool[c], w.ids[c]).toBeGreaterThan(0);
  });

  it('leaves Israel standing after ten years', () => {
    const w = createWorld(77);
    w.player = w.index.SAU;
    runDays(w, 3650);
    const isr = w.index.ISR;
    expect(w.puppets.some((p) => p.puppetIndex === isr)).toBe(false);
    expect(w.zoneOccupation.ISR_capital).toBeUndefined();
    expect(w.divisions[isr].length).toBeGreaterThanOrEqual(6);
  }, 60_000);
});
