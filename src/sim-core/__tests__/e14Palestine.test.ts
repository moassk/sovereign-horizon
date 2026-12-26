/** E14: Palestine under occupation, its gauges, its tree and the three ways out. */
import { describe, expect, it } from 'vitest';
import { NATION_TREES } from '../../data/trees';
import { canDeclareWar, endWar, startWar } from '../actions';
import { isOutnumbered } from '../ai/warAi';
import { getTrainDivisionQuote, queueDivisionTraining } from '../divisions';
import { computeCashflow } from '../economy';
import { stepDay } from '../engine';
import { hashWorld } from '../hash';
import { getImportQuote } from '../imports';
import { monthlyPalestineTick, startLiberationWar } from '../palestine';
import { PALESTINE, type Gauge, type LiberationWay } from '../palestineRules';
import { readWay, shiftGauge } from '../palestineState';
import { buildPalestineView } from '../palestineView';
import { buildResearchView, startResearch } from '../research';
import { exportWorldState, importWorldState } from '../serialize';
import { applyTreeEffects } from '../systems/treeEffects';
import { aiChoices, conditionHolds, decisionBlock } from '../systems/treeRules';
import { findTilePath, getZoneOwner } from '../theater';
import { getActiveLeadershipView } from '../succession';
import type { WorldState } from '../types';
import { createWorld } from '../world';

const tree = NATION_TREES.PSE;

function palestine(seed = 1400): { w: WorldState; c: number; isr: number } {
  const w = createWorld(seed);
  const c = w.index.PSE;
  w.player = c;
  return { w, c, isr: w.index.ISR };
}
function setGauges(w: WorldState, values: Partial<Record<Gauge, number>>): void {
  for (const [g, v] of Object.entries(values) as [Gauge, number][]) w.palestine.gauges[g] = w.palestine.anchors[g] = v;
}
function meet(w: WorldState, way: LiberationWay): void {
  setGauges(w, Object.fromEntries(Object.entries(PALESTINE.needs[way]).map(([g, v]) => [g, v + 12])));
  w.stability[w.index.PSE] = 60;
  w.completedFocuses[w.index.PSE].push('pse_constitution');
}
/** Keeps the conditions as they are for `months` months. */
function months(w: WorldState, n: number, way: LiberationWay): void {
  for (let i = 0; i < n && w.palestine.status === 'occupied'; i++) {
    setGauges(w, Object.fromEntries(Object.entries(PALESTINE.needs[way]).map(([g, v]) => [g, v + 12])));
    w.day += 30;
    monthlyPalestineTick(w);
  }
}

describe('E14 the land', () => {
  it('has the West Bank and Gaza, with no road between them', () => {
    const { w, c } = palestine();
    expect(findTilePath(w, c, 'PSE_capital', 'PSE_hebron')).not.toBeNull();
    expect(findTilePath(w, c, 'PSE_capital', 'PSE_nablus')).not.toBeNull();
    expect(findTilePath(w, c, 'PSE_capital', 'PSE_gaza')).toBeNull();
  });
});

describe('E14 the occupation', () => {
  it('starts with police, no heavy weapons and a limit on the forces', () => {
    const { w, c } = palestine();
    expect(w.divisions[c].map((d) => d.nameAr)).toEqual(['قوات الأمن الوطني']);
    expect(getImportQuote(w, c, 'fighters', 1).reasonAr).toContain('الاحتلال');
    expect(getTrainDivisionQuote(w, c, w.divisionTemplates[c][0].id).canTrain).toBe(true);
    expect(queueDivisionTraining(w, c, w.divisionTemplates[c][0].id)).not.toBeNull();
    expect(getTrainDivisionQuote(w, c, w.divisionTemplates[c][0].id).reasonAr).toContain('الاحتلال');
    applyTreeEffects(w, c, { divisionLimit: 2 });
    expect(getTrainDivisionQuote(w, c, w.divisionTemplates[c][0].id).reasonAr ?? '').not.toContain('الاحتلال');
  });

  it('holds back the tax money, and the reserve softens it', () => {
    const { w, c } = palestine();
    const before = computeCashflow(w, c).income;
    applyTreeEffects(w, c, { clearanceHold: 6 });
    const held = computeCashflow(w, c).income;
    expect(held).toBeLessThan(before * 0.6);
    applyTreeEffects(w, c, { clearanceReserve: true });
    expect(computeCashflow(w, c).income).toBeGreaterThan(held * 1.3);
    w.day += 181;
    expect(computeCashflow(w, c).income).toBeGreaterThan(before * 0.9);
  });

  it('is not an ordinary war: neither side declares one', () => {
    const { w, c, isr } = palestine();
    expect(canDeclareWar(w, c, isr)).toBe(false);
    expect(canDeclareWar(w, isr, c)).toBe(false);
  });
});

