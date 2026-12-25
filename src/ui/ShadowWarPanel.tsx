import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Radio,
  Satellite,
  ShieldAlert,
  Terminal,
  Zap,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { countryNameAr, formatCausalEventAr, formatSimDateAr, PLAIN_LABEL_AR, daysAr } from '../i18n/ar';
import {
  ALL_SATELLITE_IDS,
  CYBER_OP_BY_TYPE,
  CYBER_OP_DEFS,
  SATELLITE_LABELS_AR,
  type CyberOpType,
} from '../sim-core';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

interface ShadowWarPanelProps {
  countryIndex: number;
  isPlayer: boolean;
}

const SHADOW_EVENT_KINDS = new Set([
  'cyber_op_launched',
  'cyber_op_detected',
  'shadow_false_flag_misattributed',
  'shadow_false_flag_exposed',
  'satellite_unlocked',
]);

export function ShadowWarPanel({ countryIndex, isPlayer }: ShadowWarPanelProps) {
  const day = useSimStore((s) => s.day);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const shadowOps = useSimStore((s) => s.shadowOps);
  const events = useSimStore((s) => s.events);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);

  const [useFalseFlag, setUseFalseFlag] = useState(false);
  const [framedIndex, setFramedIndex] = useState<number>(-1);

  const playerSats = playerDetail?.satellites ?? [];

  // Candidate third nations for False Flag (major/regional powers excluding player and target)
  const falseFlagCandidates = useMemo(() => {
    return COUNTRIES.map((c, idx) => ({ idx, nameAr: c.nameAr, tier: c.aiTier }))
      .filter((c) => c.idx !== playerCountry && c.idx !== countryIndex && c.tier <= 2)
      .sort((a, b) => a.tier - b.tier || a.nameAr.localeCompare(b.nameAr, 'ar'));
  }, [playerCountry, countryIndex]);

  const effectiveFramed =
    useFalseFlag && framedIndex >= 0 && framedIndex !== playerCountry && framedIndex !== countryIndex
      ? framedIndex
      : useFalseFlag && falseFlagCandidates.length > 0
        ? falseFlagCandidates[0].idx
        : -1;

  const playerInd = playerDetail?.industryLevel ?? 0;

  // Live attribution preview from the engine, averaged over the four operations.
  const previews = Object.values(selectedDetail?.cyberPreview ?? {});
  const average = (values: number[]) => Math.round(values.reduce((a, b) => a + b, 0) / Math.max(1, values.length));
  const baseFogConfidence = average(previews.map((p) => p.confidence));
  const estExposure = average(previews.map((p) => (useFalseFlag ? p.falseFlagExposure : p.exposure)));

  // Relevant active ops (player launched or targeting player/selected)
  const activeOps = useMemo(() => {
    return shadowOps
      .filter(
        (op) =>
          op.active &&
          (op.actorIndex === playerCountry ||
            op.targetIndex === playerCountry ||
            op.targetIndex === countryIndex),
      )
      .slice()
      .reverse();
  }, [shadowOps, playerCountry, countryIndex]);

  // Recent Shadow War & Satellite causal events
  const shadowEvents = useMemo(() => {
    const out = [];
    for (let i = events.length - 1; i >= 0 && out.length < 6; i--) {
      if (SHADOW_EVENT_KINDS.has(events[i].kind)) out.push(events[i]);
    }
    return out;
  }, [events]);

  const handleLaunch = (opType: CyberOpType) => {
    if (isPlayer) return;
    const def = CYBER_OP_BY_TYPE[opType];
    sendCommand(
      {
        type: 'launchCyberOp',
        country: playerCountry,
        target: countryIndex,
        opType,
        falseFlagTarget: useFalseFlag ? effectiveFramed : -1,
      },
      useFalseFlag && effectiveFramed >= 0
        ? `إطلاق «${def.nameAr}» ضد ${countryNameAr(countryIndex)} براية كاذبة (${countryNameAr(effectiveFramed)})`
        : `إطلاق «${def.nameAr}» ضد ${countryNameAr(countryIndex)}`,
    );
  };

  return (
    <div className="space-y-3">
      {/* Compact Orbital Satellite Readiness Bar */}
      <div className="rounded-lg border border-indigo-500/35 bg-indigo-500/10 p-2.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-indigo-200">
          <span className="flex items-center gap-1.5">
            <Satellite size={13} className="text-cyan-300" />
            منظومة الأقمار الصناعية ({playerSats.length}/3)
          </span>
          <button
            type="button"
            onClick={() => setFocusTreeOpen(true)}
            className="rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 text-[11px] text-cyan-200 hover:bg-cyan-500/25"
          >
            شجرة التقنية
          </button>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1">
          {ALL_SATELLITE_IDS.map((sat) => {
            const unlocked = playerSats.includes(sat);
            const shortLabel = sat === 'sigint' ? 'استطلاع إشاري' : sat === 'comms' ? 'قيادة وربط' : 'إنذار مبكر';
            return (
              <div
                key={sat}
                title={SATELLITE_LABELS_AR[sat]}
                className={`rounded border px-1.5 py-1 text-center text-[11px] font-bold ${
                  unlocked
                    ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-500'
                }`}
              >
                {unlocked ? '✓ ' : '○ '}
                {shortLabel}
              </div>
            );
          })}
        </div>
      </div>

      {/* Offensive Cyber Operations (when inspecting another nation) */}
      {!isPlayer ? (
        <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <Terminal size={13} className="text-rose-400" />
              عمليات حرب الظل ضد {countryNameAr(countryIndex)}
            </span>
            <span className="text-[11px] text-slate-400"><Bidi>
              {playerInd >= 2 ? 'أرخص 15% بفضل صناعتك' : 'تمويل سري'}
            </Bidi></span>
          </div>

          {/* False Flag Selector + Attribution Confidence Meter */}
          <div className="space-y-2 rounded-md border border-slate-800 bg-slate-950/70 p-2">
            <label className="flex cursor-pointer items-center justify-between text-[11px] font-semibold text-amber-200">
              <span className="flex items-center gap-1.5">
                <EyeOff size={12} className="text-amber-300" />
                عملية «راية كاذبة»: نلصق الهجوم بدولة أخرى
              </span>
              <input
                type="checkbox"
                checked={useFalseFlag}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUseFalseFlag(checked);
                  if (checked && framedIndex < 0 && falseFlagCandidates.length > 0) {
                    setFramedIndex(falseFlagCandidates[0].idx);
                  }
                }}
                className="h-3.5 w-3.5 accent-amber-400"
              />
            </label>

            {useFalseFlag && (
              <div className="space-y-1">
                <div className="text-[11px] text-slate-400">الدولة التي نلصق بها الهجوم:</div>
                <select
                  value={effectiveFramed}
                  onChange={(e) => setFramedIndex(Number(e.target.value))}
                  className="w-full rounded border border-amber-500/35 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-amber-100 outline-none focus:border-amber-400"
                >
                  {falseFlagCandidates.map((c) => (
                    <option key={c.idx} value={c.idx}>
                      {c.nameAr} ({PLAIN_LABEL_AR.tierShort(c.tier)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Attribution Fog & Exposure Meter */}
            <div className="grid grid-cols-2 gap-2 pt-0.5 text-[11px]">
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>يقين الهدف من هوية الفاعل</span>
                  <strong className="text-cyan-300"><Bidi>{baseFogConfidence}%</Bidi></strong>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-cyan-400" style={{ width: `${baseFogConfidence}%` }} />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-slate-400">
                  <span>احتمال انكشاف الخدعة</span>
                  <strong className={estExposure >= 60 ? 'text-rose-400' : 'text-amber-300'}><Bidi>
                    {estExposure}%
                  </Bidi></strong>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={estExposure >= 60 ? 'h-full bg-rose-400' : 'h-full bg-amber-400'}
                    style={{ width: `${estExposure}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4 Cyber Operations */}
          <div className="space-y-1.5">
            {CYBER_OP_DEFS.map((def) => {
              const alreadyActive = shadowOps.some(
                (op) =>
                  op.active &&
                  op.actorIndex === playerCountry &&
                  op.targetIndex === countryIndex &&
                  op.type === def.type,
              );
              const indMul = playerInd >= 2 ? 0.85 : 1.0;
              const cost =
                Math.round(
                  (def.costDebtPct + (useFalseFlag ? def.falseFlagExtraDebtPct : 0)) * indMul * 10,
                ) / 10;

              return (
                <button
                  key={def.type}
                  type="button"
                  disabled={alreadyActive}
                  onClick={() => handleLaunch(def.type)}
                  className="w-full rounded-lg border border-slate-700/80 bg-slate-950/60 p-2 text-right transition hover:border-rose-400/55 hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-slate-100">
                    <span className="flex items-center gap-1.5">
                      <Zap size={12} className="text-rose-400" />
                      {def.nameAr}
                    </span>
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-amber-300"><Bidi>
                      يزيد الدين {cost}% · {daysAr(def.durationDays)}
                    </Bidi></span>
                  </div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-400">{def.shortDescAr}</div>
                  {selectedDetail?.cyberPreview?.[def.type] && (
                    <div className="mt-0.5 text-[11px] text-rose-300">
                      <Bidi>
                        احتمال كشفك:{' '}
                        {useFalseFlag
                          ? selectedDetail.cyberPreview[def.type]!.falseFlagExposure
                          : selectedDetail.cyberPreview[def.type]!.exposure}
                        %
                      </Bidi>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 text-[11px] text-slate-400">
          اختر دولة أجنبية على الخريطة لإطلاق العمليات السيبرانية أو عمليات الراية الكاذبة ضدها.
        </div>
      )}

      {/* Active Shadow Operations (Respecting Attribution Fog) */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Radio size={13} className="text-cyan-400" />
            العمليات السيبرانية النشطة ({activeOps.length})
          </span>
        </div>
        {activeOps.length === 0 ? (
          <p className="text-[11px] text-slate-500">لا توجد عمليات حرب ظل نشطة حالياً.</p>
        ) : (
          <div className="space-y-1.5">
            {activeOps.map((op) => {
              const def = CYBER_OP_BY_TYPE[op.type];
              const isOwnOp = op.actorIndex === playerCountry;
              const daysLeft = Math.max(0, op.expiresDay - day);
              const apparentLabel =
                op.apparentActorIndex >= 0
                  ? countryNameAr(op.apparentActorIndex)
                  : 'فاعل مجهول';

              return (
                <div
                  key={op.id}
                  className={`rounded-md border p-2 text-[11px] ${
                    op.falseFlagExposed
                      ? 'border-rose-500/45 bg-rose-500/10'
                      : isOwnOp
                        ? 'border-cyan-500/35 bg-cyan-500/10'
                        : 'border-amber-500/35 bg-amber-500/10'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold text-slate-100">
                    <span>{def.nameAr}</span>
                    <span className="text-[11px] text-slate-400">بقي {daysAr(daysLeft)}</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                    <span>الهدف: {countryNameAr(op.targetIndex)}</span>
                    <span>·</span>
                    <span className="flex items-center gap-0.5"><Bidi>
                      {op.apparentActorIndex >= 0 ? <Eye size={10} /> : <EyeOff size={10} />}
                      الإسناد: {apparentLabel} ({op.attributionConfidence}%)
                    </Bidi></span>
                  </div>
                  {isOwnOp && op.falseFlagUsed && (
                    <div
                      className={`mt-1 flex items-center gap-1 text-[11px] font-semibold ${
                        op.falseFlagExposed ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      {op.falseFlagExposed ? <AlertTriangle size={11} /> : <ShieldAlert size={11} />}
                      {op.falseFlagExposed
                        ? `انكشفت الخدعة وساءت علاقاتنا`
                        : `نجحت الخدعة: يتهمون ${countryNameAr(op.framedIndex)}`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Recent Shadow War & Satellite Causal Traces */}
      {shadowEvents.length > 0 && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
          <div className="mb-1.5 text-xs font-bold text-slate-200">ما نتج عن حرب الظل والأقمار</div>
          <div className="space-y-1">
            {shadowEvents.map((ev) => (
              <div key={ev.id} className="rounded border border-slate-800/90 bg-slate-950/60 px-2 py-1 text-[11px]">
                <div className="text-slate-500">{formatSimDateAr(ev.day)}</div>
                <div className="text-slate-200">{formatCausalEventAr(ev)}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
