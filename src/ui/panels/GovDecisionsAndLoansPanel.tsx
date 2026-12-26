import { useState } from 'react';
import { Coins, Crown, Scale } from 'lucide-react';
import { daysAr, moneyAr, ppAr, U7_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import type { GovDecisionView } from '../../sim-core';
import { useSimStore } from '../store';

const CATEGORY_ORDER: GovDecisionView['category'][] = ['internal', 'economy', 'army', 'diplomacy', 'gcc'];

/**
 * Government Decisions (grouped by category) + Sovereign Loans card.
 * Hosted inside the "القرارات السياسية" side panel alongside fiscal policies.
 */
export function GovDecisionsAndLoansPanel() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const detail = useSimStore((s) => s.playerDetail);
  const sendCommand = useSimStore((s) => s.sendCommand);

  const decisions = detail?.govDecisions ?? [];
  const quotes = detail?.loanQuotes ?? [];
  const loanDebtB = detail?.loanDebtB ?? 0;
  const [activeCat, setActiveCat] = useState<'all' | GovDecisionView['category']>('all');

  const availableCats = CATEGORY_ORDER.filter((cat) => decisions.some((d) => d.category === cat));
  const grouped = CATEGORY_ORDER.filter((cat) => activeCat === 'all' || activeCat === cat)
    .map((cat) => ({
      cat,
      label: U7_AR.govCategories[cat],
      items: decisions.filter((d) => d.category === cat),
    }))
    .filter((g) => g.items.length > 0);

  return (
    <div className="space-y-3" dir="rtl">
      {/* Government Decisions (cost political power) */}
      <section className="space-y-2 rounded-xl border border-gold/40 bg-panel/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
            <Scale size={14} className="text-gold" />
            <span>{U7_AR.govTitle}</span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">{decisions.length}</span>
        </div>

        {grouped.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-surface/60 px-2.5 py-3 text-center text-[11px] text-slate-400">
            {U7_AR.govComingSoon}
          </div>
        ) : (
          <div className="space-y-2.5">
            {availableCats.length > 1 && (
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setActiveCat('all')}
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-bold transition ${
                    activeCat === 'all'
                      ? 'border-gold/70 bg-gold/20 text-amber-100'
                      : 'border-border bg-surface text-slate-300 hover:border-gold/50'
                  }`}
                >
                  الكل ({decisions.length})
                </button>
                {availableCats.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCat(cat)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-bold transition ${
                      activeCat === cat
                        ? 'border-gold/70 bg-gold/20 text-amber-100'
                        : 'border-border bg-surface text-slate-300 hover:border-gold/50'
                    }`}
                  >
                    {U7_AR.govCategories[cat]}
                  </button>
                ))}
              </div>
            )}
            <div className="max-h-80 space-y-2.5 overflow-y-auto pl-0.5">
            {grouped.map((g) => (
              <div key={g.cat} className="space-y-1.5">
                <div className="text-[11px] font-bold text-sky-300">{g.label}</div>
                {g.items.map((d) => (
                  <div
                    key={d.id}
                    className="rounded-lg border border-border bg-surface/85 p-2 text-[11px]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100">{d.nameAr}</div>
                        <div className="mt-0.5 text-emerald-300"><Bidi>{d.effectsAr}</Bidi></div>
                        <div className="mt-0.5 text-slate-400">
                          <Bidi>
                            {daysAr(d.days)} · {U7_AR.cooldown(d.cooldownDays)}
                          </Bidi>
                        </div>
                        {!d.available && d.reasonAr && (
                          <div className="mt-0.5 font-semibold text-rose-300"><Bidi>{d.reasonAr}</Bidi></div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!d.available}
                        onClick={() =>
                          sendCommand(
                            { type: 'enactGovDecision', country: playerCountry, decisionId: d.id },
                            `بدأ تنفيذ: ${d.nameAr}`,
                          )
                        }
                        className="flex shrink-0 flex-col items-center rounded-lg border border-violet-500/45 bg-violet-500/15 px-2.5 py-1 text-[11px] font-bold text-violet-200 transition hover:bg-violet-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <span>{U7_AR.enact}</span>
                        <span className="flex items-center gap-0.5 font-mono text-[11px]">
                          <Crown size={10} />
                          {ppAr(d.cost)}
                        </span>
                      </button>
                    </div>
                    {d.baseCost !== undefined && d.baseCostInDays !== undefined && d.cost > d.baseCost && (
                      <p className="mt-1 text-left text-[11px] text-amber-300">
                        <Bidi>{PANELS_AR.pp.repeated(d.baseCost, d.baseCostInDays)}</Bidi>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ))}
            </div>
          </div>
        )}
      </section>

      {/* Sovereign Loans Card */}
      <section className="space-y-2 rounded-xl border border-emerald-500/35 bg-panel/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-200">
            <Coins size={14} className="text-emerald-400" />
            <span>{U7_AR.loansTitle}</span>
          </div>
          <span className="font-mono text-[11px] font-bold text-amber-200">
            <Bidi>
              {U7_AR.currentLoanDebt}: {moneyAr(loanDebtB, 1)}
            </Bidi>
          </span>
        </div>

        {quotes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-surface/60 px-2.5 py-2.5 text-center text-[11px] text-slate-400">
            {U7_AR.loansComingSoon}
          </div>
        ) : (
          <div className="space-y-1.5">
            {quotes.map((q, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface/85 px-2.5 py-1.5 text-[11px]"
              >
                <div>
                  <div className="font-mono font-bold text-slate-100"><Bidi>{moneyAr(q.amountB, 1)}</Bidi></div>
                  <div className="text-slate-400">
                    <Bidi>
                      {U7_AR.interestRate}: {q.interestPct.toFixed(1)}% · {U7_AR.newDebtRatio}: {q.newDebtPct.toFixed(0)}%
                    </Bidi>
                  </div>
                  {!q.available && q.reasonAr && (
                    <div className="text-rose-300"><Bidi>{q.reasonAr}</Bidi></div>
                  )}
                </div>
                <button
                  type="button"
                  disabled={!q.available}
                  onClick={() =>
                    sendCommand(
                      { type: 'takeLoan', country: playerCountry, amountB: q.amountB },
                      `تم أخذ قرض بقيمة ${moneyAr(q.amountB, 1)}`,
                    )
                  }
                  className="shrink-0 rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {U7_AR.takeLoan}
                </button>
              </div>
            ))}
          </div>
        )}

        {loanDebtB > 0 && (
          <button
            type="button"
            onClick={() =>
              sendCommand(
                {
                  type: 'repayLoan',
                  country: playerCountry,
                  amountB: Math.min(loanDebtB, Math.max(1, Math.round(loanDebtB * 0.25 * 10) / 10)),
                },
                'تم سداد دفعة من القروض',
              )
            }
            className="w-full rounded-lg border border-sky-500/45 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/30"
          >
            {U7_AR.repayLoan}
          </button>
        )}
      </section>
    </div>
  );
}