describe('E14 the gauges', () => {
  it('lets a shock pass and a decision last', () => {
    const { w } = palestine();
    w.stability[w.index.PSE] = 50;
    shiftGauge(w, 'unity', -20, false);
    for (let i = 0; i < 80; i++) monthlyPalestineTick(w);
    expect(w.palestine.gauges.unity).toBeGreaterThan(PALESTINE.start.unity - 2);
    shiftGauge(w, 'unity', 10, true);
    for (let i = 0; i < 80; i++) monthlyPalestineTick(w);
    expect(w.palestine.gauges.unity).toBeGreaterThan(PALESTINE.start.unity + 8);
  });

  it('makes the last steps harder', () => {
    const { w } = palestine();
    setGauges(w, { recognition: 70 });
    shiftGauge(w, 'recognition', 10, true);
    expect(w.palestine.anchors.recognition).toBe(77);
  });
});

describe('E14 the ways out', () => {
  for (const [way, by] of [['political', 'political'], ['steadfast', 'steadfast']] as const) {
    it(`${way}: frees Palestine when its conditions hold long enough, and never before 8 years`, () => {
      const { w, c } = palestine();
      w.day = 30 * 12 * 4;
      meet(w, way);
      months(w, 30, way);
      expect(w.day).toBeLessThan(PALESTINE.minDays);
      expect(w.palestine.status).toBe('occupied');
      w.day = PALESTINE.minDays;
      months(w, 45, way);
      expect(w.palestine).toMatchObject({ status: 'free', freedBy: by, control: 100, closure: 0 });
      expect(decisionBlock(w, c, tree.decisions.find((d) => d.id === 'pse_un_member')!).kind).toBe('open');
      expect(getImportQuote(w, c, 'fighters', 1).reasonAr ?? '').not.toContain('الاحتلال');
      expect(canDeclareWar(w, c, w.index.ISR)).toBe(true);
    });
  }

  it('stops every way while Gaza and the West Bank are divided', () => {
    const { w } = palestine();
    w.day = PALESTINE.minDays;
    for (const way of ['political', 'steadfast', 'military'] as const) {
      meet(w, way);
      w.palestine.divided = true;
      expect(readWay(w, way).ready).toBe(false);
    }
  });

  it('military: opens only with two allies and a busy or weak Israel', () => {
    const { w, c, isr } = palestine();
    w.day = PALESTINE.minDays;
    meet(w, 'military');
    expect(conditionHolds(w, c, 'palestine:war_ready')).toBe(false);
    for (const id of ['SYR', 'LBN']) w.alliances[c * w.n + w.index[id]] = w.alliances[w.index[id] * w.n + c] = 1;
    expect(conditionHolds(w, c, 'palestine:war_ready')).toBe(false);
    w.stability[isr] = 40;
    expect(conditionHolds(w, c, 'palestine:war_ready')).toBe(true);
  });

  it('military: holding the capital and most of the land to the end is freedom, losing costs dearly', () => {
    const won = palestine();
    const war = startLiberationWar(won.w)!;
    expect(war.isIndependenceWar).toBe(true);
    endWar(won.w, war, 'peace');
    expect(won.w.palestine).toMatchObject({ status: 'free', freedBy: 'military' });

    const lost = palestine();
    setGauges(lost.w, { force: 75, unity: 75 });
    endWar(lost.w, startLiberationWar(lost.w)!, 'defender');
    expect(lost.w.palestine.status).toBe('occupied');
    expect(lost.w.palestine.anchors.force).toBeLessThan(50);
    expect(lost.w.treeState.mods.some((m) => m.effects.liberationWar)).toBe(false);
  });
});

describe('E14b the Israeli army', () => {
  it('has the size of 2000 and stands on the defensive when neighbours outnumber it together', () => {
    const { w, isr } = palestine();
    expect(w.divisions[isr]).toHaveLength(15);
    const [egy, syr, jor] = ['EGY', 'SYR', 'JOR'].map((id) => w.index[id]);
    expect(isOutnumbered(w, isr, [egy])).toBe(false);
    expect(isOutnumbered(w, isr, [syr, jor])).toBe(false);
    w.divisions[isr] = w.divisions[isr].slice(0, 8);
    expect(isOutnumbered(w, isr, [egy, syr])).toBe(true);
  });

  it('is not overrun in a month by Egypt and Syria', () => {
    const { w, isr } = palestine();
    w.player = -1;
    for (const id of ['EGY', 'SYR']) startWar(w, w.index[id], isr, [], 0.9, true);
    for (let d = 0; d < 45; d++) stepDay(w);
    expect(getZoneOwner(w, 'ISR_capital')).toBe(isr);
  }, 30_000);
});

