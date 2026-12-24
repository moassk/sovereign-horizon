import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick } from '../combat';
import {
  createWorld,
  exportWorldState,
  getCountryStrategicZones,
  hashWorld,
  importWorldState,
  startWar,
} from '../index';
import { assignFrontline, dailyFrontPlanningTick, moveDivision, PLAN_BONUS_MAX } from '../theater';
import type { ActiveBattle } from '../types';

function setup() {
  const w = createWorld(20261224);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;
  const general = w.generals[sau][0];
  return { w, sau, irq, general };
}

describe('P3C2.3 — attack planning', () => {
  it('builds up to 20% while preparing and drains while attacking', () => {
    const { w, sau, irq, general } = setup();
    expect(assignFrontline(w, sau, irq, general.id)).toBeGreaterThan(0);
    for (let d = 0; d < 3; d++) dailyFrontPlanningTick(w);
    expect(general.planBonusPct).toBe(6);
    for (let d = 0; d < 30; d++) dailyFrontPlanningTick(w);
    expect(general.planBonusPct).toBe(PLAN_BONUS_MAX);
    w.activeBattles = [
      { attackerIndex: sau, attackerDivisionIds: [general.assignedDivisionIds[0]] } as ActiveBattle,
    ];
    dailyFrontPlanningTick(w);
    expect(general.planBonusPct).toBe(16);
  });

  it('makes a prepared front attack better than an unprepared one', () => {
    const progress = (prepared: number) => {
      const { w, sau, irq, general } = setup();
      startWar(w, sau, irq, [], 0.8);
      const zone = getCountryStrategicZones(irq)[0];
      const div = w.divisions[sau].find((d) => d.generalId === general.id)!;
      Object.assign(div, { zoneId: zone.landNeighbors[0], targetZoneId: zone.id, moveProgress: 100 });
      general.planTargetIndex = irq;
      general.planBonusPct = prepared;
      w.activeBattles = [
        {
          id: 1,
          zoneId: zone.id,
          lng: zone.lng,
          lat: zone.lat,
          attackerIndex: sau,
          defenderIndex: irq,
          attackerDivisionIds: [div.id],
          defenderDivisionIds: [],
          progress: 50,
          isAmphibious: false,
          isAirdrop: false,
          startedDay: w.day,
          attackerCasualties: 0,
          defenderCasualties: 0,
        },
      ];
      w.divisions[irq] = [{ ...w.divisions[irq][0], zoneId: zone.id, targetZoneId: null }];
      dailyTheaterAndCombatTick(w);
      return w.activeBattles[0].progress;
    };
    // The first tick spends 4% of the preparation before the battle resolves.
    expect(progress(20)).toBeGreaterThan(progress(0));
  });

  it('keeps manual orders available and saves the plan', () => {
    const { w, sau, irq, general } = setup();
    assignFrontline(w, sau, irq, general.id);
    dailyFrontPlanningTick(w);
    const div = w.divisions[sau].find((d) => d.generalId === general.id)!;
    div.targetZoneId = null;
    const next = getCountryStrategicZones(sau).find((z) => z.id === div.zoneId)!.landNeighbors[0];
    expect(moveDivision(w, sau, div.id, next, false).ok).toBe(true);
    const loaded = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(loaded.generals[sau][0]).toMatchObject({ planTargetIndex: irq, planBonusPct: 2 });
    expect(hashWorld(loaded)).toBe(hashWorld(w));
  });
});
