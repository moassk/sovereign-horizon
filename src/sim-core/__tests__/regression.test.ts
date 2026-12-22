import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  createWorld,
  enqueueCommand,
  exportWorldState,
  hashWorld,
  importWorldState,
  runDays,
  type PlayerCommand,
  type WorldState,
} from '../index';

const TWO_YEARS_DAYS = 730;
const FIVE_YEARS_DAYS = 1825;
const HALF_FIVE_YEARS_DAYS = 912;

function runWithCommands(seed: number, totalDays: number): WorldState {
  const w = createWorld(seed);
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const egy = COUNTRY_INDEX_BY_ID['EGY'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];
  w.player = sau;

  const schedule: Array<{ day: number; cmd: PlayerCommand }> = [
    {
      day: 0,
      cmd: {
        type: 'setPolicy',
        country: sau,
        taxLevel: 22,
        milSpendPct: 9.5,
        infraInvestment: 3.0,
        debtRepayment: 1.5,
      },
    },
    { day: 0, cmd: { type: 'startFocus', country: sau, focusId: 'sau_hist_opec_discipline' } },
    { day: 0, cmd: { type: 'assignCommander', country: sau, commanderId: 'sau_cmd_khalid_bin_sultan' } },
    { day: 30, cmd: { type: 'improveRelations', country: sau, target: egy } },
    { day: 60, cmd: { type: 'recruitForce', country: sau, packageIndex: 1, amount: 2 } },
    { day: 120, cmd: { type: 'formAlliance', country: sau, target: egy } },
    { day: 150, cmd: { type: 'imposeSanctions', country: sau, target: irq } },
    { day: 210, cmd: { type: 'stockpileAmmo', country: sau, kind: 'missiles' } },
    {
      day: 365,
      cmd: {
        type: 'setPolicy',
        country: sau,
        taxLevel: 20,
        milSpendPct: 8.5,
        infraInvestment: 4.0,
        debtRepayment: 2.0,
      },
    },
    { day: 450, cmd: { type: 'stockpileAmmo', country: sau, kind: 'drones' } },
    { day: 600, cmd: { type: 'recruitForce', country: sau, packageIndex: 0, amount: 2 } },
  ];

  let nextIdx = 0;
  for (let d = 0; d < totalDays; d++) {
    while (nextIdx < schedule.length && schedule[nextIdx].day === d) {
      enqueueCommand(w, schedule[nextIdx].cmd);
      nextIdx++;
    }
    runDays(w, 1);
  }
  return w;
}

describe('P1.1 Regression harness — determinism & save/load equivalence', () => {
  it('produces identical world hash across two 2-year runs with the same seed and command list', () => {
    const seed = 20001122;
    const a = runWithCommands(seed, TWO_YEARS_DAYS);
    const b = runWithCommands(seed, TWO_YEARS_DAYS);
    const differentSeed = runWithCommands(seed + 1, TWO_YEARS_DAYS);

    expect(a.day).toBe(TWO_YEARS_DAYS);
    expect(b.day).toBe(TWO_YEARS_DAYS);
    expect(hashWorld(a)).toBe(hashWorld(b));
    expect(hashWorld(a)).not.toBe(hashWorld(differentSeed));
  });

  it('matches 5-year straight-through hash after save/load round-trip at 2.5 years', () => {
    const seed = 20003344;
    const straight = createWorld(seed);
    const split = createWorld(seed);
    straight.player = -1;
    split.player = -1;

    runDays(straight, FIVE_YEARS_DAYS);

    runDays(split, HALF_FIVE_YEARS_DAYS);
    const savedJson = JSON.stringify(exportWorldState(split));
    const restored = importWorldState(JSON.parse(savedJson));
    runDays(restored, FIVE_YEARS_DAYS - HALF_FIVE_YEARS_DAYS);

    expect(straight.day).toBe(FIVE_YEARS_DAYS);
    expect(restored.day).toBe(FIVE_YEARS_DAYS);
    expect(hashWorld(restored)).toBe(hashWorld(straight));
  });
});
