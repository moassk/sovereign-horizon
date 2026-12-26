import { describe, expect, it } from 'vitest';
import { createDiffTracker, createWorld, enqueueCommand, flushCommands, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { RESEARCH_BY_ID, RESEARCH_EFFECT_KEYS, RESEARCH_ITEMS, type ResearchItem } from '../../data/research';
import { getAirSuperiority, missionAircraft } from '../air';
import { computeSideCombatPower } from '../combat';
import { getPowerEfficiency } from '../construction';
import { deployTrainedDivision } from '../divisions';
import { addEquipment } from '../equipment';
import { getCountryMaxManpower } from '../manpower';
import { getNavalSupremacy } from '../naval';
import { EXTRA_SLOTS, researchDays, researchPoints, researchSlots } from '../research';
import { weaponMultiplier } from '../weapons';
import { EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT } from '../types';
import type { PlayerCommand, WorldState } from '../types';

const item = (id: string) => RESEARCH_BY_ID.get(id)!;
/** The generations and the fixed air defense came after the approved table (generations.test.ts). */
const isNew = (i: ResearchItem) => i.generation !== undefined || (i.unlocks !== undefined);

function saudi(seed = 901) {
  const w = createWorld(seed);
  const sau = w.index.SAU;
  w.player = sau;
  const send = (cmd: PlayerCommand) => {
    w.lastCommandError = null;
    enqueueCommand(w, cmd);
    flushCommands(w);
    return w.lastCommandError as { messageAr: string } | null;
  };
  const view = () => createDiffTracker().snapshot(w).playerDetail!.research!;
  return { w, sau, send, view };
}

describe('E9 — the approved table', () => {
  it('has 49 items, each with real effects and the one before it', () => {
    // Palestine has eight more of its own (E14).
    const shared = RESEARCH_ITEMS.filter((i) => !i.nation && !isNew(i));
    expect(shared).toHaveLength(49);
    expect(RESEARCH_ITEMS.filter((i) => i.nation === 'PSE')).toHaveLength(8);
    expect(new Set(RESEARCH_ITEMS.map((i) => i.id)).size).toBe(57 + 35 + 2);
    const count = (c: string) => shared.filter((i) => i.category === c).length;
    expect(['artillery', 'tanks', 'air', 'helicopters', 'navy', 'industry'].map(count)).toEqual([12, 5, 13, 6, 5, 8]);
    for (const i of RESEARCH_ITEMS) {
      if (i.generation !== 0 && !i.unlocks) expect(Object.keys(i.effects).length, i.id).toBeGreaterThan(0);
      for (const k of Object.keys(i.effects)) expect(RESEARCH_EFFECT_KEYS, i.id).toContain(k);
      if (i.after) expect(item(i.after).year, i.id).toBeLessThanOrEqual(i.year);
    }
  });

  it('starts each nation with what it knew in 2000', () => {
    const { w } = saudi();
    const done = (id: string) => w.research[w.index[id]].done.filter((r) => !isNew(item(r)));
    const military = RESEARCH_ITEMS.filter((i) => i.category !== 'industry' && i.year === 2000).length;
    for (const id of ['USA', 'RUS', 'CHN']) expect(done(id)).toHaveLength(military);
    for (const id of ['TUR', 'EGY', 'IRN', 'IRQ']) {
      expect(done(id).length).toBeGreaterThan(0);
      expect(done(id).length).toBeLessThan(military);
      for (const r of done(id)) expect(item(r).year).toBe(2000);
    }
    const basic = ['tank_upgrade', 'art_self_propelled', 'air_active_radar', 'strike_guided'];
    for (const id of ['GBR', 'FRA']) expect(done(id).sort()).toEqual([...basic, 'ship_missiles'].sort());
    expect(done('DEU').sort()).toEqual([...basic].sort());
    expect(done('JPN').sort()).toEqual(['aa_manpads', 'air_active_radar', 'ship_missiles']);
    expect(done('ISR').sort()).toEqual([...basic, 'aa_manpads'].sort());
    expect(done('PSE')).toEqual(['at_wire']);
    for (const id of ['SAU', 'ARE']) expect(done(id)).toHaveLength(0);
  });
});

describe('E9 — timing', () => {
  it('is slow before its year, as written in it, and faster after, down to 70%', () => {
    const heli = item('air_modern_radar'); // 2006, 230 days
    const jan = (year: number) => Math.round((year - 2000) * 365.25);
    expect(researchDays(heli, jan(2006) + 100)).toBe(230);
    expect(researchDays(heli, jan(2004))).toBeGreaterThan(230 * 3.5);
    expect(researchDays(heli, jan(2008) + 180)).toBeLessThan(230);
    expect(researchDays(heli, jan(2030))).toBe(Math.round(230 * 0.7));
    // The example of the plan: 209 days take about 800 two years early.
    expect(researchDays({ ...heli, days: 209 }, jan(2004))).toBeGreaterThan(760);
    expect(researchDays({ ...heli, days: 209 }, jan(2004))).toBeLessThan(840);
  });

  it('never gains by starting an item before its year', () => {
    const i = item('air_modern_radar');
    let best = Infinity;
    for (let day = 0; day < 2192; day += 30) best = Math.min(best, day + researchDays(i, day));
    expect(best).toBeGreaterThan(2192);
  });
});

describe('E9 — points and slots', () => {
  it('follows education, calm and students abroad, and keeps giants close', () => {
    const { w, sau } = saudi();
    const base = researchPoints(w, sau);
    w.eduBudget[sau] = 2;
    const educated = researchPoints(w, sau);
    expect(educated).toBeGreaterThan(base);
    w.stability[sau] = 20;
    expect(researchPoints(w, sau)).toBeLessThan(educated);
    // Fifty times the economy, less than three times the points.
    expect(researchPoints(w, w.index.USA)).toBeLessThan(base * 3);
  });

  it('charges for students every year and counts them when they return', () => {
    const { w, sau, send, view } = saudi();
    expect(send({ type: 'setScholarships', country: sau, level: 2 })).toBeNull();
    expect(send({ type: 'setScholarships', country: sau, level: 3 })?.messageAr).toContain('الابتعاث');
    w.day = 365;
    const cash = (w.treasury[sau] = 100);
    stepDay(w);
    while (w.research[sau].classes.length === 0) stepDay(w);
    expect(w.treasury[sau]).toBeLessThan(cash);
    const graduates = () => view().sources.find((s) => s.labelAr.includes('الابتعاث'))?.points ?? 0;
    expect(graduates()).toBe(0);
    expect(view().scholarships!.abroad).toBe(1);
    w.day += 4 * 365;
    expect(graduates()).toBeGreaterThan(0);
  });

  it('opens more slots after enough finished items and points', () => {
    const { w, sau, view } = saudi();
    expect(researchSlots(w, sau, 99)).toBe(2);
    expect(view().nextSlotAr).toContain('4');
    w.research[sau].finished = EXTRA_SLOTS[0].finished;
    expect(researchSlots(w, sau, 5)).toBe(2);
    expect(researchSlots(w, sau, 11)).toBe(3);
    w.research[sau].finished = 40;
    expect(researchSlots(w, sau, 99)).toBe(4);
  });
});

describe('E9 — commands', () => {
  it('starts, refuses with the reason, cancels and finishes', () => {
    const { w, sau, send, view } = saudi();
    const start = (itemId: string) => send({ type: 'startResearch', country: sau, itemId });
    expect(start('at_fire_forget')?.messageAr).toBe('يحتاج: صواريخ موجهة بالسلك');
    expect(start('nothing')?.messageAr).toContain('غير معروف');
    expect(start('at_wire')).toBeNull();
    expect(start('at_wire')?.messageAr).toContain('جارٍ');
    expect(start('ind_automation')).toBeNull();
    expect(start('power_gas')?.messageAr).toContain('مشغولة');
    expect(view()).toMatchObject({ slots: 2, slotsUsed: 2 });
    expect(send({ type: 'cancelResearch', country: sau, itemId: 'ind_automation' })).toBeNull();
    expect(send({ type: 'cancelResearch', country: sau, itemId: 'ind_automation' })?.messageAr).toContain('ليس جاريًا');
    const left = view().items.find((i) => i.id === 'at_wire')!.daysLeft!;
    runDays(w, left + 5);
    expect(w.research[sau].done).toContain('at_wire');
    expect(view().items.find((i) => i.id === 'at_fire_forget')).toMatchObject({ state: 'open', timing: 'early' });
  });

  it('goes faster on the lines of a weapon built under licence', () => {
    const { w, sau, view } = saudi();
    const days = () => view().items.find((i) => i.id === 'tank_upgrade')!.daysNow;
    const alone = days();
    w.licenses.push({ country: sau, item: 'armor' });
    expect(days()).toBeLessThan(alone * 0.8);
  });
});

describe('E9 — one effect of each category', () => {
  /** What `measure` gives before and after an item. */
  const compare = (w: WorldState, c: number, id: string, measure: () => number) => {
    const before = measure();
    w.research[c].done.push(id);
    return [before, measure()];
  };

  it('artillery: guns hit harder, missiles stop armor', () => {
    const { w, sau } = saudi();
    const irq = w.index.IRQ;
    const d = deployTrainedDivision(w, sau, 'infantry_div', 'فرقة');
    const [a, b] = compare(w, sau, 'art_self_propelled', () => computeSideCombatPower(w, sau, [d.id], 'plains', true, false, false));
    expect(b).toBeGreaterThan(a);
    expect(b).toBeLessThan(a * 1.1);
    const tanks = deployTrainedDivision(w, sau, 'armored_bde', 'لواء');
    addEquipment(w, irq, 'antiTank', 50_000);
    const [c, e] = compare(w, irq, 'at_wire', () => weaponMultiplier(w, sau, irq, [tanks.id], true));
    expect(e).toBeLessThan(c);
    // Long-range missiles count for more in the first days.
    w.research[irq].done.push('at_long_range');
    expect(weaponMultiplier(w, sau, irq, [tanks.id], true, 0)).toBeLessThan(weaponMultiplier(w, sau, irq, [tanks.id], true, 5));
  });

  it('tanks: attack and defense of armored divisions', () => {
    const { w, sau } = saudi();
    const d = deployTrainedDivision(w, sau, 'armored_bde', 'لواء');
    for (const [id, attacks] of [['tank_thermal', true], ['tank_composite', false]] as const) {
      const [a, b] = compare(w, sau, id, () => computeSideCombatPower(w, sau, [d.id], 'plains', attacks, false, false));
      expect(b, id).toBeGreaterThan(a);
    }
  });

  it('air: fighters win the sky and multirole aircraft take a second mission', () => {
    const { w, sau } = saudi();
    const irq = w.index.IRQ;
    w.relations[sau * w.n + irq] = -80;
    const patrol = (countryIndex: number, id: number) => ({ id, countryIndex, targetZoneId: 'IRQ_basra', mission: 'airSuperiority' as const, fighters: 50, casBombers: 0 });
    w.airAssignments = [patrol(sau, 1), patrol(irq, 2)];
    const [a, b] = compare(w, sau, 'air_active_radar', () => getAirSuperiority(w, sau, 'IRQ_basra'));
    expect(b).toBeGreaterThan(a);
    w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.multirole] = 100;
    const before = missionAircraft(w, sau);
    w.research[sau].done.push('multi_role_swap');
    const after = missionAircraft(w, sau);
    expect(after.casBombers - before.casBombers).toBe(85);
    w.research[sau].done.push('multi_sensor_fusion');
    expect(missionAircraft(w, sau).casBombers - before.casBombers).toBe(95);
  });

  it('helicopters: battle support', () => {
    const { w, sau } = saudi();
    addEquipment(w, sau, 'attackHeli', 5000);
    const [a, b] = compare(w, sau, 'heli_attack', () => weaponMultiplier(w, sau, w.index.IRQ, [], true));
    expect(b).toBeGreaterThan(a);
  });

  it('navy: ships fight better', () => {
    const { w, sau } = saudi();
    const irn = w.index.IRN;
    w.relations[sau * w.n + irn] = -80;
    const fleet = { nameAr: '', seaZoneId: 'arabian_gulf' as const, lng: 0, lat: 0, warships: 10, transportShips: 0, mission: 'supremacy' as const };
    w.fleets = [{ ...fleet, id: 1, countryIndex: sau }, { ...fleet, id: 2, countryIndex: irn }];
    const [a, b] = compare(w, sau, 'ship_missiles', () => getNavalSupremacy(w, sau, 'arabian_gulf'));
    expect([a, b]).toEqual([0.5, 0.52]);
  });

  it('industry, health and electricity', () => {
    const { w, sau } = saudi();
    const [a, b] = compare(w, sau, 'health_national', () => getCountryMaxManpower(w, sau));
    expect(b / a).toBeCloseTo(1.03, 3);
    const [c, d] = compare(w, sau, 'power_gas', () => getPowerEfficiency(w, sau));
    expect(d).toBeGreaterThan(c);
    const twin = saudi().w;
    twin.research[sau].done.push('ind_automation');
    const plain = saudi().w;
    runDays(twin, 8);
    runDays(plain, 8);
    const total = (x: WorldState) => x.equipmentWeeklyProd.slice(sau * 14, sau * 14 + 14).reduce((s, v) => s + v, 0);
    expect(total(twin)).toBeGreaterThan(total(plain));
  });
});

