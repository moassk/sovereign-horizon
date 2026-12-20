import { useState } from 'react';
import { Ban, Crosshair, EyeOff, Handshake, HeartHandshake, Scale, ShieldCheck, Swords } from 'lucide-react';
import { ADJACENCY, COUNTRIES } from '../data';
import { countryNameAr } from '../i18n/ar';
import { PP_COSTS } from '../sim-core';
import { ShadowWarPanel } from './ShadowWarPanel';
import { useSimStore } from './store';

interface DiplomacyTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

export function DiplomacyTab({ countryIndex, isPlayer }: DiplomacyTabProps) {
  const [subMode, setSubMode] = useState<'diplomacy' | 'shadow'>('diplomacy');
  const playerCountry = useSimStore((s) => s.playerCountry);
  const fields = useSimStore((s) => s.fields);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const nemesis = useSimStore((s) => s.nemesis);
  const wars = useSimStore((s) => s.wars);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const showToast = useSimStore((s) => s.showToast);

  const detail = isPlayer ? playerDetail : selectedDetail;
  void dataVersion;
  const playerPp = fields.politicalPower[playerCountry] ?? 0;
  const isNemesisCountry = nemesis.rivalIndex >= 0 && nemesis.rivalIndex === countryIndex;
  const rel = playerRelations[countryIndex] ?? 0;
  const isAlliedWithPlayer = Boolean(playerDetail?.allies.includes(countryIndex));
  const playerSanctionsTarget = Boolean(playerDetail?.sanctionsImposedOn.includes(countryIndex));
  const activeWarWithPlayer = wars.find(
    (w) =>
      (w.attacker === playerCountry && w.defender === countryIndex) ||
      (w.defender === playerCountry && w.attacker === countryIndex),
  );

  const playerCid = COUNTRIES[playerCountry]?.countryId;
  const targetCid = COUNTRIES[countryIndex]?.countryId;
  const adjacent = Boolean(playerCid && targetCid && (ADJACENCY[playerCid]?.includes(targetCid) ?? false));

  return (
    <div className="space-y-3">
      {/* Sub-mode Toggle: Diplomacy vs Shadow War (keeps TopBar single-row & uncluttered) */}
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-950/70 p-1 text-[11px] font-bold">
        <button
          type="button"
          onClick={() => setSubMode('diplomacy')}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 transition ${
            subMode === 'diplomacy'
              ? 'bg-sky-500/20 text-sky-200'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <Handshake size={12} />
          <span>الدبلوماسية</span>
        </button>
        <button
          type="button"
          onClick={() => setSubMode('shadow')}
          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 transition ${
            subMode === 'shadow'
              ? 'bg-rose-500/20 text-rose-200'
              : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
          }`}
        >
          <EyeOff size={12} />
          <span>حرب الظل</span>
        </button>
      </div>

      {subMode === 'shadow' ? (
        <ShadowWarPanel countryIndex={countryIndex} isPlayer={isPlayer} />
      ) : (
        <>
          {/* Nemesis AI Rival Tracker (Compact Card inside DiplomacyTab) */}
          {nemesis.rivalIndex >= 0 && (
            <div className="rounded-lg border border-rose-500/40 bg-rose-950/25 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-200">
                  <Crosshair size={13} className="text-rose-400" />
                  <span>الخصم الرئيسي المتكيّف (Nemesis)</span>
                </div>
                <span className="rounded-full border border-rose-400/50 bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                  تهديد {nemesis.threatScore}%
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => selectCountry(nemesis.rivalIndex)}
                  className="font-extrabold text-slate-100 underline decoration-rose-400/60 underline-offset-2 hover:text-rose-200"
                >
                  {countryNameAr(nemesis.rivalIndex)}
                </button>
                <span className="text-[10px] text-rose-300">
                  مستوى الرد {nemesis.retaliationLevel}/3 · تحركات {nemesis.counterMovesCount}
                </span>
              </div>
              <div className="mt-1 text-[10px] text-slate-300">{nemesis.reasonAr}</div>
              {nemesis.lastActionAr && (
                <div className="mt-1 rounded border border-rose-500/25 bg-slate-950/60 px-2 py-1 text-[10px] text-amber-200">
                  آخر تحرّك مضاد: {nemesis.lastActionAr}
                </div>
              )}
            </div>
          )}

          {!isPlayer && (
        <>
          {/* Relations Meter with Player */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">العلاقة مع {countryNameAr(playerCountry)}</span>
              <strong
                className={
                  rel >= 35 ? 'text-emerald-400' : rel <= -35 ? 'text-rose-400' : 'text-slate-100'
                }
              >
                {rel > 0 ? `+${rel}` : rel} / 100
              </strong>
            </div>
            <div className="relative mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-500" />
              {rel >= 0 ? (
                <div
                  className="absolute top-0 bottom-0 left-1/2 bg-emerald-400"
                  style={{ width: `${Math.min(50, rel / 2)}%` }}
                />
              ) : (
                <div
                  className="absolute top-0 bottom-0 right-1/2 bg-rose-400"
                  style={{ width: `${Math.min(50, Math.abs(rel) / 2)}%` }}
                />
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
              {isAlliedWithPlayer && (
                <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-300">
                  حليف عسكري
                </span>
              )}
              {playerSanctionsTarget && (
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-300">
                  عقوبات مفروضة
                </span>
              )}
              {activeWarWithPlayer && (
                <span className="rounded-full border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 font-bold text-rose-300">
                  في حالة حرب نشطة
                </span>
              )}
              {isNemesisCountry && (
                <span className="rounded-full border border-rose-400/60 bg-rose-500/25 px-2 py-0.5 font-bold text-rose-200">
                  الخصم الرئيسي (Nemesis)
                </span>
              )}
              {adjacent && (
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-300">
                  حدود / ممر مباشر
                </span>
              )}
            </div>
          </div>

          {/* 5 Core Diplomatic Actions */}
          <div className="space-y-1.5">
            <div className="text-xs font-bold text-slate-200">الإجراءات الدبلوماسية والعسكرية</div>

            {!activeWarWithPlayer ? (
              <>
                <button
                  type="button"
                  disabled={playerPp < PP_COSTS.improveRelations}
                  onClick={() => {
                    sendCommand({ type: 'improveRelations', country: playerCountry, target: countryIndex });
                    showToast(`تم إرسال بعثة لتحسين العلاقات مع ${countryNameAr(countryIndex)} (-${PP_COSTS.improveRelations} ن.س)`);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="flex items-center gap-2">
                    <HeartHandshake size={15} />
                    تحسين العلاقات
                  </span>
                  <span className="text-[10px] text-emerald-300">+10 علاقات · {PP_COSTS.improveRelations} ن.س</span>
                </button>

                {isAlliedWithPlayer ? (
                  <button
                    type="button"
                    disabled={playerPp < PP_COSTS.breakAlliance}
                    onClick={() => {
                      sendCommand({ type: 'breakAlliance', country: playerCountry, target: countryIndex });
                      showToast(`تم إلغاء التحالف مع ${countryNameAr(countryIndex)} (-${PP_COSTS.breakAlliance} ن.س)`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-300 transition hover:border-rose-400/50 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="flex items-center gap-2">
                      <Handshake size={15} />
                      إلغاء التحالف العسكري
                    </span>
                    <span className="text-[10px] text-rose-400">-22 علاقات · {PP_COSTS.breakAlliance} ن.س</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={rel < 35 || playerSanctionsTarget || playerPp < PP_COSTS.formAlliance}
                    onClick={() => {
                      sendCommand({ type: 'formAlliance', country: playerCountry, target: countryIndex });
                      showToast(`تم توقيع تحالف عسكري مع ${countryNameAr(countryIndex)} (-${PP_COSTS.formAlliance} ن.س)`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldCheck size={15} />
                      تحالف عسكري
                    </span>
                    <span className="text-[10px] text-cyan-300">
                      {rel < 35 ? 'يتطلب +35' : `${PP_COSTS.formAlliance} ن.س`}
                    </span>
                  </button>
                )}

                {playerSanctionsTarget ? (
                  <button
                    type="button"
                    disabled={playerPp < PP_COSTS.liftSanctions}
                    onClick={() => {
                      sendCommand({ type: 'liftSanctions', country: playerCountry, target: countryIndex });
                      showToast(`تم رفع العقوبات عن ${countryNameAr(countryIndex)} (-${PP_COSTS.liftSanctions} ن.س)`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="flex items-center gap-2">
                      <Ban size={15} />
                      رفع العقوبات الاقتصادية
                    </span>
                    <span className="text-[10px]">+12 علاقات · {PP_COSTS.liftSanctions} ن.س</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={playerPp < PP_COSTS.imposeSanctions}
                    onClick={() => {
                      sendCommand({ type: 'imposeSanctions', country: playerCountry, target: countryIndex });
                      showToast(`تم فرض عقوبات اقتصادية على ${countryNameAr(countryIndex)} (-${PP_COSTS.imposeSanctions} ن.س)`);
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span className="flex items-center gap-2">
                      <Ban size={15} />
                      عقوبات اقتصادية
                    </span>
                    <span className="text-[10px] text-amber-300">{PP_COSTS.imposeSanctions} ن.س</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isAlliedWithPlayer}
                  onClick={() => {
                    sendCommand({ type: 'declareWar', country: playerCountry, target: countryIndex });
                    showToast(`تم إعلان الحرب على ${countryNameAr(countryIndex)}`);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="flex items-center gap-2">
                    <Swords size={15} />
                    إعلان حرب
                  </span>
                  <span className="text-[10px] text-rose-300">
                    {isAlliedWithPlayer ? 'حليف حالي' : adjacent ? 'جبهة مباشرة' : 'عملية إسقاط بعيدة'}
                  </span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  sendCommand({ type: 'proposePeace', country: playerCountry, target: countryIndex });
                  showToast(`تم تقديم مقترح سلام إلى ${countryNameAr(countryIndex)}`);
                }}
                className="flex w-full items-center justify-between rounded-lg border border-sky-400/50 bg-sky-500/20 px-3 py-2.5 text-xs font-bold text-sky-100 transition hover:bg-sky-500/30"
              >
                <span className="flex items-center gap-2">
                  <Scale size={15} />
                  مفاوضات سلام
                </span>
                <span className="text-[10px] text-sky-200">
                  الجبهة: {activeWarWithPlayer.front.toFixed(0)}
                </span>
              </button>
            )}
          </div>
        </>
      )}

      {/* Allies List */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
        <div className="mb-1.5 text-xs font-bold text-slate-200">
          التحالفات العسكرية ({detail?.allies.length ?? 0})
        </div>
        {!detail || detail.allies.length === 0 ? (
          <p className="text-[11px] text-slate-500">لا توجد تحالفات عسكرية نشطة.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {detail.allies.map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => selectCountry(idx)}
                className="rounded-md border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                {countryNameAr(idx)}
              </button>
            ))}
          </div>
        )}
      </div>

          {/* Sanctions Summary */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="mb-1.5 text-xs font-bold text-slate-200">
              العقوبات المفروضة عليها ({detail?.sanctionedBy.length ?? 0})
            </div>
            {!detail || detail.sanctionedBy.length === 0 ? (
              <p className="text-[11px] text-slate-500">لا توجد عقوبات دولية حالياً.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {detail.sanctionedBy.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectCountry(idx)}
                    className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                  >
                    {countryNameAr(idx)}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
