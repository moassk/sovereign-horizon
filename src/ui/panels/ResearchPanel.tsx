import { Check, Clock, FlaskConical, GraduationCap, Lock, Search, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { daysAr, HUD_AR, moneyAr, RESEARCH_UI_AR, UI_AR } from '../../i18n/ar';
import { Bidi, isolateNumbers } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { dayToDate, type CountryDetailView, type ResearchItemView } from '../../sim-core';
import { BranchIcon } from '../research/BranchIcon';
import { eraOf, RESEARCH_ERAS, researchTable } from '../research/researchTable';
import { useSimStore } from '../store';

type Research = NonNullable<CountryDetailView['research']>;
const T = PANELS_AR.research;

/** Five eras from the left, then the name of the branch on the right. */
const GRID = 'repeat(5, minmax(0, 1fr)) 140px';

const TILE: Record<ResearchItemView['state'], string> = {
  done: 'border-air-green/70 bg-air-green/18 text-emerald-100',
  active: 'border-sky-400 bg-sky-500/25 text-sky-50',
  open: 'border-gold bg-gold/12 text-amber-50 hover:bg-gold/25',
  locked: 'border-border bg-surface/70 text-slate-400 hover:border-slate-500',
};

const TIMING_TONE = { early: 'text-amber-300', onTime: 'text-emerald-300', late: 'text-sky-300' };

function StateMark({ item }: { item: ResearchItemView }) {
  if (item.state === 'done') return <Check size={12} className="text-emerald-300" />;
  if (item.state === 'active') return <Clock size={12} className="text-sky-200" />;
  if (item.state === 'locked') return <Lock size={11} className="text-slate-500" />;
  return null;
}

/** The chosen research: what it gives, how long it takes today, why it is closed, and its button. */
function Details({
  item,
  slotFree,
  onStart,
  onCancel,
}: {
  item: ResearchItemView;
  slotFree: boolean;
  onStart: (id: string, name: string) => void;
  onCancel: (id: string, name: string) => void;
}) {
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(false), [item.id]);
  return (
    <div className="flex items-center gap-4 text-xs">
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="font-editorial text-lg font-bold text-amber-100">{item.nameAr}</span>
          <span className="font-mono tabular-nums text-slate-300">{item.year}</span>
          {item.state !== 'done' && <span className={`font-bold ${TIMING_TONE[item.timing]}`}>{RESEARCH_UI_AR.timing[item.timing]}</span>}
        </div>
        <div className="font-bold text-emerald-300"><Bidi>{item.effectAr}</Bidi></div>
        {item.noteAr && <div className="text-[11px] text-slate-400"><Bidi>{item.noteAr}</Bidi></div>}
        {item.reasonAr && item.state === 'locked' && (
          <div className="flex items-center gap-1 font-bold text-rose-300">
            <Lock size={11} />
            <Bidi>{item.reasonAr}</Bidi>
          </div>
        )}
      </div>
      <div className="shrink-0 text-center">
        <div className="text-[11px] text-slate-400">{item.state === 'active' ? T.daysLeft : T.days}</div>
        <div className="font-mono text-base font-bold tabular-nums text-slate-50">
          <Bidi>{item.state === 'done' ? '—' : daysAr(item.state === 'active' ? (item.daysLeft ?? item.daysNow) : item.daysNow)}</Bidi>
        </div>
      </div>
      <div className="w-44 shrink-0">
        {item.state === 'done' ? (
          <span className="flex items-center justify-center gap-1 rounded-lg border border-air-green/60 py-2 font-bold text-emerald-200">
            <Check size={13} />
            {RESEARCH_UI_AR.done}
          </span>
        ) : item.state === 'active' ? (
          asking ? (
            <div className="space-y-1">
              <p className="text-[11px] leading-tight text-rose-200">{RESEARCH_UI_AR.cancelConfirm}</p>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onCancel(item.id, item.nameAr)}
                  className="flex-1 rounded border border-contested-red bg-contested-red/25 py-1 text-[11px] font-bold text-rose-100"
                >
                  {RESEARCH_UI_AR.cancelYes}
                </button>
                <button type="button" onClick={() => setAsking(false)} className="flex-1 rounded border border-border bg-panel py-1 text-[11px] font-bold">
                  {HUD_AR.cancel}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="w-full rounded-lg border border-contested-red/70 py-2 font-bold text-rose-200 hover:bg-contested-red/20"
            >
              {RESEARCH_UI_AR.cancel}
            </button>
          )
        ) : (
          <button
            type="button"
            disabled={item.state !== 'open' || !slotFree}
            title={item.state === 'open' && !slotFree ? T.noSlot : item.reasonAr}
            onClick={() => onStart(item.id, item.nameAr)}
            className="w-full rounded-lg bg-gold py-2 font-extrabold text-slate-950 hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {item.state === 'open' && !slotFree ? T.noSlot : RESEARCH_UI_AR.start}
          </button>
        )}
      </div>
    </div>
  );
}

