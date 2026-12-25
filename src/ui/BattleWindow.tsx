import { Compass, Flame, Lock, Shield, ShieldAlert, Swords, X } from 'lucide-react';
import { BATTLE_AR, countryNameAr, PLAIN_LABEL_AR, U6_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { getStrategicZoneById, type ActiveBattle } from '../sim-core';
import { TERRAIN_OBSTACLE_AR } from '../sim-core/terrainPenalty';
import type { BattleSideReport } from '../sim-core/warReport';
import { officerName } from './commanderCard';
import { formatRange } from './IntelSection';
import { useSimStore } from './store';

/** The battle under the pointer in brief, and in full once clicked. */
export function BattleWindow({ battle, detailed, onClose }: { battle: ActiveBattle; detailed: boolean; onClose: () => void }) {
  const report = useSimStore((s) => s.playerDetail?.battleReports?.find((r) => r.battleId === battle.id));
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const day = useSimStore((s) => s.day);
  const drawerOpen = useSimStore((s) => s.selectedCountry !== null);
  if (!report) return null;
  const defending = battle.defenderIndex === playerCountry;
  const involved = defending || battle.attackerIndex === playerCountry;
  const attackerPct = Math.round(battle.progress);
  const [attacker, defender] = report.sides;
  const zone = getStrategicZoneById(battle.zoneId);

  // Derive live tactical modifiers from the player's participating divisions and generals in this zone.
  const myDivsHere = (playerDetail?.divisions ?? []).filter(
    (d) => d.zoneId === battle.zoneId || d.targetZoneId === battle.zoneId,
  );
  const avgEntrench = myDivsHere.length
    ? Math.round(myDivsHere.reduce((s, d) => s + Math.min(30, (d.entrenchDays ?? 0) * 2), 0) / myDivsHere.length)
    : 0;
  const anyEncircled = myDivsHere.some((d) => (d.encircledDays ?? 0) > 0);
  const anyRetreatShock = myDivsHere.some((d) => (d.noRecoveryUntilDay ?? 0) >= day);
  const maxPlanBonus = (playerDetail?.generals ?? []).reduce(
    (best, g) => Math.max(best, g.planBonusPct ?? 0),
    0,
  );
  const flankDirs = new Set(myDivsHere.map((d) => d.zoneId)).size;
  const flankingPct = flankDirs >= 4 ? 60 : flankDirs === 3 ? 30 : flankDirs === 2 ? 15 : 0;
  const rows: [string, (side: BattleSideReport) => string][] = [
    [BATTLE_AR.divisions, (s) => formatRange(s.divisions)],
    [BATTLE_AR.men, (s) => formatRange(s.men)],
    [BATTLE_AR.casualties, (s) => formatRange(s.casualties)],
    ...(detailed
      ? ([
          [BATTLE_AR.power, (s) => formatRange(s.power)],
          [BATTLE_AR.air, (s) => `${s.airPct}%`],
          [BATTLE_AR.generals, (s) => s.generals.map(officerName).join('، ') || BATTLE_AR.noGeneral],
        ] as [string, (side: BattleSideReport) => string][])
      : []),
  ];

  return (
    <div
      dir="rtl"
      data-panel="battle"
      className={`pointer-events-auto fixed z-30 ${drawerOpen ? 'right-[396px] bottom-32' : 'right-4 bottom-4'} rounded-xl border border-contested-red/60 bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${detailed ? 'w-80' : 'w-64'}`}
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

      <div className="mt-2 text-[11px] font-bold text-slate-100" title={BATTLE_AR.progressHint}>
        <Bidi>{involved ? BATTLE_AR.ourProgress : BATTLE_AR.attackerProgress} {defending ? 100 - attackerPct : attackerPct}%</Bidi>
      </div>
      {/* The attacker's share is on the right, under its column; our own share is always green. */}
      <div className={`mt-1 h-2 w-full overflow-hidden rounded-full ${defending ? 'bg-emerald-400' : 'bg-rose-900/70'}`}>
        <div
          className={`h-full transition-all ${defending ? 'border-l-2 border-surface bg-rose-700' : 'bg-emerald-400'}`}
          style={{ width: `${attackerPct}%` }}
        />
      </div>
      {detailed && <div className="mt-1 text-[11px] leading-snug text-slate-400"><Bidi>{BATTLE_AR.progressHint}</Bidi></div>}

      <table className="mt-2 w-full text-[11px]">
        <thead>
          <tr className="font-bold">
            <th />
            <th className={defending ? 'text-rose-300' : 'text-emerald-300'}>{countryNameAr(attacker.country)} ({BATTLE_AR.attacker})</th>
            <th className={defending ? 'text-emerald-300' : 'text-rose-300'}>{countryNameAr(defender.country)} ({BATTLE_AR.defender})</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-t border-slate-800/70">
              <td className="whitespace-nowrap py-0.5 pl-2 text-slate-400" title={label === BATTLE_AR.power ? BATTLE_AR.powerHint : undefined}>{label}</td>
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
        <span className="inline-flex items-center gap-1 rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
          <Compass size={11} className="text-sky-300" />
          {BATTLE_AR.terrain}: {BATTLE_AR.terrainNames[report.terrain]}
        </span>
        {flankingPct > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-emerald-200">
            <Swords size={11} />
            {U6_AR.battle.flanking}: <Bidi>+{flankingPct}%</Bidi>
          </span>
        )}
        {avgEntrench > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-sky-500/20 px-1.5 py-0.5 text-sky-200">
            <Shield size={11} />
            {U6_AR.battle.entrenchment}: <Bidi>+{avgEntrench}%</Bidi>
          </span>
        )}
        {maxPlanBonus > 0 && (
          <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
            <Flame size={11} />
            {U6_AR.battle.planBonus}: <Bidi>+{Math.round(maxPlanBonus)}%</Bidi>
          </span>
        )}
        {anyEncircled && (
          <span className="inline-flex items-center gap-1 rounded bg-rose-500/25 px-1.5 py-0.5 font-bold text-rose-200">
            <Lock size={11} />
            {U6_AR.battle.encirclement}
          </span>
        )}
        {anyRetreatShock && (
          <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-rose-200">
            <ShieldAlert size={11} />
            {U6_AR.battle.retreatShock}
          </span>
        )}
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
