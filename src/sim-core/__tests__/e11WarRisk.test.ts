import { deployTrainedDivision } from '../divisions';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { assessWar, WAR_RISK, warStillWorthIt } from '../ai/warRisk';
import { startWar } from '../actions';
import { joinWarOrAsk } from '../callToWar';
import { executeAiWarStep, reviewAiJustifications, setWorldTension, startCasusBelliJustification } from '../diplomacyWar';
import { createWorld, hashWorld, runDays } from '../index';
import { findWar } from '../util';
import type { WorldState } from '../types';

const c = (id: string) => COUNTRY_INDEX_BY_ID[id];

function world(): WorldState {
  const w = createWorld(20261225);
  w.player = -1;
  setWorldTension(w, 60);
  return w;
}

function relate(w: WorldState, a: number, b: number, value: number): void {
  w.relations[a * w.n + b] = w.relations[b * w.n + a] = value;
}

/** Iraq against a Kuwait that stands alone: rich, small, next door. */
function goodWar(): WorldState {
  const w = world();
  const [irq, kwt] = [c('IRQ'), c('KWT')];
  for (let o = 0; o < w.n; o++) {
    w.alliances[kwt * w.n + o] = w.alliances[o * w.n + kwt] = 0;
    if (o !== kwt && o !== irq) relate(w, irq, o, 20);
  }
  w.blocs = w.blocs.filter((b) => !b.members.includes(kwt));
  relate(w, irq, kwt, -90);
  w.stability[irq] = 70;
  return w;
}

describe('E11 — the AI weighs a war first', () => {
  it('changes nothing and says the same twice', () => {
    const w = world();
    const before = hashWorld(w);
    const a = assessWar(w, c('IRN'), c('IRQ'));
    expect(assessWar(w, c('IRN'), c('IRQ'))).toEqual(a);
    expect(hashWorld(w)).toBe(before);
  });

  it('keeps a weak nation from attacking a strong one', () => {
    const w = world();
    const a = assessWar(w, c('PAK'), c('IND'));
    expect(a.go).toBe(false);
    expect(a.blocker).toBe('weak');
    expect(executeAiWarStep(w, c('PAK'), c('IND'))).toBe('blocked');
  });

  it('counts the strong ally of a small nation', () => {
    const w = goodWar();
    const [irq, kwt, usa] = [c('IRQ'), c('KWT'), c('USA')];
    const alone = assessWar(w, irq, kwt);
    expect(alone.go).toBe(true);
    w.defensiveGuarantees.push({ id: 1, guarantorIndex: usa, targetIndex: kwt, startedDay: 0, expiresDay: 9999, active: true });
    const guarded = assessWar(w, irq, kwt);
    expect(guarded.go).toBe(false);
    expect(guarded.blocker).toBe('helpers');
    expect(guarded.winChance).toBeLessThan(alone.winChance);
  });

  it('keeps a trading nation from risking heavy sanctions', () => {
    const w = goodWar();
    const [irq, kwt] = [c('IRQ'), c('KWT')];
    for (const id of ['USA', 'GBR', 'FRA', 'DEU', 'JPN', 'CHN', 'RUS', 'IND']) {
      relate(w, irq, c(id), -50);
      relate(w, kwt, c(id), 60);
      w.resourceTrades.push({
        id: 900 + c(id), importerIndex: c(id), exporterIndex: irq, resource: 'oil', amount: 5,
        civFactoriesAllocated: 0, monthlyCostBillions: w.gdpBillions[irq] * 0.004, startedDay: 0, active: true,
      });
    }
    setWorldTension(w, 30);
    const a = assessWar(w, irq, kwt);
    expect(a.go).toBe(false);
    expect(a.blocker).toBe('sanctions');
  });

  it('still goes to a clearly good war, and only with a real margin', () => {
    const w = goodWar();
    const [irq, kwt] = [c('IRQ'), c('KWT')];
    expect(executeAiWarStep(w, irq, kwt)).toBe('justifying');
    const cb = w.casusBellis.at(-1)!;
    cb.status = 'ready';
    cb.expiresDay = w.day + 200;
    expect(executeAiWarStep(w, irq, kwt)).toBe('declared');
    const risk = findWar(w, irq, kwt)!.aiRisk!;
    expect(risk.net).toBeGreaterThan(0);
    expect(risk.winChance).toBeGreaterThanOrEqual(WAR_RISK.minWinChance);
  });

  it('drops a justification when the answer changed', () => {
    const w = goodWar();
    const [irq, kwt] = [c('IRQ'), c('KWT')];
    const cb = startCasusBelliJustification(w, irq, kwt, 'resourceClaim')!;
    reviewAiJustifications(w, irq);
    expect(cb.status).toBe('justifying');
    w.debtToGdp[irq] = 200;
    w.treasury[irq] = 0;
    reviewAiJustifications(w, irq);
    expect(cb.status).toBe('expired');
  });

  it('joins no attack of an ally that it would not start itself', () => {
    const w = world();
    const [irn, irq, qat] = [c('IRN'), c('IRQ'), c('QAT')];
    startWar(w, irq, irn, [], 0.8, true);
    joinWarOrAsk(w, { member: qat, caller: irq, enemy: irn, reason: 'ally', intensity: 0.7 });
    expect(findWar(w, qat, irn)).toBeUndefined();
  });

  it('sees when going on costs more than it brings', () => {
    const w = goodWar();
    const [irq, kwt] = [c('IRQ'), c('KWT')];
    // Against an army with some weight: the two divisions of 2000 would be no test.
    for (const id of ['infantry_div', 'infantry_div', 'armored_bde']) deployTrainedDivision(w, kwt, id, id);
    const war = startWar(w, irq, kwt, [], 0.8, true)!;
    war.front = 40;
    expect(warStillWorthIt(w, irq, kwt)).toBe(true);
    war.front = -80;
    expect(warStillWorthIt(w, irq, kwt)).toBe(false);
  });

  it('starts no AI war with a negative result', () => {
    const w = world();
    for (let day = 0; day < 1000; day += 10) {
      runDays(w, 10);
      for (const war of w.wars) if (war.aiRisk) expect(war.aiRisk.net).toBeGreaterThan(0);
    }
  }, 60_000);
});
