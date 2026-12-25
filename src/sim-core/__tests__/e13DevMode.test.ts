import { describe, expect, it } from 'vitest';
import { checkTransport } from '../seaTransport';
import {
  createWorld,
  DEV_SCENARIO_IDS,
  devBusy,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getEquipmentCount,
  hashWorld,
  importWorldState,
  isDivisionEncircled,
  runDevWork,
  runDays,
  createDiffTracker,
} from '../index';
import type { DevCommand } from '../devTypes';
import { getZoneTiles } from '../../data/tiles';
import { isoDate } from '../systems/treeRules';
import { overlordOf } from '../subjects';
import { getCountryStrategicZones, getStrategicZoneGraph, getTileOwner, getZoneOwner } from '../theater';
import { findWar } from '../util';
import { heldPath } from '../victory';
import type { CommandErrorNotice, PlayerCommand, WorldState } from '../types';

type Order = DevCommand extends infer C ? (C extends DevCommand ? Omit<C, 'country'> : never) : never;

/** Sends one order the way the worker does; returns the Arabic reason when it is refused. */
function send(w: WorldState, order: Order | Record<string, unknown>): string | null {
  const before = w.lastCommandError;
  enqueueCommand(w, { ...order, country: w.player } as PlayerCommand);
  flushCommands(w);
  const after = w.lastCommandError as CommandErrorNotice | null;
  return after === before ? null : after!.messageAr;
}

function devWorld(player = 'SAU') {
  const w = createWorld(20261301);
  w.player = w.index[player];
  const id = (n: string) => w.index[n];
  expect(send(w, { type: 'setDevMode', on: true })).toBeNull();
  return { w, id };
}

/** Land, wars, armies and numbers agree with one another. */
function checkState(w: WorldState): void {
  for (const [tile, holder] of Object.entries(w.tileControl)) {
    const zone = tile.split('.')[0];
    expect(holder === getZoneOwner(w, zone) || findWar(w, holder, getZoneOwner(w, zone)) !== undefined, `${tile} held by ${w.ids[holder]}`).toBe(true);
  }
  for (const list of w.divisions) for (const d of list) {
    expect(Number.isFinite(d.strength) && Number.isFinite(d.organization) && Number.isFinite(d.supplyStatus)).toBe(true);
  }
  for (const key of ['treasury', 'debtToGdp', 'stability', 'inflation', 'politicalPower', 'manpowerPool', 'gdpBillions'] as const) {
    expect([...w[key]].every(Number.isFinite), key).toBe(true);
  }
  for (const [zone, o] of Object.entries(w.zoneOccupation)) expect(o.occupierIndex, zone).toBe(getZoneOwner(w, zone));
}

const one = (w: WorldState): Order[] => {
  const irq = w.index.IRQ;
  return [
    { type: 'devAdvance', days: 1 },
    { type: 'devAdvanceTo', date: '2001-01-01' },
    { type: 'devCancel' },
    { type: 'devSetNation', nation: irq, values: { stability: 50 } },
    { type: 'devSwitchPlayer', nation: irq },
    { type: 'devAddDivision', nation: irq, templateId: w.divisionTemplates[irq][0].id },
    { type: 'devSetDivision', divisionId: w.divisions[irq][0].id, strength: 50 },
    { type: 'devRemoveDivision', divisionId: w.divisions[irq][0].id },
    { type: 'devAddEquipment', nation: irq, equipmentType: 'armor', amount: 5 },
    { type: 'devAddShips', nation: irq, seaZoneId: 'strait_of_hormuz', count: 2 },
    { type: 'devStartWar', a: irq, b: w.index.SAU },
    { type: 'devEndWar', a: irq, b: w.index.SAU },
    { type: 'devSetZoneOwner', zoneId: 'IRQ_baghdad', nation: w.index.SAU, mode: 'occupied' },
    { type: 'devOpenPeace', loser: irq },
    { type: 'devFinish', kind: 'decision' },
    { type: 'devFireEvent', eventId: 'crisis:unrest' },
    { type: 'devReveal', on: true },
    { type: 'devLoadScenario', scenarioId: 'stability_20' },
  ];
};

