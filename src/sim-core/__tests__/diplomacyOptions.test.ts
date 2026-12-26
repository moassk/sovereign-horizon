import { describe, expect, it } from 'vitest';
import { ACCESS_DAYS, accessUntil } from '../access';
import { canDeclareWar, startWar } from '../actions';
import { applyCommands } from '../commands';
import { buildDealings } from '../diplomacyView';
import { createWorld } from '../index';
import { DECLINED_DAYS, monthlyOffersTick, OFFER_INTERVAL_DAYS, offerAllianceToPlayer } from '../offers';
import { resolveNewspaperChoice } from '../pulse';
import { exportWorldState, importWorldState } from '../serialize';
import { dailyHomecomingTick } from '../homecoming';
import { divisionTileId, getCountryStrategicZones, getTileOwner, moveDivision } from '../theater';
import type { WorldState } from '../types';
import { findWar, isAllied } from '../util';

function relate(w: WorldState, a: number, b: number, value: number) {
  w.relations[a * w.n + b] = w.relations[b * w.n + a] = value;
}

const setup = () => {
  const w = createWorld(20261226);
  const [sau, kwt, jor, irn, irq, yem] = ['SAU', 'KWT', 'JOR', 'IRN', 'IRQ', 'YEM'].map((id) => w.index[id]);
  w.player = sau;
  for (const o of [kwt, jor]) w.alliances[sau * w.n + o] = w.alliances[o * w.n + sau] = 0;
  relate(w, sau, jor, 20);
  return { w, sau, kwt, jor, irn, irq, yem };
};

const send = (w: WorldState, cmd: WorldState['commands'][number]) => {
  w.lastCommandError = null;
  w.commands.push(cmd);
  applyCommands(w);
  return (w.lastCommandError as { messageAr: string } | null)?.messageAr ?? null;
};

const offerInNews = (w: WorldState) => [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('offer:'));

describe('P5.17 — military access', () => {
  it('needs friendship or a favor, and opens the land to divisions', () => {
    const { w, sau, jor } = setup();
    const target = getCountryStrategicZones(jor)[0].id;
    const div = w.divisions[sau][0];
    div.zoneId = getCountryStrategicZones(sau)[0].id;
    expect(moveDivision(w, sau, div.id, target)).toMatchObject({ code: 'NO_OFFICIAL_WAR' });
    expect(send(w, { type: 'requestAccess', country: sau, host: jor })).toContain('فضلًا');
    relate(w, sau, jor, 50);
    expect(send(w, { type: 'requestAccess', country: sau, host: jor })).toBeNull();
    expect(accessUntil(w, sau, jor)).toBe(w.day + ACCESS_DAYS);
    expect(moveDivision(w, sau, div.id, target).code).not.toBe('NO_OFFICIAL_WAR');
  });

  it('can be bought with a favor, which is then gone', () => {
    const { w, sau, jor } = setup();
    w.favors.push({ creditor: sau, debtor: jor, day: 0, aidDay: 0, state: 'owed' });
    expect(buildDealings(w, sau, jor).access).toEqual({ problem: null, needsFavor: true });
    expect(send(w, { type: 'requestAccess', country: sau, host: jor })).toBeNull();
    expect(buildDealings(w, sau, jor).favorsOwedToMe).toBe(0);
  });

  it('lets guests stay while it lasts and sends them home when it ends', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 50);
    send(w, { type: 'requestAccess', country: sau, host: jor });
    const div = w.divisions[sau][0];
    div.zoneId = getCountryStrategicZones(jor)[0].id;
    div.tileId = div.zoneId;
    div.targetZoneId = null;
    expect(getTileOwner(w, divisionTileId(div))).toBe(jor);
    dailyHomecomingTick(w);
    expect(div.targetZoneId).toBeNull();
    send(w, { type: 'cancelAccess', country: sau, host: jor });
    dailyHomecomingTick(w);
    expect(div.targetZoneId).not.toBeNull();
  });

  it('forbids attacking the host, and ends with a war', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 50);
    send(w, { type: 'requestAccess', country: sau, host: jor });
    expect(canDeclareWar(w, sau, jor)).toBe(false);
    expect(startWar(w, jor, sau, [], 0.5, true)).not.toBeNull();
    expect(w.militaryAccess).toHaveLength(0);
  });

  it('survives a save', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 50);
    send(w, { type: 'requestAccess', country: sau, host: jor });
    w.lastOfferDay = 77;
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(back.militaryAccess).toEqual(w.militaryAccess);
    expect(back.lastOfferDay).toBe(77);
  });
});

