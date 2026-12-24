import { Shield, X } from 'lucide-react';
import { BATTLE_AR, countryNameAr, PLAIN_LABEL_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { getStrategicZoneById, type ActiveBattle } from '../sim-core';
import { TERRAIN_OBSTACLE_AR } from '../sim-core/terrainPenalty';
import type { BattleSideReport } from '../sim-core/warReport';
import { formatRange } from './IntelSection';
import { useSimStore } from './store';

/** The battle under the pointer in brief, and in full once clicked. */
export function BattleWindow({ battle, detailed, onClose }: { battle: ActiveBattle; detailed: boolean; onClose: () => void }) {
  const report = useSimStore((s) => s.playerDetail?.battleReports?.find((r) => r.battleId === battle.id));
  if (!report) return null;
  const [attacker, defender] = report.sides;
  const zone = getStrategicZoneById(battle.zoneId);
  const rows: [string, (side: BattleSideReport) => string][] = [
    [BATTLE_AR.divisions, (s) => formatRange(s.divisions)],
    [BATTLE_AR.men, (s) => formatRange(s.men)],
    [BATTLE_AR.casualties, (s) => formatRange(s.casualties)],
    ...(detailed
      ? ([
          [BATTLE_AR.power, (s) => formatRange(s.power)],
          [BATTLE_AR.air, (s) => `${s.airPct}%`],
          [BATTLE_AR.generals, (s) => s.generals.join('، ') || BATTLE_AR.noGeneral],
        ] as [string, (side: BattleSideReport) => string][])
      : []),
  ];

  return (
    <div
      dir="rtl"
      data-panel="battle"
      className={`pointer-events-auto fixed right-4 bottom-4 z-30 rounded-xl border border-contested-red/60 bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${detailed ? 'w-80' : 'w-64'}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
          <Shield size={13} />
          <span className="truncate">{zone?.nameAr ?? PLAIN_LABEL_AR.unknownZone}</span>
        </div>
        {detailed && (
          <button type="button" onClick={onClose} title={BATTLE_AR.close} className="text-slate-400 hover:text-slate-100">
            <X size={13} />
          </button>
        )}
      </div>

      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-rose-900/70">
        <div className="h-full bg-emerald-400 transition-all" style={{ width: `${Math.round(battle.progress)}%` }} />
      </div>

      <table className="mt-2 w-full text-[11px]">
        <thead>
          <tr className="font-bold">
            <th />
            <th className="text-emerald-300">{countryNameAr(attacker.country)}</th>
            <th className="text-rose-300">{countryNameAr(defender.country)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-t border-slate-800/70">
              <td className="py-0.5 text-slate-400">{label}</td>
              <td className="text-center tabular-nums text-slate-100">
                <Bidi>{value(attacker)}</Bidi>
              </td>
              <td className="text-center tabular-nums text-slate-100">
                <Bidi>{value(defender)}</Bidi>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-1.5 flex flex-wrap gap-1 border-t border-slate-800 pt-1.5 text-[11px]">
        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
          {BATTLE_AR.terrain}: {BATTLE_AR.terrainNames[report.terrain]}
        </span>
        {report.penalties.map((p) => (
          <span key={p.obstacle} className="rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">
            {TERRAIN_OBSTACLE_AR[p.obstacle]}: <Bidi>-{p.penaltyPct}%</Bidi>
          </span>
        ))}
        {battle.isAmphibious && <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-300">{BATTLE_AR.amphibious}</span>}
        {battle.isAirdrop && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-300">{BATTLE_AR.airdrop}</span>}
      </div>
    </div>
  );
}
