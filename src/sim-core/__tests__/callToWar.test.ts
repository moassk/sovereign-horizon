import { describe, expect, it } from 'vitest';
import { endWar, startWar } from '../actions';
import { finalizePeaceConference, openPeaceConference } from '../peaceConference';
import { createWorld, exportWorldState, hashWorld, importWorldState, runDays, stepDay } from '../index';
import { resolveNewspaperChoice } from '../pulse';
import { getCountryStrategicZones, getStrategicZoneById, getZoneOwner } from '../theater';
import type { WorldState } from '../types';
import { findWar } from '../util';

function world(player = 'SAU'): WorldState {
  const w = createWorld(100);
  w.player = w.index[player];
  return w;
}

/** The question now on the table, or the war-call one behind other questions. */
const call = (w: WorldState) =>
  [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('warcall:')) ?? null;

function answer(w: WorldState, kind: 'join' | 'refuse'): void {
  const item = call(w)!;
  w.activeNewspaper = item;
  const choice = item.choices.find((c) => c.id.startsWith(`warcall:${kind}`))!;
  expect(resolveNewspaperChoice(w, w.player, item.id, choice.id)).toBe(true);
}

/** Israel attacks Egypt, a friend of Saudi Arabia, in a very tense world: the note of session SAT. */
function israelAttacks(): WorldState {
  const w = world();
  w.worldTension = 90;
  // Riyadh is the only power that would come.
  for (let c = 0; c < w.n; c++) if (c !== w.player) w.relations[c * w.n + w.index['EGY']] = -50;
  startWar(w, w.index['ISR'], w.index['EGY'], [], 0.8, false, { casusBelliType: 'borderDispute' });
  return w;
}

describe('the player enters no war without a yes', () => {
  it('asks before joining a coalition, and stays out when refused', () => {
    const w = israelAttacks();
    const isr = w.index['ISR'];
    expect(findWar(w, w.player, isr)).toBeUndefined();
    expect(call(w)!.bodyAr).toContain('إسرائيل');
    answer(w, 'refuse');
    expect(findWar(w, w.player, isr)).toBeUndefined();
  });

  it('joins on a yes, and the news says for whom', () => {
    const w = israelAttacks();
    answer(w, 'join');
    expect(findWar(w, w.player, w.index['ISR'])).toBeDefined();
    const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('war_') && n.countryIndex === w.player);
    expect(news?.subheadlineAr).toContain('مصر');
  });

  it('does not reopen a war that ended while the question waited', () => {
    const w = israelAttacks();
    endWar(w, findWar(w, w.index['ISR'], w.index['EGY'])!, 'peace');
    answer(w, 'join');
    expect(findWar(w, w.player, w.index['ISR'])).toBeUndefined();
  });

  it('asks a bloc member too, without imposing sanctions for him', () => {
    const w = world();
    const [irn, are] = [w.index['IRN'], w.index['ARE']];
    const before = w.relations[w.player * w.n + are];
    startWar(w, irn, are);
    expect(findWar(w, w.player, irn)).toBeUndefined();
    expect(w.sanctions[w.player * w.n + irn]).toBe(0);
    answer(w, 'refuse');
    expect(w.relations[w.player * w.n + are]).toBeLessThan(before);
  });

  it('asks a guarantor', () => {
    const w = world();
    const [irq, kwt] = [w.index['IRQ'], w.index['KWT']];
    w.defensiveGuarantees.push({ id: 1, guarantorIndex: w.player, targetIndex: kwt, startedDay: 0, expiresDay: 999, active: true });
    startWar(w, irq, kwt);
    expect(findWar(w, w.player, irq)).toBeUndefined();
    answer(w, 'join');
    expect(findWar(w, w.player, irq)).toBeDefined();
  });

  it('keeps the question through a save', () => {
    const w = israelAttacks();
    const back = importWorldState(exportWorldState(w));
    expect(call(back)?.choices).toEqual(call(w)!.choices);
    expect(hashWorld(back)).toBe(hashWorld(w));
  });

  it('names the starter and the reason in the news of any war', () => {
    const w = world();
    startWar(w, w.index['IRQ'], w.player, [], 0.8, true, { casusBelliType: 'resourceClaim' });
    expect(w.activeNewspaper?.headlineAr).toMatch(/^العراق/);
    expect(w.activeNewspaper?.subheadlineAr).toContain('مطالبة بموارد');
  });
});

