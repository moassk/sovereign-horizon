import { describe, expect, it } from 'vitest';
import { getCountryProfile } from '../../data/profiles';
import { NATION_TREES } from '../../data/trees';
import { canStartFocus, startFocus } from '../actions';
import { getNationContentPack } from '../contentPacks';
import { createWorld } from '../index';
import { crisisCandidates } from '../crises';
import { isoDate } from '../systems/treeRules';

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

  it.each([...NATIONS, 'USA', 'SAU'])('%s has no crisis at home while its tree tells the story', (id) => {
    const w = createWorld(5);
    const c = w.index[id];
    w.player = c;
    for (const event of NATION_TREES[id].events) {
      while (isoDate(w.day) < event.date) w.day++;
      // The worst conditions there are.
      w.stability.fill(10);
      w.debtToGdp.fill(200);
      w.tension = w.worldTension = 90;
      w.crises.newRulerDay[c] = w.day;
      const sizes = ['big', 'small'] as const;
      for (const size of sizes) {
        const found = crisisCandidates(w, size);
        expect(found.length, event.date).toBeGreaterThan(0);
        expect(found.filter((x) => x.country === c), event.date).toEqual([]);
      }
    }
  });
});
