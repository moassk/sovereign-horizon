import { Trophy } from 'lucide-react';
import { COUNTRIES } from '../data';
import { Bidi } from '../i18n/numberFormat';
import { VICTORY_AR } from '../i18n/ar';
import { VICTORY_PATH_LABELS_AR } from '../sim-core';
import { INTERNAL_COLLAPSE_DAYS, REGIONAL_ALLIANCE_SIZE } from '../sim-core/victory';
import { useSimStore } from './store';

/** The three player victory paths, and how far the strongest rival has developed. */
export function VictoryPanel() {
  const v = useSimStore((s) => s.victory);
  const rival = v.topAiRival && COUNTRIES[v.topAiRival.countryIndex] ? v.topAiRival : null;

  const paths = [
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

  return (
    <section className="space-y-2 border-t border-slate-800 pt-3" dir="rtl">
      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
        <Trophy size={14} />
        <span>{VICTORY_AR.title}</span>
      </div>
      <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/75 p-2.5 text-[11px]">
        {paths.map((p, i) => (
          <div key={p.id}>
            <div className="flex justify-between">
              <span className="font-semibold text-slate-200">
                {i + 1}. {VICTORY_PATH_LABELS_AR[p.id]}
              </span>
              <strong className="text-slate-100">
                <Bidi>{p.pct}%</Bidi>
              </strong>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className={`h-full ${p.bar}`} style={{ width: `${p.pct}%` }} />
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">
              <Bidi>{p.detail}</Bidi>
            </div>
          </div>
        ))}
        {rival && (
          <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-rose-200">
            <Bidi>
              {VICTORY_AR.rival(COUNTRIES[rival.countryIndex].nameAr, VICTORY_PATH_LABELS_AR[rival.path], rival.pct)}
            </Bidi>
          </div>
        )}
        {v.lowStabilityDays > 0 && (
          <div className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2 py-1 font-bold text-rose-200">
            <Bidi>{VICTORY_AR.collapse(v.lowStabilityDays, INTERNAL_COLLAPSE_DAYS)}</Bidi>
          </div>
        )}
      </div>
    </section>
  );
}
