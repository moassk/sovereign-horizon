import { TrainFront, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { SELECTION_AR } from '../i18n/ar';
import { getStrategicZoneById, type DivisionUnit } from '../sim-core';

/** The selected divisions: drop one or half of them to split a stack, or send them by rail. */
export function SelectionPanel({
  divisions,
  railMode,
  onSelect,
  onToggleRail,
  onClear,
}: {
  divisions: DivisionUnit[];
  railMode: boolean;
  onSelect: (ids: number[]) => void;
  onToggleRail: () => void;
  onClear: () => void;
}) {
  const ids = divisions.map((d) => d.id);
  // Portalled out of the map overlay so that map labels never draw over it.
  return createPortal(
    <div
      dir="rtl"
      data-panel="selection"
      className="pointer-events-auto fixed bottom-28 left-3 z-40 w-60 space-y-2 rounded-xl border border-slate-700 bg-slate-950/95 p-2.5 text-[11px] text-slate-200 shadow-xl"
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
      {railMode && <p className="text-[11px] text-sky-300">{SELECTION_AR.railHint}</p>}
    </div>,
    document.body,
  );
}
