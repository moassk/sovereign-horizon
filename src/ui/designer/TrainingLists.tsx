import { Trash2 } from 'lucide-react';
import { TREE_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import type { CountryDetailView } from '../../sim-core';
import { disbandAction, type PendingAction } from '../confirmActions';
import { useSimStore } from '../store';

interface ListProps {
  countryIndex: number;
  isPlayer: boolean;
  detail: CountryDetailView | null;
}

/** Divisions in training, with their days and a cancel button. */
export function TrainingQueue({ countryIndex, isPlayer, detail }: ListProps) {
  const sendCommand = useSimStore((s) => s.sendCommand);
  const trainingQueue = detail?.divisionTrainingQueue ?? [];
  return (
    <section className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
      <div className="flex items-center justify-between text-xs font-bold text-slate-200">
        <span>طابور التدريب</span>
        <span className="font-mono text-[11px] text-sky-300">{trainingQueue.length} من 8</span>
      </div>

      {trainingQueue.length === 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-center text-[11px] text-slate-500">
          لا توجد فرق قيد التدريب حالياً
        </div>
      ) : (
        <div className="space-y-1.5">
          {trainingQueue.map((order) => {
            const pct = Math.min(100, Math.round((order.daysDone / Math.max(1, order.totalDays)) * 100));
            return (
              <div
                key={order.id}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-bold text-slate-200">{order.nameAr}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="font-mono text-sky-300"><Bidi>
                      {TREE_AR.progress(order.daysDone, order.totalDays)} ({pct}%)
                    </Bidi></span>
                    {isPlayer && (
                      <button
                        type="button"
                        onClick={() => {
                          sendCommand(
                            {
                              type: 'cancelDivisionTraining',
                              country: countryIndex,
                              orderId: order.id,
                            },
                            'تم إلغاء تدريب الفرقة واسترداد 80% من المعدات',
                          );
                        }}
                        className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Every division in the field, with a button to disband it. */
export function FieldDivisions({
  countryIndex,
  isPlayer,
  detail,
  onAction,
}: ListProps & { onAction: (action: PendingAction) => void }) {
  const divisions = detail?.divisions ?? [];
  return (
    <section className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
      <div className="flex items-center justify-between text-xs font-bold text-slate-200">
        <span>الفرق النشطة في الميدان</span>
        <span className="font-mono text-[11px] text-emerald-300">{divisions.length}</span>
      </div>
      <div className="max-h-60 space-y-1 overflow-y-auto pl-0.5">
        {divisions.map((div) => (
          <div
            key={div.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/65 px-2.5 py-1.5 text-[11px]"
          >
            <div className="min-w-0">
              <div className="truncate font-bold text-slate-200">{div.nameAr}</div>
              <div className="text-[11px] text-slate-400"><Bidi>
                هجوم {div.stats.softAttack} · دفاع {div.stats.defense} · إمداد {Math.round(div.supplyStatus)}%
              </Bidi></div>
            </div>
            {isPlayer && (
              <button
                type="button"
                onClick={() => onAction(disbandAction(countryIndex, div.id, div.nameAr))}
                className="rounded border border-rose-500/35 bg-rose-500/12 p-1 text-rose-300 hover:bg-rose-500/25"
                title="تسريح الفرقة"
              >
                <Trash2 size={11} />
              </button>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
