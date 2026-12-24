import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { CONTENT_PACK_NATIONS } from '../contentPacks';
import { decisionModifiers } from '../decisionModifiers';
import { createWorld, runDays } from '../index';
import { getPurchaseCostB } from '../equipment';
import { estimateCyberAttribution } from '../shadowWar';
import { getSuccessionTraitDeltas } from '../succession';
import { dailyFocusTick } from '../systems/focus';
import { groundAttack } from '../util';
import type { TraitModifiers } from '../contentPacks';

/** The first content-pack decision that carries a modifier. */
function decisionWith(key: keyof TraitModifiers) {
  for (const pack of CONTENT_PACK_NATIONS) {
    const node = pack.decisionTree.find((n) => n.effects[key]);
    if (node) return { nation: pack.id.toUpperCase(), node };
  }
  throw new Error(`no decision carries ${key}`);
}

function complete(key: keyof TraitModifiers) {
  const { nation, node } = decisionWith(key);
  const w = createWorld(20261224);
  const c = COUNTRY_INDEX_BY_ID[nation];
  return { w, c, node, nation, done: () => w.completedFocuses[c].push(node.id) };
}

describe('3G.1 — satellites and decision modifiers', () => {
  it('offers the three satellites to all nine nations and unlocks them', () => {
    expect(CONTENT_PACK_NATIONS).toHaveLength(9);
    for (const pack of CONTENT_PACK_NATIONS) {
      expect(pack.decisionTree.flatMap((n) => n.unlockSatellite ?? []).sort()).toEqual(['comms', 'early_warning', 'sigint']);
    }
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.activeFocus[sau] = { focusId: 'sat_sigint', daysDone: 119, durationDays: 120 };
    dailyFocusTick(w);
    expect(w.satellites[sau]).toBeGreaterThan(0);
  });

  it('defense cost changes army upkeep', () => {
    // Only leaders and ministers carry it: take one who serves after 2000.
    const pack = CONTENT_PACK_NATIONS.find((p) =>
      [...p.leaders, ...p.ministers].some((x) => x.startYear > 2000 && x.traits.some((t) => t.modifiers.defenseBudgetCost)),
    )!;
    const person = [...pack.leaders, ...pack.ministers].find(
      (x) => x.startYear > 2000 && x.traits.some((t) => t.modifiers.defenseBudgetCost),
    )!;
    const w = createWorld(20261224);
    const c = COUNTRY_INDEX_BY_ID[pack.id.toUpperCase()];
    w.day = (person.startYear - 2000) * 366;
    const leader = pack.leaders.find((l) => l.id === person.id);
    if (leader) w.activeLeaderIds[c] = leader.id;
    expect(getSuccessionTraitDeltas(w, c).upkeepDiscount).not.toBe(0);
  });

  it('procurement cost changes the price of arms', () => {
    const { node, nation } = complete('defenseProcurementCost');
    const mul = decisionModifiers(nation, [node.id]).procurementMul;
    expect(getPurchaseCostB('armor', 1000, mul)).toBeLessThan(getPurchaseCostB('armor', 1000));
  });

  it('cohesion changes stability', () => {
    const { w, c, node } = complete('nationalCohesion');
    const run = (effects: boolean) => {
      w.stability[c] = 50;
      const saved = node.effects.nationalCohesion!;
      if (!effects) node.effects.nationalCohesion = 0;
      w.activeFocus[c] = { focusId: node.id, daysDone: node.costDays, durationDays: node.costDays };
      dailyFocusTick(w);
      node.effects.nationalCohesion = saved;
      return w.stability[c];
    };
    expect(run(true)).not.toBe(run(false));
  });

  it('intelligence changes the attribution estimate', () => {
    const { w, c, done } = complete('intelligenceEfficiency');
    const other = COUNTRY_INDEX_BY_ID[w.ids[c] === 'IRN' ? 'SAU' : 'IRN'];
    const before = estimateCyberAttribution(w, other, c, 'GRID_DISRUPTION');
    done();
    expect(estimateCyberAttribution(w, other, c, 'GRID_DISRUPTION')).not.toEqual(before);
  });

  it('command changes military power', () => {
    const { w, c, done } = complete('commandEfficiency');
    runDays(w, 1);
    const before = groundAttack(w, c);
    done();
    expect(groundAttack(w, c)).toBeGreaterThan(before);
  });
});
