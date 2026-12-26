/** Research generations (N1.1): 1985 to 2025, 30% stronger each time, and what cannot be built before its research. */
import { describe, expect, it } from 'vitest';
import { RESEARCH_BY_ID, RESEARCH_ITEMS } from '../../data/research';
import { computeSideCombatPower } from '../combat';
import { powerDemand, powerSupply } from '../power';
import { getQueueBuildingQuote } from '../construction';
import { createDiffTracker } from '../diff';
import { deployTrainedDivision } from '../divisions';
import { createWorld, enqueueCommand, flushCommands, runDays } from '../index';
import { researchValue } from '../researchValues';
import { recomputeStrategicResources } from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, type WorldState } from '../types';

const YEARS = [1985, 1995, 2005, 2015, 2025];
const LINES = ['gen_arms', 'gen_vehicles', 'gen_support', 'gen_tanks', 'gen_artillery', 'gen_industry', 'gen_construction'];

function saudi(): { w: WorldState; sau: number } {
  const w = createWorld(31);
  w.player = w.index.SAU;
  w.research[w.player].done = RESEARCH_ITEMS.filter((i) => i.year === 1985).map((i) => i.id);
  w.treasury[w.player] = 500;
  return { w, sau: w.player };
}

describe('generations', () => {
  it('has five of them on each of the seven lines, and all nations know the first', () => {
    for (const line of LINES) expect(YEARS.map((y) => RESEARCH_BY_ID.get(`${line}_${y}`)?.generation), line).toEqual([0, 1, 2, 3, 4]);
    const w = createWorld(1);
    for (let c = 0; c < w.n; c++) for (const line of LINES) expect(w.research[c].done).toContain(`${line}_1985`);
    for (const id of ['USA', 'RUS', 'CHN']) for (const line of LINES) expect(w.research[w.index[id]].done, id).toContain(`${line}_1995`);
  });

  it('makes a weapon 1, 1.3, 1.69, 2.2 and 2.86 times as strong', () => {
    const { w, sau } = saudi();
    const seen = [1];
    for (const y of YEARS.slice(1)) {
      w.research[sau].done.push(`gen_tanks_${y}`);
      seen.push(1 + researchValue(w, sau, 'tankPower') / 100);
    }
    expect(seen.map((v) => Math.round(v * 100) / 100)).toEqual([1, 1.3, 1.69, 2.2, 2.86]);
  });

  it('reaches the battlefield: tanks help the armored division, small arms the infantry', () => {
    const { w, sau } = saudi();
    const [inf, arm] = ['infantry_div', 'armored_bde'].map((t) => deployTrainedDivision(w, sau, t, t).id);
    const power = (id: number) => computeSideCombatPower(w, sau, [id], 'plains', true, false, false);
    const before = [power(inf), power(arm)];
    w.research[sau].done.push('gen_tanks_1995');
    expect(power(inf)).toBe(before[0]);
    expect(power(arm)).toBeGreaterThan(before[1] * 1.1);
    w.research[sau].done.push('gen_arms_1995');
    expect(power(inf)).toBeGreaterThan(before[0] * 1.1);
    // With every arm renewed the whole division is at least 30% stronger.
    for (const l of ['gen_artillery_1995', 'gen_vehicles_1995', 'gen_support_1995']) w.research[sau].done.push(l);
    expect(power(inf)).toBeGreaterThan(before[0] * 1.29);
    expect(power(inf)).toBeLessThan(before[0] * 1.4);
  });

  it('industry digs more, needs less electricity and makes more of it; building is faster', () => {
    const { w, sau } = saudi();
    recomputeStrategicResources(w);
    const oil = () => w.resourceProd[sau * STRATEGIC_RESOURCE_COUNT];
    const spare = () => powerSupply(w, sau) - powerDemand(w, sau);
    const [oilBefore, powerBefore] = [oil(), spare()];
    const demandBefore = powerDemand(w, sau);
    w.research[sau].done.push('gen_industry_1995');
    recomputeStrategicResources(w);
    expect(oil()).toBeGreaterThan(oilBefore * 1.079);
    expect(spare()).toBeGreaterThan(powerBefore);
    expect(powerDemand(w, sau)).toBeLessThan(demandBefore);

    const days = (faster: boolean) => {
      const s = saudi();
      if (faster) s.w.research[s.sau].done.push('gen_construction_1995');
      enqueueCommand(s.w, { type: 'queueBuilding', country: s.sau, buildingType: 'landFort' });
      runDays(s.w, 5);
      return s.w.buildQueue[s.sau][0].progress;
    };
    expect(days(true) / days(false)).toBeCloseTo(1.2, 1);
  });
});

describe('what needs research first', () => {
  it('refuses radars, fixed air defense and support companies with the reason, and keeps what stood in 2000', () => {
    const { w, sau } = saudi();
    for (const [building, research] of [['radar', 'fixed_radar'], ['antiAir', 'fixed_air_defense']] as const) {
      const quote = getQueueBuildingQuote(w, sau, building);
      expect(quote).toMatchObject({ canQueue: false, needsResearch: true });
      expect(quote.reasonAr).toContain(RESEARCH_BY_ID.get(research)!.nameAr);
      w.research[sau].done.push(research);
      expect(getQueueBuildingQuote(w, sau, building).needsResearch).toBeUndefined();
    }
    const template = { id: 'mine', nameAr: 'فرقتي', battalions: ['infantry' as const], supportCompanies: ['medical' as const] };
    const save = (t: typeof template) => {
      enqueueCommand(w, { type: 'saveDivisionTemplate', country: sau, template: t });
      flushCommands(w);
      return w.divisionTemplates[sau].find((x) => x.id === t.id);
    };
    expect(save(template)).toBeUndefined();
    expect(w.lastCommandError?.messageAr).toContain('يحتاج بحث');
    // The infantry template of 2000 has engineers: it can still be edited.
    const old = w.divisionTemplates[sau].find((t) => t.id === 'infantry_div')!;
    expect(old.supportCompanies).toContain('engineer');
    save({ ...old, nameAr: 'مشاة معدلة' } as never);
    expect(w.divisionTemplates[sau].find((t) => t.id === 'infantry_div')!.nameAr).toBe('مشاة معدلة');
    const shown = () => createDiffTracker().snapshot(w).playerDetail!.notResearched!;
    expect(Object.keys(shown()).sort()).toEqual(['engineer', 'medical']);
    w.research[sau].done.push('gen_support_1995');
    expect(shown()).toEqual({});
    expect(save(template)).toBeDefined();
  });
});

describe('the AI', () => {
  it('researches the generations by the same rules', () => {
    const w = createWorld(5);
    w.player = -1;
    runDays(w, 5 * 365);
    const has = (id: string, item: string) => w.research[w.index[id]].done.includes(item);
    for (const id of ['SAU', 'IRQ', 'ISR', 'USA']) expect(has(id, 'gen_tanks_1995'), id).toBe(true);
    // Nobody is a generation ahead of the calendar.
    for (let c = 0; c < w.n; c++) expect(w.research[c].done.some((r) => r.startsWith('gen_') && r.endsWith('2015'))).toBe(false);
  }, 60_000);
});
