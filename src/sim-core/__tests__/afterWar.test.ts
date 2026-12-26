/** After a war (N3.3): ruined factories, their repair, a year before land yields, and the summary for the screen. */
import { describe, expect, it } from 'vitest';
import { endWar, startWar } from '../actions';
import { getBuildingCount } from '../construction';
import { createDiffTracker } from '../diff';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays } from '../index';
import { ensureZoneOccupation, weeklyOccupationTick } from '../occupation';
import { finalizePeaceConference, openPeaceConference, submitPeaceDemand } from '../peaceConference';
import { getCountryStrategicZones } from '../theater';
import { occupiedFactories, RUINS, weeklyRuinsTick } from '../warRuins';
import type { WorldState } from '../types';

function held(): { w: WorldState; sau: number; irq: number; zone: string } {
  const w = createWorld(101);
  const [sau, irq] = [w.index.SAU, w.index.IRQ];
  w.player = sau;
  w.treasury[sau] = 300;
  const zone = 'IRQ_basra';
  w.zoneControl[zone] = sau;
  ensureZoneOccupation(w, zone);
  weeklyRuinsTick(w);
  return { w, sau, irq, zone };
}
const send = (w: WorldState, zoneId: string): string | null => {
  const before = w.lastCommandError;
  enqueueCommand(w, { type: 'repairOccupied', country: w.player, zoneId });
  flushCommands(w);
  return w.lastCommandError === before ? null : w.lastCommandError!.messageAr;
};
const weeks = (w: WorldState, n: number) => {
  for (let i = 0; i < n; i++) {
    w.day += 7;
    w.weeklyTicks++;
    weeklyRuinsTick(w);
  }
};

describe('factories of occupied land', () => {
  it('are lost to their nation and work for nobody at first', () => {
    const fresh = createWorld(101);
    const { w, sau, irq, zone } = held();
    const ruin = w.warRuins[zone];
    expect(ruin.civilian).toBeGreaterThan(0);
    expect(getBuildingCount(w, irq, 'civilianFactory')).toBe(getBuildingCount(fresh, irq, 'civilianFactory') - ruin.civilian);
    expect(getBuildingCount(w, sau, 'civilianFactory')).toBe(getBuildingCount(fresh, sau, 'civilianFactory'));
    expect(createDiffTracker().snapshot(w).playerDetail!.occupiedIndustry![0]).toMatchObject({ zoneId: zone, repaired: false, working: false, resourcesInDays: 365 });
  });

  it('work for the occupier after a repair, a year and calm, and stop in an uprising', () => {
    const { w, sau, zone } = held();
    const ruin = w.warRuins[zone];
    const own = getBuildingCount(w, sau, 'civilianFactory');
    const money = w.treasury[sau];
    expect(send(w, zone)).toBeNull();
    expect(w.treasury[sau]).toBeLessThan(money);
    expect(send(w, zone)).toContain('جارٍ');
    w.zoneOccupation[zone].resistance = 10;
    weeks(w, 27);
    expect(ruin.repaired).toBe(true);
    expect(getBuildingCount(w, sau, 'civilianFactory')).toBe(own);
    weeks(w, 27);
    expect(w.day - w.zoneOccupation[zone].heldSinceDay!).toBeGreaterThan(RUINS.heldDays);
    expect(getBuildingCount(w, sau, 'civilianFactory')).toBe(own + ruin.civilian);
    const before = w.treasury[sau];
    weeks(w, 1);
    expect(w.treasury[sau]).toBeGreaterThan(before);
    w.zoneOccupation[zone].resistance = 60;
    expect(occupiedFactories(w, sau, 'civilianFactory')).toBe(0);
    expect(createDiffTracker().snapshot(w).playerDetail!.occupiedIndustry![0].reasonAr).toContain('الثورات');
  });

  it('come back one by one when the land is home again', () => {
    const { w, irq, zone } = held();
    const lost = w.warRuins[zone].civilian + w.warRuins[zone].military;
    const count = () => getBuildingCount(w, irq, 'civilianFactory') + getBuildingCount(w, irq, 'militaryFactory');
    const before = count();
    delete w.zoneControl[zone];
    delete w.zoneOccupation[zone];
    weeks(w, 3);
    expect(count()).toBeLessThanOrEqual(before + 1);
    weeks(w, 60);
    expect(count()).toBe(before + lost);
    expect(w.warRuins[zone]).toBeUndefined();
  });

  it('is refused for land that is not held', () => {
    const { w } = held();
    expect(send(w, 'IRQ_mosul')).toContain('لا توجد');
  });
});

describe('occupation', () => {
  it('costs only calm at home and uprisings: no money, no political power, no world tension', () => {
    const { w, sau, irq } = held();
    for (const z of getCountryStrategicZones(irq).slice(1)) {
      w.zoneControl[z.id] = sau;
      ensureZoneOccupation(w, z.id);
    }
    const [money, power, tension, calm] = [w.treasury[sau], w.politicalPower[sau], w.worldTension, w.stability[sau]];
    weeklyOccupationTick(w);
    expect([w.treasury[sau], w.politicalPower[sau], w.worldTension]).toEqual([money, power, tension]);
    expect(w.stability[sau]).toBeLessThan(calm);
  });
});

describe('the summary of a war', () => {
  it('has the losses, who surrendered, and the spoils with the most important first', () => {
    const w = createWorld(102);
    const [sau, yem] = [w.index.SAU, w.index.YEM];
    w.player = sau;
    const war = startWar(w, sau, yem, [], 0.8, true)!;
    war.casualties = {
      [sau]: { men: 900, recovered: 300, infantryGear: 10, armor: 12, artillery: 3, supportGear: 1, captured: 40, aircraft: 2 },
      [yem]: { men: 5000, recovered: 1500, infantryGear: 90, armor: 80, artillery: 20, supportGear: 9, divisions: 3 },
    };
    for (const z of getCountryStrategicZones(yem)) w.zoneControl[z.id] = sau;
    const conf = openPeaceConference(w, yem, war, sau)!;
    conf.victors[0].remainingWarScore = conf.victors[0].totalWarScore = 5000;
    submitPeaceDemand(w, conf.id, sau, { type: 'warReparations' });
    const land = getCountryStrategicZones(yem)[1].id;
    submitPeaceDemand(w, conf.id, sau, { type: 'annexZone', zoneId: land });
    finalizePeaceConference(w, conf.id);
    const [summary] = createDiffTracker().snapshot(w).playerDetail!.warSummaries!;
    expect(summary.surrendered).toBe(yem);
    expect(summary.sides[0]).toMatchObject({ country: sau, killed: 600, recovered: 300, tanks: 12, aircraft: 2, captured: 40 });
    expect(summary.sides[1]).toMatchObject({ country: yem, killed: 3500, tanks: 80, divisions: 3 });
    expect(summary.spoils.map((s) => s.kind)).toEqual(['subject', 'land', 'reparations', 'equipment']);
    expect(summary.spoils[1].zoneId).toBe(land);
  });

  it('is there for a peace too, and all of it survives save and load', () => {
    const { w, sau, irq } = held();
    const war = startWar(w, sau, irq, [], 0.8, true)!;
    runDays(w, 10);
    if (w.wars.includes(war)) endWar(w, war, 'peace');
    expect(w.warSummaries.at(-1)!.surrendered).toBeNull();
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    runDays(w, 40);
    runDays(loaded, 40);
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
