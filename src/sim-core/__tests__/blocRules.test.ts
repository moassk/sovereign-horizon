import { describe, expect, it } from 'vitest';
import { aiWantsAlliance, commonDanger } from '../ai/alliances';
import { blocRuleProblem, GCC_2000, NATO_2000 } from '../blocRules';
import { canProposeBlocMotion, createWorld, enqueueCommand, flushCommands, getBlocById, proposeBlocMotion, runDays } from '../index';
import { buildDealings } from '../diplomacyView';
import { friendDiscountPct, monthlyOffersTick, offerAllianceToPlayer } from '../offers';
import { getResourceTradeQuote } from '../strategicResources';
import { STRATEGIC_RESOURCE_COUNT, STRATEGIC_RESOURCES, type BlocId, type WorldState } from '../types';

const like = (w: WorldState, a: string, b: string, value: number) => {
  w.relations[w.index[a] * w.n + w.index[b]] = w.relations[w.index[b] * w.n + w.index[a]] = value;
};
const befriendAll = (w: WorldState, blocId: BlocId, id: string) => {
  for (const m of getBlocById(w, blocId)!.members) if (m !== w.index[id]) like(w, w.ids[m], id, 90);
};

describe('the members of the blocs in 2000', () => {
  it('counts six Gulf states and nineteen members of NATO', () => {
    const w = createWorld(1);
    const ids = (b: BlocId) => getBlocById(w, b)!.members.map((m) => w.ids[m]).sort();
    expect(ids('gcc_shield')).toEqual(['ARE', 'BHR', 'KWT', 'OMN', 'QAT', 'SAU']);
    expect(ids('gcc_shield')).toEqual([...GCC_2000].sort());
    expect(NATO_2000).toHaveLength(19);
    expect(ids('nato')).toEqual([...NATO_2000].sort());
  });
});

describe('who may join', () => {
  it.each([
    ['nato', 'ROU', true], ['nato', 'SWE', true], ['nato', 'UKR', true], ['nato', 'CAN', true], ['nato', 'TUR', true],
    ['nato', 'RUS', false], ['nato', 'BLR', false], ['nato', 'SAU', false], ['nato', 'JPN', false], ['nato', 'EGY', false], ['nato', 'MEX', false],
    ['gcc_shield', 'OMN', true], ['gcc_shield', 'EGY', false], ['gcc_shield', 'YEM', false], ['gcc_shield', 'IRQ', false], ['gcc_shield', 'USA', false],
    ['opec_plus', 'KWT', true], ['opec_plus', 'NOR', true], ['opec_plus', 'VEN', true], ['opec_plus', 'JPN', false], ['opec_plus', 'JOR', false], ['opec_plus', 'USA', false], ['opec_plus', 'CHN', false],
  ] as const)('%s and %s: %s', (bloc, id, fits) => {
    const w = createWorld(1);
    expect(blocRuleProblem(w, bloc, w.index[id]) === null).toBe(fits);
  });

  it('refuses the player with the reason, however good the relations', () => {
    const w = createWorld(1);
    w.player = w.index['USA'];
    befriendAll(w, 'nato', 'JPN');
    enqueueCommand(w, { type: 'proposeBlocMotion', country: w.player, blocId: 'nato', motion: 'INVITE_MEMBER', target: w.index['JPN'] });
    flushCommands(w);
    expect(w.lastCommandError?.messageAr).toContain('الناتو');
    expect(w.lastCommandError?.messageAr).toContain('اليابان');
    expect(getBlocById(w, 'nato')!.members).not.toContain(w.index['JPN']);
  });

  it('refuses an AI nation in the same way', () => {
    const w = createWorld(1);
    w.player = -1;
    befriendAll(w, 'gcc_shield', 'EGY');
    expect(canProposeBlocMotion(w, w.index['SAU'], 'gcc_shield', 'INVITE_MEMBER', w.index['EGY']).reasonAr).toContain('الخليج');
    expect(proposeBlocMotion(w, w.index['SAU'], 'gcc_shield', 'INVITE_MEMBER', w.index['EGY'])).toBeNull();
  });

  it('lets a fitting nation in: NATO as allies, OPEC+ without an alliance', () => {
    const w = createWorld(1);
    befriendAll(w, 'nato', 'ROU');
    const [usa, rou, sau, kwt, ven] = ['USA', 'ROU', 'SAU', 'KWT', 'VEN'].map((id) => w.index[id]);
    expect(proposeBlocMotion(w, usa, 'nato', 'INVITE_MEMBER', rou)?.status).toBe('passed');
    expect(getBlocById(w, 'nato')!.members).toContain(rou);
    expect(w.alliances[usa * w.n + rou]).toBe(1);
    befriendAll(w, 'opec_plus', 'VEN');
    like(w, 'RUS', 'VEN', 90);
    expect(proposeBlocMotion(w, sau, 'opec_plus', 'INVITE_MEMBER', ven)?.status).toBe('passed');
    expect(getBlocById(w, 'opec_plus')!.members).toContain(ven);
    expect(w.alliances[sau * w.n + ven]).toBe(0);
    expect(kwt).toBeDefined();
  });
});

