import { Siren } from 'lucide-react';
import { countryNameAr, CRISES_AR, daysAr } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { MAX_CRISES } from '../sim-core';
import { useSimStore } from './store';

/** The crises near the player: what each does, how long it lasts and what was decided. */
export function CrisisList() {
  const crises = useSimStore((s) => s.crises);
  const running = crises.filter((x) => x.running).length;
  return (
    <section className="space-y-1.5 border-t border-slate-800 pt-3">
      <div className="flex items-center justify-between text-xs font-bold text-amber-200">
        <span className="flex items-center gap-1.5">
          <Siren size={13} className="text-amber-400" />
          <span>{CRISES_AR.title}</span>
        </span>
        <span className="text-[11px] text-slate-400"><Bidi>{CRISES_AR.count(running, MAX_CRISES)}</Bidi></span>
      </div>
      {crises.length === 0 && <p className="text-[11px] text-slate-500">{CRISES_AR.none}</p>}
      {crises.map((x) => (
        <div
          key={x.id}
          className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
            x.running ? 'border-amber-400/60 bg-amber-500/15' : 'border-slate-800 bg-slate-900/65'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold leading-snug text-slate-100">
              {x.titleAr} · {countryNameAr(x.countryIndex)}
            </span>
            <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-slate-300">
              <Bidi>{x.running ? daysAr(x.daysLeft) : CRISES_AR.over}</Bidi>
            </span>
          </div>
          {x.running && <div className="mt-0.5 text-slate-300">{x.effectAr}</div>}
          {x.answerAr && <div className="mt-0.5 text-emerald-300/90">{CRISES_AR.answer(x.answerAr)}</div>}
        </div>
      ))}
    </section>
  );
}
