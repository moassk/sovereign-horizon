import { describe, expect, it } from 'vitest';
import { getTile } from '../../data/tiles';
import { startWar } from '../actions';
import { aiEconomy } from '../ai/economyAi';
import { aiTerrainPrep, obstacleAhead } from '../ai/terrainAi';
import { addEquipment, getEquipmentCount } from '../equipment';
import { getImportQuote } from '../imports';
import { createWorld, runDays } from '../index';
import { NEW_LINE_EFFICIENCY } from '../production';
import { cancelResourceTrade, getResourceTradeQuote, recomputeStrategicResources } from '../strategicResources';
import { TRAINING_XP_COST } from '../terrainPrep';
import { divisionTileId, getBorderTiles } from '../theater';
import { STRATEGIC_RESOURCE_COUNT, type WorldState } from '../types';

const setup = () => {
  const w = createWorld(20261225);
  w.player = -1;
  const at = (id: string) => w.index[id];
  return { w, at };
};

/** Every nation gets its turn within half a year. */
const halfYear = (w: WorldState, c: number, atWar: boolean) => {
  for (let m = 0; m < 6; m++) {
    aiEconomy(w, c, atWar);
    w.day += 31;
  }
};

const setNet = (w: WorldState, c: number, r: number, produced: number) => {
  w.resourceBaseProd[c * STRATEGIC_RESOURCE_COUNT + r] = produced;
};

describe('AI parity — terrain', () => {
  it('trains and equips border divisions for the ground ahead, at the player’s price', () => {
    const { w, at } = setup();
    const [irq, irn] = [at('IRQ'), at('IRN')];
    startWar(w, irn, irq, [], 0.8, true, { casusBelliType: 'borderDispute' });
    const front = getBorderTiles(w, irq, irn).find((t) => obstacleAhead(w, t, [irn]))!;
    const div = w.divisions[irq][0];
    div.tileId = front;
    div.zoneId = getTile(front)!.zoneId;
    w.divisions[irq] = [div];
    expect(divisionTileId(div)).toBe(front);
    w.treasury[irq] = 50;
    w.debtToGdp[irq] = 20;
    const xp = w.armyXp[irq];
    aiTerrainPrep(w, irq, [irn]);
    expect(div.trainingTerrain).toBe(obstacleAhead(w, front, [irn]));
    expect(div.terrainKit).toBe(div.trainingTerrain);
    expect(w.armyXp[irq]).toBe(xp - TRAINING_XP_COST);
    expect(w.treasury[irq]).toBeLessThan(50);
  });

  it('spends nothing in a quiet peace', () => {
    const { w, at } = setup();
    const xp = w.armyXp[at('BRA')];
    aiTerrainPrep(w, at('BRA'), []);
    expect(w.armyXp[at('BRA')]).toBe(xp);
  });
});

describe('AI parity — factories and arms', () => {
  it('moves one line from plenty to shortage, and the line starts over', () => {
    const { w, at } = setup();
    const irq = at('IRQ');
    for (const item of ['infantryGear', 'armor', 'artillery', 'supportGear', 'antiTank', 'antiAir'] as const) addEquipment(w, irq, item, 50_000);
    addEquipment(w, irq, 'attackHeli', -10_000);
    const before = w.factoryLines[irq].map((l) => l.item);
    halfYear(w, irq, true);
    const changed = w.factoryLines[irq].filter((l, i) => l.item !== before[i]);
    expect(changed).toHaveLength(1);
    expect(changed[0].efficiency).toBe(NEW_LINE_EFFICIENCY);
  });

  it('leaves the lines alone when nothing is short', () => {
    const { w, at } = setup();
    const irq = at('IRQ');
    for (const line of w.factoryLines[irq]) addEquipment(w, irq, line.item, 50_000);
    const before = w.factoryLines[irq].map((l) => l.item);
    halfYear(w, irq, true);
    expect(w.factoryLines[irq].map((l) => l.item)).toEqual(before);
  });

  it('imports what it may not build, at the quoted price, from anyone but the player', () => {
    const buy = (playerSells: boolean) => {
      const { w, at } = setup();
      const are = at('ARE');
      for (const line of w.factoryLines[are]) addEquipment(w, are, line.item, 50_000);
      addEquipment(w, are, 'casBombers', -100_000);
      w.treasury[are] = 500;
      if (playerSells) w.player = getImportQuote(w, are, 'casBombers', 1).supplier;
      aiEconomy(w, are, false);
      return { w, are, contracts: w.importContracts.filter((k) => k.buyer === are) };
    };
    const { w, are, contracts } = buy(false);
    expect(contracts).toHaveLength(1);
    expect(contracts[0].item).toBe('casBombers');
    expect(500 - w.treasury[are]).toBeCloseTo(getImportQuote(w, are, 'casBombers', contracts[0].amount).costB, 1);
    expect(getEquipmentCount(w, are, 'casBombers')).toBe(0);
    expect(buy(true).contracts).toHaveLength(0);
  });
});