describe('E9 — the AI and saves', () => {
  it('leaves no AI slot empty for more than 30 days', () => {
    const { w } = saudi(902);
    const emptySince = new Array<number>(w.n).fill(0);
    for (let d = 0; d < 700; d++) {
      stepDay(w);
      for (let c = 0; c < w.n; c++) {
        if (c === w.player) continue;
        if (w.research[c].active.length >= researchSlots(w, c)) emptySince[c] = w.day;
        expect(w.day - emptySince[c], w.ids[c]).toBeLessThanOrEqual(30);
      }
    }
    expect(w.research[w.player].finished).toBe(0);
    expect(w.research[w.index.USA].finished).toBeGreaterThan(2);
  });

  it('goes on the same after save and load, and opens older saves', () => {
    const { w, sau, send } = saudi(903);
    send({ type: 'startResearch', country: sau, itemId: 'at_wire' });
    runDays(w, 100);
    const data = JSON.parse(JSON.stringify(exportWorldState(w)));
    const loaded = importWorldState(data);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    runDays(w, 100);
    runDays(loaded, 100);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
    const learned = (x: WorldState) => x.research[sau].done.filter((r) => !isNew(item(r)));
    expect(learned(w)).toEqual(['at_wire']);

    const old = JSON.parse(JSON.stringify(exportWorldState(w)));
    delete old.research;
    old.version = 44;
    const opened = importWorldState(old);
    expect(opened.research).toHaveLength(opened.n);
    expect(learned(opened)).toEqual([]);
    expect(opened.research[sau].done).toContain('gen_tanks_1985');
    runDays(opened, 20);
  });
});
