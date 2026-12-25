import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data/countries';
import {
  CEASEFIRE_REFUSAL_STABILITY_COST,
  CEASEFIRE_REFUSAL_TENSION_COST,
  MAX_WAR_DURATION_DAYS,
  acceptCeasefireOffer,
  createWorld,
  exportWorldState,
  finalizePeaceConference,
  getPendingCeasefireOffer,
  getZoneOwner,
  hasRefusedCeasefireOffer,
  hashWorld,
  importWorldState,
  refuseCeasefireOffer,
  runDays,
  startWar,
  stepDay,
} from '../index';
import { dailyWarTick } from '../systems/war';

describe('P2.4 — War weariness, negotiated peace, and 5-year imposed ceasefire', () => {
  it('grows war weariness with time and casualties and lowers stability', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];

    // Baseline low-intensity war vs high-intensity war with heavy missile casualties
    const wLight = createWorld(20262401);
    const wHeavy = createWorld(20262401);
    wLight.player = sau;
    wHeavy.player = sau;

    wLight.warWeariness[sau] = 0;
    wLight.warWeariness[irq] = 0;
    wHeavy.warWeariness[sau] = 0;
    wHeavy.warWeariness[irq] = 0;
    wLight.stability[irq] = 75;
    wHeavy.stability[irq] = 75;

    // Give heavy world much higher missile/drone salvoes to inflict heavier casualties
    wLight.missiles[sau] = 0;
    wLight.drones[sau] = 0;
    wHeavy.missiles[sau] = 400;
    wHeavy.drones[sau] = 400;

    startWar(wLight, sau, irq, [], 0.6);
    startWar(wHeavy, sau, irq, [], 0.9);

    for (let d = 0; d < 20; d++) {
      dailyWarTick(wLight);
      dailyWarTick(wHeavy);
      wLight.day++;
      wHeavy.day++;
    }

    // Both accrue weariness and lose stability, with heavier casualties causing faster weariness & stability drop
    expect(wLight.warWeariness[irq]).toBeGreaterThan(0);
    expect(wHeavy.warWeariness[irq]).toBeGreaterThan(wLight.warWeariness[irq]);
    expect(wLight.stability[irq]).toBeLessThan(75);
    expect(wHeavy.stability[irq]).toBeLessThan(wLight.stability[irq]);
  });

  it('pushes low-stability warring nations toward negotiated peace (border zones, reparations, ceasefire)', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20262402);
    w.player = -1; // AI-only so conference auto-finalizes once opened

    const war = startWar(w, sau, irq, [], 0.8)!;
    war.startDay = 0;
    w.day = 120; // past minimum negotiated peace duration
    w.zoneControl['IRQ_basra'] = sau; // occupied border zone
    w.stability[irq] = 18;
    w.warWeariness[irq] = 80;
    w.stability[sau] = 72;
    w.warWeariness[sau] = 20;

    // Run up to 120 days of war ticks; low stability should trigger negotiated peace well before 5 years
    let opened = false;
    for (let i = 0; i < 120; i++) {
      war.front = 5;
      w.stability[irq] = Math.min(w.stability[irq], 18);
      w.warWeariness[irq] = Math.max(w.warWeariness[irq], 80);
      dailyWarTick(w);
      if (!w.wars.includes(war)) {
        opened = true;
        break;
      }
      w.day++;
    }

    expect(opened).toBe(true);
    expect(w.peaceConferences.length).toBeGreaterThanOrEqual(1);
    const conf = w.peaceConferences[w.peaceConferences.length - 1];
    expect(conf.loserIndex).toBe(irq);
    expect(conf.zoneOccupiers['IRQ_basra']).toBe(sau);

    // Finalizing negotiated peace transfers border zone and/or reparations without puppetting
    expect(finalizePeaceConference(w, conf.id)).toBe(true);
    expect(getZoneOwner(w, 'IRQ_basra')).toBe(sau);
    expect(w.puppets.some((p) => p.active && p.puppetIndex === irq)).toBe(false);
  });

  it('presents a ceasefire offer to the player at 5 years; accepting stops fighting, freezes lines, and opens peace conference', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20262403);
    w.player = sau;

    const war = startWar(w, sau, irq, [], 0.8)!;
    expect(war.startDay).toBe(0);

    // Occupy one border zone and set up an active battle and a moving division
    w.zoneControl['IRQ_basra'] = sau;
    w.activeBattles.push({
      id: w.nextBattleId++,
      zoneId: 'IRQ_baghdad',
      lng: 44.36,
      lat: 33.31,
      attackerIndex: sau,
      defenderIndex: irq,
      attackerDivisionIds: [],
      defenderDivisionIds: [],
      progress: 50,
      isAmphibious: false,
      isAirdrop: false,
      startedDay: 1800,
      attackerCasualties: 120,
      defenderCasualties: 150,
    });
    // Full strength, so reinforcement cannot move the numbers compared below.
    for (const d of w.divisions[sau]) d.strength = 100;
    const sauDiv = w.divisions[sau][0];
    expect(sauDiv).toBeDefined();
    sauDiv.zoneId = 'IRQ_basra';
    sauDiv.targetZoneId = 'IRQ_baghdad';
    sauDiv.moveProgress = 5; // still mid-march after one more day (a tile step is short)

    // Advance directly to 5 years (1825 days)
    w.day = MAX_WAR_DURATION_DAYS;

    // Step one day: player war receives a ceasefire offer instead of forced immediate closure
    stepDay(w);

    const offer = getPendingCeasefireOffer(w, war.id);
    expect(offer).not.toBeNull();
    expect(offer!.playerIndex).toBe(sau);
    expect(offer!.opponentIndex).toBe(irq);
    expect(w.wars.some((item) => item.id === war.id)).toBe(true);
    expect(w.peaceConferences.find((pc) => pc.warId === war.id)).toBeUndefined();

    // The war goes on until the answer, so the lines freeze where they stand on that day
    const frontBefore = war.front;
    const sauDivStrBefore = w.divisions[sau].map((d) => d.strength);
    // Player accepts the ceasefire offer
    const conf = acceptCeasefireOffer(w, war.id);
    expect(conf).not.toBeNull();
    expect(getPendingCeasefireOffer(w, war.id)).toBeNull();

    // 1. Fighting stops: war ended, active battle removed, no combat losses or front drift
    expect(w.wars.some((item) => item.id === war.id)).toBe(false);
    expect(w.activeBattles.length).toBe(0);
    expect(war.front).toBe(frontBefore);
    expect(w.divisions[sau].map((d) => d.strength)).toEqual(sauDivStrBefore);

    // 2. Lines freeze: division march into enemy zone halted, occupied zone intact
    expect(sauDiv.targetZoneId).toBeNull();
    expect(sauDiv.moveProgress).toBe(0);
    expect(getZoneOwner(w, 'IRQ_basra')).toBe(sau);

    // 3. Peace conference opens and stays open for player to sign (even past 40 days)
    expect(conf!.status).toBe('open');
    expect(conf!.zoneOccupiers['IRQ_basra']).toBe(sau);

    runDays(w, 40);
    expect(conf!.status).toBe('open'); // Player must still sign the final treaty

    // Player signs final treaty
    expect(finalizePeaceConference(w, conf!.id)).toBe(true);
    expect(conf!.status).toBe('finalized');
  });

  it('allows the player to refuse the 5-year ceasefire offer at a heavy stability and world-tension cost', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20262404);
    w.player = sau;

    const war = startWar(w, sau, irq, [], 0.8)!;
    w.stability[sau] = 80;
    w.worldTension = 30;
    w.day = MAX_WAR_DURATION_DAYS;

    // 5-year threshold presents an offer without ending the war
    stepDay(w);
    const offer = getPendingCeasefireOffer(w, war.id);
    expect(offer).not.toBeNull();
    expect(w.wars.some((item) => item.id === war.id)).toBe(true);

    const stabilityBeforeRefusal = w.stability[sau];
    const tensionBeforeRefusal = w.worldTension;

    // Player refuses the offer
    expect(refuseCeasefireOffer(w, war.id)).toBe(true);
    expect(getPendingCeasefireOffer(w, war.id)).toBeNull();
    expect(hasRefusedCeasefireOffer(w, war.id)).toBe(true);

    // Heavy stability and world-tension penalties applied
    expect(w.stability[sau]).toBeCloseTo(stabilityBeforeRefusal - CEASEFIRE_REFUSAL_STABILITY_COST, 5);
    expect(w.worldTension).toBeCloseTo(tensionBeforeRefusal + CEASEFIRE_REFUSAL_TENSION_COST, 5);

    // War continues without opening a peace conference or re-imposing a ceasefire on subsequent ticks
    expect(w.wars.some((item) => item.id === war.id)).toBe(true);
    expect(w.peaceConferences.find((pc) => pc.warId === war.id)).toBeUndefined();

    // Save/load preserves refusal state and war continues fighting
    const restored = importWorldState(exportWorldState(w));
    expect(hasRefusedCeasefireOffer(restored, war.id)).toBe(true);
    const lossesBefore =
      restored.wars.find((item) => item.id === war.id)!.attackerLosses +
      restored.wars.find((item) => item.id === war.id)!.defenderLosses;
    dailyWarTick(restored);
    const activeWar = restored.wars.find((item) => item.id === war.id);
    expect(activeWar).toBeDefined();
    expect(activeWar!.attackerLosses + activeWar!.defenderLosses).toBeGreaterThan(lossesBefore);
    expect(getPendingCeasefireOffer(restored, war.id)).toBeNull();
  });

  it('imposes an immediate ceasefire at 5 years for AI-only wars', () => {
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20262405);
    w.player = -1;

    const war = startWar(w, sau, irq, [], 0.8)!;
    w.day = MAX_WAR_DURATION_DAYS;
    stepDay(w);

    expect(w.wars.some((item) => item.id === war.id)).toBe(false);
    expect(w.peaceConferences.some((pc) => pc.warId === war.id)).toBe(true);
  });

  it('preserves determinism and 5-year save/load equivalence with new war rules', () => {
    const wA = createWorld(20262499);
    const wB = createWorld(20262499);
    wA.player = -1;
    wB.player = -1;

    // Run wA straight through 5 years + 60 days, checking max war duration daily
    let maxObservedWarDays = 0;
    for (let d = 0; d < 1885; d++) {
      stepDay(wA);
      for (const war of wA.wars) {
        maxObservedWarDays = Math.max(maxObservedWarDays, wA.day - war.startDay);
      }
    }
    expect(maxObservedWarDays).toBeLessThanOrEqual(MAX_WAR_DURATION_DAYS);

    // Run wB 60 days, save, load, then run 5 years (1825 days)
    runDays(wB, 60);
    const saved = exportWorldState(wB);
    const restored = importWorldState(saved);
    runDays(restored, 1825);

    expect(hashWorld(restored)).toBe(hashWorld(wA));
  });
});
