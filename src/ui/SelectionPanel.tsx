import { Anchor, TrainFront, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { daysAr, SELECTION_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { getStrategicZoneById, type DivisionUnit } from '../sim-core';
import type { SeaTransportView } from '../sim-core/seaTransport';

/** Pure list of sea transport / landing destinations for selected divisions in port (E5). */
export function SeaTransportDestinations({
  seaTransport,
  onTransport,
}: {
  seaTransport: SeaTransportView;
  onTransport: (portZoneId: string) => void;
}) {
  return (
    <div className="space-y-1.5 rounded-lg border border-blue-500/40 bg-slate-900/90 p-2">
      <div className="flex items-center justify-between text-[11px] font-bold text-blue-200">
        <span>الوجهات البحرية ({seaTransport.destinations.length})</span>
        <span className="font-mono text-slate-300">
          <Bidi>سفن نقل: {seaTransport.ships.free}/{seaTransport.ships.total}</Bidi>
        </span>
      </div>
      <div className="max-h-36 space-y-1 overflow-y-auto">
        {seaTransport.destinations.map((dest) => {
          const z = getStrategicZoneById(dest.zoneId);
          return (
            <button
              key={dest.zoneId}
              type="button"
              disabled={!dest.ok}
              title={dest.reasonAr}
              onClick={() => onTransport(dest.zoneId)}
              className={`flex w-full items-center justify-between gap-1.5 rounded border px-2 py-1 text-right text-[11px] transition ${
                dest.ok
                  ? dest.kind === 'landing'
                    ? 'border-rose-500/45 bg-rose-500/12 text-rose-100 hover:bg-rose-500/25'
                    : 'border-blue-500/45 bg-blue-500/12 text-blue-100 hover:bg-blue-500/25'
                  : 'border-slate-700/70 bg-slate-950/60 text-slate-400 opacity-75'
              }`}
            >
              <span className="min-w-0 flex-1 truncate font-bold">
                {z?.nameAr.split('(')[0].trim() ?? dest.zoneId}
                {!dest.ok && dest.reasonAr && (
                  <span className="block truncate font-normal text-rose-300">{dest.reasonAr}</span>
                )}
              </span>
              <span className="shrink-0 font-mono text-slate-300">
                <Bidi>{dest.kind === 'landing' ? 'إنزال' : 'ميناء'} · {daysAr(dest.days)}</Bidi>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The selected divisions: drop one or half of them to split a stack, send by rail, or sail by sea. */
export function SelectionPanel({
  divisions,
  railMode,
  seaTransport,
  onSelect,
  onToggleRail,
  onTransport,
  onClear,
}: {
  divisions: DivisionUnit[];
  railMode: boolean;
  seaTransport?: SeaTransportView;
  onSelect: (ids: number[]) => void;
  onToggleRail: () => void;
  onTransport?: (portZoneId: string) => void;
  onClear: () => void;
}) {
  const [seaOpen, setSeaOpen] = useState(false);
  const ids = divisions.map((d) => d.id);
  const inPort = divisions.some((d) => getStrategicZoneById(d.zoneId)?.hasPort);
  const canShowSea = Boolean(inPort && seaTransport && seaTransport.destinations.length > 0 && onTransport);
  // Portalled out of the map overlay so that map labels never draw over it.
  return createPortal(
    <div
      dir="rtl"
      data-panel="selection"
      className="pointer-events-auto fixed bottom-28 left-3 z-40 w-64 space-y-2 rounded-xl border border-slate-700 bg-slate-950/95 p-2.5 text-[11px] text-slate-200 shadow-xl"
    >
      <div className="flex items-center justify-between font-bold text-amber-200">
        <span>{SELECTION_AR.title(divisions.length)}</span>
        <button type="button" onClick={onClear} title={SELECTION_AR.clear} className="text-slate-400 hover:text-slate-100">
          <X size={13} />
        </button>
      </div>
      <ul className="max-h-36 space-y-1 overflow-y-auto">
        {divisions.map((d) => (
          <li key={d.id} className="flex items-center justify-between gap-2 rounded bg-slate-900 px-2 py-1">
            <span className="truncate">
              {d.nameAr} — {getStrategicZoneById(d.zoneId)?.nameAr.split('(')[0].trim()}
            </span>
            <button
              type="button"
              title={SELECTION_AR.remove}
              onClick={() => onSelect(ids.filter((id) => id !== d.id))}
              className="shrink-0 text-slate-500 hover:text-rose-300"
            >
              <X size={11} />
            </button>
          </li>
        ))}
      </ul>
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={divisions.length < 2}
          onClick={() => onSelect(ids.slice(0, Math.ceil(ids.length / 2)))}
          className="flex-1 rounded-lg border border-slate-700 px-2 py-1 font-bold hover:border-amber-400 disabled:opacity-40"
        >
          {SELECTION_AR.split}
        </button>
        <button
          type="button"
          onClick={onToggleRail}
          aria-pressed={railMode}
          className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1 font-bold ${
            railMode ? 'border-sky-400 bg-sky-900 text-sky-100' : 'border-slate-700 hover:border-sky-400'
          }`}
        >
          <TrainFront size={12} />
          {SELECTION_AR.rail}
        </button>
      </div>
      {canShowSea && (
        <button
          type="button"
          onClick={() => setSeaOpen((o) => !o)}
          aria-pressed={seaOpen}
          className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-1 font-bold ${
            seaOpen ? 'border-blue-400 bg-blue-900/70 text-blue-100' : 'border-blue-500/45 bg-blue-500/15 text-blue-200 hover:bg-blue-500/25'
          }`}
        >
          <Anchor size={12} />
          <span>نقل بحري / إنزال ({seaTransport!.destinations.length})</span>
        </button>
      )}
      {canShowSea && seaOpen && (
        <SeaTransportDestinations
          seaTransport={seaTransport!}
          onTransport={(zoneId) => {
            onTransport!(zoneId);
            setSeaOpen(false);
          }}
        />
      )}
      {railMode && <p className="text-[11px] text-sky-300">{SELECTION_AR.railHint}</p>}
    </div>,
    document.body,
  );
}
