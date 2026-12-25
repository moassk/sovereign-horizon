import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getZoneTiles } from '../../data/tiles';
import { startWar } from '../actions';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, resolveNewspaperChoice, runDays, stepDay } from '../index';
import { capitulationProgress, getPendingCeasefireOffer, imposeCeasefire, openPeaceConference } from '../peaceConference';
import { dailyWarTick } from '../systems/war';
import { getCountryStrategicZones, getTileOwner, getZoneOwner } from '../theater';
import { groundFront, haveContact, usesHiddenFront } from '../warGround';
import { expectedJoiners } from '../warJoiners';
import type { WorldState } from '../types';

const c = (id: string) => COUNTRY_INDEX_BY_ID[id];

function world(player: string | null, seed = 20261226): WorldState {
  const w = createWorld(seed);
  w.player = player ? c(player) : -1;
  return w;
}

describe('E2 — the ground decides the war', () => {
  it('C1: Saudi Arabia that takes the Yemeni capital wins the war of 2003', () => {
    const w = world('SAU');
    const [sau, yem] = [c('SAU'), c('YEM')];
    startWar(w, sau, yem, [], 0.8, true);
    const zones = getCountryStrategicZones(yem);
    const ids = w.divisions[sau].map((d) => d.id);
    enqueueCommand(w, { type: 'occupyZone', country: sau, divisionIds: ids, zoneId: zones.find((z) => z.landNeighbors.some((n) => getZoneOwner(w, n) === sau))!.id });
    let lost = false;
    for (let day = 0; day < 700 && w.wars.length > 0; day++) {
      stepDay(w);
      lost ||= w.peaceConferences.some((p) => p.loserIndex === sau);
      const idle = w.divisions[sau].filter((d) => !d.occupyZoneId && !d.targetZoneId).map((d) => d.id);
      const next = zones.find((z) => getZoneOwner(w, z.id) !== sau);
      if (next && idle.length > 0 && day % 10 === 0) enqueueCommand(w, { type: 'occupyZone', country: sau, divisionIds: idle, zoneId: next.id });
    }
    expect(lost).toBe(false);
    expect(w.wars).toHaveLength(0);
    expect(w.peaceConferences.at(-1)).toMatchObject({ loserIndex: yem });
    expect(w.playerMilitaryDefeat).toBe(false);
  });

  it('never defeats a side for low stability or weariness', () => {
    const w = world(null);
    const [sau, irq] = [c('SAU'), c('IRQ')];
    const war = startWar(w, sau, irq, [], 0.8, true)!;
    war.front = -99;
    w.warWeariness[sau] = 100;
    w.stability[sau] = 5;
    dailyWarTick(w);
    expect(w.wars).toHaveLength(0);
    const conf = w.peaceConferences.at(-1)!;
    expect(conf).toMatchObject({ status: 'finalized', victors: [], ceasefire: true });
    expect(w.warsWon[irq]).toBe(0);
  });

  it('offers the player the ceasefire instead of forcing it', () => {
    const w = world('SAU');
    const war = startWar(w, c('SAU'), c('IRQ'), [], 0.8, true)!;
    w.warWeariness[c('IRQ')] = 100;
    dailyWarTick(w);
    expect(w.wars).toContain(war);
    expect(getPendingCeasefireOffer(w, war.id)?.reason).toBe('negotiated');
    const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key === `ceasefire_${war.id}`)!;
    expect(news.needsDecision).toBe(true);
    w.activeNewspaper = news;
    expect(resolveNewspaperChoice(w, w.player, news.id, `ceasefire:accept:${war.id}`)).toBe(true);
    expect(w.wars).toHaveLength(0);
  });

  it('never makes the holder of the enemy capital, or of more land, the loser', () => {
    const w = world(null);
    const [sau, irq] = [c('SAU'), c('IRQ')];
    const war = startWar(w, sau, irq, [], 0.8, true)!;
    const capital = getCountryStrategicZones(irq)[0].id;
    w.zoneControl[capital] = sau;
    w.stability[sau] = 3;
    w.warWeariness[sau] = 95;
    expect(openPeaceConference(w, sau, war, irq)).toBeNull();
    expect(w.wars).toContain(war);
    expect(imposeCeasefire(w, war, 'negotiated')!.loserIndex).toBe(irq);
  });

  it('follows the land in the front value and keeps the abstract value for far AI wars', () => {
    const w = world(null);
    const near = startWar(w, c('SAU'), c('IRQ'), [], 0.8, true)!;
    dailyWarTick(w);
    expect(near.front).toBe(0);
    w.zoneControl[getCountryStrategicZones(c('IRQ'))[1].id] = c('SAU');
    dailyWarTick(w);
    expect(near.front).toBeGreaterThan(10);
    expect(near.front).toBe(groundFront(w, near));

    expect(haveContact(w, c('USA'), c('SRB'))).toBe(false);
    const far = startWar(w, c('USA'), c('SRB'), [], 0.8, true)!;
    expect(usesHiddenFront(w, far)).toBe(true);
    dailyWarTick(w);
    expect(far.front).not.toBe(0);
    w.player = c('USA');
    expect(usesHiddenFront(w, far)).toBe(false);
  });

  it('names beforehand exactly the nations that join a surprise war', () => {
    let any = 0;
    for (const [a, d] of [['IRQ', 'KWT'], ['IRN', 'ARE'], ['RUS', 'POL'], ['SAU', 'YEM'], ['CHN', 'JPN']]) {
      const w = world(a);
      w.worldTension = 60;
      const expected = expectedJoiners(w, c(a), c(d), true).filter((j) => j.certain).map((j) => j.country);
      expect(startWar(w, c(a), c(d), [], 0.8, false, { isSurpriseWar: true, casusBelliType: 'surprise', tensionOverrideDelta: 18 })).not.toBeNull();
      const joined = w.wars.filter((x) => x.defender === c(a) || x.attacker === c(a)).map((x) => (x.attacker === c(a) ? x.defender : x.attacker)).filter((x) => x !== c(d));
      any += joined.length;
      expect(joined.sort((x, y) => x - y), `${a}-${d}`).toEqual(expected.sort((x, y) => x - y));
    }
    expect(any).toBeGreaterThan(3);
  });

  it('spreads divisions over a zone until all of it is taken', () => {
    const w = world('SAU');
    const [sau, irq] = [c('SAU'), c('IRQ')];
    startWar(w, sau, irq, [], 0.8, true);
    w.divisions[irq] = [];
    const zone = getCountryStrategicZones(irq).find((z) => z.landNeighbors.some((n) => getZoneOwner(w, n) === sau))!.id;
    const near = getCountryStrategicZones(sau).find((z) => z.landNeighbors.includes(zone))!.id;
    const team = w.divisions[sau].slice(0, 2);
    for (const d of team) Object.assign(d, { zoneId: near, tileId: near, targetZoneId: null });
    enqueueCommand(w, { type: 'occupyZone', country: sau, divisionIds: team.map((d) => d.id), zoneId: zone });
    flushCommands(w);
    expect(team[0].path?.at(-1)).not.toBe(team[1].path?.at(-1));
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    runDays(w, 120);
    runDays(copy, 120);
    expect(hashWorld(copy)).toBe(hashWorld(w));
    for (const t of getZoneTiles(zone)) expect(getTileOwner(w, t.id)).toBe(sau);
    expect(team.every((d) => d.occupyZoneId === undefined)).toBe(true);
    expect(capitulationProgress(w, irq)).toBeGreaterThan(0);

    enqueueCommand(w, { type: 'occupyZone', country: sau, divisionIds: [team[0].id], zoneId: getCountryStrategicZones(c('IRN'))[0].id });
    flushCommands(w);
    expect(w.lastCommandError?.code).toBe('OCCUPY_REJECTED');
  });
});