describe('E13 — developer mode', () => {
  it('refuses every order while it is off, and changes nothing', () => {
    const w = createWorld(20261301);
    w.player = w.index.SAU;
    const before = hashWorld(w);
    for (const order of one(w)) expect(send(w, order), order.type).toContain('وضع المطور متوقف');
    w.lastCommandError = null;
    expect(hashWorld(w)).toBe(before);
    expect(w.devUsed).toBe(false);
  });

  it('marks the campaign for good with the first order that works, and never lets it win', () => {
    const { w } = devWorld();
    expect(w.devUsed).toBe(false);
    expect(send(w, { type: 'devAddEquipment', nation: w.player, equipmentType: 'armor', amount: -5 })).not.toBeNull();
    expect(w.devUsed).toBe(false);
    expect(send(w, { type: 'devReveal', on: true })).toBeNull();
    send(w, { type: 'setDevMode', on: false });
    expect([w.devMode, w.devUsed, w.devReveal]).toEqual([false, true, false]);

    w.day = 6000;
    w.victoryHold.days.economic = 5000;
    expect(heldPath(w)).toBe('none');
    w.devUsed = false;
    expect(heldPath(w)).toBe('economic');
  });

  it('refuses bad input with a reason and leaves no trace', () => {
    const { w, id } = devWorld();
    const template = w.divisionTemplates[id('IRQ')][0].id;
    const div = w.divisions[id('IRQ')][0].id;
    const bad: (Order | Record<string, unknown>)[] = [
      { type: 'devAdvance', days: 0 },
      { type: 'devAdvance', days: NaN },
      { type: 'devAdvance', days: 1.5 },
      { type: 'devAdvance', days: 1e9 },
      { type: 'devAdvanceTo', date: '1999-12-31' },
      { type: 'devAdvanceTo', date: '2003-02-30' },
      { type: 'devAdvanceTo', date: 'soon' },
      { type: 'devAdvanceTo', date: '2050-01-01' },
      { type: 'devCancel' },
      { type: 'devSetNation', nation: 999, values: { stability: 10 } },
      { type: 'devSetNation', nation: 0, values: { stability: NaN } },
      { type: 'devSetNation', nation: 0, values: { stability: 101 } },
      { type: 'devSetNation', nation: 0, values: { treasury: 50, inflation: 9999 } },
      { type: 'devSetNation', nation: 0, values: {} },
      { type: 'devSetNation', nation: 0 },
      { type: 'devSetNation', nation: 0, values: { toString: 5 } },
      { type: 'devSetNation', nation: 0, values: { relations: { with: 0, value: 5 } } },
      { type: 'devSwitchPlayer', nation: -1 },
      { type: 'devSwitchPlayer', nation: w.player },
      { type: 'devAddDivision', nation: id('IRQ'), templateId: 'none' },
      { type: 'devAddDivision', nation: id('IRQ'), templateId: template, zoneId: 'nowhere' },
      { type: 'devAddDivision', nation: id('IRQ'), templateId: template, zoneId: 'SAU_riyadh' },
      { type: 'devAddDivision', nation: id('IRQ'), templateId: template, count: 1000 },
      { type: 'devSetDivision', divisionId: -4, strength: 5 },
      { type: 'devSetDivision', divisionId: div },
      { type: 'devSetDivision', divisionId: div, strength: 0 },
      { type: 'devSetDivision', divisionId: div, organization: 1e6 },
      { type: 'devRemoveDivision', divisionId: undefined },
      { type: 'devAddEquipment', nation: 0, equipmentType: 'lasers', amount: 5 },
      { type: 'devAddEquipment', nation: 0, equipmentType: 'armor', amount: Infinity },
      { type: 'devAddShips', nation: id('SAU'), seaZoneId: 'moon', count: 5 },
      { type: 'devAddShips', nation: id('SAU'), seaZoneId: 'strait_of_hormuz', count: 0 },
      { type: 'devStartWar', a: 1, b: 1 },
      { type: 'devStartWar', a: 'x', b: 1 },
      { type: 'devEndWar', a: id('SAU'), b: id('IRQ') },
      { type: 'devSetZoneOwner', zoneId: 'nowhere', nation: 0, mode: 'annexed' },
      { type: 'devSetZoneOwner', zoneId: 'IRQ_baghdad', nation: id('SAU'), mode: 'occupied' },
      { type: 'devSetZoneOwner', zoneId: 'IRQ_baghdad', nation: id('SAU'), mode: 'annexed' },
      { type: 'devSetZoneOwner', zoneId: 'IRQ_baghdad', nation: id('SAU'), mode: 'gift' },
      { type: 'devOpenPeace', loser: id('SAU') },
      { type: 'devFinish', kind: 'magic' },
      { type: 'devFinish', kind: 'decision' },
      { type: 'devFinish', kind: 'construction', nation: 5000 },
      { type: 'devFireEvent', eventId: 'none' },
      { type: 'devFireEvent', eventId: 'crisis:none' },
      { type: 'devFireEvent' },
      { type: 'devLoadScenario', scenarioId: 'constructor' },
      { type: 'devNothing' },
    ];
    const before = hashWorld(w);
    for (const order of bad) {
      expect(send(w, order), JSON.stringify(order)).toMatch(/[\u0600-\u06ff]/);
      w.lastCommandError = null;
    }
    expect(hashWorld(w)).toBe(before);
    expect(w.devUsed).toBe(false);
    expect(send(w, { type: 'devFinish', kind: 'research' })).toBe('لا يوجد بحث جارٍ.');
    w.research[w.player].active.push({ id: 'at_wire', total: 150, done: 0 });
    expect(send(w, { type: 'devFinish', kind: 'research' })).toBeNull();
    expect(w.research[w.player].done).toContain('at_wire');
  });

  it('sets the numbers of a nation', () => {
    const { w, id } = devWorld();
    const c = id('EGY');
    expect(
      send(w, {
        type: 'devSetNation',
        nation: c,
        values: { treasury: 12, debt: 150, stability: 33, politicalPower: 400, manpower: 5000, inflation: 20, warWeariness: 40, relations: { with: id('LBY'), value: -80 }, worldTension: 77 },
      }),
    ).toBeNull();
    expect([w.treasury[c], w.debtToGdp[c], w.stability[c], w.politicalPower[c], w.manpowerPool[c], w.inflation[c], w.warWeariness[c]]).toEqual([12, 150, 33, 400, 5000, 20, 40]);
    expect([w.relations[c * w.n + id('LBY')], w.relations[id('LBY') * w.n + c]]).toEqual([-80, -80]);
    expect([w.worldTension, w.tension]).toEqual([77, 77]);
  });

  it('jumps through time, answers the news for the player and can be cancelled', () => {
    const { w } = devWorld();
    expect(send(w, { type: 'devAdvanceTo', date: '2000-08-01' })).toBeNull();
    expect(send(w, { type: 'devReveal', on: true })).toContain('قفزة زمنية جارية');
    expect(runDevWork(w, 10)).toBe(10);
    expect(devBusy(w)).toBe(true);
    runDevWork(w);
    expect(isoDate(w.day)).toBe('2000-08-01');
    expect(w.activeNewspaper?.needsDecision ?? false).toBe(false);
    expect(w.devJob!.choices.length).toBeGreaterThan(0);
    expect(w.devJob!.choices[0].choiceAr).toMatch(/[\u0600-\u06ff]/);

    send(w, { type: 'devAdvance', days: 500 });
    runDevWork(w, 3);
    const day = w.day;
    expect(send(w, { type: 'devCancel' })).toBeNull();
    expect([devBusy(w), runDevWork(w), w.day]).toEqual([false, 0, day]);
  });

  it('adds, changes and removes forces', () => {
    const { w, id } = devWorld();
    const c = id('IRQ');
    const before = w.divisions[c].length;
    const template = w.divisionTemplates[c][0].id;
    expect(send(w, { type: 'devAddDivision', nation: c, templateId: template, zoneId: 'IRQ_baghdad', count: 3 })).toBeNull();
    expect(w.divisions[c].length).toBe(before + 3);
    const div = w.divisions[c].at(-1)!;
    expect(div.zoneId).toBe('IRQ_baghdad');
    expect(send(w, { type: 'devSetDivision', divisionId: div.id, organization: 3, strength: 44 })).toBeNull();
    expect([div.organization, div.strength]).toEqual([3, 44]);
    expect(send(w, { type: 'devRemoveDivision', divisionId: div.id })).toBeNull();
    expect(w.divisions[c].length).toBe(before + 2);

    const tanks = getEquipmentCount(w, c, 'armor');
    send(w, { type: 'devAddEquipment', nation: c, equipmentType: 'armor', amount: 250 });
    expect(getEquipmentCount(w, c, 'armor')).toBe(tanks + 250);
    const fleets = w.fleets.length;
    expect(send(w, { type: 'devAddShips', nation: id('SAU'), seaZoneId: 'red_sea', count: 9 })).toBeNull();
    expect(w.fleets.length).toBe(fleets + 1);
    expect(w.fleets.at(-1)).toMatchObject({ countryIndex: id('SAU'), seaZoneId: 'red_sea', warships: 9 });
    checkState(w);
  });

  it('starts and ends wars, moves land, and opens a peace conference', () => {
    const { w, id } = devWorld();
    const [sau, irq] = [id('SAU'), id('IRQ')];
    expect(send(w, { type: 'devStartWar', a: sau, b: irq })).toBeNull();
    expect(send(w, { type: 'devStartWar', a: irq, b: sau })).not.toBeNull();
    const zone = getCountryStrategicZones(irq)[1].id;
    w.divisions[irq][0].zoneId = zone;
    expect(send(w, { type: 'devSetZoneOwner', zoneId: zone, nation: sau, mode: 'occupied' })).toBeNull();
    expect(getZoneTiles(zone).every((t) => getTileOwner(w, t.id) === sau)).toBe(true);
    expect(w.zoneOccupation[zone].occupierIndex).toBe(sau);
    expect(w.divisions[irq].some((d) => d.zoneId === zone)).toBe(false);
    checkState(w);
    expect(send(w, { type: 'devSetZoneOwner', zoneId: zone, nation: irq, mode: 'occupied' })).toBeNull();
    expect([getZoneOwner(w, zone), w.zoneOccupation[zone]]).toEqual([irq, undefined]);

    expect(send(w, { type: 'devSetZoneOwner', zoneId: zone, nation: sau, mode: 'annexed' })).toBeNull();
    expect(w.annexedZones[zone].owner).toBe(sau);
    checkState(w);
    expect(send(w, { type: 'devOpenPeace', loser: irq })).toBeNull();
    expect(w.peaceConferences.some((p) => p.status === 'open' && p.loserIndex === irq)).toBe(true);
    expect(findWar(w, sau, irq)).toBeUndefined();

    const [egy, lby] = [id('EGY'), id('LBY')];
    expect(send(w, { type: 'devStartWar', a: egy, b: lby })).toBeNull();
    expect(send(w, { type: 'devEndWar', a: lby, b: egy })).toBeNull();
    expect(findWar(w, egy, lby)).toBeUndefined();
    checkState(w);
  });

  it('finishes work under way and makes events happen today', () => {
    const { w } = devWorld();
    const c = w.player;
    send(w, { type: 'devSetNation', nation: c, values: { treasury: 5000, politicalPower: 1000, manpower: 1_000_000 } });
    expect(send(w, { type: 'queueBuilding', buildingType: 'civilianFactory' })).toBeNull();
    const built = w.stats.buildingsCompleted;
    expect(send(w, { type: 'devFinish', kind: 'construction' })).toBeNull();
    expect([w.stats.buildingsCompleted, w.buildQueue[c].length]).toEqual([built + 1, 0]);

    send(w, { type: 'devAddEquipment', nation: c, equipmentType: 'infantryGear', amount: 50_000 });
    expect(send(w, { type: 'queueDivisionTraining', templateId: w.divisionTemplates[c][0].id })).toBeNull();
    const army = w.divisions[c].length;
    expect(send(w, { type: 'devFinish', kind: 'training' })).toBeNull();
    expect([w.divisions[c].length, w.divisionTrainingQueue[c].length]).toEqual([army + 1, 0]);

    w.activeFocus[c] = { focusId: 'sau_test', daysDone: 0, durationDays: 90 } as never;
    expect(send(w, { type: 'devFinish', kind: 'decision' })).toBeNull();
    expect(w.activeFocus[c]).toBeNull();

    const stability = w.stability[c];
    expect(send(w, { type: 'devFireEvent', eventId: 'sau_ev_riyadh' })).toBeNull();
    expect(w.stability[c]).toBeLessThan(stability);
    expect(send(w, { type: 'devFireEvent', eventId: 'sau_ev_riyadh' })).toContain('وقع من قبل');
  });

  it('lifts the fog from the view only: the war itself does not change', () => {
    const run = (reveal: boolean) => {
      const { w, id } = devWorld();
      send(w, { type: 'devStartWar', a: id('IRQ'), b: id('SAU') });
      send(w, { type: 'devReveal', on: reveal });
      send(w, { type: 'devAdvance', days: 40 });
      runDevWork(w);
      const detail = createDiffTracker().snapshot(w, id('IRQ')).selectedDetail!;
      return { w, detail, irq: id('IRQ') };
    };
    const [fog, clear] = [run(false), run(true)];
    expect(clear.detail.divisions.length).toBe(clear.w.divisions[clear.irq].length);
    expect(fog.detail.divisions.length).toBeLessThan(clear.detail.divisions.length);
    expect(clear.detail.aiInsight!.wars.length).toBeGreaterThan(0);
    expect(clear.detail.aiInsight!.decisions.length).toBeGreaterThan(0);
    clear.w.devReveal = false;
    expect(hashWorld(clear.w)).toBe(hashWorld(fog.w));
  });

  it('hands the game to another nation', () => {
    const { w, id } = devWorld();
    expect(send(w, { type: 'devSwitchPlayer', nation: id('TUR') })).toBeNull();
    expect(w.player).toBe(id('TUR'));
    runDays(w, 40);
    checkState(w);
  });

  it('gives the same world for the same seed and orders, and survives a save', () => {
    const play = () => {
      const { w, id } = devWorld();
      send(w, { type: 'devStartWar', a: id('IRQ'), b: id('SAU') });
      send(w, { type: 'devAddDivision', nation: id('IRQ'), templateId: w.divisionTemplates[id('IRQ')][0].id, count: 6 });
      send(w, { type: 'devAdvance', days: 45 });
      runDevWork(w);
      return w;
    };
    const [a, b] = [play(), play()];
    expect(hashWorld(a)).toBe(hashWorld(b));
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(a))));
    expect([loaded.devMode, loaded.devUsed, hashWorld(loaded)]).toEqual([true, true, hashWorld(a)]);
    runDays(a, 20);
    runDays(loaded, 20);
    expect(hashWorld(loaded)).toBe(hashWorld(a));
  });
});

