import { useMemo, useState } from 'react';
import { GitBranch, X } from 'lucide-react';
import { formatCausalEventAr, formatSimDateAr, UI_AR } from '../i18n/ar';
import { causalChain, type CausalEvent } from '../sim-core';
import { useSimStore } from './store';

type FilterMode = 'all' | 'selected' | 'war' | 'economy' | 'focus';

const WAR_KINDS = new Set([
  'war_declared',
  'war_ended',
  'front_shift',
  'ammo_depleted',
  'interceptors_depleted',
  'force_recruited',
  'ammo_stockpiled',
  'arms_leverage_cutoff',
  'tank_designed',
  'cyber_op_launched',
  'cyber_op_detected',
  'shadow_false_flag_misattributed',
  'shadow_false_flag_exposed',
]);

const ECON_KINDS = new Set([
  'energy_shock',
  'price_shock',
  'inflation_spike',
  'inflation_cooled',
  'debt_stress',
  'gdp_expansion',
  'gdp_contraction',
  'policy_change',
  'sanctions_imposed',
  'sanctions_lifted',
  'industry_upgraded',
  'unsc_resolution_passed',
  'unsc_resolution_vetoed',
  'unsc_lobby_success',
  'leader_trait_impact',
]);

function toneBorder(ev: CausalEvent): string {
  if (WAR_KINDS.has(ev.kind) || ev.kind === 'stability_drop') return 'border-r-rose-400/80';
  if (ev.kind === 'focus_completed' || ev.kind === 'victory_achieved' || ev.kind === 'satellite_unlocked')
    return 'border-r-amber-400/85';
  if (ev.kind === 'gdp_expansion' || ev.kind === 'alliance_formed' || ev.kind === 'stability_recovery')
    return 'border-r-emerald-400/80';
  if (ECON_KINDS.has(ev.kind)) return 'border-r-sky-400/80';
  return 'border-r-slate-500';
}

export function CausalityPanel() {
  const [filter, setFilter] = useState<FilterMode>('all');
  const open = useSimStore((s) => s.causalityOpen);
  const events = useSimStore((s) => s.events);
  const selected = useSimStore((s) => s.selectedCountry);
  const selectedEventId = useSimStore((s) => s.selectedEventId);
  const selectEvent = useSimStore((s) => s.selectEvent);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setCausalityOpen = useSimStore((s) => s.setCausalityOpen);

  const filtered = useMemo(() => {
    const out: CausalEvent[] = [];
    for (let i = events.length - 1; i >= 0 && out.length < 70; i--) {
      const ev = events[i];
      if (filter === 'selected' && ev.countryIndex !== selected && ev.targetIndex !== selected) continue;
      if (filter === 'war' && !WAR_KINDS.has(ev.kind)) continue;
      if (filter === 'economy' && !ECON_KINDS.has(ev.kind)) continue;
      if (
        filter === 'focus' &&
        ev.kind !== 'focus_completed' &&
        ev.kind !== 'alliance_formed' &&
        ev.kind !== 'satellite_unlocked'
      )
        continue;
      out.push(ev);
    }
    return out;
  }, [events, filter, selected]);

  const chain = useMemo(() => {
    if (selectedEventId === null) return [];
    return causalChain(events, selectedEventId, 5);
  }, [events, selectedEventId]);

  if (!open) return null;

  return (
    <aside className="fixed top-20 bottom-20 left-3 z-25 flex w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-slate-700/75 bg-[#0b1120]/92 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
          <GitBranch size={15} className="text-cyan-400" />
          <h2>عدسة السببية — {UI_AR.whyHappened}</h2>
        </div>
        <button
          type="button"
          onClick={() => setCausalityOpen(false)}
          aria-label={UI_AR.close}
          className="flex h-6 w-6 items-center justify-center rounded-md border border-slate-700 text-slate-400 hover:text-slate-100"
        >
          <X size={13} />
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 border-b border-slate-800/80 px-3 py-2">
        {(
          [
            ['all', 'الكل'],
            ['selected', 'الدولة'],
            ['war', 'الحروب'],
            ['economy', 'الاقتصاد'],
            ['focus', 'قرارات'],
          ] as Array<[FilterMode, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setFilter(id)}
            className={`flex-1 rounded-md px-1.5 py-1 text-[11px] font-bold transition ${
              filter === id
                ? 'bg-cyan-500/20 text-cyan-200'
                : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Selected Event Causal Chain ("Why did this happen?") */}
      {chain.length > 0 && (
        <div className="border-b border-cyan-500/30 bg-slate-900/90 p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-cyan-300">
            <span>سلسلة الأسباب والنتائج</span>
            <button
              type="button"
              onClick={() => selectEvent(null)}
              className="text-[10px] text-slate-400 hover:text-slate-200"
            >
              إخفاء
            </button>
          </div>
          <div className="space-y-1.5">
            {chain.map((node, idx) => (
              <div
                key={node.id}
                className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                  idx === 0
                    ? 'border-cyan-400/50 bg-cyan-500/10 text-slate-100'
                    : 'border-slate-700/80 bg-slate-950/75 text-slate-300'
                }`}
              >
                <div className="mb-0.5 flex items-center justify-between text-[10px]">
                  <span className={idx === 0 ? 'font-bold text-cyan-300' : 'font-bold text-amber-300'}>
                    {idx === 0 ? 'الأثر' : `السبب #${idx}`}
                  </span>
                  <span className="text-slate-500">
                    {formatSimDateAr(node.day)} · #{node.id}
                  </span>
                </div>
                <div>{formatCausalEventAr(node)}</div>
              </div>
            ))}
            {chain.length === 1 && <div className="text-[10px] text-slate-400">{UI_AR.rootCause}</div>}
          </div>
        </div>
      )}

      {/* Event Feed */}
      <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-800 bg-slate-900/40 px-3 py-5 text-center text-xs text-slate-400">
            {UI_AR.noEventsYet}
          </div>
        ) : (
          filtered.map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() => {
                selectEvent(ev.id);
                if (ev.countryIndex >= 0) selectCountry(ev.countryIndex);
              }}
              className={`w-full rounded-lg border border-r-2 p-2 text-right text-xs transition ${toneBorder(ev)} ${
                selectedEventId === ev.id
                  ? 'border-cyan-400/60 bg-cyan-500/12'
                  : 'border-slate-800 bg-slate-900/75 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span>{formatSimDateAr(ev.day)}</span>
                <div className="flex items-center gap-1.5">
                  {ev.causes.length > 0 && (
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                      {ev.causes.length} سبب
                    </span>
                  )}
                  <span className="font-mono text-slate-500">#{ev.id}</span>
                </div>
              </div>
              <div className="mt-1 text-slate-100">{formatCausalEventAr(ev)}</div>
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