describe('divisions go home after a peace', () => {
  const foreign = (w: WorldState, c: number, host: number) =>
    w.divisions[c].filter((d) => getStrategicZoneById(d.zoneId)!.countryIndex === host && getZoneOwner(w, d.zoneId) === host);

  function inYemen(): { w: WorldState; yem: number } {
    const w = world();
    const yem = w.index['YEM'];
    startWar(w, w.player, yem, [], 0.8, true);
    const zones = getCountryStrategicZones(yem);
    w.divisions[w.player].slice(0, 4).forEach((d, i) => {
      d.zoneId = zones[i % zones.length].id;
      delete d.tileId;
    });
    return { w, yem };
  }

  it('brings them back without an order', () => {
    const { w, yem } = inYemen();
    endWar(w, findWar(w, w.player, yem)!, 'peace');
    expect(foreign(w, w.player, yem).length).toBe(4);
    runDays(w, 60);
    expect(foreign(w, w.player, yem).length).toBe(0);
  });

  it('leaves the guards of occupied land where they are', () => {
    const { w, yem } = inYemen();
    const zone = getCountryStrategicZones(yem)[0].id;
    w.zoneControl[zone] = w.player;
    const guards = w.divisions[w.player].filter((d) => d.zoneId === zone).map((d) => d.id);
    endWar(w, findWar(w, w.player, yem)!, 'peace');
    runDays(w, 30);
    expect(guards.length).toBeGreaterThan(0);
    for (const id of guards) expect(w.divisions[w.player].find((d) => d.id === id)!.zoneId).toBe(zone);
  });

  it('leaves the land a treaty gives back', () => {
    const { w, yem } = inYemen();
    for (const z of getCountryStrategicZones(yem)) w.zoneControl[z.id] = w.player;
    const conf = openPeaceConference(w, yem, findWar(w, w.player, yem), w.player)!;
    conf.victors[0].remainingWarScore = 0;
    finalizePeaceConference(w, conf.id);
    runDays(w, 60);
    expect(foreign(w, w.player, yem).length).toBe(0);
  });

  /** The American army waits in France, an ally, while the war with Iraq lasts. */
  function inFrance() {
    const w = world('USA');
    const [irq, fra] = [w.index['IRQ'], w.index['FRA']];
    w.alliances[w.player * w.n + fra] = w.alliances[fra * w.n + w.player] = 1;
    startWar(w, w.player, irq, [], 0.8, true);
    const army = w.divisions[w.player].slice(0, 5);
    for (const d of army) {
      d.zoneId = getCountryStrategicZones(fra)[0].id;
      delete d.tileId;
    }
    return { w, irq, fra };
  }

  it('brings them back from an ally too, once the last war is over', () => {
    const { w, irq, fra } = inFrance();
    startWar(w, w.player, w.index['CUB'], [], 0.8, true);
    endWar(w, findWar(w, w.player, w.index['CUB'])!, 'peace');
    expect(w.divisions[w.player].slice(0, 5).every((d) => d.targetZoneId === null)).toBe(true);
    endWar(w, findWar(w, w.player, irq)!, 'peace');
    runDays(w, 120);
    expect(foreign(w, w.player, fra).length).toBe(0);
  });

  it('lets a nation at peace station troops with an ally', () => {
    const { w, irq, fra } = inFrance();
    endWar(w, findWar(w, w.player, irq)!, 'peace');
    runDays(w, 120);
    const d = w.divisions[w.player][0];
    d.zoneId = getCountryStrategicZones(fra)[0].id;
    delete d.tileId;
    runDays(w, 30);
    expect(foreign(w, w.player, fra)).toContain(d);
  });

  it('ships them back when no land way is open', () => {
    const w = world('USA');
    const irq = w.index['IRQ'];
    const d = w.divisions[w.player][0];
    d.zoneId = getCountryStrategicZones(irq)[0].id;
    delete d.tileId;
    stepDay(w);
    expect(d.moveSeaZoneId).not.toBeNull();
    runDays(w, 120);
    expect(getStrategicZoneById(d.zoneId)!.countryIndex).toBe(w.player);
  });
});
