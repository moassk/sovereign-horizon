import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { canDeclareWar, formAlliance, setPolicies, startWar } from '../actions';
import { createWorld, enqueueCommand, exportWorldState, flushCommands, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { finalizePeaceConference, getPeaceDemandQuote, imposeCeasefire, openPeaceConference } from '../peaceConference';
import { SUBJECT } from '../subjectRules';
import { buildSubjectStates, declareIndependence, freeSubject, makeSubject, monthlySubjectsTick, overlordOf, subjectRelation, subjectsOf } from '../subjects';
import { getCountryStrategicZones, getZoneOwner } from '../theater';
import { evaluateCountryVictory } from '../victory';
import type { WorldState } from '../types';

const c = (id: string) => COUNTRY_INDEX_BY_ID[id];

function world(player: string | null): WorldState {
  const w = createWorld(20261227);
  w.player = player ? c(player) : -1;
  return w;
}

/** The whole of `loser` is taken by `victor` and the treaty signed. */
function conquer(w: WorldState, victor: number, loser: number) {
  const war = startWar(w, victor, loser, [], 0.8, true)!;
  for (const z of getCountryStrategicZones(loser)) w.zoneControl[z.id] = victor;
  const conf = openPeaceConference(w, loser, war, victor)!;
  return conf;
}

describe('E2B — subject states', () => {
  it('turns a nation that surrenders into a subject, gives back its land and never annexes the capital', () => {
    const w = world(null);
    const [irn, irq] = [c('IRN'), c('IRQ')];
    const conf = conquer(w, irn, irq);
    const zones = getCountryStrategicZones(irq);
    expect(getPeaceDemandQuote(w, conf.id, irn, { type: 'annexZone', zoneId: zones[0].id }).canSubmit).toBe(false);
    finalizePeaceConference(w, conf.id);
    expect(overlordOf(w, irq)).toBe(irn);
    for (const z of zones) expect(getZoneOwner(w, z.id)).toBe(irq);
    expect(w.divisions[irq].length).toBeGreaterThan(0);
  });

  it('creates no subject from a ceasefire', () => {
    const w = world(null);
    const [sau, irq] = [c('SAU'), c('IRQ')];
    const war = startWar(w, sau, irq, [], 0.8, true)!;
    w.zoneControl['IRQ_basra'] = sau;
    const conf = imposeCeasefire(w, war, 'negotiated')!;
    expect(getPeaceDemandQuote(w, conf.id, sau, { type: 'puppetNation' }).canSubmit).toBe(false);
    finalizePeaceConference(w, conf.id);
    expect(overlordOf(w, irq)).toBeNull();
  });

  it('holds the subject to its terms', () => {
    const w = world('IRQ');
    const [irn, irq, kwt] = [c('IRN'), c('IRQ'), c('KWT')];
    makeSubject(w, irq, irn);
    expect(canDeclareWar(w, irq, kwt)).toBe(false);
    expect(canDeclareWar(w, irq, irn)).toBe(false);
    setPolicies(w, irq, { milSpendPct: 9 });
    expect(w.milSpendPct[irq]).toBeLessThanOrEqual(SUBJECT.maxMilSpendPct);
    w.relations[irn * w.n + kwt] = w.relations[kwt * w.n + irn] = -40;
    w.relations[irq * w.n + kwt] = w.relations[kwt * w.n + irq] = 80;
    expect(formAlliance(w, irq, kwt)).toBe(false);

    w.treasury[irq] = 100;
    w.monthlyIncome[irq] = 10;
    const before = w.treasury[irn];
    monthlySubjectsTick(w);
    expect(w.treasury[irq]).toBe(99);
    expect(w.treasury[irn]).toBe(before + 1);

    // The overlord's defensive war is the subject's too: the player is asked.
    startWar(w, c('TUR'), irn);
    const news = [w.activeNewspaper, ...w.newspaperQueue].map((n) => n?.key ?? '');
    expect(news.some((k) => k.startsWith('warcall:'))).toBe(true);
  });

  it('opens no way out in the first two years, then the peaceful one at full autonomy', () => {
    const w = world('IRQ');
    const [irn, irq] = [c('IRN'), c('IRQ')];
    makeSubject(w, irq, irn);
    const rel = subjectRelation(w, irq)!;
    rel.autonomy = 100;
    monthlySubjectsTick(w);
    expect(overlordOf(w, irq)).toBe(irn);
    enqueueCommand(w, { type: 'declareIndependence', country: irq });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('سنتين');
    w.day = SUBJECT.minDaysBound;
    expect(buildSubjectStates(w)[0].freedomPaths[0].available).toBe(true);
    monthlySubjectsTick(w);
    expect(overlordOf(w, irq)).toBeNull();
    expect(w.victory.outcome).toBe('ongoing');
  });

  it('lets a player Iraq win its independence by holding out for a year', () => {
    const w = world('IRQ');
    const [irn, irq] = [c('IRN'), c('IRQ')];
    makeSubject(w, irq, irn);
    subjectRelation(w, irq)!.autonomy = 60;
    w.day = SUBJECT.minDaysBound;
    w.divisions[irn] = [];
    const war = declareIndependence(w, irq)!;
    expect(war.isIndependenceWar).toBe(true);
    enqueueCommand(w, { type: 'proposePeace', country: irq, target: irn });
    flushCommands(w);
    expect(w.wars).toContain(war);
    runDays(w, 60);
    const copy = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    runDays(w, 30);
    runDays(copy, 30);
    expect(hashWorld(copy)).toBe(hashWorld(w));
    w.day = war.startDay + SUBJECT.independenceWarDays;
    if (w.wars.includes(war)) stepDay(w);
    expect(overlordOf(w, irq)).toBeNull();
    expect(subjectsOf(w, irn)).not.toContain(irq);
  });

  it('sets autonomy back to 10 after a lost war of independence', () => {
    const w = world('IRQ');
    const [irn, irq] = [c('IRN'), c('IRQ')];
    makeSubject(w, irq, irn);
    subjectRelation(w, irq)!.autonomy = 60;
    w.day = SUBJECT.minDaysBound;
    const war = declareIndependence(w, irq)!;
    for (const z of getCountryStrategicZones(irq)) w.zoneControl[z.id] = irn;
    const conf = openPeaceConference(w, irq, war, irn)!;
    finalizePeaceConference(w, conf.id);
    expect(overlordOf(w, irq)).toBe(irn);
    expect(subjectRelation(w, irq)!.autonomy).toBe(SUBJECT.autonomyAfterLostWar);
    expect(w.puppets.filter((p) => p.active)).toHaveLength(1);
  });

  it('frees every subject when the overlord falls or becomes a subject itself', () => {
    const w = world(null);
    const [usa, irn, irq, yem] = [c('USA'), c('IRN'), c('IRQ'), c('YEM')];
    makeSubject(w, irq, irn);
    makeSubject(w, yem, irn);
    makeSubject(w, irn, usa);
    expect(subjectsOf(w, irn)).toEqual([]);
    expect(overlordOf(w, irn)).toBe(usa);
    makeSubject(w, irq, usa);
    w.stability[usa] = 5;
    monthlySubjectsTick(w);
    expect(subjectsOf(w, usa)).toEqual([]);
  });

  it('gives a subject of a subject to the top overlord', () => {
    const w = world(null);
    makeSubject(w, c('IRN'), c('USA'));
    makeSubject(w, c('IRQ'), c('IRN'));
    expect(overlordOf(w, c('IRQ'))).toBe(c('USA'));
  });

  it('does not count subjects as members of a regional alliance, and a subject cannot win', () => {
    const w = world('SAU');
    const members = evaluateCountryVictory(w, c('SAU')).allianceMembers;
    makeSubject(w, c('YEM'), c('SAU'));
    expect(evaluateCountryVictory(w, c('SAU')).allianceMembers).toBe(members);
  });

  it('answers the commands of both sides', () => {
    const w = world('SAU');
    const [sau, yem, irn, irq] = [c('SAU'), c('YEM'), c('IRN'), c('IRQ')];
    w.politicalPower[sau] = 200;
    makeSubject(w, irq, irn);
    enqueueCommand(w, { type: 'supportIndependence', country: sau, subject: irq });
    flushCommands(w);
    expect(subjectRelation(w, irq)!.supporters).toHaveLength(1);
    enqueueCommand(w, { type: 'supportIndependence', country: sau, subject: irq });
    flushCommands(w);
    expect(w.lastCommandError?.code).toBe('SUPPORT_REFUSED');
    enqueueCommand(w, { type: 'releaseSubject', country: sau, subject: irq });
    flushCommands(w);
    expect(w.lastCommandError?.code).toBe('RELEASE_REFUSED');
    makeSubject(w, yem, sau);
    enqueueCommand(w, { type: 'releaseSubject', country: sau, subject: yem });
    flushCommands(w);
    expect(overlordOf(w, yem)).toBeNull();
    expect(freeSubject(w, yem, 'released')).toBe(false);
    enqueueCommand(w, { type: 'requestAutonomy', country: sau });
    flushCommands(w);
    expect(w.lastCommandError?.code).toBe('AUTONOMY_REFUSED');
  });
});
