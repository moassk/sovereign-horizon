import { Factory, Wrench } from 'lucide-react';
import { daysAr, moneyAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import type { CountryDetailView } from '../../sim-core';

const T = PANELS_AR.war;
type View = NonNullable<CountryDetailView['occupiedIndustry']>[number];

/** The factories of an occupied zone: ruined, under repair or working, and what the zone brings. */
export function OccupiedIndustry({ view, treasury, onRepair }: { view: View | undefined; treasury: number; onRepair: () => void }) {
  if (!view) return null;
  const factories = view.civilianFactories + view.militaryFactories;
  const canRepair = factories > 0 && !view.repaired && view.repairDaysLeft === null;
  return (
    <div className="mt-1.5 space-y-1 rounded-md border border-border bg-surface/70 p-1.5 text-[11px]">
      {factories > 0 && (
        <div className="flex items-center gap-1 font-bold text-slate-100">
          <Factory size={12} className={view.repaired ? 'text-emerald-300' : 'text-rose-300'} />
          <Bidi>{(view.repaired ? T.repaired : T.ruined)(view.civilianFactories, view.militaryFactories)}</Bidi>
        </div>
      )}
      {view.repairDaysLeft !== null && !view.reasonAr && <div className="text-sky-200"><Bidi>{T.repairing(daysAr(view.repairDaysLeft))}</Bidi></div>}
      {view.working ? (
        <div className="text-emerald-300"><Bidi>{`${T.working} · ${T.companies(moneyAr(view.companyIncomePerYearB, 2))}`}</Bidi></div>
      ) : (
        view.reasonAr && <div className="text-amber-300"><Bidi>{view.reasonAr}</Bidi></div>
      )}
      <div className="text-slate-300">
        <Bidi>{view.resourcesInDays > 0 ? T.resourcesIn(daysAr(view.resourcesInDays)) : T.resourcesNow}</Bidi>
      </div>
      {canRepair && (
        <button
          type="button"
          disabled={treasury < view.repairCostB}
          title={treasury < view.repairCostB ? PANELS_AR.build.noMoney(moneyAr(view.repairCostB, 2)) : undefined}
          onClick={onRepair}
          className="flex w-full items-center justify-center gap-1 rounded-md border border-gold/60 bg-gold/15 py-1 font-bold text-amber-100 hover:bg-gold/30 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Wrench size={11} />
          <Bidi>{T.repair(moneyAr(view.repairCostB, 2))}</Bidi>
        </button>
      )}
    </div>
  );
}
