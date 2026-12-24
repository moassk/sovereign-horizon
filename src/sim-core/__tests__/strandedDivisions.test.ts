import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { dailyTheaterAndCombatTick } from '../combat';
import { createWorld, getCountryStrategicZones, startWar } from '../index';
import { assignFrontline, isFrontZone, MAX_IDLE_OFF_FRONT_DAYS } from '../theater';

describe('P3.9 — no stranded divisions', () => {
  it('never leaves a front division idle away from the front for more than N days', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;
    startWar(w, sau, irq, [], 0.8);
    w.divisions[irq] = [];
    const general = w.generals[sau][0];
    expect(assignFrontline(w, sau, irq, general.id)).toBeGreaterThan(0);
    const rear = getCountryStrategicZones(sau).find(
      (z) => !isFrontZone(w, sau, irq, z.id) && z.landNeighbors.length > 0,
    )!;
    const div = w.divisions[sau].find((d) => d.id === general.assignedDivisionIds[0])!;
    Object.assign(div, { zoneId: rear.id, targetZoneId: null, moveProgress: 0, entrenchDays: 0 });

    let idle = 0;
    let longest = 0;
    let reached = false;
    for (let day = 0; day < 120; day++) {
      dailyTheaterAndCombatTick(w);
      w.day++;
      const onFront = isFrontZone(w, sau, irq, div.zoneId);
      reached ||= onFront;
      idle = !onFront && !div.targetZoneId ? idle + 1 : 0;
      longest = Math.max(longest, idle);
    }
    expect(longest).toBeLessThanOrEqual(MAX_IDLE_OFF_FRONT_DAYS);
    expect(reached).toBe(true);
  });
});
