import { useState } from 'react';
import { CheckCircle2, Clock, FlaskConical, GraduationCap, Lock, Search, X } from 'lucide-react';
import { daysAr, HUD_AR, moneyAr, RESEARCH_UI_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import type { CountryDetailView, ResearchCategory } from '../../sim-core';
import { useSimStore } from '../store';

type ResearchViewData = NonNullable<CountryDetailView['research']>;

const CATEGORIES: ResearchCategory[] = ['artillery', 'tanks', 'air', 'helicopters', 'navy', 'industry'];

const TIMING_TONE = {
  early: 'border-amber-500/45 bg-amber-500/12 text-amber-200',
  onTime: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-200',
  late: 'border-sky-500/45 bg-sky-500/12 text-sky-200',
};

export function ResearchPanelContent({
  research,
  onStart,
  onCancel,
  onSetScholarships,
}: {
  research: ResearchViewData;
  onStart: (itemId: string, nameAr: string) => void;
  onCancel: (itemId: string, nameAr: string) => void;
  onSetScholarships: (level: 0 | 1 | 2) => void;
}) {
  const [activeCat, setActiveCat] = useState<ResearchCategory>('artillery');
  const [search, setSearch] = useState('');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const visibleItems = research.items.filter((item) => {
    if (q) {
      return (
        item.nameAr.toLowerCase().includes(q) ||
        item.lineAr.toLowerCase().includes(q) ||
        item.effectAr.toLowerCase().includes(q)
      );
    }
    return item.category === activeCat;
  });

  const lines = Array.from(new Set(visibleItems.map((i) => i.lineAr)));
  const sch = research.scholarships;

  return (
    <div className="space-y-3 text-xs" dir="rtl">
      {/* Points, Slots, Sources & Next Slot */}
      <section className="space-y-2 rounded-xl border border-cyan-500/40 bg-panel/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-extrabold text-cyan-200">
            <FlaskConical size={14} />
            <span>
              <Bidi>{RESEARCH_UI_AR.slots(research.slotsUsed, research.slots)}</Bidi>
            </span>
          </div>
          <span className="rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-200">
            <Bidi>{RESEARCH_UI_AR.pointsPerMonth(research.pointsPerMonth)}</Bidi>
          </span>
        </div>

        {research.sources.length > 0 && (
          <div className="space-y-0.5 rounded-lg border border-border/70 bg-surface/75 p-2 text-[11px]">
            {research.sources.map((src, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <span className="text-slate-300">{src.labelAr}</span>
                <span className={`font-mono font-bold ${src.points >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  <Bidi>{src.points >= 0 ? `+${src.points.toFixed(1)}` : src.points.toFixed(1)}</Bidi>
                </span>
              </div>
            ))}
          </div>
        )}

        {research.nextSlotAr && (
          <div className="text-[11px] text-amber-200/90">
            <Bidi>{research.nextSlotAr}</Bidi>
          </div>
        )}
      </section>

      {/* Scholarships (setScholarships) */}
      {sch && (
        <section className="space-y-1.5 rounded-xl border border-violet-500/35 bg-panel/80 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-violet-200">
              <GraduationCap size={14} />
              <span>{RESEARCH_UI_AR.scholarshipsTitle}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-300">
              <Bidi>
                {RESEARCH_UI_AR.abroadCount(sch.abroad)} · {moneyAr(sch.yearlyCostB, 2)}/سنة
              </Bidi>
            </span>
          </div>
          <p className="text-[11px] leading-snug text-slate-400">
            <Bidi>{sch.textAr}</Bidi>
          </p>
          <div className="grid grid-cols-3 gap-1">
            {([0, 1, 2] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onSetScholarships(lvl)}
                className={`rounded-lg border py-1 text-[11px] font-bold transition ${
                  sch.level === lvl
                    ? 'border-violet-400 bg-violet-500/25 text-violet-100'
                    : 'border-border bg-surface text-slate-300 hover:border-violet-400/50'
                }`}
              >
                {RESEARCH_UI_AR.scholarshipsLevel(lvl)}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Search & Category Tabs */}
      <div className="space-y-2">
        <div className="relative">
          <Search size={12} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={RESEARCH_UI_AR.searchPlaceholder}
            className="w-full rounded-lg border border-border bg-surface py-1.5 pr-7 pl-2 text-[11px] text-slate-100 outline-none focus:border-cyan-400"
          />
        </div>

        <div className="grid grid-cols-3 gap-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setSearch('');
                setActiveCat(cat);
              }}
              className={`rounded-lg border px-1.5 py-1 text-[11px] font-bold transition ${
                !q && activeCat === cat
                  ? 'border-gold/75 bg-gold/20 text-amber-100'
                  : 'border-border bg-panel text-slate-300 hover:border-gold/50'
              }`}
            >
              {RESEARCH_UI_AR.categories[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Research Items grouped by lineAr */}
      <div className="space-y-3">
        {lines.map((line) => (
          <div key={line} className="space-y-1.5">
            <div className="text-[11px] font-extrabold text-amber-200">{line}</div>
            {visibleItems
              .filter((i) => i.lineAr === line)
              .map((item) => {
                const isConfirming = confirmCancelId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-2.5 text-[11px] ${
                      item.state === 'done'
                        ? 'border-emerald-500/50 bg-emerald-950/25'
                        : item.state === 'active'
                          ? 'border-cyan-400/70 bg-cyan-950/30'
                          : item.state === 'open'
                            ? 'border-gold/45 bg-surface/90'
                            : 'border-border/75 bg-panel/60 opacity-80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-extrabold text-slate-100">{item.nameAr}</span>
                          <span className="font-mono text-slate-400">({item.year})</span>
                          <span className={`rounded border px-1 py-px text-[11px] font-bold ${TIMING_TONE[item.timing]}`}>
                            {RESEARCH_UI_AR.timing[item.timing]}
                          </span>
                        </div>
                        <div className="mt-1 font-semibold text-emerald-300">
                          <Bidi>{item.effectAr}</Bidi>
                        </div>
                        {item.noteAr && (
                          <div className="mt-0.5 text-slate-400">
                            <Bidi>{item.noteAr}</Bidi>
                          </div>
                        )}
                        {item.state === 'locked' && item.reasonAr && (
                          <div className="mt-0.5 flex items-center gap-1 font-semibold text-rose-300">
                            <Lock size={10} className="shrink-0" />
                            <span>
                              <Bidi>{item.reasonAr}</Bidi>
                            </span>
                          </div>
                        )}
                        {item.state === 'active' && item.daysLeft !== undefined && (
                          <div className="mt-1 flex items-center gap-1 font-mono font-bold text-cyan-200">
                            <Clock size={11} />
                            <span>
                              <Bidi>المتبقي: {daysAr(item.daysLeft)}</Bidi>
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        {item.state === 'done' ? (
                          <span className="flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-2 py-1 font-bold text-emerald-200">
                            <CheckCircle2 size={12} />
                            <span>{RESEARCH_UI_AR.done}</span>
                          </span>
                        ) : item.state === 'active' ? (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(isConfirming ? null : item.id)}
                            className="flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2 py-1 font-bold text-rose-200 hover:bg-rose-500/30"
                          >
                            <X size={11} />
                            <span>{RESEARCH_UI_AR.cancel}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={item.state !== 'open' || research.slotsUsed >= research.slots}
                            onClick={() => onStart(item.id, item.nameAr)}
                            className="flex flex-col items-center rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-2.5 py-1 font-bold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <span>{RESEARCH_UI_AR.start}</span>
                            <span className="font-mono text-slate-300">
                              <Bidi>{daysAr(item.daysNow)}</Bidi>
                            </span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="mt-2 rounded-lg border border-rose-500/50 bg-rose-950/40 p-2">
                        <p className="text-rose-200">{RESEARCH_UI_AR.cancelConfirm}</p>
                        <div className="mt-1.5 flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="rounded border border-border bg-panel px-2 py-0.5 font-bold text-slate-300"
                          >
                            {HUD_AR.cancel}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onCancel(item.id, item.nameAr);
                              setConfirmCancelId(null);
                            }}
                            className="rounded border border-rose-400/60 bg-rose-500/25 px-2 py-0.5 font-bold text-rose-100"
                          >
                            {RESEARCH_UI_AR.cancelYes}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}

export function ResearchPanel() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const research = useSimStore((s) => s.playerDetail?.research);
  const sendCommand = useSimStore((s) => s.sendCommand);

  if (!research) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-panel/60 p-4 text-center text-xs text-slate-400">
        قريبًا
      </div>
    );
  }

  return (
    <ResearchPanelContent
      research={research}
      onStart={(itemId, nameAr) =>
        sendCommand({ type: 'startResearch', country: playerCountry, itemId }, `بدأ البحث: ${nameAr}`)
      }
      onCancel={(itemId, nameAr) =>
        sendCommand({ type: 'cancelResearch', country: playerCountry, itemId }, `أُلغي البحث: ${nameAr}`)
      }
      onSetScholarships={(level) =>
        sendCommand(
          { type: 'setScholarships', country: playerCountry, level },
          `تم ضبط الابتعاث على ${RESEARCH_UI_AR.scholarshipsLevel(level)}`,
        )
      }
    />
  );
}
