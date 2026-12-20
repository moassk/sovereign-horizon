import { AlertTriangle, CheckCircle2, Globe2, Newspaper, PauseCircle, ShieldAlert, TrendingDown } from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatSimDateAr, UI_AR } from '../i18n/ar';
import type { NewspaperCategory } from '../sim-core';
import { useSimStore } from './store';

const CATEGORY_META: Record<NewspaperCategory, { badgeAr: string; tone: string }> = {
  dilemma: { badgeAr: 'قرار استراتيجي عاجل', tone: 'border-amber-400/50 bg-amber-500/15 text-amber-200' },
  economy: { badgeAr: 'الاقتصاد العالمي', tone: 'border-rose-400/50 bg-rose-500/15 text-rose-200' },
  war: { badgeAr: 'تطورات عسكرية', tone: 'border-red-500/50 bg-red-500/15 text-red-200' },
  unsc: { badgeAr: 'مجلس الأمن الدولي', tone: 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200' },
  industry: { badgeAr: 'اختراق صناعي وتقني', tone: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200' },
  geopolitics: { badgeAr: 'تحوّل موازين القوى', tone: 'border-sky-400/50 bg-sky-500/15 text-sky-200' },
  deterrence: { badgeAr: 'إنذار الردع الاستراتيجي', tone: 'border-rose-500/60 bg-rose-500/20 text-rose-200' },
  crisis: { badgeAr: 'فصل أزمة تاريخي', tone: 'border-amber-400/60 bg-amber-500/20 text-amber-200' },
};

export function NewspaperModal() {
  const activeNewspaper = useSimStore((s) => s.activeNewspaper);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const autoPauseNewspaper = useSimStore((s) => s.autoPauseNewspaper);
  const setAutoPauseNewspaper = useSimStore((s) => s.setAutoPauseNewspaper);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  if (!activeNewspaper) return null;

  const meta = CATEGORY_META[activeNewspaper.category];
  const actorName =
    activeNewspaper.countryIndex >= 0 && activeNewspaper.countryIndex < COUNTRIES.length
      ? COUNTRIES[activeNewspaper.countryIndex].nameAr
      : 'النظام العالمي';

  const handleChoose = (choiceId: string, labelAr: string) => {
    sendCommand({
      type: 'resolveNewspaperChoice',
      country: playerCountry,
      eventId: activeNewspaper.id,
      choiceId,
    });
    showToast(`تم اعتماد القرار: ${labelAr}`);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={UI_AR.worldNewspaper}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-amber-400/45 bg-[#0b1120] shadow-2xl">
        {/* Masthead */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-gradient-to-l from-amber-500/15 via-slate-900 to-slate-900 px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Newspaper size={19} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight text-amber-200">
                  {UI_AR.worldNewspaper}
                </h2>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.tone}`}>
                  {meta.badgeAr}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                العدد #{activeNewspaper.id} · {formatSimDateAr(activeNewspaper.day)} · محور الخبر: {actorName}
              </div>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:border-amber-400/40">
            <input
              type="checkbox"
              checked={autoPauseNewspaper}
              onChange={(e) => setAutoPauseNewspaper(e.target.checked)}
              className="accent-amber-400"
            />
            <PauseCircle size={13} className="text-amber-300" />
            <span>إيقاف تلقائي</span>
          </label>
        </div>

        {/* Editorial Body */}
        <div className="px-5 py-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-4">
            <div className="flex items-start gap-2.5">
              {activeNewspaper.category === 'war' || activeNewspaper.category === 'deterrence' ? (
                <ShieldAlert size={20} className="mt-0.5 shrink-0 text-rose-400" />
              ) : activeNewspaper.category === 'economy' ? (
                <TrendingDown size={20} className="mt-0.5 shrink-0 text-rose-400" />
              ) : activeNewspaper.category === 'dilemma' || activeNewspaper.category === 'crisis' ? (
                <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-400" />
              ) : (
                <Globe2 size={20} className="mt-0.5 shrink-0 text-sky-400" />
              )}
              <div>
                <h3 className="text-lg font-extrabold leading-snug text-slate-50">
                  {activeNewspaper.headlineAr}
                </h3>
                <p className="mt-1 text-xs font-semibold text-amber-300/90">
                  {activeNewspaper.subheadlineAr}
                </p>
              </div>
            </div>
            <p className="mt-3 border-t border-slate-800 pt-3 text-xs leading-relaxed text-slate-300">
              {activeNewspaper.bodyAr}
            </p>
          </div>

          {/* Strategic Choices */}
          <div className="mt-4 space-y-2">
            <div className="text-xs font-bold text-slate-300">
              {activeNewspaper.choices.length > 1 ? 'اختر استجابتك الاستراتيجية:' : 'الإجراء:'}
            </div>
            {activeNewspaper.choices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChoose(choice.id, choice.labelAr)}
                className="group w-full rounded-xl border border-slate-700/80 bg-slate-900/85 p-3 text-right transition hover:border-amber-400/60 hover:bg-slate-800/90"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100 group-hover:text-amber-200">
                    <CheckCircle2 size={14} className="shrink-0 text-amber-400" />
                    {choice.labelAr}
                  </span>
                  <span className="rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                    {choice.effectsSummaryAr}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">{choice.descAr}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
