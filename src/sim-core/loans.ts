/**
 * Government loans: cash today for more debt. The interest is the one the whole debt pays, so it
 * rises with every loan (sovereignInterestRate), and the market refuses at the credit limit.
 */
import { CREDIT_REFUSAL_DEBT_THRESHOLD, sovereignInterestRate } from './economy';
import { emitEvent, getCause, setCause } from './causality';
import { CAUSE_SLOT, type LoanQuoteView, type WorldState } from './types';

/** Sizes offered, as a share of yearly GDP. The last is the most one loan may bring. */
export const LOAN_GDP_SHARES = [0.02, 0.05, 0.1] as const;
/** Most a government may owe on loans, as a share of yearly GDP. */
export const MAX_LOANS_GDP_SHARE = 0.3;

const r2 = (v: number) => Math.round(v * 100) / 100;
const gdpOf = (w: WorldState, c: number) => Math.max(0.1, w.gdpBillions[c]);

export const loanDebtB = (w: WorldState, c: number): number => w.loans[c] ?? 0;
const debtWith = (w: WorldState, c: number, amountB: number) => w.debtToGdp[c] + (amountB / gdpOf(w, c)) * 100;

export function loanBlockAr(w: WorldState, c: number, amountB: number): string | null {
  const gdp = gdpOf(w, c);
  if (!Number.isFinite(amountB) || amountB < 0.01) return 'مبلغ القرض غير صحيح.';
  const most = r2(gdp * LOAN_GDP_SHARES[2]);
  if (amountB > most + 0.01) return `أكبر قرض واحد لدولتك ${most} مليار $.`;
  if (debtWith(w, c, amountB) >= CREDIT_REFUSAL_DEBT_THRESHOLD) {
    return `الأسواق ترفض: سيصل الدين إلى ${Math.round(debtWith(w, c, amountB))}% من الناتج (الحد ${CREDIT_REFUSAL_DEBT_THRESHOLD}%).`;
  }
  const limit = r2(gdp * MAX_LOANS_GDP_SHARE);
  if (loanDebtB(w, c) + amountB > limit + 0.01) return `بلغت حد القروض (${limit} مليار $). سدّد جزءًا منها أولًا.`;
  return null;
}

export function takeLoan(w: WorldState, c: number, amountB: number): { ok: boolean; reasonAr?: string } {
  const reasonAr = loanBlockAr(w, c, amountB);
  if (reasonAr) return { ok: false, reasonAr };
  const amount = r2(amountB);
  w.debtToGdp[c] = debtWith(w, c, amount);
  w.treasury[c] = r2(w.treasury[c] + amount);
  w.loans[c] = r2(loanDebtB(w, c) + amount);
  setCause(w, c, CAUSE_SLOT.debt, emitEvent(w, 'policy_change', c, -1, [getCause(w, c, CAUSE_SLOT.debt)], amount, 'قرض حكومي'));
  return { ok: true };
}

/** Pays back up to what is owed; more than that is never taken. */
export function repayLoan(w: WorldState, c: number, amountB: number): { ok: boolean; reasonAr?: string } {
  const owed = loanDebtB(w, c);
  if (owed <= 0) return { ok: false, reasonAr: 'لا توجد قروض لتسديدها.' };
  if (!Number.isFinite(amountB) || amountB < 0.01) return { ok: false, reasonAr: 'المبلغ غير صحيح.' };
  const amount = r2(Math.min(amountB, owed));
  if (w.treasury[c] < amount) return { ok: false, reasonAr: `الخزينة لا تكفي (المطلوب ${amount} مليار $).` };
  w.treasury[c] = r2(w.treasury[c] - amount);
  w.debtToGdp[c] = Math.max(0, debtWith(w, c, -amount));
  if (owed - amount < 0.01) delete w.loans[c];
  else w.loans[c] = r2(owed - amount);
  return { ok: true };
}

/** What each loan would cost today. */
export function buildLoanQuotes(w: WorldState, c: number): LoanQuoteView[] {
  return LOAN_GDP_SHARES.map((share) => {
    const amountB = r2(gdpOf(w, c) * share);
    const reasonAr = loanBlockAr(w, c, amountB);
    const newDebt = debtWith(w, c, amountB);
    return {
      amountB,
      interestPct: Math.round(sovereignInterestRate(newDebt, w.inflation[c]) * 10) / 10,
      newDebtPct: Math.round(newDebt * 10) / 10,
      available: reasonAr === null,
      ...(reasonAr ? { reasonAr } : {}),
    };
  });
}
