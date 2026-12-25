import { describe, expect, it } from 'vitest';
import { getCountryProfile } from '../../data/profiles';
import { NATION_TREES } from '../../data/trees';
import { canStartFocus, startFocus } from '../actions';
import { getNationContentPack } from '../contentPacks';
import { createWorld } from '../index';
import { monthlySuccessionTick } from '../succession';
import { dayToDate } from '../calendar';

const NATIONS = ['RUS', 'CHN', 'EGY', 'TUR', 'ARE'] as const;

function setup(id: string) {
  const w = createWorld(20261225);
  w.player = w.index[id];
  return { w, c: w.index[id] };
}

describe('5F1.1 — Russia, China, Egypt, Turkey and the Emirates follow their tree files', () => {
  it.each(NATIONS)('%s loads 15 decisions and no id or name twice', (id) => {
    const tree = NATION_TREES[id];
    expect(tree.decisions).toHaveLength(15);
    const programmes = getCountryProfile(id).focusTree.filter((f) => f.id.startsWith('sat_'));
    const ids = [...tree.decisions, ...tree.events, ...programmes].map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    const names = [...tree.decisions.map((d) => d.name), ...programmes.map((p) => p.nameAr)];
    expect(new Set(names).size).toBe(names.length);
    const events = tree.events.map((e) => `${e.date} ${e.name}`);
    expect(new Set(events).size).toBe(events.length);
  });

  it.each(NATIONS)('%s offers none of the old generated decisions', (id) => {
    const { w, c } = setup(id);
    w.treasury[c] = 1000;
    w.politicalPower[c] = 1000;
    const inFile = new Set(NATION_TREES[id].decisions.map((d) => d.id));
    const old = [
      ...getCountryProfile(id).focusTree.map((f) => f.id).filter((f) => !f.startsWith('sat_')),
      ...(getNationContentPack(id)?.decisionTree.map((d) => d.id) ?? []),
    ].filter((f) => !inFile.has(f) && !f.startsWith('sat_'));
    expect(old.length).toBeGreaterThan(0);
    for (const focus of old) expect(canStartFocus(w, c, focus), focus).toBe(false);
  });

  it.each(NATIONS)('%s locks the other options of every choice group', (id) => {
    const tree = NATION_TREES[id];
    const grouped = tree.decisions.filter((d) => d.choiceGroup);
    expect(grouped.length).toBeGreaterThan(1);
    for (const taken of grouped) {
      const { w, c } = setup(id);
      w.completedFocuses[c].push(taken.id);
      for (const other of grouped) {
        if (other.id === taken.id || other.choiceGroup !== taken.choiceGroup) continue;
        expect(startFocus(w, c, other.id), `${taken.id} → ${other.id}`).toBe(false);
      }
    }
  });

  it.each([...NATIONS, 'USA', 'SAU'])('%s gets no scripted chapter for a happening its tree tells', (id) => {
    const { w } = setup(id);
    const dates = NATION_TREES[id].events.map((e) => e.date);
    const told = [
      ['chapter_1_millennium_shock', ['2001-09-11', '2003-03-20']],
      ['chapter_2_financial_upheaval', ['2008-09-15', '2008-10-15']],
      ['chapter_3_multipolar_deterrence', ['2022-02-24']],
    ] as const;
    while (dayToDate(w.day).year < 2024) {
      w.day += 30;
      monthlySuccessionTick(w);
      w.activeNewspaper = null;
    }
    for (const [chapter, happenings] of told) {
      expect(w.crisisChaptersTriggered.includes(chapter), chapter).toBe(!happenings.some((d) => dates.includes(d)));
    }
  });
});
