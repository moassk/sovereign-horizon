import { Link2, Lock, Unlock } from 'lucide-react';
import { countryNameAr, U6_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { useSimStore } from '../store';

/**
 * Subject State panel (U6 item 6):
 * - When the inspected nation is a subject: shows overlord, terms, autonomy bar,
 *   monthly factors, and the 3 freedom paths with lock reasons.
 * - When the inspected nation is an overlord: lists its subjects with a Release button.
 */
export function SubjectStateSection({ countryIndex }: { countryIndex: number }) {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const subjectStates = useSimStore((s) => s.subjectStates);
  const sendCommand = useSimStore((s) => s.sendCommand);

  const asSubject = subjectStates.find((s) => s.subjectIndex === countryIndex) ?? null;
  const subjectsOfThis = subjectStates.filter((s) => s.overlordIndex === countryIndex);

  if (!asSubject && subjectsOfThis.length === 0) return null;

  const isPlayer = countryIndex === playerCountry;
  const S = U6_AR.subject;

  return (
    <section className="space-y-2.5 border-t border-slate-800 pt-3" dir="rtl">
      {asSubject && (
        <div className="space-y-2 rounded-xl border border-amber-500/45 bg-amber-950/20 p-2.5 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
              <Link2 size={14} className="text-amber-400" />
              <span>{S.title}</span>
            </span>
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-200">
              {S.overlord}: {countryNameAr(asSubject.overlordIndex)}
            </span>
          </div>

          {/* Autonomy Bar */}
          <div>
            <div className="flex justify-between font-bold text-slate-200">
              <span>{S.autonomy}</span>
              <span className="font-mono tabular-nums text-sky-300">
                <Bidi>{Math.round(asSubject.autonomy)}%</Bidi>
              </span>
            </div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full bg-gradient-to-l from-emerald-400 to-sky-400 transition-all"
                style={{ width: `${Math.max(0, Math.min(100, asSubject.autonomy))}%` }}
              />
            </div>
          </div>

          {/* Terms */}
          <div className="rounded-lg border border-border bg-surface/80 p-2">
            <div className="font-bold text-slate-300">{S.terms}</div>
            {asSubject.terms.textAr.length === 0 ? (
              <div className="mt-0.5 text-slate-500">{S.noTerms}</div>
            ) : (
              <ul className="mt-1 space-y-0.5 text-slate-200">
                {asSubject.terms.textAr.map((t, idx) => (
                  <li key={idx}>• <Bidi>{t}</Bidi></li>
                ))}
              </ul>
            )}
          </div>

          {/* Autonomy Factors */}
          {asSubject.factors.length > 0 && (
            <div className="rounded-lg border border-border bg-surface/80 p-2">
              <div className="mb-1 font-bold text-slate-300">{S.factors}</div>
              <div className="space-y-0.5">
                {asSubject.factors.map((f, idx) => (
                  <div key={idx} className="flex items-center justify-between">
                    <span className="text-slate-400">{f.labelAr}</span>
                    <strong className={`font-mono tabular-nums ${f.perMonth >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      <Bidi>{f.perMonth >= 0 ? `+${f.perMonth.toFixed(1)}` : f.perMonth.toFixed(1)}</Bidi>
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Three Ways to Freedom */}
          <div className="space-y-1">
            <div className="font-bold text-slate-200">{S.freedomPaths}</div>
            {asSubject.freedomPaths.map((fp) => {
              const canAct = isPlayer && fp.available && fp.id !== 'overlordFall';
              return (
                <div
                  key={fp.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface/80 px-2 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 font-bold text-slate-100">
                      {fp.available ? <Unlock size={11} className="text-emerald-400" /> : <Lock size={11} className="text-slate-500" />}
                      <span>{S.pathLabels[fp.id]}</span>
                    </div>
                    {fp.reasonAr && <div className="text-[11px] text-slate-400"><Bidi>{fp.reasonAr}</Bidi></div>}
                  </div>
                  {isPlayer && fp.id !== 'overlordFall' && (
                    <button
                      type="button"
                      disabled={!canAct}
                      onClick={() =>
                        sendCommand({
                          type: fp.id === 'peaceful' ? 'requestAutonomy' : 'declareIndependence',
                          country: playerCountry,
                        })
                      }
                      className="shrink-0 rounded border border-gold/50 bg-gold/15 px-2 py-1 text-[11px] font-bold text-amber-100 hover:bg-gold/30 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {S.pathLabels[fp.id]}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {!isPlayer && asSubject.overlordIndex !== playerCountry && (
            <button
              type="button"
              onClick={() =>
                sendCommand({
                  type: 'supportIndependence',
                  country: playerCountry,
                  subject: asSubject.subjectIndex,
                })
              }
              className="w-full rounded-lg border border-sky-500/50 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/25"
            >
              {S.supportFreedom}
            </button>
          )}
        </div>
      )}

      {subjectsOfThis.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-border bg-panel/80 p-2.5 text-[11px]">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
            <Link2 size={14} className="text-gold" />
            <span>{S.overlordTitle} ({subjectsOfThis.length})</span>
          </div>
          {subjectsOfThis.map((sub) => (
            <div
              key={sub.subjectIndex}
              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface/80 px-2 py-1.5"
            >
              <div>
                <div className="font-bold text-slate-100">{countryNameAr(sub.subjectIndex)}</div>
                <div className="text-[11px] text-slate-400">
                  <Bidi>{S.autonomy}: {Math.round(sub.autonomy)}%</Bidi>
                </div>
              </div>
              {isPlayer && (
                <button
                  type="button"
                  onClick={() =>
                    sendCommand({
                      type: 'releaseSubject',
                      country: playerCountry,
                      subject: sub.subjectIndex,
                    })
                  }
                  className="rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  {S.release}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
