import { Banknote, Crown, MapPin, Package, ShieldOff, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { COUNTRIES } from '../data';
import { countryNameAr, daysAr, formatSimDateAr, U6_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { PANELS_AR } from '../i18n/panelsAr';
import { CountryMiniFlag } from '../map/unitSprites';
import type { WarSpoil, WarSummary, WarSummarySide } from '../sim-core';
import { WideModal } from './components/WideModal';
import { fmtNum } from './designer/tooltips';
import { useSimStore } from './store';

const T = PANELS_AR.war;

/** The finished war on show, by id. */
export const useWarSummary = create<{ warId: number | null; open: (warId: number) => void; close: () => void }>((set) => ({
  warId: null,
  open: (warId) => set({ warId }),
  close: () => set({ warId: null }),
}));

const ROWS: [string, keyof WarSummarySide, boolean?][] = [
  [U6_AR.war.killed, 'killed'],
  [U6_AR.war.divisionsDestroyed, 'divisions'],
  [T.tanks, 'tanks'],
  [T.artillery, 'artillery'],
  [T.aircraft, 'aircraft'],
  [T.ships, 'ships'],
  [U6_AR.war.equipmentCaptured, 'captured', true],
  [U6_AR.war.recovered, 'recovered', true],
];

const SPOIL_ICON: Record<WarSpoil['kind'], LucideIcon> = {
  subject: Crown,
  land: MapPin,
  reparations: Banknote,
  demilitarized: ShieldOff,
  equipment: Package,
};

/**
 * The war that has just ended, or null: the newest summary that was not there before. After a load,
 * or a jump of many days, old wars do not open by themselves.
 */
export function justEnded(before: ReadonlySet<number> | null, now: readonly WarSummary[], day: number): number | null {
  if (before === null) return null;
  const fresh = now.find((s) => !before.has(s.warId));
  return fresh && day - fresh.endDay <= 40 ? fresh.warId : null;
}

function Side({ side, surrendered }: { side: WarSummarySide; surrendered: boolean }) {
  const c = COUNTRIES[side.country];
  return (
    <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${surrendered ? 'border-contested-red/70 bg-contested-red/12' : 'border-border bg-panel/80'}`}>
      <CountryMiniFlag countryId={c?.countryId} fallbackColor={c?.mapColor} className="h-6 w-9 rounded-[2px]" />
      <span className="flex-1 text-sm font-bold text-slate-50">{countryNameAr(side.country)}</span>
      {surrendered && <span className="text-xs font-bold text-rose-300">{T.gaveUp}</span>}
    </div>
  );
}

/** When a war of the player ends: first the losses and who surrendered, then the spoils. */
export function WarSummaryWindow() {
  const { warId, open, close } = useWarSummary();
  const summaries = useSimStore((s) => s.playerDetail?.warSummaries);
  const player = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  const [page, setPage] = useState<'losses' | 'spoils'>('losses');
  const known = useRef<{ player: number; ids: ReadonlySet<number> } | null>(null);

  useEffect(() => {
    if (!summaries) return;
    const before = known.current?.player === player ? known.current.ids : null;
    const ended = justEnded(before, summaries, day);
    known.current = { player, ids: new Set(summaries.map((s) => s.warId)) };
    if (ended !== null) open(ended);
  }, [summaries, player]);
  useEffect(() => setPage('losses'), [warId]);

  const war = summaries?.find((s) => s.warId === warId);
  if (!war) return null;
  const [a, b] = war.sides[1].country === player ? [war.sides[1], war.sides[0]] : war.sides;

  return (
    <WideModal
      open
      title={page === 'losses' ? war.resultAr : T.spoilsTitle}
      onClose={close}
      footer={
        <div className="flex justify-end gap-2 text-xs font-bold">
          {page === 'spoils' && (
            <button type="button" onClick={() => setPage('losses')} className="rounded-lg border border-border bg-surface px-4 py-2 text-slate-200 hover:border-gold/60">
              {T.back}
            </button>
          )}
          <button
            type="button"
            onClick={() => (page === 'losses' ? setPage('spoils') : close())}
            className="rounded-lg bg-gold px-5 py-2 font-extrabold text-slate-950 hover:brightness-110"
          >
            {page === 'losses' ? T.toSpoils : T.done}
          </button>
        </div>
      }
    >
      {page === 'losses' ? (
        <>
          <p className="mb-3 text-xs text-slate-300">
            <Bidi>{T.lasted(formatSimDateAr(war.startDay), formatSimDateAr(war.endDay), daysAr(Math.max(1, war.endDay - war.startDay)))}</Bidi>
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Side side={a} surrendered={war.surrendered === a.country} />
            <Side side={b} surrendered={war.surrendered === b.country} />
          </div>
          <div className="mt-3 space-y-2">
            {ROWS.map(([label, key, good]) => {
              const top = Math.max(1, a[key], b[key]);
              const tone = good ? 'bg-air-green' : 'bg-contested-red';
              return (
                <div key={key} className="grid grid-cols-[1fr_150px_1fr] items-center gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <strong className="w-20 font-mono tabular-nums text-slate-50"><Bidi>{fmtNum(a[key])}</Bidi></strong>
                    <span className="flex h-2.5 flex-1 justify-end overflow-hidden rounded-full bg-slate-800">
                      <span className={tone} style={{ width: `${(a[key] / top) * 100}%` }} />
                    </span>
                  </div>
                  <span className="text-center font-bold text-slate-200">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <span className={tone} style={{ width: `${(b[key] / top) * 100}%` }} />
                    </span>
                    <strong className="w-20 text-left font-mono tabular-nums text-slate-50"><Bidi>{fmtNum(b[key])}</Bidi></strong>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <>
          {war.spoils.length === 0 && <p className="py-6 text-center text-sm text-slate-300">{T.noSpoils}</p>}
          <ol className="space-y-2">
            {war.spoils.map((spoil, i) => {
              const Icon = SPOIL_ICON[spoil.kind];
              const mine = spoil.country === player;
              return (
                <li
                  key={`${spoil.kind}-${spoil.zoneId ?? ''}-${i}`}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${i === 0 ? 'border-gold bg-gold/12' : 'border-border bg-panel/80'}`}
                >
                  <Icon size={18} className={mine ? 'text-gold' : 'text-slate-400'} />
                  <span className="flex-1 text-sm font-bold text-slate-50"><Bidi>{spoil.textAr}</Bidi></span>
                  {i === 0 && <span className="rounded bg-gold/25 px-2 text-[11px] font-bold text-amber-100">{T.best}</span>}
                </li>
              );
            })}
          </ol>
        </>
      )}
    </WideModal>
  );
}