describe('E14 the tree', () => {
  it('keeps the first ids, and has the size of the approved design', () => {
    const ids = tree.decisions.map((d) => d.id);
    for (const id of ['pse_basic_law', 'pse_pm_office', 'pse_fayyad_plan', 'pse_unity_gov', 'pse_pma_reform', 'pse_industrial_zones', 'pse_solar_energy',
      'pse_tech_hub', 'pse_security_unify', 'pse_civil_defense', 'pse_deterrence_doctrine', 'pse_arab_peace', 'pse_un_observer', 'pse_euro_recognition']) {
      expect(ids).toContain(id);
    }
    expect(ids.length).toBeGreaterThanOrEqual(68);
    expect(Object.keys(tree.branches)).toHaveLength(7);
    for (const id of ['pse_ev_intifada', 'pse_ev_arafat', 'pse_ev_division', 'pse_ev_unesco']) expect(tree.events.map((e) => e.id)).toContain(id);
  });

  it('lets the AI follow history only', () => {
    const { w, c } = palestine();
    const skip = new Set(tree.decisions.filter((d) => d.aiSkips).map((d) => d.id));
    for (const day of [0, 2000, 5000, 9000]) {
      w.day = day;
      expect(aiChoices(w, c).filter((id) => skip.has(id))).toEqual([]);
    }
    w.day = 0;
    expect(aiChoices(w, c)).not.toContain('pse_basic_law');
    w.day = 1000;
    expect(aiChoices(w, c)).toContain('pse_basic_law');
  });

  it('prevents the split of 2007 with unity or a unity government', () => {
    const { w, c } = palestine();
    const { showIf } = tree.events.find((e) => e.id === 'pse_ev_division')!;
    expect(conditionHolds(w, c, showIf)).toBe(true);
    setGauges(w, { unity: 65 });
    expect(conditionHolds(w, c, showIf)).toBe(false);
    setGauges(w, { unity: 40 });
    w.completedFocuses[c].push('pse_mecca_gov');
    expect(conditionHolds(w, c, showIf)).toBe(false);
  });
});

describe('E14 when another nation is played', () => {
  it('goes as history went, whatever the gauges say', () => {
    const { w, c } = palestine();
    w.player = w.index.SAU;
    setGauges(w, { unity: 90, pressure: 10 });
    for (const id of ['division', 'invasion', 'gaza_2014']) {
      expect(conditionHolds(w, c, tree.events.find((e) => e.id === `pse_ev_${id}`)!.showIf), id).toBe(true);
    }
    w.day = PALESTINE.minDays;
    meet(w, 'political');
    months(w, 60, 'political');
    expect(w.palestine.status).toBe('occupied');
  });
});

describe('E14 research and the panel', () => {
  it('offers eight items to Palestine alone', () => {
    const { w, c } = palestine();
    const own = (n: number) => buildResearchView(w, n).items.filter((i) => i.id.startsWith('pse_'));
    expect(own(c)).toHaveLength(8);
    expect(own(w.index.EGY)).toHaveLength(0);
    expect(startResearch(w, w.index.EGY, 'pse_water').ok).toBe(false);
    expect(startResearch(w, c, 'pse_water').ok).toBe(true);
  });

  it('says what blocks each way, what helps most and what a decision would change', () => {
    const { w, c } = palestine();
    const view = buildPalestineView(w)!;
    expect(view.gauges).toHaveLength(6);
    expect(view.ways.map((x) => x.id)).toEqual(['political', 'steadfast', 'military']);
    expect(view.blockersAr).toHaveLength(3);
    expect(view.steps).toHaveLength(3);
    for (const s of view.steps) expect(decisionBlock(w, c, tree.decisions.find((d) => d.id === s.decisionId)!).kind).toBe('open');
    expect(view.whatIf.pse_dialogue).toEqual([{ gauge: 'unity', delta: 5, lasting: true, after: 50 }]);
    expect(view.comparison.length).toBeGreaterThan(50);
    expect(view.background[0].date).toBe('1964');
    w.player = w.index.EGY;
    expect(buildPalestineView(w)).toBeNull();
  });

  it('is saved and restored, and an older save does not live its whole past in one day', () => {
    const { w } = palestine();
    for (let d = 0; d < 300; d++) stepDay(w);
    const data = exportWorldState(w);
    const back = importWorldState(structuredClone(data));
    expect(back.palestine).toEqual(w.palestine);
    expect(hashWorld(back)).toBe(hashWorld(w));

    const old = structuredClone(data) as unknown as Record<string, unknown> & { treeState: { fired: Record<string, number> } };
    old.version = 49;
    delete old.palestine;
    old.day = 4000;
    old.treeState.fired = {};
    const loaded = importWorldState(old as never);
    expect(loaded.palestine.status).toBe('occupied');
    expect(loaded.treeState.fired.pse_ev_intifada).toBe(-1);
    expect(loaded.treeState.fired.pse_ev_exchange).toBeUndefined();
  });
});

describe('E14 left alone', () => {
  it('lives history as it was: the intifada, the raid of 2002, the split, and no freedom', () => {
    const { w } = palestine(1401);
    for (let d = 0; d < 9 * 365; d++) {
      w.activeNewspaper = null;
      w.newspaperQueue = [];
      stepDay(w);
    }
    expect(getActiveLeadershipView(w, w.player).leader?.nameAr).toBe('محمود عباس');
    for (const id of ['intifada', 'invasion', 'gaza_exit', 'elections', 'division', 'gaza_2008']) {
      expect(w.palestine.log[`pse_ev_${id}`], id).toBeGreaterThan(0);
    }
    expect(w.palestine).toMatchObject({ status: 'occupied', divided: true, talks: 0 });
    expect(w.victory.outcome).toBe('ongoing');
  }, 60_000);
});