describe('a new alliance needs a common danger', () => {
  it('keeps Egypt and Qatar apart in a calm world, also as an offer to the player', () => {
    const w = createWorld(1);
    like(w, 'EGY', 'QAT', 90);
    const [egy, qat] = [w.index['EGY'], w.index['QAT']];
    expect(commonDanger(w, egy, qat)).toBeNull();
    expect(aiWantsAlliance(w, egy, qat)).toBe(false);
    w.player = qat;
    w.lastOfferDay = -9999;
    expect(offerAllianceToPlayer(w, egy)).toBe(false);
  });

  it('allows it when the same neighbour threatens both', () => {
    const w = createWorld(1);
    like(w, 'KWT', 'JOR', 90);
    const [kwt, jor, irq] = [w.index['KWT'], w.index['JOR'], w.index['IRQ']];
    expect(commonDanger(w, kwt, jor)).toBeNull();
    like(w, 'JOR', 'IRQ', -80);
    expect(commonDanger(w, kwt, jor)).toBe(irq);
    expect(aiWantsAlliance(w, kwt, jor)).toBe(true);
  });

  it('holds for an alliance the player asks for too, unless relations are 60 or more', () => {
    const ask = (relation: number, danger: boolean) => {
      const w = createWorld(1);
      const [kwt, jor] = [w.index['KWT'], w.index['JOR']];
      w.player = kwt;
      w.politicalPower[kwt] = 200;
      like(w, 'KWT', 'JOR', relation);
      if (danger) like(w, 'JOR', 'IRQ', -80);
      enqueueCommand(w, { type: 'formAlliance', country: kwt, target: jor });
      flushCommands(w);
      return { allied: w.alliances[kwt * w.n + jor] === 1, why: w.lastCommandError?.messageAr ?? '', shown: buildDealings(w, kwt, jor).allianceProblem };
    };
    const refused = ask(50, false);
    expect(refused.allied).toBe(false);
    expect(refused.why).toContain('خطر مشترك');
    expect(refused.shown).toBe(refused.why);
    expect(ask(50, true).allied).toBe(true);
    expect(ask(59, false).allied).toBe(false);
    expect(ask(60, false).allied).toBe(true);
    expect(ask(20, true).allied).toBe(false);
  });

  it('asks for more hostility in a calm world than in a tense one', () => {
    const w = createWorld(1);
    like(w, 'KWT', 'IRQ', -42);
    like(w, 'JOR', 'IRQ', -42);
    w.worldTension = w.tension = 12;
    expect(commonDanger(w, w.index['KWT'], w.index['JOR'])).toBeNull();
    w.worldTension = w.tension = 60;
    expect(commonDanger(w, w.index['KWT'], w.index['JOR'])).toBe(w.index['IRQ']);
  });

  it('signs few alliances in five calm years', () => {
    const w = createWorld(12);
    w.player = -1;
    runDays(w, 5 * 365);
    expect(w.alliances[w.index['EGY'] * w.n + w.index['QAT']]).toBe(0);
    // 40 in ten years before.
    expect(w.stats.alliancesFormed).toBeLessThan(28);
  }, 60_000);
});

describe('a friend sells below the market price', () => {
  it('gives 10% to a friend and 20% to the closest one', () => {
    const w = createWorld(1);
    const at = (r: number) => {
      like(w, 'SAU', 'ARE', r);
      return friendDiscountPct(w, w.index['ARE'], w.index['SAU']);
    };
    expect([at(50), at(75), at(100)]).toEqual([10, 15, 20]);
  });

  it('names the discount in the offer and charges it in the contract', () => {
    const w = createWorld(1);
    w.player = w.index['SAU'];
    runDays(w, 35);
    const [sau, are] = [w.player, w.index['ARE']];
    const steel = STRATEGIC_RESOURCES.indexOf('steel');
    const at = (c: number) => c * STRATEGIC_RESOURCE_COUNT + steel;
    like(w, 'SAU', 'ARE', 80);
    // The Saudis lack steel, and only their neighbour has some to spare.
    w.resourceCons[at(sau)] += 40;
    w.resourceNet[at(sau)] = -30;
    w.resourceNet[at(are)] = 60;
    w.treasury[sau] = 500;
    for (let c = 0; c < w.n; c++) for (const kind of ['alliance', 'buy', ...(c === are ? [] : ['sell'])]) w.declinedOffers[`${kind}:${c}`] = w.day;
    for (let i = 0; i < 20 && !w.activeNewspaper?.key.startsWith('offer:sell'); i++) {
      w.activeNewspaper = null;
      w.newspaperQueue = [];
      w.lastOfferDay = -9999;
      monthlyOffersTick(w);
    }
    const news = w.activeNewspaper!;
    const [from, r, amount, discount] = news.choices[0].id.split(':').slice(3).map(Number);
    expect([from, discount]).toEqual([are, 16]);
    expect(news.bodyAr).toContain('خصم 16%');
    const market = getResourceTradeQuote(w, sau, are, STRATEGIC_RESOURCES[r], amount).monthlyCostBillions;
    expect(news.bodyAr).toContain(`بدل ${market} مليار`);
    enqueueCommand(w, { type: 'resolveNewspaperChoice', country: sau, eventId: news.id, choiceId: news.choices[0].id });
    flushCommands(w);
    const contract = w.resourceTrades.at(-1)!;
    expect(contract.exporterIndex).toBe(are);
    expect(contract.monthlyCostBillions).toBeCloseTo(market * 0.84, 3);
  }, 60_000);
});
