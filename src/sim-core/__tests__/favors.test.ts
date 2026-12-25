import { describe, expect, it } from 'vitest';
import { startWar } from '../actions';
import { aiAllies } from '../ai/allyAi';
import { evaluateBlocMemberVote, getBlocById, proposeBlocMotion } from '../blocs';
import { applyCommands } from '../commands';
import { AID_INTERVAL_DAYS, favorsOwed, MAX_FAVORS, votePromised } from '../favors';
import { createWorld } from '../index';
import { resolveNewspaperChoice } from '../pulse';
import { exportWorldState, importWorldState } from '../serialize';
import type { WorldState } from '../types';
import { evaluateP5Vote } from '../unsc';
import { findWar } from '../util';
import { AID_MISSILES, askForVote, callAllyToWar, sendWarAid, warAidCashB } from '../warAid';

/** Saudi Arabia leads; the Emirates, its ally, is at war with Iran. */
const setup = () => {
  const w = createWorld(20261225);
  const [sau, are, irn, irq] = ['SAU', 'ARE', 'IRN', 'IRQ'].map((id) => w.index[id]);
  w.player = sau;
  relate(w, sau, are, 40);
  relate(w, are, irn, -50);
  w.alliances[sau * w.n + are] = w.alliances[are * w.n + sau] = 1;
  w.treasury[sau] = 100;
  w.missiles[sau] = 100;
  w.interceptors[sau] = 100;
  startWar(w, irn, are, [], 0.5, true, { casusBelliType: 'borderDispute' });
  return { w, sau, are, irn, irq };
};

function relate(w: WorldState, a: number, b: number, value: number) {
  w.relations[a * w.n + b] = w.relations[b * w.n + a] = value;
}

const send = (w: WorldState, cmd: WorldState['commands'][number]) => {
  w.lastCommandError = null;
  w.commands.push(cmd);
  applyCommands(w);
  return w.lastCommandError as { messageAr: string } | null;
};

describe('P5.16 — war aid', () => {
  it('moves the money and earns one favor', () => {
    const { w, sau, are } = setup();
    const before = w.treasury[are];
    const cash = warAidCashB(w, are);
    expect(send(w, { type: 'sendWarAid', country: sau, target: are, kind: 'cash' })).toBeNull();
    expect(w.treasury[sau]).toBeCloseTo(100 - cash, 2);
    expect(w.treasury[are]).toBeCloseTo(before + cash, 2);
    expect(favorsOwed(w, sau, are)).toBe(1);
  });

  it('moves the ammunition out of the giver’s own stores', () => {
    const { w, sau, are } = setup();
    const total = w.missiles[sau] + w.missiles[are];
    sendWarAid(w, sau, are, 'ammo');
    expect(w.missiles[sau]).toBe(100 - AID_MISSILES);
    expect(w.missiles[sau] + w.missiles[are]).toBe(total);
  });

  it('is refused, with a reason, for a stranger, an ally at peace, an empty treasury or a second shipment at once', () => {
    const { w, sau, are, irq } = setup();
    expect(send(w, { type: 'sendWarAid', country: sau, target: irq, kind: 'cash' })?.messageAr).toContain('للحلفاء');
    const kwt = w.index['KWT'];
    w.alliances[sau * w.n + kwt] = w.alliances[kwt * w.n + sau] = 1;
    expect(sendWarAid(w, sau, kwt, 'cash')).toMatchObject({ ok: false });
    w.treasury[sau] = 0;
    expect(sendWarAid(w, sau, are, 'cash')).toMatchObject({ ok: false });
    w.treasury[sau] = 100;
    expect(sendWarAid(w, sau, are, 'cash').ok).toBe(true);
    expect(sendWarAid(w, sau, are, 'cash')).toMatchObject({ ok: false });
    for (let i = 0; i < 5; i++) {
      w.day += AID_INTERVAL_DAYS;
      expect(sendWarAid(w, sau, are, 'cash').ok).toBe(true);
    }
    expect(favorsOwed(w, sau, are)).toBe(MAX_FAVORS);
  });
});

