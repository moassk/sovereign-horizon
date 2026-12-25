import { Trophy } from 'lucide-react';
import { COUNTRIES } from '../data';
import { Bidi } from '../i18n/numberFormat';
import { U6_AR, VICTORY_AR } from '../i18n/ar';
import { VICTORY_PATH_LABELS_AR, type CountryDetailView } from '../sim-core';
type VictoryPathProgress = NonNullable<CountryDetailView['victoryProgress']>[number];
import { INTERNAL_COLLAPSE_DAYS, REGIONAL_ALLIANCE_SIZE } from '../sim-core/victory';
import { useSimStore } from './store';

function formatCondVal(val: number | null, unit: 'pct' | 'count' | 'rank' | 'score'): string {
  if (val === null) return '—';
  if (unit === 'pct') return `${Math.round(val * 10) / 10}%`;
  if (unit === 'rank') return `#${Math.round(val)}`;
  if (unit === 'score') return val >= 1 ? 'نعم' : 'لا';
  return String(Math.round(val));
}

/** Shared body used by both VictoryPanel (Inspector) and the TopBar Victory Popover. */
export function VictoryPathsContent({ compact = false }: { compact?: boolean }) {
  const v = useSimStore((s) => s.victory);
  const progress = useSimStore((s) => s.playerDetail?.victoryProgress);
  const rival = v.topAiRival && COUNTRIES[v.topAiRival.countryIndex] ? v.topAiRival : null;

  const fallbackPaths = [
    {
      id: 'economic' as const,
      pct: v.economicPct,
      bar: 'bg-emerald-400',
      detail: VICTORY_AR.economic(v.gdpSharePct, v.targetGdpSharePct),
    },
    {
      id: 'bloc' as const,
      pct: v.blocPct,
      bar: 'bg-sky-400',
      detail: VICTORY_AR.regional(v.allianceMembers, REGIONAL_ALLIANCE_SIZE, v.leadsAlliance, v.inStrongestAlliance),
    },
    {
      id: 'military' as const,
      pct: v.militaryPct,
      bar: 'bg-amber-400',
      detail: VICTORY_AR.security(v.chokepointsHeld, v.chokepointsTotal, v.milRank, v.capitalKept),
    },
  ];

  const byPath = new Map<VictoryPathProgress['path'], VictoryPathProgress>(
    (progress ?? []).map((p) => [p.path, p]),
  );

  return (
    <div className="space-y-2.5 text-[11px]" dir="rtl">
      {fallbackPaths.map((p, i) => {
        const real = byPath.get(p.id);
        return (
          <div key={p.id}>
            <div className="flex justify-between">
              <span className="font-semibold text-slate-200">
                {i + 1}. {real?.labelAr ?? VICTORY_PATH_LABELS_AR[p.id]}
              </span>
              <strong className="text-slate-100">
                <Bidi>{p.pct}%</Bidi>
              </strong>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full ${p.bar}`} style={{ width: `${p.pct}%` }} />
            </div>
            {real && real.conditions.length > 0 ? (
              <div className="mt-1 space-y-0.5 text-[11px] text-slate-400">
                {real.conditions.map((c) => (
                  <div key={c.labelAr} className="flex items-center justify-between gap-2">
                    <span className={c.met ? 'text-emerald-300' : 'text-slate-400'}>{c.labelAr}</span>
                    <span className="font-mono tabular-nums text-slate-200">
                      <Bidi>
                        {c.value2000 !== null ? `${U6_AR.victory.year2000}: ${formatCondVal(c.value2000, c.unit)} · ` : ''}
                        {U6_AR.victory.now}: {formatCondVal(c.now, c.unit)} / {formatCondVal(c.target, c.unit)}
                      </Bidi>
                    </span>
                  </div>
                ))}
                {real.daysRequired > 0 && (
                  <div className="mt-1">
                    <div className="flex justify-between text-[11px] text-amber-200">
                      <span><Bidi>{U6_AR.victory.holdBar(real.daysHeld, real.daysRequired)}</Bidi></span>
                      <span><Bidi>{Math.min(100, Math.round((real.daysHeld / real.daysRequired) * 100))}%</Bidi></span>
                    </div>
                    <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full bg-gold"
                        style={{ width: `${Math.min(100, Math.round((real.daysHeld / real.daysRequired) * 100))}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-0.5 text-[11px] text-slate-400">
                <Bidi>{p.detail}</Bidi>
              </div>
            )}
          </div>
        );
      })}

      {/* Great powers show ONLY a development indicator — never victory conditions or a race */}
      {rival && (
        <div className="rounded-md border border-sky-500/30 bg-sky-500/10 px-2 py-1 text-sky-200">
          <Bidi>
            {U6_AR.victory.devIndicator} — <strong>{COUNTRIES[rival.countryIndex].nameAr}</strong>: {rival.pct}%
          </Bidi>
        </div>
      )}

      {v.lowStabilityDays > 0 && (
        <div className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2 py-1 font-bold text-rose-200">
          <Bidi>{VICTORY_AR.collapse(v.lowStabilityDays, INTERNAL_COLLAPSE_DAYS)}</Bidi>
        </div>
      )}
      {!compact && null}
    </div>
  );
}

/** The three player victory paths, and the development indicator for major powers. */
export function VictoryPanel() {
  return (
    <section className="space-y-2 border-t border-slate-800 pt-3" dir="rtl">
      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
        <Trophy size={14} />
        <span>{VICTORY_AR.title}</span>
      </div>
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
        <VictoryPathsContent />
      </div>
    </section>
  );
}
