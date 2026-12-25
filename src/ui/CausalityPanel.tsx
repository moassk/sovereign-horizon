import { useMemo, useState } from 'react';
import { GitBranch, X } from 'lucide-react';
import { formatCausalEventAr, formatSimDateAr, UI_AR, countAr } from '../i18n/ar';
import { causalTrace, type CausalEvent } from '../sim-core';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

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
  'deterrence_doctrine_changed',
  'strategic_munitions_produced',
  'escalation_alert',
  'deterrence_standoff',
  'crisis_deescalated',
  'bloc_collective_defense',
  'nemesis_counter_move',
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
  'economic_cycle_shift',
  'corruption_drain',
  'budget_pillar_shift',
  'foreign_investment',
  'arms_market_purchase',
  'tank_export_listed',
  'tank_export_sold',
  'opec_vote_passed',
  'oil_price_shock',
]);

const DECISION_KINDS = new Set([
  'focus_completed',
  'alliance_formed',
  'satellite_unlocked',
  'newspaper_decision',
  'bloc_vote_passed',
  'crisis_started',
  'crisis_ended',
  'leader_succession',
]);

function toneBorder(ev: CausalEvent): string {
  if (WAR_KINDS.has(ev.kind) || ev.kind === 'stability_drop' || ev.kind === 'campaign_defeat')
    return 'border-r-rose-400/80';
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
  const causalLinks = useSimStore((s) => s.causalLinks);
  const selected = useSimStore((s) => s.selectedCountry);
  const selectedEventId = useSimStore((s) => s.selectedEventId);
  const selectEvent = useSimStore((s) => s.selectEvent);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setCausalityOpen = useSimStore((s) => s.setCausalityOpen);

  const effectCountByCause = useMemo(() => {
    const counts = new Map<number, number>();
    for (const edge of causalLinks) {
      counts.set(edge.causeId, (counts.get(edge.causeId) ?? 0) + 1);
    }
    if (counts.size === 0) {
      for (const ev of events) {
        for (const cid of ev.causes) {
          counts.set(cid, (counts.get(cid) ?? 0) + 1);
        }
      }
    }
    return counts;
  }, [events, causalLinks]);

  const filtered = useMemo(() => {
    const out: CausalEvent[] = [];
    for (let i = events.length - 1; i >= 0 && out.length < 70; i--) {
      const ev = events[i];
      if (filter === 'selected' && ev.countryIndex !== selected && ev.targetIndex !== selected) continue;
      if (filter === 'war' && !WAR_KINDS.has(ev.kind)) continue;
      if (filter === 'economy' && !ECON_KINDS.has(ev.kind)) continue;
      if (filter === 'focus' && !DECISION_KINDS.has(ev.kind)) continue;
      out.push(ev);
    }
    return out;
  }, [events, filter, selected]);

  const trace = useMemo(() => {
    if (selectedEventId === null) return null;
    const g = causalTrace(events, selectedEventId, 5, causalLinks);
    return g.focus ? g : null;
  }, [events, selectedEventId, causalLinks]);

  if (!open) return null;

  return (
    <aside className="fixed top-[104px] bottom-[136px] left-[276px] z-25 flex w-[340px] max-w-[calc(100vw-288px)] flex-col overflow-hidden rounded-xl border border-slate-700/75 bg-[#0b1120]/92 shadow-2xl backdrop-blur-md">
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
          ><Bidi>
            {label}
          </Bidi></button>
        ))}
      </div>

      {/* Selected Event Bidirectional Causal Graph (`causeId -> effectId`) */}
      {trace && trace.focus && (
        <div className="max-h-[46%] overflow-y-auto border-b border-cyan-500/30 bg-slate-900/90 p-3">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-cyan-300">
            <span>سلسلة الأسباب والنتائج</span>
            <button
              type="button"
              onClick={() => selectEvent(null)}
              className="text-[11px] text-slate-400 hover:text-slate-200"
            >
              إخفاء
            </button>
          </div>
          <div className="space-y-1.5">
            {/* Focus event */}
            <div className="rounded-lg border border-cyan-400/50 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] text-slate-100">
              <div className="mb-0.5 flex items-center justify-between text-[11px]">
                <span className="font-bold text-cyan-300">الحدث المختار</span>
                <span className="font-mono text-slate-400">
                  {formatSimDateAr(trace.focus.day)} · #{trace.focus.id}
                </span>
              </div>
              <div>{formatCausalEventAr(trace.focus)}</div>
              {trace.links.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {trace.links.slice(0, 6).map((edge) => (
                    <span
                      key={`${edge.causeId}-${edge.effectId}`}
                      dir="ltr"
                      className="rounded bg-slate-950/80 px-1.5 py-0.5 font-mono text-[11px] text-cyan-300/90"
                    >
                      #{edge.causeId} → #{edge.effectId}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Upstream Causes */}
            {trace.ancestors.map((node, idx) => (
              <button
                key={`anc-${node.id}`}
                type="button"
                onClick={() => {
                  selectEvent(node.id);
                  if (node.countryIndex >= 0) selectCountry(node.countryIndex);
                }}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/75 px-2.5 py-1.5 text-right text-[11px] text-slate-300 transition hover:border-amber-400/50"
              >
                <div className="mb-0.5 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-amber-300">السبب #{idx + 1}</span>
                  <span className="font-mono text-slate-500">
                    {formatSimDateAr(node.day)} · #{node.id}
                  </span>
                </div>
                <div>{formatCausalEventAr(node)}</div>
              </button>
            ))}

            {/* Downstream Effects (`causeId -> effectId`) */}
            {trace.descendants.slice(0, 5).map((node, idx) => (
              <button
                key={`desc-${node.id}`}
                type="button"
                onClick={() => {
                  selectEvent(node.id);
                  if (node.countryIndex >= 0) selectCountry(node.countryIndex);
                }}
                className="w-full rounded-lg border border-emerald-500/30 bg-emerald-950/25 px-2.5 py-1.5 text-right text-[11px] text-slate-200 transition hover:border-emerald-400/60"
              >
                <div className="mb-0.5 flex items-center justify-between text-[11px]">
                  <span className="font-bold text-emerald-300">أثر لاحق #{idx + 1}</span>
                  <span className="font-mono text-slate-400">
                    {formatSimDateAr(node.day)} · #{node.id}
                  </span>
                </div>
                <div>{formatCausalEventAr(node)}</div>
              </button>
            ))}

            {trace.ancestors.length === 0 && (
              <div className="text-[11px] text-slate-400">{UI_AR.rootCause}</div>
            )}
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
          filtered.map((ev) => {
            const outCount = effectCountByCause.get(ev.id) ?? 0;
            return (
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
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>{formatSimDateAr(ev.day)}</span>
                  <div className="flex items-center gap-1.5">
                    {ev.causes.length > 0 && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                        {countAr(ev.causes.length, 'سبب واحد', 'سببان', 'أسباب', 'سببًا', 'سبب')}
                      </span>
                    )}
                    {outCount > 0 && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        {countAr(outCount, 'أثر واحد', 'أثران', 'آثار', 'أثرًا', 'أثر')}
                      </span>
                    )}
                    <span className="font-mono text-slate-500">#{ev.id}</span>
                  </div>
                </div>
                <div className="mt-1 text-slate-100">{formatCausalEventAr(ev)}</div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
