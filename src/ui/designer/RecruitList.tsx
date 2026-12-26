import { PackagePlus, Pencil } from 'lucide-react';
import { COUNTRIES, getCountryProfile } from '../../data';
import { DIVISION_DESIGNER_AR, daysAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { DIVISION_ICON_TONE, DivisionIconSvg, getDivisionIconKind } from '../../map/unitSprites';
import { computeDivisionStats, type CountryDetailView } from '../../sim-core';
import { useSimStore } from '../store';
import { fmtNum } from './tooltips';
import { missingForTraining, trainableNow } from './trainingNeeds';

const T = PANELS_AR.designer;

/** Ready templates: train one with a click, or open it in the designer. */
export function RecruitList({
  countryIndex,
  isPlayer,
  detail,
  onEdit,
}: {
  countryIndex: number;
  isPlayer: boolean;
  detail: CountryDetailView | null;
  onEdit?: (templateId: string) => void;
}) {
  const sendCommand = useSimStore((s) => s.sendCommand);
  const level = detail?.industryLevel ?? getCountryProfile(COUNTRIES[countryIndex].countryId).initialIndustryLevel;
  const queueFull = (detail?.divisionTrainingQueue.length ?? 0) >= 8;

  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-bold text-amber-100">{T.recruitTitle}</h3>
      {(detail?.divisionTemplates ?? []).map((t) => {
        const stats = computeDivisionStats(t, detail?.customTankStats ?? null, level);
        const missing = missingForTraining(stats, detail);
        const kind = getDivisionIconKind(t);
        const problem = queueFull ? T.queueFull : missing ? T.missing(missing) : null;
        return (
          <div key={t.id} className="rounded-lg border border-border bg-panel/85 p-2 text-[11px]">
            <div className="flex items-center gap-2">
              <span className={DIVISION_ICON_TONE[kind]}>
                <DivisionIconSvg kind={kind} className="h-5 w-8" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-100">{t.nameAr}</span>
                <span className="block text-slate-400">
                  <Bidi>{`${fmtNum(stats.manpowerCost)} ${T.men} · ${daysAr(stats.trainingDays)} · ${T.canTrain(trainableNow(stats, detail))}`}</Bidi>
                </span>
              </span>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(t.id)}
                  className="flex h-7 items-center gap-1 rounded-md border border-border bg-surface px-2 font-bold text-slate-200 hover:border-gold/60"
                >
                  <Pencil size={11} />
                  {T.edit}
                </button>
              )}
              {isPlayer && (
                <button
                  type="button"
                  disabled={problem !== null}
                  title={problem ?? undefined}
                  onClick={() =>
                    sendCommand(
                      { type: 'queueDivisionTraining', country: countryIndex, templateId: t.id },
                      DIVISION_DESIGNER_AR.trainingStarted(t.nameAr),
                    )
                  }
                  className="flex h-7 items-center gap-1 rounded-md border border-emerald-500/60 bg-emerald-500/20 px-2 font-bold text-emerald-100 hover:bg-emerald-500/35 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <PackagePlus size={12} />
                  {T.train}
                </button>
              )}
            </div>
            {isPlayer && problem && <p className="mt-1 text-rose-300"><Bidi>{problem}</Bidi></p>}
          </div>
        );
      })}
    </section>
  );
}
