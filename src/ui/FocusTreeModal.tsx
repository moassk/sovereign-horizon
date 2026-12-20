import { CheckCircle2, Clock, Landmark, Lock, Play, Satellite, X } from 'lucide-react';
import { COUNTRIES, getCountryProfile, type FocusBranchId, type FocusNode } from '../data';
import { UI_AR } from '../i18n/ar';
import { ALL_SATELLITE_IDS, SATELLITE_LABELS_AR } from '../sim-core';
import { useSimStore } from './store';

const BRANCH_ORDER: FocusBranchId[] = ['historical', 'industrial', 'deterrence'];

const BRANCH_STYLE: Record<FocusBranchId, { border: string; head: string; badge: string }> = {
  historical: {
    border: 'border-emerald-500/30',
    head: 'text-emerald-300',
    badge: 'bg-emerald-500/15 text-emerald-300',
  },
  industrial: {
    border: 'border-amber-500/30',
    head: 'text-amber-300',
    badge: 'bg-amber-500/15 text-amber-300',
  },
  deterrence: {
    border: 'border-sky-500/30',
    head: 'text-sky-300',
    badge: 'bg-sky-500/15 text-sky-300',
  },
};

export function FocusTreeModal() {
  const open = useSimStore((s) => s.focusTreeOpen);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  if (!open) return null;

  const country = COUNTRIES[playerCountry];
  const profile = getCountryProfile(country.countryId);
  const completed = new Set(playerDetail?.completedFocuses ?? []);
  const unlockedSats = new Set(playerDetail?.satellites ?? []);
  const active = playerDetail?.activeFocus ?? null;

  const isLockedByMutual = (node: FocusNode) =>
    Boolean(node.mutuallyExclusive?.some((ex) => completed.has(ex) || active?.focusId === ex));

  const prereqsMet = (node: FocusNode) => node.prerequisites.every((p) => completed.has(p));

  const handleStart = (node: FocusNode) => {
    sendCommand({ type: 'startFocus', country: playerCountry, focusId: node.id });
    showToast(`بدأ تنفيذ القرار: «${node.nameAr}» (${node.durationDays} يوماً)`);
  };

  return (
    <div className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1120]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/40 bg-sky-500/15 text-sky-300">
              <Landmark size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-50">
                {UI_AR.focusTree} — {country.nameAr}
              </h2>
              <p className="text-xs text-slate-400">
                اختر قراراً استراتيجياً واحداً قيد التنفيذ في كل وقت ({completed.size} / {profile.focusTree.length} منجز)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setFocusTreeOpen(false)}
            aria-label={UI_AR.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Orbital Satellites Status Strip (unlocked directly from Tech/Focus nodes) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-indigo-950/25 px-5 py-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
            <Satellite size={14} className="text-cyan-300" />
            <span>الأقمار الصناعية الاستراتيجية ({unlockedSats.size}/3)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_SATELLITE_IDS.map((sat) => {
              const ready = unlockedSats.has(sat);
              return (
                <span
                  key={sat}
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    ready
                      ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-700 bg-slate-900/70 text-slate-400'
                  }`}
                >
                  {ready ? '✓ ' : '○ '}
                  {SATELLITE_LABELS_AR[sat]}
                </span>
              );
            })}
          </div>
        </div>

        {/* 3 Branches Grid */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 md:grid-cols-3">
          {BRANCH_ORDER.map((branch) => {
            const nodes = profile.focusTree
              .filter((f) => f.branch === branch)
              .sort((a, b) => a.tier - b.tier);
            if (nodes.length === 0) return null;
            const style = BRANCH_STYLE[branch];

            return (
              <div
                key={branch}
                className={`flex flex-col gap-2.5 rounded-xl border bg-slate-900/55 p-3 ${style.border}`}
              >
                <div className={`border-b border-slate-800 pb-2 text-center text-sm font-extrabold ${style.head}`}>
                  {nodes[0].branchAr}
                </div>

                {nodes.map((node) => {
                  const isDone = completed.has(node.id);
                  const isActive = active?.focusId === node.id;
                  const blockedMutual = isLockedByMutual(node);
                  const canStart = !isDone && !isActive && !blockedMutual && active === null && prereqsMet(node);
                  const pct = isActive ? Math.round((active.daysDone / active.durationDays) * 100) : 0;

                  return (
                    <div
                      key={node.id}
                      className={`rounded-xl border p-3 transition ${
                        isDone
                          ? 'border-emerald-500/45 bg-emerald-500/10'
                          : isActive
                            ? 'border-sky-400/75 bg-sky-500/15 shadow-lg shadow-sky-900/30'
                            : blockedMutual
                              ? 'border-slate-800/80 bg-slate-950/60 opacity-50'
                              : canStart
                                ? 'border-slate-700 bg-slate-900/90 hover:border-sky-400/60'
                                : 'border-slate-800 bg-slate-950/50 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
                          {node.effects.unlockSatellite && (
                            <Satellite size={13} className="shrink-0 text-cyan-300" />
                          )}
                          <span>{node.nameAr}</span>
                        </h3>
                        {isDone ? (
                          <CheckCircle2 size={15} className="shrink-0 text-emerald-400" />
                        ) : isActive ? (
                          <span className="shrink-0 rounded bg-sky-500/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
                            {pct}%
                          </span>
                        ) : !canStart ? (
                          <Lock size={13} className="shrink-0 text-slate-500" />
                        ) : (
                          <span className="flex shrink-0 items-center gap-0.5 text-[10px] text-slate-400">
                            <Clock size={11} />
                            {node.durationDays}ي
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{node.descriptionAr}</p>

                      {/* Tradeoffs / Effects */}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {node.effectSummaryAr.map((txt, idx) => (
                          <span
                            key={idx}
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${style.badge}`}
                          >
                            {txt}
                          </span>
                        ))}
                      </div>

                      {isActive && (
                        <div className="mt-2.5">
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-sky-400 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1 text-[10px] text-sky-300">
                            قيد التنفيذ: {active.daysDone} / {active.durationDays} يوم
                          </div>
                        </div>
                      )}

                      {canStart && (
                        <button
                          type="button"
                          onClick={() => handleStart(node)}
                          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600/90 py-1.5 text-xs font-bold text-white transition hover:bg-sky-500"
                        >
                          <Play size={13} />
                          <span>بدء التنفيذ ({node.durationDays} يوماً)</span>
                        </button>
                      )}

                      {blockedMutual && (
                        <div className="mt-2 text-[10px] text-rose-400/80">مغلق لاختيار مسار بديل حصري</div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