/** Years run from left to right, one row for each line, its branch on the right. */
export function ResearchPanelContent({
  research,
  year,
  onStart,
  onCancel,
  onSetScholarships,
  onClose,
}: {
  research: Research;
  year: number;
  onStart: (itemId: string, nameAr: string) => void;
  onCancel: (itemId: string, nameAr: string) => void;
  onSetScholarships: (level: 0 | 1 | 2) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const q = search.trim();
  const hit = (i: ResearchItemView) => !q || [i.nameAr, i.lineAr, i.effectAr].some((t) => t.includes(q));
  const items = research.items;
  const chosen =
    items.find((i) => i.id === picked) ?? items.find((i) => i.state === 'active') ?? items.find((i) => i.state === 'open') ?? items[0];
  const active = items.filter((i) => i.state === 'active');
  const slotFree = research.slotsUsed < research.slots;
  const now = eraOf(year);
  const sch = research.scholarships;

  return (
    <div className="flex h-full flex-col text-[11px]" dir="rtl">
      <header className="flex shrink-0 items-center gap-3 border-b border-border bg-panel px-4 py-2">
        <h2 className="flex items-center gap-2 font-editorial text-xl font-bold text-amber-100">
          <FlaskConical size={16} className="text-sky-300" />
          {T.title}
        </h2>
        <div className="flex flex-1 items-center gap-1.5">
          {Array.from({ length: research.slots }, (_, i) => {
            const a = active[i];
            return a ? (
              <button
                key={i}
                type="button"
                onClick={() => setPicked(a.id)}
                className="flex max-w-[190px] items-center gap-1.5 rounded-lg border border-sky-400 bg-sky-500/20 px-2 py-1 font-bold text-sky-50"
              >
                <Clock size={12} className="shrink-0" />
                <span className="truncate">{a.nameAr}</span>
                <span className="shrink-0 font-mono text-sky-200"><Bidi>{daysAr(a.daysLeft ?? a.daysNow)}</Bidi></span>
              </button>
            ) : (
              <span key={i} className="rounded-lg border border-dashed border-tension-amber/70 px-2 py-1 font-bold text-amber-300">
                {T.emptySlot}
              </span>
            );
          })}
          {research.nextSlotAr && (
            <span title={isolateNumbers(research.nextSlotAr)} className="flex items-center rounded-lg border border-border px-1.5 py-1 text-slate-500">
              <Lock size={12} />
              <span className="sr-only">{research.nextSlotAr}</span>
            </span>
          )}
        </div>
        <span
          title={research.sources.map((s) => `${s.labelAr}: ${s.points >= 0 ? '+' : ''}${s.points.toFixed(1)}`).join('\n')}
          className="rounded-lg border border-border bg-surface px-2 py-1 font-bold text-slate-100"
        >
          <Bidi>{RESEARCH_UI_AR.pointsPerMonth(research.pointsPerMonth)}</Bidi>
        </span>
        {sch && (
          <div title={isolateNumbers(sch.textAr)} className="flex items-center gap-1 rounded-lg border border-border bg-surface px-2 py-0.5">
            <GraduationCap size={13} className="text-gold" />
            <span className="font-bold text-slate-200">{RESEARCH_UI_AR.scholarshipsTitle}</span>
            {([0, 1, 2] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                aria-pressed={sch.level === lvl}
                title={`${RESEARCH_UI_AR.scholarshipsLevel(lvl)} · ${moneyAr(sch.yearlyCostB, 2)}`}
                onClick={() => onSetScholarships(lvl)}
                className={`h-5 w-6 rounded border font-mono font-bold ${sch.level === lvl ? 'border-gold bg-gold/25 text-amber-100' : 'border-border text-slate-300 hover:border-gold/60'}`}
              >
                {lvl}
              </button>
            ))}
          </div>
        )}
        <label className="relative">
          <Search size={12} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={RESEARCH_UI_AR.searchPlaceholder}
            className="w-36 rounded-lg border border-border bg-surface py-1 pr-7 pl-2 text-slate-100 outline-none focus:border-gold"
          />
        </label>
        <button type="button" onClick={onClose} aria-label={UI_AR.close} className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-surface text-slate-300 hover:border-gold/60">
          <X size={14} />
        </button>
      </header>

      {/* The page reads right to left; time inside the table runs left to right. */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" dir="ltr">
        <div className="sticky top-0 z-10 grid gap-1 border-b border-border bg-surface py-1.5" style={{ gridTemplateColumns: GRID }}>
          {RESEARCH_ERAS.map((era, i) => (
            <div
              key={era}
              className={`flex items-center justify-center gap-3 rounded py-1 font-mono text-sm font-bold tabular-nums ${i === now ? 'bg-gold/20 text-amber-100' : 'text-slate-400'}`}
            >
              {era}
              {i === now && <span dir="rtl" className="font-sans text-[11px]">{T.today(year)}</span>}
            </div>
          ))}
          <div dir="rtl" className="self-center px-2 text-right text-slate-400">{T.branch}</div>
        </div>
        {researchTable(items).map(({ branch, rows }) => (
          <section key={branch} data-branch={branch} className="space-y-1 border-b border-border/70 py-1.5">
            {rows.map((row, r) => (
              <div key={row.lineAr} className="grid gap-1" style={{ gridTemplateColumns: GRID }}>
                {row.cells.map((cell, era) => (
                  <div key={era} className={`flex min-h-10 gap-1 rounded p-0.5 ${era === now ? 'bg-gold/6' : 'bg-panel/40'}`}>
                    {cell.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        dir="rtl"
                        data-research={item.state}
                        aria-pressed={item.id === chosen?.id}
                        title={isolateNumbers([`${item.nameAr} (${item.year})`, item.effectAr, item.state === 'locked' ? item.reasonAr : daysAr(item.daysLeft ?? item.daysNow)].filter(Boolean).join('\n'))}
                        onClick={() => setPicked(item.id)}
                        className={`flex min-w-0 flex-1 items-center gap-1.5 rounded-md border px-1.5 py-1 text-right leading-tight transition duration-150 ${TILE[item.state]} ${
                          item.id === chosen?.id ? 'ring-2 ring-slate-100' : ''
                        } ${hit(item) ? '' : 'opacity-25'}`}
                      >
                        <span className="line-clamp-2 flex-1 font-bold">{item.nameAr}</span>
                        <StateMark item={item} />
                      </button>
                    ))}
                  </div>
                ))}
                <div dir="rtl" className="flex flex-col justify-center rounded bg-panel px-2 leading-tight">
                  {r === 0 && (
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-50">
                      <BranchIcon branch={branch} />
                      {T.branches[branch]}
                    </span>
                  )}
                  {rows.length > 1 && <span className="truncate text-slate-400">{row.lineAr}</span>}
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>

      {chosen && (
        <footer className="shrink-0 border-t border-gold/45 bg-panel px-4 py-2.5">
          <Details item={chosen} slotFree={slotFree} onStart={onStart} onCancel={onCancel} />
        </footer>
      )}
    </div>
  );
}

/** The research table needs the full width; it opens from the menu strip and closes with Escape. */
export function ResearchWindow() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const research = useSimStore((s) => s.playerDetail?.research);
  const year = useSimStore((s) => dayToDate(s.day).year);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const setActive = useSimStore((s) => s.setActiveSidePanel);
  const close = () => setActive(null);
  if (!research) return null;

  return (
    <div className="fixed inset-x-0 top-24 bottom-0 z-40 bg-slate-950/60 p-3" onClick={close}>
      <div
        role="dialog"
        aria-label={T.title}
        onClick={(e) => e.stopPropagation()}
        className="mx-auto h-full max-w-[1560px] overflow-hidden rounded-xl border border-gold/45 bg-surface shadow-2xl"
      >
        <ResearchPanelContent
          research={research}
          year={year}
          onClose={close}
          onStart={(itemId, nameAr) =>
            sendCommand({ type: 'startResearch', country: playerCountry, itemId }, T.started(nameAr))
          }
          onCancel={(itemId, nameAr) =>
            sendCommand({ type: 'cancelResearch', country: playerCountry, itemId }, T.cancelled(nameAr))
          }
          onSetScholarships={(level) =>
            sendCommand({ type: 'setScholarships', country: playerCountry, level }, T.scholarships(RESEARCH_UI_AR.scholarshipsLevel(level)))
          }
        />
      </div>
    </div>
  );
}
