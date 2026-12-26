import { AlertTriangle, ArrowDown, ArrowUp, GripVertical, Zap } from 'lucide-react';
import { useState } from 'react';
import { create } from 'zustand';
import { daysAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { BUILDING_DEFS, type BuildingType, type CountryDetailView } from '../../sim-core';
import { useSimStore } from '../store';

const T = PANELS_AR.power;
const n1 = (v: number) => `${Math.round(v * 10) / 10}`;

/** Which tab the construction panel shows; the electricity alert opens it on its own tab. */
export const useBuildTab = create<{ tab: 'construction' | 'companies' | 'power'; setTab: (tab: 'construction' | 'companies' | 'power') => void }>(
  (set) => ({ tab: 'construction', setTab: (tab) => set({ tab }) }),
);

/** The order after moving the building at `from` to the place of the one at `to`. */
export function moveInOrder<T>(order: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= order.length || to >= order.length) return [...order];
  const next = [...order];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Electricity: what is made, what is used, what is left, and who keeps working when it runs short. */
export function PowerPanel({ power }: { power: NonNullable<CountryDetailView['power']> }) {
  const country = useSimStore((s) => s.playerCountry);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const [dragged, setDragged] = useState<number | null>(null);
  const top = Math.max(1, power.production, power.consumption);
  const short = power.surplus < 0;
  const users = new Map(power.users.map((u) => [u.type, u]));
  // Buildings the nation does not own keep their place in the order but need no row.
  const shown = power.priority.filter((t) => users.has(t));

  const send = (rows: BuildingType[]) => {
    const rest = power.priority.filter((t) => !users.has(t));
    sendCommand({ type: 'setPowerPriority', country, order: [...rows, ...rest] }, T.saved);
  };

  return (
    <div className="space-y-2.5 text-[11px]">
      <section className="rounded-lg border border-border bg-panel/80 p-2.5">
        <div className="flex items-center gap-1.5 text-sm font-bold text-slate-50">
          <Zap size={15} className="text-gold" />
          <Bidi>{T.line(n1(power.production), n1(power.consumption))}</Bidi>
          <span className={`mr-auto ${short ? 'text-rose-300' : 'text-emerald-300'}`}>
            <Bidi>{short ? T.shortage(n1(-power.surplus)) : T.surplus(n1(power.surplus))}</Bidi>
          </span>
        </div>
        {(
          [
            [T.production, power.production, 'bg-air-green'],
            [T.consumption, power.consumption, short ? 'bg-contested-red' : 'bg-gold'],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className="mt-2 flex items-center gap-2">
            <span className="w-14 text-slate-300">{label}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-800">
              <span className={`block h-full ${tone}`} style={{ width: `${(value / top) * 100}%` }} />
            </span>
          </div>
        ))}
        <p className="mt-2 text-slate-300"><Bidi>{power.textAr}</Bidi></p>
      </section>

      {power.graceDaysLeft !== null && (
        <p className="flex items-start gap-1.5 rounded-lg border border-contested-red/60 bg-contested-red/12 p-2 font-bold text-rose-200">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          <Bidi>{power.graceDaysLeft > 0 ? T.grace(daysAr(power.graceDaysLeft)) : T.graceOver}</Bidi>
        </p>
      )}

      <section>
        <h3 className="text-xs font-bold text-amber-100">{T.order}</h3>
        <p className="mb-1.5 text-slate-400">{T.orderHint}</p>
        <ol className="space-y-1">
          {shown.map((type, i) => {
            const user = users.get(type)!;
            return (
              <li
                key={type}
                data-power={type}
                draggable
                onDragStart={(e) => {
                  setDragged(i);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragged !== null && dragged !== i) send(moveInOrder(shown, dragged, i));
                  setDragged(null);
                }}
                onDragEnd={() => setDragged(null)}
                className={`flex items-center gap-2 rounded-md border bg-panel px-2 py-1 ${dragged === i ? 'border-gold opacity-60' : 'border-border'}`}
              >
                <GripVertical size={12} className="cursor-grab text-slate-500" />
                <span className="w-4 font-mono tabular-nums text-slate-400">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-bold text-slate-100">
                  {BUILDING_DEFS[type].nameAr} <span className="font-normal text-slate-400"><Bidi>{`× ${user.count}`}</Bidi></span>
                </span>
                <span className="font-mono tabular-nums text-slate-300" title={T.uses}><Bidi>{n1(user.total)}</Bidi></span>
                <span
                  title={T.working}
                  className={`w-10 text-left font-mono font-bold tabular-nums ${user.workingPct >= 100 ? 'text-emerald-300' : user.workingPct > 0 ? 'text-amber-300' : 'text-rose-300'}`}
                >
                  <Bidi>{Math.round(user.workingPct)}%</Bidi>
                </span>
                <button type="button" aria-label={T.up(BUILDING_DEFS[type].nameAr)} disabled={i === 0} onClick={() => send(moveInOrder(shown, i, i - 1))} className="text-slate-300 hover:text-amber-200 disabled:opacity-25">
                  <ArrowUp size={13} />
                </button>
                <button type="button" aria-label={T.down(BUILDING_DEFS[type].nameAr)} disabled={i === shown.length - 1} onClick={() => send(moveInOrder(shown, i, i + 1))} className="text-slate-300 hover:text-amber-200 disabled:opacity-25">
                  <ArrowDown size={13} />
                </button>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