describe('AI parity — resources', () => {
  /** Only `seller` has oil to spare, and only `buyer` lacks it. */
  const market = () => {
    const { w, at } = setup();
    const [buyer, seller] = [at('JPN'), at('NOR')];
    for (let c = 0; c < w.n; c++) for (let r = 0; r < STRATEGIC_RESOURCE_COUNT; r++) setNet(w, c, r, 0);
    setNet(w, seller, 0, 300);
    w.relations[buyer * w.n + seller] = w.relations[seller * w.n + buyer] = 60;
    recomputeStrategicResources(w);
    return { w, buyer, seller };
  };

  it('buys what it lacks for the price the player would pay', () => {
    const { w, buyer, seller } = market();
    w.treasury[buyer] = 5000;
    const copy = structuredClone(w.resourceDeficit);
    halfYear(w, buyer, false);
    const [deal] = w.resourceTrades;
    expect(deal).toMatchObject({ importerIndex: buyer, exporterIndex: seller, resource: 'oil', active: true });
    expect(deal.amount).toBeLessThanOrEqual(Math.ceil(copy[buyer * STRATEGIC_RESOURCE_COUNT]));
    // The quote of the day it was signed: each sale lowers the price of the next.
    cancelResourceTrade(w, buyer, deal.id);
    expect(deal.monthlyCostBillions).toBe(getResourceTradeQuote(w, buyer, seller, 'oil', deal.amount).monthlyCostBillions);
  });

  it('sells its plenty to a friend who lacks it', () => {
    const { w, buyer, seller } = market();
    w.treasury[buyer] = 5000;
    halfYear(w, seller, false);
    expect(w.resourceTrades.some((t) => t.exporterIndex === seller && t.importerIndex !== seller)).toBe(true);
  });

  it('never signs for the player, as buyer or as seller', () => {
    for (const role of ['buyer', 'seller'] as const) {
      const m = market();
      m.w.treasury[m.buyer] = 5000;
      m.w.player = m[role];
      halfYear(m.w, role === 'buyer' ? m.seller : m.buyer, true);
      const { player } = m.w;
      expect(m.w.resourceTrades.filter((t) => t.importerIndex === player || t.exporterIndex === player)).toEqual([]);
      expect(m.w.pledges.filter((p) => p.owner === player || p.partner === player)).toEqual([]);
      expect(m.w.leases.filter((l) => l.tenant === player || l.lessor === player)).toEqual([]);
    }
  });

  it('pledges a factory when it is at war and has no cash, and rents one when it has', () => {
    const poor = market();
    poor.w.treasury[poor.buyer] = 0;
    halfYear(poor.w, poor.buyer, true);
    expect(poor.w.pledges).toMatchObject([{ owner: poor.buyer, partner: poor.seller, asset: 'civilianFactory' }]);
    expect(poor.w.leases).toEqual([]);

    const rich = market();
    rich.w.treasury[rich.buyer] = 5000;
    rich.w.debtToGdp[rich.buyer] = 20;
    halfYear(rich.w, rich.buyer, true);
    expect(rich.w.leases.filter((l) => l.tenant === rich.buyer)).toHaveLength(1);
  });
});

it('leaves the player’s lines and contracts to the player', () => {
  const { w, at } = setup();
  w.player = at('SAU');
  const lines = JSON.stringify(w.factoryLines[w.player].map((l) => l.item));
  runDays(w, 400);
  expect(JSON.stringify(w.factoryLines[w.player].map((l) => l.item))).toBe(lines);
  expect(w.importContracts.some((k) => k.buyer === w.player)).toBe(false);
  expect(w.resourceTrades.some((t) => t.importerIndex === w.player || t.exporterIndex === w.player)).toBe(false);
});
