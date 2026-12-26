import { useEffect, useMemo, useState } from 'react';
import { GitBranch, X } from 'lucide-react';
import { formatCausalEventAr, formatSimDateAr, UI_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { PANELS_AR } from '../i18n/panelsAr';
import type { CausalEvent } from '../sim-core';
import { explain } from './causes';
import { useSimStore } from './store';

const T = PANELS_AR.causes;
const PAGE = 8;

function Step({ event, strong = false }: { event: CausalEvent; strong?: boolean }) {
  return (
    <div>
      <div className={strong ? 'text-xs font-bold leading-snug text-slate-50' : 'leading-snug text-slate-200'}>
        <Bidi>{formatCausalEventAr(event)}</Bidi>
      </div>
      <div className="text-slate-400">{formatSimDateAr(event.day)}</div>
    </div>
  );
}

/** «Why did this happen?»: each card is one event, what caused it, and what came of it. */
export function CausalityPanel() {
  const open = useSimStore((s) => s.causalityOpen);
  const events = useSimStore((s) => s.events);
  const links = useSimStore((s) => s.causalLinks);
  const player = useSimStore((s) => s.playerCountry);
  const setOpen = useSimStore((s) => s.setCausalityOpen);
  const [world, setWorld] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  /** The card whose older causes are shown too. */
  const [deep, setDeep] = useState<number | null>(null);
  useEffect(() => setLimit(PAGE), [world, open]);

  const cards = useMemo(
    () => (open ? explain(events, links, world ? null : player, limit + 1) : []),
    [open, events, links, world, player, limit],
  );
  if (!open) return null;

  return (
    <aside className="fixed top-[184px] bottom-[120px] left-3 z-26 flex w-[320px] flex-col overflow-hidden rounded-xl border border-gold/45 bg-surface/97 text-[11px] shadow-2xl">
      <header className="flex items-center gap-2 border-b border-border bg-panel px-3 py-2">
        <GitBranch size={14} className="text-gold" />
        <h2 className="flex-1 font-editorial text-base font-bold text-amber-100">{T.title}</h2>
        {[false, true].map((w) => (
          <button
            key={String(w)}
            type="button"
            aria-pressed={world === w}
            onClick={() => setWorld(w)}
            className={`rounded-md border px-2 py-0.5 font-bold ${world === w ? 'border-gold bg-gold/20 text-amber-100' : 'border-border text-slate-300'}`}
          >
            {w ? T.world : T.mine}
          </button>
        ))}
        <button type="button" onClick={() => setOpen(false)} aria-label={UI_AR.close} className="text-slate-300 hover:text-slate-50">
          <X size={14} />
        </button>
      </header>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-2">
        {cards.length === 0 && <p className="p-3 text-center text-slate-400">{T.empty}</p>}
        {cards.slice(0, limit).map(({ event, causes, effects }) => (
          <article key={event.id} className="rounded-lg border border-border bg-panel/85 p-2">
            <Step event={event} strong />
            {causes.slice(0, deep === event.id ? 3 : 1).map((cause) => (
              <div key={cause.id} className="mt-1.5 flex gap-2">
                <span className="w-12 shrink-0 font-bold text-amber-300">{T.because}</span>
                <Step event={cause} />
              </div>
            ))}
            {causes.length > 1 && deep !== event.id && (
              <button type="button" onClick={() => setDeep(event.id)} className="mt-1 font-bold text-amber-200 hover:underline">
                {T.before}
              </button>
            )}
            {effects.length > 0 && (
              <div className="mt-1.5 space-y-1 border-t border-border pt-1.5">
                {effects.map((effect) => (
                  <div key={effect.id} className="flex gap-2">
                    <span className="w-12 shrink-0 font-bold text-sky-300">{T.led}</span>
                    <Step event={effect} />
                  </div>
                ))}
              </div>
            )}
          </article>
        ))}
        {cards.length > limit && (
          <button
            type="button"
            onClick={() => setLimit(limit + PAGE)}
            className="w-full rounded-lg border border-border bg-panel py-1.5 font-bold text-slate-200 hover:border-gold/60"
          >
            {T.more}
          </button>
        )}
      </div>
    </aside>
  );
}
