import { create } from 'zustand';
import { COUNTRIES } from '../data';
import { BATTLE_AR, countryNameAr, daysAr, formatSimDateAr, U6_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { PANELS_AR } from '../i18n/panelsAr';
import { CountryMiniFlag } from '../map/unitSprites';
import type { WarSideReport } from '../sim-core/warReport';
import { WideModal } from './components/WideModal';
import { formatRange } from './IntelSection';
import { useSimStore } from './store';

const T = PANELS_AR.war;

/** Which war the window shows, by id. */
export const useWarWindow = create<{ warId: number | null; open: (warId: number) => void; close: () => void }>((set) => ({
  warId: null,
  open: (warId) => set({ warId }),
  close: () => set({ warId: null }),
}));

type Figure = readonly [number, number, number] | undefined;

/** The losses that decide the talk about a war, the gravest first. */
export const LOSS_ROWS: { label: string; of: (s: WarSideReport) => Figure; good?: boolean }[] = [
  { label: U6_AR.war.killed, of: (s) => s.losses?.killed },
  { label: U6_AR.war.divisionsDestroyed, of: (s) => s.losses?.divisionsDestroyed },
  { label: U6_AR.war.equipmentLost, of: (s) => s.losses?.equipmentLost },
  { label: T.tanks, of: (s) => s.losses?.tanks },
  { label: T.aircraft, of: (s) => s.losses?.aircraft },
  { label: T.ships, of: (s) => s.losses?.ships },
  { label: U6_AR.war.equipmentCaptured, of: (s) => s.losses?.equipmentCaptured, good: true },
  { label: U6_AR.war.recovered, of: (s) => s.losses?.recovered, good: true },
];

function SurrenderGauge({ side, mine }: { side: WarSideReport; mine: boolean }) {
  const pct = Math.max(0, Math.min(100, Math.round(side.capitulationPct)));
  const country = COUNTRIES[side.country];
  return (
    <div className={`rounded-xl border p-3 ${mine ? 'border-gold/60 bg-gold/8' : 'border-border bg-panel/80'}`}>
      <div className="flex items-center gap-2">
        <CountryMiniFlag countryId={country?.countryId} fallbackColor={country?.mapColor} className="h-6 w-9 rounded-[2px]" />
        <span className="flex-1 text-sm font-bold text-slate-50">{countryNameAr(side.country)}</span>
        <span className="text-xs text-slate-300">
          {BATTLE_AR.divisions}: <Bidi>{formatRange(side.divisions)}</Bidi>
        </span>
      </div>
      <div className="mt-3 flex items-baseline justify-between text-xs">
        <span className="text-slate-300">{T.surrender}</span>
        <strong className={`font-mono text-xl tabular-nums ${pct >= 70 ? 'text-rose-300' : pct >= 35 ? 'text-amber-300' : 'text-emerald-300'}`}>
          <Bidi>{pct}%</Bidi>
        </strong>
      </div>
      <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-800">
        <div className={`h-full ${pct >= 70 ? 'bg-contested-red' : pct >= 35 ? 'bg-tension-amber' : 'bg-air-green'}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** Losses of both sides next to each other, and how close each is to surrendering. */
export function WarWindow() {
  const { warId, close } = useWarWindow();
  const war = useSimStore((s) => s.wars.find((w) => w.id === warId));
  const report = useSimStore((s) => s.playerDetail?.warReports?.find((r) => r.warId === warId));
  const player = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  if (!war || !report) return null;
  const [left, right] = report.sides[1].country === player ? [report.sides[1], report.sides[0]] : report.sides;

  return (
    <WideModal open title={T.title(countryNameAr(left.country), countryNameAr(right.country))} onClose={close}>
      <p className="mb-3 text-xs text-slate-300">
        <Bidi>{T.since(formatSimDateAr(war.startDay))}</Bidi> {war.limitedUntilDay === undefined ? T.rule : <Bidi>{T.limited(daysAr(Math.max(0, war.limitedUntilDay - day)))}</Bidi>}
      </p>
      <div className="grid grid-cols-2 gap-3">
        <SurrenderGauge side={left} mine={left.country === player} />
        <SurrenderGauge side={right} mine={right.country === player} />
      </div>
      <h3 className="mt-4 mb-2 text-sm font-bold text-amber-100">{T.losses}</h3>
      <div className="space-y-2">
        {LOSS_ROWS.map(({ label, of, good }) => {
          const a = of(left)?.[1] ?? 0;
          const b = of(right)?.[1] ?? 0;
          const top = Math.max(1, a, b);
          const tone = good ? 'bg-air-green' : 'bg-contested-red';
          return (
            <div key={label} className="grid grid-cols-[1fr_150px_1fr] items-center gap-3 text-xs">
              <div className="flex items-center gap-2">
                <strong className="w-28 font-mono tabular-nums text-slate-50"><Bidi>{formatRange(of(left))}</Bidi></strong>
                <span className="flex h-2.5 flex-1 justify-end overflow-hidden rounded-full bg-slate-800">
                  <span className={tone} style={{ width: `${(a / top) * 100}%` }} />
                </span>
              </div>
              <span className="text-center font-bold text-slate-200">{label}</span>
              <div className="flex items-center gap-2">
                <span className="flex h-2.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <span className={tone} style={{ width: `${(b / top) * 100}%` }} />
                </span>
                <strong className="w-28 text-left font-mono tabular-nums text-slate-50"><Bidi>{formatRange(of(right))}</Bidi></strong>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-slate-400">{T.fog}</p>
    </WideModal>
  );
}