describe('P5.16 — spending a favor', () => {
  it('brings an unwilling ally into a war once, and only once', () => {
    const { w, sau, are, irq } = setup();
    relate(w, are, irq, 0);
    startWar(w, irq, sau, [], 0.5, true, { casusBelliType: 'borderDispute' });
    expect(callAllyToWar(w, sau, are, irq)).toMatchObject({ ok: false });
    sendWarAid(w, sau, are, 'cash');
    expect(send(w, { type: 'callAllyToWar', country: sau, ally: are, enemy: irq })).toBeNull();
    expect(findWar(w, are, irq)).toBeDefined();
    expect(favorsOwed(w, sau, are)).toBe(0);
    expect(callAllyToWar(w, sau, are, irq)).toMatchObject({ ok: false });
  });

  it('keeps the favor when the ally comes willingly, or cannot come at all', () => {
    const willing = setup();
    startWar(willing.w, willing.irq, willing.sau, [], 0.5, true, { casusBelliType: 'borderDispute' });
    sendWarAid(willing.w, willing.sau, willing.are, 'cash');
    relate(willing.w, willing.sau, willing.are, 90);
    relate(willing.w, willing.are, willing.irq, 0);
    expect(callAllyToWar(willing.w, willing.sau, willing.are, willing.irq)).toEqual({ ok: true, usedFavor: false });
    expect(favorsOwed(willing.w, willing.sau, willing.are)).toBe(1);

    const bound = setup();
    startWar(bound.w, bound.irq, bound.sau, [], 0.5, true, { casusBelliType: 'borderDispute' });
    sendWarAid(bound.w, bound.sau, bound.are, 'cash');
    bound.w.alliances[bound.are * bound.w.n + bound.irq] = bound.w.alliances[bound.irq * bound.w.n + bound.are] = 1;
    expect(callAllyToWar(bound.w, bound.sau, bound.are, bound.irq)).toMatchObject({ ok: false });
    expect(favorsOwed(bound.w, bound.sau, bound.are)).toBe(1);
  });

  it('turns into one yes in a bloc vote the friend would have refused', () => {
    const { w, sau, irq } = setup();
    const opec = getBlocById(w, 'opec_plus')!;
    const friend = irq;
    relate(w, sau, friend, -60);
    w.oilPrice = 60;
    expect(evaluateBlocMemberVote(w, opec, friend, sau, 'OIL_CUT')).not.toBe('YES');
    w.favors.push({ creditor: sau, debtor: friend, day: w.day, aidDay: w.day, state: 'owed' });
    expect(send(w, { type: 'askForVote', country: sau, target: friend })).toBeNull();
    const record = proposeBlocMotion(w, sau, 'opec_plus', 'OIL_CUT')!;
    expect(record.votes['IRQ']).toBe('YES');
    expect(votePromised(w, sau, friend)).toBe(false);
    expect(evaluateBlocMemberVote(w, opec, friend, sau, 'OIL_CUT')).not.toBe('YES');
    expect(askForVote(w, sau, friend)).toMatchObject({ ok: false });
  });

  it('never turns a permanent member against its own ally', () => {
    const { w, sau, irn } = setup();
    const rus = w.index['RUS'];
    w.favors.push({ creditor: sau, debtor: rus, day: w.day, aidDay: w.day, state: 'promisedVote' });
    w.alliances[rus * w.n + irn] = w.alliances[irn * w.n + rus] = 0;
    expect(evaluateP5Vote(w, rus, sau, irn, 'ARMS_EMBARGO_SANCTIONS')).toBe('YES');
    w.alliances[rus * w.n + irn] = w.alliances[irn * w.n + rus] = 1;
    relate(w, rus, irn, 60);
    expect(evaluateP5Vote(w, rus, sau, irn, 'ARMS_EMBARGO_SANCTIONS')).toBe('VETO');
  });

  it('survives a save', () => {
    const { w, sau, are } = setup();
    sendWarAid(w, sau, are, 'cash');
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(back.favors).toEqual(w.favors);
  });
});

describe('P5.16 — the AI and favors', () => {
  it('helps an ally at war, the player included, and asks the player for the favor', () => {
    const { w, sau, are, irn } = setup();
    w.player = are;
    w.treasury[sau] = 500;
    w.debtToGdp[sau] = 10;
    aiAllies(w, sau, []);
    expect(favorsOwed(w, sau, are)).toBe(1);

    const irq = w.index['IRQ'];
    const war = startWar(w, irq, sau, [], 0.5, true, { casusBelliType: 'borderDispute' })!;
    war.front = 40;
    relate(w, are, irq, 0);
    aiAllies(w, sau, [irq]);
    const call = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('warcall:'));
    expect(call).toBeDefined();
    expect(findWar(w, are, irq)).toBeUndefined();
    const before = w.relations[are * w.n + sau];
    w.activeNewspaper = call!;
    expect(resolveNewspaperChoice(w, are, call!.id, call!.choices[1].id)).toBe(true);
    expect(before - w.relations[are * w.n + sau]).toBe(24);
    expect(favorsOwed(w, sau, are)).toBe(0);
    expect(findWar(w, are, irn)).toBeDefined();
  });
});
