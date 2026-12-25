import { Swords, X } from 'lucide-react';
import { TankMapIcon } from '../assets/units/TankSvg';
import { BATTLE_AR, countryNameAr, formatSimDateAr, UI_AR } from '../i18n/ar';
import type { WarReport, WarSideReport } from '../sim-core/warReport';
import { formatRange } from './IntelSection';
import { OccupationPanel } from './OccupationPanel';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

/** Belligerents' divisions, nearness to surrender and real battle losses, one column each. */
function WarSummary({ report }: { report: WarReport | undefined }) {
  if (!report) return null;
  const rows: [string, (side: WarSideReport) => string][] = [
    [BATTLE_AR.divisions, (s) => formatRange(s.divisions)],
    [BATTLE_AR.capitulation, (s) => `${s.capitulationPct}%`],
    [BATTLE_AR.casualties, (s) => formatRange(s.men)],
    [BATTLE_AR.armor, (s) => formatRange(s.armor)],
    [BATTLE_AR.artillery, (s) => formatRange(s.artillery)],
    [BATTLE_AR.infantryGear, (s) => formatRange(s.infantryGear)],
  ];
  return (
    <table className="mt-1.5 w-full text-[11px]" dir="rtl">
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-t border-slate-800/70">
            <td className="py-0.5 text-slate-500">{label}</td>
            {report.sides.map((side) => (
              <td key={side.country} className="text-center tabular-nums text-slate-200">
                <Bidi>{value(side)}</Bidi>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function WarsDrawer() {
  const warsOpen = useSimStore((s) => s.warsOpen);
  const wars = useSimStore((s) => s.wars);
  const reports = useSimStore((s) => s.playerDetail?.warReports);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setWarsOpen = useSimStore((s) => s.setWarsOpen);

  if (!warsOpen) return null;

  return (
    <section className="fixed top-[104px] right-3 z-25 flex max-h-[calc(100vh-220px)] w-[320px] flex-col overflow-hidden rounded-xl border border-contested-red/45 bg-surface/95 shadow-2xl backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
          <Swords size={15} className="text-contested-red" />
          <span>
            {UI_AR.activeWars} (<span className="font-mono tabular-nums">{wars.length}</span>)
          </span>
        </div>
        <button
          type="button"
          onClick={() => setWarsOpen(false)}
          aria-label={UI_AR.close}
          className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-panel text-slate-400 transition duration-150 hover:border-gold/50 hover:text-slate-100"
        >
          <X size={13} />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {wars.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-panel/60 px-3 py-5 text-center text-xs text-slate-400">
            {UI_AR.noActiveWars}
          </div>
        ) : (
          wars.map((w) => {
            const pct = Math.max(0, Math.min(100, ((w.front + 100) / 200) * 100));
            return (
              <div
                key={w.id}
                className="rounded-lg border border-border bg-panel/90 p-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2 font-bold">
                  <button
                    type="button"
                    onClick={() => selectCountry(w.attacker)}
                    className="flex items-center gap-1.5 text-rose-300 hover:underline"
                  >
                    <TankMapIcon color="#fb7185" size={16} />
                    <span>{countryNameAr(w.attacker)}</span>
                  </button>
                  <span className="text-[11px] text-slate-500">ضد</span>
                  <button
                    type="button"
                    onClick={() => selectCountry(w.defender)}
                    className="flex items-center gap-1.5 text-sky-300 hover:underline"
                  >
                    <span>{countryNameAr(w.defender)}</span>
                    <TankMapIcon color="#38bdf8" size={16} />
                  </button>
                </div>

                {/* Frontline Progress Bar */}
                <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-gradient-to-l from-rose-500 to-amber-500 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                  <div className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-slate-200/70" />
                </div>

                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>بدأت: {formatSimDateAr(w.startDay)}</span>
                  <span title={BATTLE_AR.frontHint}>
                    {Math.abs(w.front) < 1 ? (
                      BATTLE_AR.frontEven
                    ) : (
                      <strong className={w.front > 0 ? 'text-rose-300' : 'text-sky-300'}>
                        <Bidi>{BATTLE_AR.frontLead(countryNameAr(w.front > 0 ? w.attacker : w.defender), Math.abs(Math.round(w.front)))}</Bidi>
                      </strong>
                    )}
                  </span>
                </div>
                <WarSummary report={reports?.find((r) => r.warId === w.id)} />
              </div>
            );
          })
        )}

        <OccupationPanel />
      </div>
    </section>
  );
}
