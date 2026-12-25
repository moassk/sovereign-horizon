import { AlertTriangle } from 'lucide-react';
import { moneyAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import type { ForceUpkeep, MoneyTroubleView } from '../../sim-core';

/**
 * E8 Treasury tooltip extension: displays monthly force upkeep breakdown
 * (divisions, ships, aircraft, extra) and active bankruptcy / money trouble steps.
 */
export function TreasuryExtras({
  forceUpkeep,
  moneyTrouble,
}: {
  forceUpkeep?: ForceUpkeep;
  moneyTrouble?: MoneyTroubleView;
}) {
  const hasUpkeep = forceUpkeep && forceUpkeep.totalB > 0;
  const hasTrouble = moneyTrouble && moneyTrouble.level > 0;
  if (!hasUpkeep && !hasTrouble) return null;

  return (
    <>
      {hasUpkeep && (
        <div className="mt-1 space-y-0.5 border-t border-border/60 pt-1 text-[11px]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400">صيانة القوات/شهر</span>
            <span className="font-mono font-bold text-amber-200">
              <Bidi>{moneyAr(forceUpkeep.totalB, 2)}</Bidi>
            </span>
          </div>
          <div className="text-slate-400">
            <Bidi>
              فرق {moneyAr(forceUpkeep.divisionsB, 2)} · سفن {moneyAr(forceUpkeep.shipsB, 2)} · طيران{' '}
              {moneyAr(forceUpkeep.aircraftB, 2)}
            </Bidi>
          </div>
          {forceUpkeep.extraB > 0 && (
            <div className="text-rose-300">
              <Bidi>فوق الميزانية العسكرية: -{moneyAr(forceUpkeep.extraB, 2)}</Bidi>
            </div>
          )}
        </div>
      )}
      {hasTrouble && (
        <div className="mt-1.5 rounded-lg border border-rose-500/55 bg-rose-950/45 p-1.5 text-[11px]">
          <div className="flex items-center gap-1 font-bold text-rose-200">
            <AlertTriangle size={11} className="shrink-0" />
            <span>{moneyTrouble.titleAr ?? 'ضائقة مالية'}</span>
          </div>
          {moneyTrouble.effectAr && (
            <div className="mt-0.5 text-rose-200/90">
              <Bidi>{moneyTrouble.effectAr}</Bidi>
            </div>
          )}
          {moneyTrouble.helpAr && (
            <div className="mt-0.5 text-amber-200/90">
              <Bidi>{moneyTrouble.helpAr}</Bidi>
            </div>
          )}
        </div>
      )}
    </>
  );
}