describe('P5.17 — joining a regional war', () => {
  it('enters beside a friend under attack, without the price of a surprise war', () => {
    const { w, sau, kwt, irq } = setup();
    relate(w, sau, kwt, 30);
    relate(w, sau, irq, -30);
    startWar(w, irq, kwt, [], 0.6, true, { casusBelliType: 'borderDispute' });
    const stability = w.stability[sau];
    expect(buildDealings(w, sau, kwt).joins).toEqual([{ enemy: irq, problem: null }]);
    expect(send(w, { type: 'joinRegionalWar', country: sau, side: kwt, enemy: irq })).toBeNull();
    expect(findWar(w, sau, irq)).toMatchObject({ attacker: sau, isSurpriseWar: false });
    expect(w.stability[sau]).toBe(stability);
  });

  it('is refused with a reason for an aggressor that is no ally, a war that does not exist, or a poor relation', () => {
    const { w, sau, kwt, irq, irn } = setup();
    relate(w, sau, irq, 30);
    relate(w, sau, kwt, -40);
    startWar(w, irq, kwt, [], 0.6, true, { casusBelliType: 'borderDispute' });
    expect(send(w, { type: 'joinRegionalWar', country: sau, side: irq, enemy: kwt })).toContain('المعتدية');
    expect(send(w, { type: 'joinRegionalWar', country: sau, side: kwt, enemy: irn })).toContain('لا توجد حرب');
    expect(send(w, { type: 'joinRegionalWar', country: sau, side: kwt, enemy: irq })).toContain('علاقتك');
    expect(findWar(w, sau, irq)).toBeUndefined();
  });
});

describe('P5.17 — offers from friendly nations', () => {
  it('an AI nation asks for the alliance and signs only when the player accepts', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 80);
    // Iraq threatens both: an alliance needs a common danger.
    relate(w, jor, w.index['IRQ'], -80);
    w.day = OFFER_INTERVAL_DAYS;
    expect(offerAllianceToPlayer(w, jor)).toBe(true);
    expect(isAllied(w, sau, jor)).toBe(false);
    const news = offerInNews(w)!;
    expect(news.choices).toHaveLength(2);
    w.activeNewspaper = news;
    expect(resolveNewspaperChoice(w, sau, news.id, news.choices[0].id)).toBe(true);
    expect(isAllied(w, sau, jor)).toBe(true);
    expect(offerAllianceToPlayer(w, jor)).toBe(false);
  });

  it('declining signs nothing, and the same offer does not return for three years', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 80);
    // Iraq threatens both: an alliance needs a common danger.
    relate(w, jor, w.index['IRQ'], -80);
    w.day = OFFER_INTERVAL_DAYS;
    offerAllianceToPlayer(w, jor);
    const news = offerInNews(w)!;
    w.activeNewspaper = news;
    resolveNewspaperChoice(w, sau, news.id, news.choices[1].id);
    expect(isAllied(w, sau, jor)).toBe(false);
    expect(w.relations[sau * w.n + jor]).toBe(78);
    w.day += DECLINED_DAYS - 1;
    expect(offerAllianceToPlayer(w, jor)).toBe(false);
    w.day += 1;
    expect(offerAllianceToPlayer(w, jor)).toBe(true);
  });

  it('an old enemy brings none, however warm things look', () => {
    const { w, sau } = setup();
    relate(w, sau, w.index['ISR'], 90);
    w.day = OFFER_INTERVAL_DAYS;
    expect(offerAllianceToPlayer(w, w.index['ISR'])).toBe(false);
  });

  it('come one at a time, at most every four months, and never without a player', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 90);
    const seen: number[] = [];
    for (w.day = 0; w.day < 3 * 365; w.day += 30) {
      const before = w.lastOfferDay;
      monthlyOffersTick(w);
      if (w.lastOfferDay !== before) seen.push(w.day);
      w.activeNewspaper = null;
      w.newspaperQueue = [];
    }
    expect(seen.length).toBeGreaterThan(2);
    seen.slice(1).forEach((d, i) => expect(d - seen[i]).toBeGreaterThanOrEqual(OFFER_INTERVAL_DAYS));
    w.player = -1;
    const rng = JSON.stringify(w.rng);
    monthlyOffersTick(w);
    expect(JSON.stringify(w.rng)).toBe(rng);
  });

  it('an offer whose terms no longer hold is not signed', () => {
    const { w, sau, jor } = setup();
    relate(w, sau, jor, 80);
    // Iraq threatens both: an alliance needs a common danger.
    relate(w, jor, w.index['IRQ'], -80);
    w.day = OFFER_INTERVAL_DAYS;
    offerAllianceToPlayer(w, jor);
    const news = offerInNews(w)!;
    relate(w, sau, jor, 0);
    w.activeNewspaper = news;
    resolveNewspaperChoice(w, sau, news.id, news.choices[0].id);
    expect(isAllied(w, sau, jor)).toBe(false);
    expect(w.lastCommandError?.code).toBe('OFFER_EXPIRED');
  });
});
