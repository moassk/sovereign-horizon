import { describe, expect, it } from 'vitest';
import {
  canAffordWithCredit,
  computeCashflow,
  createWorld,
  CREDIT_REFUSAL_DEBT_THRESHOLD,
  exportWorldState,
  hashWorld,
  importWorldState,
  interestCost,
  isCreditRefused,
  runDays,
  settleMonthlyTreasuryTick,
  sovereignDebtStabilityDrag,
  sovereignInterestRate,
  spendTreasuryOrDebt,
  weeklyEconomyTick,
} from '../index';

describe('P2.3 — Monthly cash flow & sovereign debt consequences', () => {
  it('starts Saudi Arabia with a sensible positive monthly cash flow and grows treasury on 30-day settlement', () => {
    const w = createWorld(20000101);
    const sau = w.index['SAU'];
    const cf = computeCashflow(w, sau);

    expect(cf.net).toBeGreaterThan(0);
    expect(cf.net).toBeLessThan(2.5);
    expect(w.monthlyNet[sau]).toBeCloseTo(cf.net, 2);
    expect(cf.income).toBeGreaterThan(cf.expenses);

    const treasuryBefore = w.treasury[sau];
    settleMonthlyTreasuryTick(w);
    expect(w.treasury[sau]).toBeGreaterThan(treasuryBefore);
  });

  it('raises sovereign interest rates and interest bill convexly as debt rises', () => {
    const w = createWorld(20000101);
    const sau = w.index['SAU'];
    w.inflation[sau] = 2.0;

    w.debtToGdp[sau] = 40;
    const rateLow = sovereignInterestRate(w.debtToGdp[sau], w.inflation[sau]);
    const billLow = interestCost(w, sau);

    w.debtToGdp[sau] = 115;
    const rateMid = sovereignInterestRate(w.debtToGdp[sau], w.inflation[sau]);
    const billMid = interestCost(w, sau);

    w.debtToGdp[sau] = 165;
    const rateHigh = sovereignInterestRate(w.debtToGdp[sau], w.inflation[sau]);
    const billHigh = interestCost(w, sau);

    expect(rateMid).toBeGreaterThan(rateLow);
    expect(rateHigh).toBeGreaterThan(rateMid);
    expect(billMid).toBeGreaterThan(billLow * 2);
    expect(billHigh).toBeGreaterThan(billMid * 2);
  });

  it('erodes domestic stability under high sovereign debt compared to low debt', () => {
    const wLow = createWorld(20000303);
    const wHigh = createWorld(20000303);
    const sau = wLow.index['SAU'];
    wLow.player = sau;
    wHigh.player = sau;

    wLow.debtToGdp[sau] = 40;
    wHigh.debtToGdp[sau] = 165;
    expect(sovereignDebtStabilityDrag(40)).toBe(0);
    expect(sovereignDebtStabilityDrag(165)).toBeGreaterThan(0.5);

    runDays(wLow, 180);
    runDays(wHigh, 180);

    expect(interestCost(wHigh, sau)).toBeGreaterThan(interestCost(wLow, sau));
    expect(wHigh.stability[sau]).toBeLessThan(wLow.stability[sau] - 8);
  });

  it('refuses credit above the sovereign debt threshold while still allowing cash-funded spending', () => {
    const w = createWorld(20000101);
    const sau = w.index['SAU'];
    w.player = sau;

    // Below threshold: credit available when treasury is short
    w.debtToGdp[sau] = CREDIT_REFUSAL_DEBT_THRESHOLD - 10;
    w.treasury[sau] = 2;
    expect(isCreditRefused(w, sau)).toBe(false);
    expect(canAffordWithCredit(w, sau, 10)).toBe(true);
    const okBorrow = spendTreasuryOrDebt(w, sau, 10, 4);
    expect(okBorrow.creditRefused).toBe(false);
    expect(okBorrow.debtAddedPct).toBeGreaterThan(0);

    // At or above threshold: credit refused when treasury is insufficient
    w.debtToGdp[sau] = CREDIT_REFUSAL_DEBT_THRESHOLD + 5;
    w.treasury[sau] = 2;
    const debtBefore = w.debtToGdp[sau];
    const treasuryBefore = w.treasury[sau];
    expect(isCreditRefused(w, sau)).toBe(true);
    expect(canAffordWithCredit(w, sau, 10)).toBe(false);

    const refused = spendTreasuryOrDebt(w, sau, 10, 4);
    expect(refused.creditRefused).toBe(true);
    expect(refused.paidFromTreasury).toBe(0);
    expect(refused.debtAddedPct).toBe(0);
    expect(w.debtToGdp[sau]).toBe(debtBefore);
    expect(w.treasury[sau]).toBe(treasuryBefore);
    expect(w.lastCommandError?.code).toBe('CREDIT_REFUSED');

    // Cash payment from existing liquid treasury still succeeds even under credit refusal
    expect(canAffordWithCredit(w, sau, 1.5)).toBe(true);
    const cashPaid = spendTreasuryOrDebt(w, sau, 1.5, 4);
    expect(cashPaid.creditRefused).toBe(false);
    expect(cashPaid.paidFromTreasury).toBe(1.5);
    expect(cashPaid.debtAddedPct).toBe(0);

    // Deficit stimulus is cancelled under credit refusal and monthly settlement refuses overdraft
    w.stimulus[sau] = 3.0;
    weeklyEconomyTick(w);
    expect(w.stimulus[sau]).toBe(0);

    w.treasury[sau] = 0.5;
    w.baseSpending[sau] = 40; // force heavy deficit
    settleMonthlyTreasuryTick(w);
    expect(w.treasury[sau]).toBeGreaterThanOrEqual(0);
  });

  it('preserves determinism and 5-year save/load hash equivalence with P2.3 debt mechanics', () => {
    const straight = createWorld(20000230);
    straight.player = straight.index['SAU'];
    runDays(straight, 365);

    const saved = JSON.stringify(exportWorldState(straight));
    const loaded = importWorldState(JSON.parse(saved));

    runDays(straight, 1825);
    runDays(loaded, 1825);

    expect(hashWorld(loaded)).toBe(hashWorld(straight));
  });
});
