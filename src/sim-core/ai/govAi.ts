/** The AI's government decisions and loans: the need of the month first, by simple rules. */
import { computeCashflow } from '../economy';
import { enactGovDecision, govBlockAr, govDecisionsOf } from '../govDecisions';
import { LOAN_GDP_SHARES, loanDebtB, MAX_LOANS_GDP_SHARE, repayLoan, takeLoan } from '../loans';
import type { WorldState } from '../types';
import { threat } from './assess';

/** Political power it always keeps for diplomacy. */
const PP_RESERVE = 30;
/** It borrows only below this debt, and pays back once it has this many months of spending in cash. */
const BORROW_MAX_DEBT = 100;
const MONTHS_TO_REPAY = 6;

/** What it wants, most urgent first. */
function wishes(w: WorldState, c: number, atWar: boolean): string[] {
  const list: string[] = [];
  if (w.stability[c] < 45) list.push('national_dialogue', 'general_pardon', 'family_support', 'saudi_jobs');
  if (atWar && w.warWeariness[c] > 25) list.push('media_campaign', 'veterans_care');
  if (w.inflation[c] > 8) list.push('raise_rates', 'price_subsidies');
  if (w.debtToGdp[c] > 90 && w.stability[c] > 45) list.push('austerity', 'tax_collection');
  if (atWar) list.push('reserve_call', 'arms_shifts', 'air_defense_alert');
  else if (threat(w, c) > 0.75) list.push('big_exercises', 'arms_shifts');
  if (w.corruption[c] > 45) list.push('anti_corruption');
  if (!atWar && w.stability[c] > 50) list.push('small_business', 'desalination', 'investment_forum', 'goodwill_tour', 'gulf_summit');
  return list;
}

function aiLoans(w: WorldState, c: number, atWar: boolean): void {
  const flow = computeCashflow(w, c);
  const monthly = Math.max(0.01, flow.expenses);
  if (loanDebtB(w, c) > 0 && w.treasury[c] > monthly * MONTHS_TO_REPAY) {
    repayLoan(w, c, w.treasury[c] - monthly * MONTHS_TO_REPAY);
    return;
  }
  // A war or an empty treasury is a reason to borrow; a bad month alone is not.
  const reserve = monthly * (atWar ? 1 : 0.25);
  if (w.debtToGdp[c] >= BORROW_MAX_DEBT || w.treasury[c] >= reserve) return;
  const gdp = w.gdpBillions[c];
  takeLoan(w, c, Math.min(gdp * LOAN_GDP_SHARES[2], gdp * MAX_LOANS_GDP_SHARE - loanDebtB(w, c), Math.max(gdp * LOAN_GDP_SHARES[0], reserve - w.treasury[c])));
}

/** Once a month: every nation covers its overdraft, the major and regional powers also decide. */
export function aiGovernment(w: WorldState, c: number, atWar: boolean): void {
  aiLoans(w, c, atWar);
  if (w.aiTier[c] > 2) return;
  if (w.govDecisions.some((g) => g.country === c)) return;
  const open = govDecisionsOf(w, c);
  for (const id of wishes(w, c, atWar)) {
    const d = open.find((x) => x.id === id);
    if (!d || w.politicalPower[c] < d.cost + PP_RESERVE || govBlockAr(w, c, d) !== null) continue;
    enactGovDecision(w, c, id);
    return;
  }
}
