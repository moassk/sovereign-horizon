import { Info, Users } from 'lucide-react';
import { DIPLOMACY_DISABLED_AR, MILITARY_TAB_AR, SIDE_PANEL_AR, ppAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import {
  CONSCRIPTION_LAW_DEFS,
  CONSCRIPTION_LAWS,
  computeMaxManpowerForLaw,
  type ConscriptionLawId,
} from '../../sim-core';
import { compactNumber } from '../TopBar';

export interface ConscriptionLawDiff {
  manpowerDelta: number;
  factoryDeltaPct: number;
  incomeDeltaPct: number;
  stabilityDelta: number;
}

/** Exact numeric difference when switching from `currentLaw` to `targetLaw`. */
export function computeConscriptionDiff(
  currentLaw: ConscriptionLawId,
  targetLaw: ConscriptionLawId,
  popM: number,
): ConscriptionLawDiff {
  const cur = CONSCRIPTION_LAW_DEFS[currentLaw];
  const tgt = CONSCRIPTION_LAW_DEFS[targetLaw];
  return {
    manpowerDelta: computeMaxManpowerForLaw(popM, targetLaw) - computeMaxManpowerForLaw(popM, currentLaw),
    factoryDeltaPct: Math.round((cur.factoryOutputPenalty - tgt.factoryOutputPenalty) * 100),
    incomeDeltaPct: Math.round((cur.incomePenalty - tgt.incomePenalty) * 100),
    stabilityDelta: cur.stabilityPenalty - tgt.stabilityPenalty,
  };
}

function fmtNum(v: number): string {
  return Math.max(0, Math.round(v)).toLocaleString('en-US');
}

function DiffChip({ label, value, suffix = '' }: { label: string; value: number; suffix?: string }) {
  if (value === 0) return null;
  const good = value > 0;
  const sign = good ? '+' : '';
  const display =
    suffix === '' && Math.abs(value) >= 1000
      ? `${sign}${compactNumber(value)}`
      : `${sign}${value}${suffix}`;
  return (
    <span
      className={`rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
        good
          ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300'
          : 'border-rose-500/40 bg-rose-500/12 text-rose-300'
      }`}
    >
      <Bidi>
        {label}: {display}
      </Bidi>
    </span>
  );
}

interface ConscriptionSectionProps {
  conscriptionLaw: ConscriptionLawId;
  manpowerPool: number;
  manpowerUsed: number;
  manpowerMax: number;
  popM: number;
  pp: number;
  isPlayer: boolean;
  onSelectLaw: (lawId: ConscriptionLawId) => void;
}

/**
 * Conscription & Manpower card:
 * - Highlights the current law clearly
 * - Explains "في الخدمة" (in service) in plain Arabic
 * - Lists every other law with exact green (+) and red (-) diffs vs the current law
 */
export function ConscriptionSection({
  conscriptionLaw,
  manpowerPool,
  manpowerUsed,
  manpowerMax,
  popM,
  pp,
  isPlayer,
  onSelectLaw,
}: ConscriptionSectionProps) {
  const C = SIDE_PANEL_AR.conscription;
  const currentDef = CONSCRIPTION_LAW_DEFS[conscriptionLaw];
  const poolPct = manpowerMax > 0 ? Math.min(100, Math.round((manpowerPool / manpowerMax) * 100)) : 0;
  const usedPct = manpowerMax > 0 ? Math.min(100 - poolPct, Math.round((manpowerUsed / manpowerMax) * 100)) : 0;
  const otherLaws = CONSCRIPTION_LAWS.filter((id) => id !== conscriptionLaw);

  return (
    <section className="space-y-2.5 rounded-xl border border-border bg-panel/85 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
          <Users size={14} className="text-sky-400" />
          <span>{C.title}</span>
        </div>
        <span className="rounded-full border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
          {currentDef.nameAr}
        </span>
      </div>

      {/* Manpower numbers + clear "في الخدمة" explanation */}
      <div className="grid grid-cols-3 gap-1.5 text-center">
        <div className="rounded-lg border border-border bg-surface/80 p-2">
          <div className="text-[11px] text-slate-400">{C.availableLabel}</div>
          <div className="mt-0.5 font-mono text-xs font-bold text-emerald-300">{fmtNum(manpowerPool)}</div>
        </div>
        <div className="rounded-lg border border-amber-500/35 bg-surface/80 p-2">
          <div className="text-[11px] font-bold text-amber-300">{C.inServiceLabel}</div>
          <div className="mt-0.5 font-mono text-xs font-bold text-amber-200">{fmtNum(manpowerUsed)}</div>
        </div>
        <div className="rounded-lg border border-border bg-surface/80 p-2">
          <div className="text-[11px] text-slate-400">{C.maxLabel}</div>
          <div className="mt-0.5 font-mono text-xs font-bold text-sky-300">{fmtNum(manpowerMax)}</div>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
        <div className="flex h-full w-full">
          <div className="h-full bg-emerald-400/90 transition-all" style={{ width: `${poolPct}%` }} />
          <div className="h-full bg-amber-400/80 transition-all" style={{ width: `${usedPct}%` }} />
        </div>
      </div>

      <div className="flex items-start gap-1.5 rounded-lg border border-sky-500/25 bg-sky-950/25 px-2.5 py-1.5 text-[11px] leading-relaxed text-slate-300">
        <Info size={13} className="mt-0.5 shrink-0 text-sky-400" />
        <span>{C.inServiceExplain}</span>
      </div>

      {/* Current Law Summary Card */}
      <div className="rounded-lg border border-emerald-500/50 bg-emerald-950/25 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-200">{currentDef.nameAr}</span>
          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
            {C.currentBadge}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-slate-300">
          <Bidi>{currentDef.descAr}</Bidi>
        </p>
      </div>

      {/* Other Laws with exact green/red diffs */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold text-slate-300">{C.otherLaws}</div>
        {otherLaws.map((lawId) => {
          const lDef = CONSCRIPTION_LAW_DEFS[lawId];
          const diff = computeConscriptionDiff(conscriptionLaw, lawId, popM);
          const canAfford = pp >= lDef.ppCost;
          const canSwitch = isPlayer && canAfford;
          return (
            <button
              key={lawId}
              type="button"
              disabled={!canSwitch}
              title={
                !isPlayer
                  ? MILITARY_TAB_AR.lawActive
                  : canAfford
                    ? `${C.enact}: ${lDef.nameAr}`
                    : DIPLOMACY_DISABLED_AR.needPp(lDef.ppCost, pp)
              }
              onClick={() => onSelectLaw(lawId)}
              className={`flex w-full flex-col items-start gap-1.5 rounded-lg border px-2.5 py-2 text-right transition duration-150 ${
                canSwitch
                  ? 'border-border bg-surface/85 text-slate-200 hover:border-gold/60 hover:bg-surface'
                  : 'cursor-not-allowed border-border/60 bg-surface/40 text-slate-500 opacity-70'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">{lDef.nameAr}</span>
                <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-violet-200">
                  {ppAr(lDef.ppCost)}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                <DiffChip label={C.manpowerDiff} value={diff.manpowerDelta} />
                <DiffChip label={C.factoryDiff} value={diff.factoryDeltaPct} suffix="%" />
                <DiffChip label={C.incomeDiff} value={diff.incomeDeltaPct} suffix="%" />
                <DiffChip label={C.stabilityDiff} value={diff.stabilityDelta} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
