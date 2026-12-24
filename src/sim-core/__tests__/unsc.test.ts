import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  P5_IDS,
  UNSC_RESOLUTION_COOLDOWN_DAYS,
  UNSC_RESOLUTION_PP_COST,
  createWorld,
  enqueueCommand,
  estimateUnscVotesForUi,
  exportWorldState,
  flushCommands,
  getUnscCooldownRemainingDays,
  getUnscProposalQuote,
  hashWorld,
  importWorldState,
  previewUnscVotes,
  proposeUnscResolution,
  runDays,
} from '../index';

describe('P1.10 — UN Security Council PP cost, cooldown & P5 vote preview', () => {
  it('charges political power and refuses a second resolution inside the cooldown with a clear reason', () => {
    const w = createWorld(20261001);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const prk = COUNTRY_INDEX_BY_ID['PRK'];
    w.player = sau;
    w.politicalPower[sau] = UNSC_RESOLUTION_PP_COST * 3;

    const ppBefore = w.politicalPower[sau];
    const first = proposeUnscResolution(w, sau, irq, 'ARMS_EMBARGO_SANCTIONS');
    expect(first).not.toBeNull();
    expect(w.politicalPower[sau]).toBeCloseTo(ppBefore - UNSC_RESOLUTION_PP_COST, 2);
    expect(getUnscCooldownRemainingDays(w, sau)).toBe(UNSC_RESOLUTION_COOLDOWN_DAYS);

    // Second resolution immediately inside cooldown is refused with a reason
    const countAfterFirst = w.unscResolutions.length;
    const ppAfterFirst = w.politicalPower[sau];
    const second = proposeUnscResolution(w, sau, prk, 'NO_FLY_ZONE');
    expect(second).toBeNull();
    expect(w.unscResolutions.length).toBe(countAfterFirst);
    expect(w.politicalPower[sau]).toBe(ppAfterFirst);
    expect(w.lastCommandError?.code).toBe('UNSC_COOLDOWN_ACTIVE');
    expect(w.lastCommandError?.countryIndex).toBe(sau);
    expect(w.lastCommandError?.messageAr).toBeTruthy();

    // Still refused mid-cooldown
    runDays(w, UNSC_RESOLUTION_COOLDOWN_DAYS - 10);
    expect(getUnscCooldownRemainingDays(w, sau)).toBe(10);
    expect(proposeUnscResolution(w, sau, prk, 'NO_FLY_ZONE')).toBeNull();
    expect(w.lastCommandError?.code).toBe('UNSC_COOLDOWN_ACTIVE');

    // Allowed once cooldown expires
    runDays(w, 10);
    expect(getUnscCooldownRemainingDays(w, sau)).toBe(0);
    const third = proposeUnscResolution(w, sau, prk, 'NO_FLY_ZONE');
    expect(third).not.toBeNull();
    expect(w.unscResolutions.length).toBe(countAfterFirst + 1);
  });

  it('refuses a resolution with a reason when political power is insufficient', () => {
    const w = createWorld(20261002);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;
    w.politicalPower[sau] = UNSC_RESOLUTION_PP_COST - 1;

    const quote = getUnscProposalQuote(w, sau, irq);
    expect(quote.canPropose).toBe(false);
    expect(quote.code).toBe('UNSC_INSUFFICIENT_PP');
    expect(quote.reasonAr).toBeTruthy();

    const res = proposeUnscResolution(w, sau, irq, 'ARMS_EMBARGO_SANCTIONS');
    expect(res).toBeNull();
    expect(w.lastCommandError?.code).toBe('UNSC_INSUFFICIENT_PP');
    expect(w.unscResolutions.length).toBe(0);
  });

  it('previews all 5 P5 votes before submitting and preserves cooldown across save/load', () => {
    const w = createWorld(20261003);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const rus = COUNTRY_INDEX_BY_ID['RUS'];
    w.player = sau;
    w.politicalPower[sau] = 200;

    const corePreview = previewUnscVotes(w, sau, rus, 'ARMS_EMBARGO_SANCTIONS');
    for (const p5Id of P5_IDS) {
      expect(corePreview[p5Id]).toBeDefined();
    }
    expect(corePreview['RUS']).toBe('VETO');

    const uiPreview = estimateUnscVotesForUi({
      proposer: sau,
      target: rus,
      type: 'ARMS_EMBARGO_SANCTIONS',
      day: w.day,
      tension: w.tension,
      energyBalance: w.energyBalance,
      wars: w.wars,
      playerRelations: Array.from({ length: w.n }, (_, i) => w.relations[sau * w.n + i]),
      playerInfluence: Array.from({ length: w.n }, (_, i) => w.influence[sau * w.n + i]),
      blocs: w.blocs,
      unscActiveMeasures: w.unscActiveMeasures,
    });
    expect(Object.keys(uiPreview.votes).sort()).toEqual([...P5_IDS].sort());
    expect(uiPreview.votes['RUS']).toBe('VETO');
    expect(uiPreview.projectedOutcome).toBe('vetoed');

    // Submit via command, save/load, verify cooldown survives and 5-year hash matches
    enqueueCommand(w, {
      type: 'proposeUnscResolution',
      country: sau,
      target: rus,
      resolutionType: 'ARMS_EMBARGO_SANCTIONS',
    });
    flushCommands(w);
    expect(getUnscCooldownRemainingDays(w, sau)).toBe(UNSC_RESOLUTION_COOLDOWN_DAYS);

    const restored = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(getUnscCooldownRemainingDays(restored, sau)).toBe(UNSC_RESOLUTION_COOLDOWN_DAYS);
    expect(hashWorld(restored)).toBe(hashWorld(w));

    runDays(w, 365 * 5);
    runDays(restored, 365 * 5);
    expect(hashWorld(restored)).toBe(hashWorld(w));
  });
});

describe('repeating a Security Council measure', () => {
  const sau = COUNTRY_INDEX_BY_ID['SAU'];
  const irq = COUNTRY_INDEX_BY_ID['IRQ'];

  const repeatWith = (remainingDays: number) => {
    const w = createWorld(20261001);
    w.player = sau;
    w.politicalPower[sau] = UNSC_RESOLUTION_PP_COST;
    w.unscActiveMeasures = [
      {
        resolutionId: 999,
        targetIndex: irq,
        type: 'ARMS_EMBARGO_SANCTIONS',
        startedDay: 0,
        expiresDay: remainingDays,
      },
    ];
    expect(proposeUnscResolution(w, sau, irq, 'ARMS_EMBARGO_SANCTIONS')?.status).toBe('passed');
    expect(w.unscActiveMeasures).toHaveLength(1);
    return w.unscActiveMeasures[0]!;
  };

  it('never shortens the measure already in force', () => {
    expect(repeatWith(1800).expiresDay).toBe(1800);
  });

  it('still extends a measure that is about to lapse', () => {
    expect(repeatWith(30).expiresDay).toBe(1095);
  });
});
