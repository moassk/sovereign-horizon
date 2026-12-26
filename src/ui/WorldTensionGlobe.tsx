import { useMemo, useState } from 'react';
import { Flame, Globe2, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { countryNameAr, formatSimDateAr } from '../i18n/ar';
import { PANELS_AR } from '../i18n/panelsAr';
import { WORLD_TENSION_THRESHOLDS } from '../sim-core';
import { useSimStore } from './store';
import { Bidi, isolateNumbers } from '../i18n/numberFormat';

/**
 * Compact HOI4-style circular World Tension indicator (0%–100%)
 * positioned in the non-overlapping top-left corner of the map HUD
 * without modifying `TopBar.tsx`.
 */
export function WorldTensionGlobe() {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);

  const worldTension = useSimStore((s) => s.worldTension);
  const causes = useSimStore((s) => s.tensionCauses);
  const warsCount = useSimStore((s) => s.wars.length);
  const guaranteesCount = useSimStore((s) => s.defensiveGuarantees.filter((g) => g.active).length);

  const pct = Math.max(0, Math.min(100, Math.round(worldTension)));
  const open = pinned || hovered;

  const palette = useMemo(() => {
    if (pct >= WORLD_TENSION_THRESHOLDS.coalitionIntervention) {
      return {
        stroke: '#f43f5e',
        ring: 'border-rose-500/75 shadow-rose-950/80',
        text: 'text-rose-300',
        bg: 'bg-rose-950/45',
        label: 'تصعيد خطير',
      };
    }
    if (pct >= WORLD_TENSION_THRESHOLDS.guaranteeUnlock) {
      return {
        stroke: '#f59e0b',
        ring: 'border-amber-400/70 shadow-amber-950/70',
        text: 'text-amber-300',
        bg: 'bg-amber-950/35',
        label: 'توتر مرتفع',
      };
    }
    return {
      stroke: '#34d399',
      ring: 'border-emerald-400/60 shadow-emerald-950/60',
      text: 'text-emerald-300',
      bg: 'bg-emerald-950/30',
      label: 'استقرار نسبي',
    };
  }, [pct]);

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - pct / 100);

  return (
    <div
      className={`fixed top-[104px] left-3 flex ${open ? 'z-40' : 'z-25'} flex-col items-start gap-2`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Compact Circular Badge */}
      <button
        type="button"
        onClick={() => setPinned((p) => !p)}
        aria-label={isolateNumbers(`التوتر العالمي ${pct}%`)}
        className={`group relative flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 bg-[#0b1120]/92 shadow-2xl backdrop-blur-md transition hover:scale-105 ${palette.ring}`}
      >
        <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 64 64">
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke="rgba(51,65,85,0.55)"
            strokeWidth="4.5"
          />
          <circle
            cx="32"
            cy="32"
            r={radius}
            fill="none"
            stroke={palette.stroke}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300"
          />
        </svg>
        <Globe2
          size={13}
          className={`${palette.text} ${pct >= WORLD_TENSION_THRESHOLDS.coalitionIntervention ? 'animate-pulse' : ''}`}
        />
        <span className={`text-xs font-extrabold leading-none ${palette.text}`}><Bidi>{pct}%</Bidi></span>
        <span className="mt-0.5 text-[11px] font-bold text-slate-400">التوتر</span>
      </button>

      <WorldWarStrip />

      {/* Expandable Drivers & Thresholds Popover */}
      {open && (
        <div
          dir="rtl"
          className="absolute top-0 left-[72px] max-h-[calc(100vh-230px)] w-[300px] overflow-y-auto rounded-xl border border-slate-700/80 bg-[#0b1120]/96 p-3 text-right shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div className="flex items-center gap-1.5">
              <Flame size={14} className={palette.text} />
              <div>
                <div className="text-xs font-extrabold text-slate-100">
                  التوتر العالمي: <span className={palette.text}><Bidi>{pct}%</Bidi></span>
                </div>
                <div className="text-[11px] text-slate-400"><Bidi>
                  {PANELS_AR.tension.summary(palette.label, warsCount, guaranteesCount)}
                </Bidi></div>
              </div>
            </div>
            {pinned && (
              <button
                type="button"
                onClick={() => setPinned(false)}
                className="flex h-5 w-5 items-center justify-center rounded border border-slate-700 text-slate-400 hover:text-slate-100"
              >
                <X size={11} />
              </button>
            )}
          </div>

          {/* Why it moved: the real change of each step, newest first */}
          <div className="mt-2">
            <div className="mb-1 text-[11px] font-bold text-slate-300">{PANELS_AR.tension.title}</div>
            {causes.length === 0 ? (
              <div className="text-[11px] text-slate-400">{PANELS_AR.tension.none}</div>
            ) : (
              <ul className="space-y-1">
                {causes.map((c, i) => {
                  const names = [c.actor, c.target].filter((x) => x >= 0).map(countryNameAr);
                  return (
                    <li
                      key={`${c.day}-${c.reason}-${i}`}
                      className="flex items-start gap-2 rounded border border-border bg-panel/80 px-2 py-1 text-[11px]"
                    >
                      <strong
                        className={`w-9 shrink-0 text-left font-mono tabular-nums ${c.amount > 0 ? 'text-rose-300' : 'text-emerald-300'}`}
                      >
                        <Bidi>{`${c.amount > 0 ? '+' : ''}${Math.round(c.amount * 10) / 10}`}</Bidi>
                      </strong>
                      <span className="min-w-0 flex-1 leading-snug">
                        <span className="text-slate-100"><Bidi>{c.textAr}</Bidi></span>
                        <span className="block text-slate-400">
                          <Bidi>{[names.join(' · '), formatSimDateAr(c.day)].filter(Boolean).join(' · ')}</Bidi>
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Threshold Unlocks */}
          <div className="mt-2.5 space-y-1 border-t border-slate-800 pt-2 text-[11px]">
            <div className="font-bold text-slate-300">{PANELS_AR.tension.thresholds}</div>
            <div
              className={`flex items-center justify-between rounded-md border px-2 py-1 ${
                pct >= WORLD_TENSION_THRESHOLDS.guaranteeUnlock
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              <span className="flex items-center gap-1">
                <ShieldCheck size={11} />
                الضمانات الدفاعية
              </span>
              <strong><Bidi>{pct >= WORLD_TENSION_THRESHOLDS.guaranteeUnlock ? 'مفتوحة' : `≥ ${WORLD_TENSION_THRESHOLDS.guaranteeUnlock}%`}</Bidi></strong>
            </div>
            <div
              className={`flex items-center justify-between rounded-md border px-2 py-1 ${
                pct >= WORLD_TENSION_THRESHOLDS.defensiveCoalitionCb
                  ? 'border-amber-500/40 bg-amber-500/12 text-amber-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              <span className="flex items-center gap-1">
                <ShieldAlert size={11} />
                ذريعة التحالف الدفاعي
              </span>
              <strong><Bidi>{pct >= WORLD_TENSION_THRESHOLDS.defensiveCoalitionCb ? 'مفتوحة' : `≥ ${WORLD_TENSION_THRESHOLDS.defensiveCoalitionCb}%`}</Bidi></strong>
            </div>
            <div
              className={`flex items-center justify-between rounded-md border px-2 py-1 ${
                pct >= WORLD_TENSION_THRESHOLDS.coalitionIntervention
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                  : 'border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              <span className="flex items-center gap-1">
                <Flame size={11} />
                تدخل الائتلاف الدولي
              </span>
              <strong><Bidi>{pct >= WORLD_TENSION_THRESHOLDS.coalitionIntervention ? 'مفعّل' : `≥ ${WORLD_TENSION_THRESHOLDS.coalitionIntervention}%`}</Bidi></strong>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

/** The two or three blocs of a world war, with the player's side marked. */
function WorldWarStrip() {
  const war = useSimStore((s) => s.worldWar);
  if (!war.active) return null;
  return (
    <div
      dir="rtl"
      className="absolute top-0 left-[76px] w-max max-w-[190px] rounded-lg border border-contested-red/60 bg-surface/95 px-2.5 py-1.5 text-[11px] shadow-2xl"
    >
      <div className="font-bold text-rose-300">{PANELS_AR.worldWar.title}</div>
      {war.blocs.map((b, i) => (
        <div key={b.leader} title={b.members.map(countryNameAr).join('، ')} className="text-slate-200">
          <Bidi>{`${b.nameAr} (${b.members.length})`}</Bidi>
          {i === war.playerBloc && <strong className="mr-1 text-amber-200">{PANELS_AR.worldWar.yours}</strong>}
        </div>
      ))}
      {war.playerBloc < 0 && <div className="text-slate-400">{PANELS_AR.worldWar.aside}</div>}
    </div>
  );
}
