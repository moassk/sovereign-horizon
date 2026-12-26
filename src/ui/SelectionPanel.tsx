import { Anchor, MoveUpRight, PenTool, TrainFront, UserRound, X } from 'lucide-react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { daysAr, FRONT_PLAN_AR, MAP_UI_AR, SELECTION_AR } from '../i18n/ar';
import { PANELS_AR } from '../i18n/panelsAr';
import { divisionState } from './divisionState';
import { DIVISION_ICON_TONE, DivisionIconSvg, getDivisionIconKind } from '../map/unitSprites';
import { Bidi } from '../i18n/numberFormat';
import { getStrategicZoneById, type DivisionUnit } from '../sim-core';
import { zoneCrowds } from './crowding';
import type { SeaTransportView } from '../sim-core/seaTransport';
import { useSimStore } from './store';

const T = PANELS_AR.army;
const C = PANELS_AR.crowding;

function Bar({ label, pct, tone }: { label: string; pct: number; tone: string }) {
  return (
    <span title={`${label}: ${Math.round(pct)}%`} className="h-1 overflow-hidden rounded-full bg-slate-800">
      <span className={`block h-full ${tone}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
    </span>
  );
}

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
  const detail = useSimStore((s) => s.playerDetail);
  const day = useSimStore((s) => s.day);
  const drawMode = useSimStore((s) => s.frontDrawMode);
  const setDrawMode = useSimStore((s) => s.setFrontDrawMode);
  const sidePanel = useSimStore((s) => s.activeSidePanel);
  const setSidePanel = useSimStore((s) => s.setActiveSidePanel);
  const statuses = new Map((detail?.divisionStatus ?? []).map((x) => [x.divisionId, x]));
  const [seaOpen, setSeaOpen] = useState(false);
  const ids = divisions.map((d) => d.id);
  const inPort = divisions.some((d) => getStrategicZoneById(d.zoneId)?.hasPort);
  const canShowSea = Boolean(inPort && seaTransport && seaTransport.destinations.length > 0 && onTransport);
  // Portalled out of the map overlay so that map labels never draw over it.
  return createPortal(
    <div
      dir="rtl"
      data-panel="selection"
      className="pointer-events-auto fixed top-[184px] left-3 z-26 flex max-h-[calc(100vh-310px)] w-[264px] flex-col gap-2 rounded-xl border border-gold/45 bg-surface/96 p-2.5 text-[11px] text-slate-200 shadow-xl"
    >
      <div className="flex items-center justify-between font-bold text-amber-200">
        <span>{SELECTION_AR.title(divisions.length)}</span>
        <button
          type="button"
          onClick={() => setSidePanel(sidePanel === 'armyList' ? null : 'armyList')}
          aria-pressed={sidePanel === 'armyList'}
          title={T.details}
          aria-label={T.details}
          className="mr-auto ml-2 text-slate-300 hover:text-amber-200"
        >
          <UserRound size={14} />
        </button>
        <button type="button" onClick={onClear} title={SELECTION_AR.clear} className="text-slate-400 hover:text-slate-100">
          <X size={13} />
        </button>
      </div>
      <p className="shrink-0 text-[11px] text-slate-400">{MAP_UI_AR.moveHint}</p>
      <ul className="min-h-16 flex-1 space-y-1 overflow-y-auto">
        {divisions.map((d) => {
          const state = divisionState(d, statuses.get(d.id), day);
          const kind = getDivisionIconKind(detail?.divisionTemplates.find((t) => t.id === d.templateId));
          const org = Math.min(100, (d.organization / Math.max(1, d.stats.organization)) * 100);
          return (
            <li
              key={d.id}
              draggable
              title={T.dragHint}
              onDragStart={(e) => {
                e.dataTransfer.setData('text/plain', String(d.id));
                e.dataTransfer.effectAllowed = 'move';
              }}
              className="flex cursor-grab items-center gap-1.5 rounded-md border border-border bg-panel px-1.5 py-1"
            >
              <span className={`shrink-0 ${DIVISION_ICON_TONE[kind]}`}>
                <DivisionIconSvg kind={kind} className="h-4 w-6" />
              </span>
              <button type="button" title={T.only} onClick={() => onSelect([d.id])} className="min-w-0 flex-1 text-right">
                <span className="flex justify-between gap-1">
                  <span className="truncate font-bold text-slate-100">{d.nameAr}</span>
                  <span className={`shrink-0 ${state.tone}`}>
                    <Bidi>{state.text}</Bidi>
                  </span>
                </span>
                <span className="block truncate text-slate-400">
                  {getStrategicZoneById(d.zoneId)?.nameAr.split('(')[0].trim()}
                </span>
                <span className="mt-0.5 grid grid-cols-2 gap-1">
                  <Bar label={T.org} pct={org} tone="bg-air-green" />
                  <Bar label={T.strength} pct={d.strength} tone="bg-gold" />
                </span>
              </button>
              <button
                type="button"
                title={SELECTION_AR.remove}
                aria-label={SELECTION_AR.remove}
                onClick={() => onSelect(ids.filter((id) => id !== d.id))}
                className="shrink-0 text-slate-400 hover:text-rose-300"
              >
                <X size={12} />
              </button>
            </li>
          );
        })}
      </ul>
      <ul className="max-h-20 shrink-0 space-y-0.5 overflow-y-auto" title={C.hint}>
        {zoneCrowds(detail, divisions).map((z) => (
          <li key={z.zoneId} data-zone-crowd={z.zoneId} className="flex items-center justify-between gap-2 px-1">
            <span className="truncate text-slate-300">{z.nameAr}</span>
            <span className={`shrink-0 font-bold ${z.crowded ? 'text-orange-400' : 'text-slate-200'}`}>
              <Bidi>{`${C.line(z.divisions, z.capacity)}${z.crowded ? ` · ${C.crowded}` : ''}`}</Bidi>
            </span>
          </li>
        ))}
      </ul>
      <div className="flex shrink-0 items-center gap-1.5" title={T.draw}>
        {(['front', 'arrow'] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={drawMode === mode}
            title={mode === 'front' ? FRONT_PLAN_AR.drawingFrontHint : FRONT_PLAN_AR.drawingArrowHint}
            onClick={() => setDrawMode(drawMode === mode ? null : mode)}
            className={`flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1 font-bold ${
              drawMode === mode ? 'border-gold bg-gold/25 text-amber-100' : 'border-border hover:border-gold/60'
            }`}
          >
            {mode === 'front' ? <PenTool size={12} className="text-gold" /> : <MoveUpRight size={12} className="text-rose-300" />}
            {mode === 'front' ? FRONT_PLAN_AR.drawFront : FRONT_PLAN_AR.drawArrow}
          </button>
        ))}
      </div>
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