describe('E13 — scenarios', () => {
  const ready = DEV_SCENARIO_IDS;
  const expected: Partial<Record<(typeof ready)[number], (w: WorldState) => void>> = {
    landing: (w) => {
      const ids = w.divisions[w.player].filter((d) => d.zoneId === 'SAU_jeddah').map((d) => d.id);
      expect(ids.length).toBeGreaterThanOrEqual(6);
      expect(checkTransport(w, w.player, 'SAU_jeddah', 'YEM_capital', 6)).toMatchObject({ ok: true, kind: 'landing' });
    },
    iraq_2003: (w) => expect(findWar(w, w.index.USA, w.index.IRQ)).toBeDefined(),
    player_loses_war: (w) => expect(findWar(w, w.index.IRQ, w.player)).toBeDefined(),
    player_is_subject: (w) => expect(overlordOf(w, w.player)).toBe(w.index.IRQ),
    stability_20: (w) => expect(w.stability[w.player]).toBe(20),
    near_collapse: (w) => expect(w.lowStabilityDays[w.player]).toBeGreaterThanOrEqual(150),
    near_victory: (w) => {
      expect(w.victoryHold.days.military).toBeGreaterThan(300);
      expect(w.victory.outcome).toBe('ongoing');
    },
    big_battle: (w) => {
      const b = w.activeBattles.find((x) => x.defenderIndex === w.player || x.attackerIndex === w.player);
      expect(b!.attackerDivisionIds.length + b!.defenderDivisionIds.length).toBeGreaterThanOrEqual(8);
    },
    encirclement: (w) => expect(w.divisions[w.index.IRQ].filter((d) => isDivisionEncircled(w, w.index.IRQ, d)).length).toBeGreaterThanOrEqual(3),
    peace_as_winner: (w) =>
      expect(w.peaceConferences.some((p) => p.status === 'open' && p.loserIndex === w.index.YEM && p.victors[0].countryIndex === w.player)).toBe(true),
    bankrupt: (w) => expect(w.debtToGdp[w.player]).toBe(280),
    news_with_decision: (w) => expect(w.activeNewspaper?.needsDecision).toBe(true),
  };

  it.each(ready)('%s is what its name says and runs 60 days', (scenarioId) => {
    const { w } = devWorld('EGY');
    expect(send(w, { type: 'devLoadScenario', scenarioId })).toBeNull();
    runDevWork(w);
    expect(w.lastCommandError).toBeNull();
    expect([w.devMode, w.devUsed]).toEqual([true, true]);
    expected[scenarioId]!(w);
    checkState(w);
    runDays(w, 60);
    checkState(w);
    expect(getStrategicZoneGraph()).toBeDefined();
  }, 90_000);
});
