import { AlertTriangle, Factory, Wrench } from 'lucide-react';
import { TankSvg } from '../../assets/units/TankSvg';
import { countryIdNameAr, daysAr, PLAIN_LABEL_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import {
  INDUSTRY_LEVEL_LABELS_AR,
  type ArmsLeverageReport,
  type IndustryUpgradeQuote,
} from '../../sim-core';
import type { DefenseIndustryLevel, TankDesignConfig } from '../../data';

interface DefenseIndustrySectionProps {
  isPlayer: boolean;
  industryLevel: DefenseIndustryLevel;
  activeTank: TankDesignConfig;
  hasCustomTank: boolean;
  leverage?: ArmsLeverageReport;
  quote?: IndustryUpgradeQuote;
  onOpenTankCustomizer: () => void;
  onUpgradeIndustry: () => void;
}

/** Defense Industry (L0–L3), national tank showcase, arms leverage warning, and upgrade trigger. */
export function DefenseIndustrySection({
  isPlayer,
  industryLevel,
  activeTank,
  hasCustomTank,
  leverage,
  quote,
  onOpenTankCustomizer,
  onUpgradeIndustry,
}: DefenseIndustrySectionProps) {
  return (
    <section className="space-y-2 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
          <Factory size={14} className="text-amber-400" />
          <span>الصناعة الدفاعية والترسانة</span>
        </div>
        <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300">
          {INDUSTRY_LEVEL_LABELS_AR[industryLevel]}
        </span>
      </div>

      <div className="rounded-lg border border-border bg-surface p-2 text-center">
        <TankSvg config={activeTank} className="mx-auto h-24 w-full max-w-[250px]" />
        <div className="mt-0.5 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-200">
          <span>{activeTank.nameAr}</span>
          {hasCustomTank && (
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] text-emerald-300">
              تصميم وطني
            </span>
          )}
        </div>
      </div>

      {leverage?.isVulnerable && (
        <div
          className={`flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] ${
            leverage.sparePartsCutoffActive
              ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
              : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
          }`}
        >
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          <span>
            <Bidi>
              اعتماد تسليحي مرتفع على <strong>{countryIdNameAr(leverage.dominantSupplierId)}</strong> (
              {Math.round(leverage.dominantShare * 100)}%)
              {leverage.sparePartsCutoffActive
                ? ' — قطع الغيار متوقفة (-25% اعتمادية قتالية)!'
                : ' — طوّر الصناعة لـ المستوى 2 لتقليل النفوذ الأجنبي.'}
            </Bidi>
          </span>
        </div>
      )}

      {isPlayer && (
        <div className="flex flex-col gap-1.5 pt-1">
          <button
            type="button"
            onClick={onOpenTankCustomizer}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/25"
          >
            <Wrench size={14} />
            <span>
              {industryLevel >= 2
                ? 'فتح مُصمّم الدبابة الوطنية'
                : 'معاينة مُصمّم الدبابة الوطنية (يُفتح عند المستوى 2)'}
            </span>
          </button>

          {quote && quote.nextLevel !== null && (
            <button
              type="button"
              disabled={!quote.canUpgrade}
              onClick={onUpgradeIndustry}
              className="flex w-full items-center justify-between rounded-lg border border-sky-500/40 bg-sky-500/12 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/22 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span className="flex items-center gap-1.5">
                <Factory size={13} />
                {quote.inProgress
                  ? `جاري الترقية إلى ${PLAIN_LABEL_AR.level(quote.nextLevel)}...`
                  : `ترقية الصناعة إلى ${PLAIN_LABEL_AR.level(quote.nextLevel)}`}
              </span>
              <span className="font-mono text-[11px] text-sky-300">
                <Bidi>
                  {quote.inProgress
                    ? `بقي ${daysAr(quote.daysLeft)}`
                    : `+${quote.debtCostPct}% دين · ${daysAr(quote.durationDays)}`}
                </Bidi>
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
