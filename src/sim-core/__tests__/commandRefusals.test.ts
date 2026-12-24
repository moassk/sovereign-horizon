import { describe, expect, it } from 'vitest';
import { commandRefused, createWorld, enqueueCommand, flushCommands, type PlayerCommand, type WorldState } from '..';

/** Runs one order the way the worker does and returns the Arabic refusal reason, or null on success. */
function run(w: WorldState, command: PlayerCommand): string | null {
  const before = w.lastCommandError;
  enqueueCommand(w, command);
  flushCommands(w);
  return commandRefused(before, w, command.country) ? w.lastCommandError!.messageAr : null;
}

const world = () => createWorld(20000101);

describe('refused orders are reported', () => {
  it('reports a purchase refused at 285% debt with an empty treasury, every time', () => {
    const w = world();
    const c = w.player;
    w.debtToGdp[c] = 285;
    w.treasury[c] = 0;
    const buy: PlayerCommand = { type: 'purchaseEquipment', country: c, equipmentType: 'armor', amount: 50 };
    const before = JSON.stringify([w.divisions[c].length, w.debtToGdp[c], w.treasury[c]]);

    const first = run(w, buy);
    const second = run(w, buy);

    expect(first).toContain('الخزينة لا تكفي');
    expect(second).toBe(first);
    expect(JSON.stringify([w.divisions[c].length, w.debtToGdp[c], w.treasury[c]])).toBe(before);
    expect(run(w, { type: 'purchaseConvoys', country: c, amount: 5 })).toContain('الخزينة لا تكفي');
  });

  it('lets a valid purchase succeed', () => {
    const w = world();
    const c = w.player;
    const treasury = w.treasury[c];
    expect(run(w, { type: 'purchaseEquipment', country: c, equipmentType: 'armor', amount: 50 })).toBeNull();
    expect(w.treasury[c]).toBeLessThan(treasury);
  });

  it('reports the same refusal twice when the engine writes it itself', () => {
    const w = world();
    const recall: PlayerCommand = { type: 'recallAirMission', country: w.player, assignmentId: 999 };
    expect(run(w, recall)).toBeTruthy();
    expect(run(w, recall)).toBeTruthy();
  });

  it('gives a reason for orders that used to fail in silence', () => {
    const w = world();
    const c = w.player;
    w.politicalPower[c] = 0;
    w.treasury[c] = 0;
    const orders: PlayerCommand[] = [
      { type: 'upgradeCompany', country: c, sector: 'energyMining' },
      { type: 'recruitGeneral', country: c },
      { type: 'setConscriptionLaw', country: c, law: 'limited' },
      { type: 'cancelDivisionTraining', country: c, orderId: 999 },
      { type: 'disbandDivision', country: c, divisionId: 999 },
      { type: 'assignDivisionToGeneral', country: c, divisionId: 999, generalId: null },
      { type: 'selectOfficerTrait', country: c, officerId: 999, trait: 'desertFox' },
      { type: 'cancelResourceTrade', country: c, contractId: 999 },
      { type: 'cancelBuilding', country: c, itemId: 999 },
      { type: 'dismissMercenary', country: c, contractId: 999 },
      { type: 'deescalateCrisis', country: c, target: -1 },
    ];
    for (const order of orders) {
      expect(run(w, order), order.type).toMatch(/[\u0621-\u064a]/);
    }
  });

  it('says that an order was delivered without payment when credit is refused', () => {
    const w = world();
    const c = w.player;
    w.debtToGdp[c] = 200;
    w.treasury[c] = 0;
    expect(run(w, { type: 'purchaseConvoys', country: c, amount: 5 })).toContain('دون خصم ثمنه');
  });
});
