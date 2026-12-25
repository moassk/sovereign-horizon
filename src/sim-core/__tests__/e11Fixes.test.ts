import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { startWar } from '../actions';
import { createDiffTracker, createWorld, enqueueCommand, exportWorldState, flushCommands, importWorldState, stepDay } from '../index';
import { getPendingCeasefireOffer } from '../peaceConference';
import { MAX_WAR_DURATION_DAYS } from '../systems/war';
import { getCountryStrategicZones } from '../theater';
import { dailyVictoryLossTick, measureVictory } from '../victory';
import type { WorldState } from '../types';

const c = (id: string) => COUNTRY_INDEX_BY_ID[id];

describe('E11 — a fallen capital is remembered whatever its id', () => {
  for (const id of ['IRQ', 'SAU', 'USA', 'CHN', 'RUS', 'IRN', 'TUR', 'EGY', 'ARE', 'YEM']) {
    it(`records the capital of ${id}`, () => {
      const w = createWorld(1);
      const enemy = c(id === 'KWT' ? 'IRQ' : 'KWT');
      const zones = getCountryStrategicZones(c(id));
      if (zones.length > 1) {
        w.zoneControl[zones[1].id] = enemy;
        dailyVictoryLossTick(w);
        expect(w.capitalLost[c(id)]).toBe(0);
      }
      w.zoneControl[zones[0].id] = enemy;
      dailyVictoryLossTick(w);
      expect(w.capitalLost[c(id)]).toBe(1);
      w.zoneControl[zones[0].id] = c(id);
      dailyVictoryLossTick(w);
      expect(measureVictory(w, c(id)).capitalKept).toBe(0);
      expect(w.capitalLost.reduce((a, b) => a + b, 0)).toBe(1);
    });
  }
});

describe('E11 — the 5-year ceasefire offer', () => {
  /** Saudi Arabia five years into a war with Iran, the day the offer arrives. */
  function longWar(): { w: WorldState; warId: number } {
    const w = createWorld(20261225);
    w.player = c('SAU');
    const war = startWar(w, c('SAU'), c('IRN'), [], 0.8, true)!;
    w.day = war.startDay + MAX_WAR_DURATION_DAYS;
    stepDay(w);
    return { w, warId: war.id };
  }

  it('shows the offer as data and as news that needs a decision, while the war goes on', () => {
    const { w, warId } = longWar();
    const detail = createDiffTracker().snapshot(w).playerDetail;
    expect(detail!.ceasefireOffers).toMatchObject([{ warId, reason: 'max_duration', opponentIndex: c('IRN') }]);
    const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key === `ceasefire_${warId}`);
    expect(news?.needsDecision).toBe(true);

    const war = w.wars.find((x) => x.id === warId)!;
    const losses = war.attackerLosses + war.defenderLosses;
    for (let i = 0; i < 5; i++) stepDay(w);
    expect(w.wars).toContain(war);
    expect(war.attackerLosses + war.defenderLosses).toBeGreaterThan(losses);
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(getPendingCeasefireOffer(copy, warId)).not.toBeNull();
  });

  it('ends the war when accepted by command, and closes the question', () => {
    const { w, warId } = longWar();
    enqueueCommand(w, { type: 'acceptCeasefire', country: w.player, warId });
    flushCommands(w);
    expect(w.lastCommandError).toBeNull();
    expect(w.wars.some((x) => x.id === warId)).toBe(false);
    expect([w.activeNewspaper, ...w.newspaperQueue].some((n) => n?.key === `ceasefire_${warId}`)).toBe(false);
  });

  it('keeps the war after a refusal, and does not ask again', () => {
    const { w, warId } = longWar();
    enqueueCommand(w, { type: 'refuseCeasefire', country: w.player, warId });
    flushCommands(w);
    expect(getPendingCeasefireOffer(w, warId)).toBeNull();
    for (let i = 0; i < 3; i++) stepDay(w);
    expect(w.wars.some((x) => x.id === warId)).toBe(true);
    expect(getPendingCeasefireOffer(w, warId)).toBeNull();
    enqueueCommand(w, { type: 'acceptCeasefire', country: w.player, warId });
    flushCommands(w);
    expect(w.lastCommandError?.code).toBe('NO_CEASEFIRE_OFFER');
  });
});
