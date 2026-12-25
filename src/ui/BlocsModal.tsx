import { useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  Flame,
  Gavel,
  Radar,
  Shield,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { countryNameAr, formatSimDateAr, countryIdNameAr, daysAr } from '../i18n/ar';
import {
  BASELINE_OIL_PRICE_2000,
  BLOC_MOTION_LABELS_AR,
  type BlocId,
  type BlocMotionType,
  type BlocState,
  type BlocVoteChoice,
} from '../sim-core';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

type BlocsTab = 'opec' | 'defense';

function votePill(v: BlocVoteChoice): { label: string; cls: string } {
  if (v === 'YES') return { label: 'موافق', cls: 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300' };
  if (v === 'NO') return { label: 'رافض', cls: 'border-rose-500/40 bg-rose-500/20 text-rose-200' };
  return { label: 'امتناع', cls: 'border-slate-600 bg-slate-800 text-slate-300' };
}

export function BlocsModal() {
  const open = useSimStore((s) => s.blocsOpen);
  const day = useSimStore((s) => s.day);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const oilPrice = useSimStore((s) => s.oilPrice);
  const blocs = useSimStore((s) => s.blocs);
  const blocVotes = useSimStore((s) => s.blocVotes);
  const setOpen = useSimStore((s) => s.setBlocsOpen);
  const sendCommand = useSimStore((s) => s.sendCommand);

  const [tab, setTab] = useState<BlocsTab>('opec');
  const [inviteTarget, setInviteTarget] = useState<number>(() => {
    const egy = COUNTRIES.findIndex((c) => c.countryId === 'EGY');
    return egy >= 0 ? egy : 0;
  });

  if (!open) return null;

  const opec = blocs.find((b) => b.id === 'opec_plus') ?? null;
  const defenseBlocs = blocs.filter((b) => b.kind === 'defense');
  const isOpecMember =
    opec !== null &&
    (opec.members.includes(playerCountry) || opec.associateMembers.includes(playerCountry));

  const oilDeltaPct = Math.round(((oilPrice - BASELINE_OIL_PRICE_2000) / BASELINE_OIL_PRICE_2000) * 100);
  const oilGaugePct = Math.max(4, Math.min(100, ((oilPrice - 14) / (75 - 14)) * 100));
  const oilCooldownLeft = opec && opec.lastVoteDay >= 0 ? Math.max(0, 60 - (day - opec.lastVoteDay)) : 0;

  const handlePropose = (blocId: BlocId, motion: BlocMotionType, target?: number) => {
    sendCommand(
      {
        type: 'proposeBlocMotion',
        country: playerCountry,
        blocId,
        motion,
        target,
      },
      `طرح تصويت «${BLOC_MOTION_LABELS_AR[motion]}»`,
    );
  };

  const renderVoteHistory = (filterBlocIds: BlocId[]) => {
    const items = blocVotes.filter((v) => filterBlocIds.includes(v.blocId)).slice(-6).reverse();
    if (items.length === 0) {
      return <p className="text-[11px] text-slate-400">لا توجد قرارات تصويت مسجلة بعد.</p>;
    }
    return (
      <div className="space-y-2">
        {items.map((rec) => (
          <div key={rec.id} className="rounded-lg border border-slate-800 bg-slate-950/75 p-2.5 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-extrabold text-slate-100">{rec.summaryAr}</span>
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                  rec.status === 'passed'
                    ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/20 text-rose-200'
                }`}
              >
                {rec.status === 'passed' ? 'تم إقراره' : 'مرفوض'} ({rec.yesVotes}/{rec.yesVotes + rec.noVotes + rec.abstainVotes})
              </span>
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              المقترِح: {countryNameAr(rec.proposerIndex)} · {formatSimDateAr(rec.day)}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {Object.entries(rec.votes).map(([cid, ch]) => {
                const pill = votePill(ch);
                return (
                  <span key={cid} className={`rounded border px-1.5 py-0.5 text-[11px] font-bold ${pill.cls}`}><Bidi>
                    {countryIdNameAr(cid)}: {pill.label}
                  </Bidi></span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderDefenseBlocCard = (bloc: BlocState) => {
    const isMember = bloc.members.includes(playerCountry);
    const cooldownLeft = bloc.lastVoteDay >= 0 ? Math.max(0, 60 - (day - bloc.lastVoteDay)) : 0;
    const exercisesLeft = Math.max(0, bloc.exercisesExpiresDay - day);
    const airLinkLeft = Math.max(0, bloc.airDefenseLinkExpiresDay - day);

    const inviteCandidates = COUNTRIES.map((c, idx) => ({ idx, c }))
      .filter(({ idx, c }) => !bloc.members.includes(idx) && c.aiTier <= 2 && (playerRelations[idx] ?? 0) >= 10)
      .slice(0, 25);

    const validInviteTarget = inviteCandidates.some((c) => c.idx === inviteTarget)
      ? inviteTarget
      : (inviteCandidates[0]?.idx ?? -1);

    return (
      <div
        key={bloc.id}
        className={`rounded-xl border p-3.5 ${
          isMember
            ? 'border-sky-400/50 bg-sky-500/8'
            : 'border-slate-800 bg-slate-900/75'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-100">{bloc.nameAr}</h3>
              {isMember && (
                <span className="rounded bg-sky-500/25 px-2 py-0.5 text-[11px] font-extrabold text-sky-200">
                  عضويتك النشطة
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">{bloc.descriptionAr}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-300">
            <ShieldCheck size={12} />
            دفاع جماعي مفعّل
          </span>
        </div>

        {/* Members */}
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {bloc.members.map((m) => (
            <span
              key={m}
              className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                m === playerCountry
                  ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-950/80 text-slate-200'
              }`}
            >
              {countryNameAr(m)}
            </span>
          ))}
        </div>

        {/* Active Buffs */}
        {(exercisesLeft > 0 || airLinkLeft > 0) && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] font-bold">
            {exercisesLeft > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-1 text-amber-200"><Bidi>
                <Flame size={11} />
                مناورات مشتركة (+8% جاهزية · {daysAr(exercisesLeft)})
              </Bidi></span>
            )}
            {airLinkLeft > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md border border-cyan-400/40 bg-cyan-500/15 px-2 py-1 text-cyan-200"><Bidi>
                <Radar size={11} />
                ربط الدفاع الجوي (-10% صيانة · {daysAr(airLinkLeft)})
              </Bidi></span>
            )}
          </div>
        )}

        {/* Voting controls if player is a member */}
        {isMember && (
          <div className="mt-3 space-y-2 border-t border-slate-800 pt-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={cooldownLeft > 0}
                title={cooldownLeft > 0 ? `انتظار التصويت التالي: ${daysAr(cooldownLeft)}` : undefined}
                onClick={() => handlePropose(bloc.id, 'JOINT_EXERCISES')}
                className="flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/25 disabled:opacity-40"
              >
                <Flame size={12} />
                <span><Bidi>مناورات مشتركة (+8%)</Bidi></span>
              </button>
              <button
                type="button"
                disabled={cooldownLeft > 0}
                title={cooldownLeft > 0 ? `انتظار التصويت التالي: ${daysAr(cooldownLeft)}` : undefined}
                onClick={() => handlePropose(bloc.id, 'AIR_DEFENSE_LINK')}
                className="flex items-center gap-1.5 rounded-lg border border-cyan-400/45 bg-cyan-500/15 px-3 py-1.5 text-[11px] font-extrabold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-40"
              >
                <Radar size={12} />
                <span><Bidi>ربط الدفاع الجوي (-10%)</Bidi></span>
              </button>
              {cooldownLeft > 0 && (
                <span className="text-[11px] text-slate-400">انتظار التصويت التالي: {daysAr(cooldownLeft)}</span>
              )}
            </div>

            {inviteCandidates.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={validInviteTarget}
                  onChange={(e) => setInviteTarget(Number(e.target.value))}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-slate-200"
                >
                  {inviteCandidates.map(({ idx, c }) => (
                    <option key={c.countryId} value={idx}>
                      {c.nameAr} (علاقات {playerRelations[idx] ?? 0})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={cooldownLeft > 0 || validInviteTarget < 0}
                  onClick={() => handlePropose(bloc.id, 'INVITE_MEMBER', validInviteTarget)}
                  className="flex items-center gap-1 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40"
                >
                  <UserPlus size={12} />
                  <span>دعوة عضو جديد</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="التكتلات الدولية ومنظمة أوبك+"
      className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1120]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
              <Gavel size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-100"><Bidi>التكتلات الدولية ومنظمة أوبك+</Bidi></h2>
              <p className="text-[11px] text-slate-400">
                التصويت على حصص النفط العالمية واتفاقيات الدفاع المشترك
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-700 bg-slate-950/80 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setTab('opec')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                  tab === 'opec'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Droplets size={14} />
                <span>أوبك وأسعار النفط</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('defense')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                  tab === 'defense'
                    ? 'bg-sky-500/20 text-sky-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Shield size={14} />
                <span>التكتلات الدفاعية</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white"
              aria-label="إغلاق"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'opec' && opec ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-3.5 lg:col-span-7">
                {/* Live Oil Price Gauge */}
                <div className="rounded-xl border border-amber-500/35 bg-slate-900/85 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-bold text-slate-400">مؤشر سعر النفط العالمي (برنت 2000)</div>
                      <div className="mt-0.5 flex items-baseline gap-2">
                        <span className="text-2xl font-black text-amber-300">${oilPrice.toFixed(1)}</span>
                        <span className="text-xs text-slate-400">/ برميل</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[11px] font-extrabold ${
                            oilDeltaPct >= 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        ><Bidi>
                          {oilDeltaPct >= 0 ? `+${oilDeltaPct}%` : `${oilDeltaPct}%`} عن أساس $28
                        </Bidi></span>
                      </div>
                    </div>

                    <div className="text-left text-[11px]">
                      <div className="text-slate-400">موقف الحصص الحالي</div>
                      <div className="mt-0.5 font-extrabold text-amber-200">
                        {opec.quotaStance === -1
                          ? 'خفض الإنتاج (دعم السعر)'
                          : opec.quotaStance === 1
                            ? 'رفع الإنتاج (تهدئة السوق)'
                            : 'تثبيت الحصص'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        القمة الدورية القادمة: {daysAr(Math.max(0, opec.nextSummitDay - day))}
                      </div>
                    </div>
                  </div>

                  {/* Gauge bar */}
                  <div className="mt-3">
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-rose-500 via-amber-400 to-sky-400 transition-all"
                        style={{ width: `${oilGaugePct}%` }}
                      />
                    </div>
                    <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                      <span>$14 (هبوط حاد)</span>
                      <span>$28 (أساس 2000)</span>
                      <span>$45+ (صدمة طاقة)</span>
                    </div>
                  </div>

                  {/* OPEC+ Members */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-2.5">
                    <span className="flex items-center gap-1 text-[11px] font-bold text-slate-400">
                      <Users size={12} /> الأعضاء:
                    </span>
                    {opec.members.map((m) => (
                      <span
                        key={m}
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          m === playerCountry
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-slate-950 text-slate-200'
                        }`}
                      >
                        {countryNameAr(m)}
                      </span>
                    ))}
                    {opec.associateMembers.map((m) => (
                      <span
                        key={m}
                        className={`rounded border px-2 py-0.5 text-[11px] font-bold ${
                          m === playerCountry
                            ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                            : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-200'
                        }`}
                      >
                        {countryNameAr(m)} (شريك أوبك+)
                      </span>
                    ))}
                  </div>
                </div>

                {/* OPEC Emergency Vote Controls */}
                <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3.5">
                  <div className="mb-2.5 flex items-center justify-between">
                    <h3 className="text-xs font-extrabold text-slate-100"><Bidi>الدعوة لتصويت طارئ في أوبك+</Bidi></h3>
                    {oilCooldownLeft > 0 && (
                      <span className="text-[11px] text-amber-300">متاح بعد {daysAr(oilCooldownLeft)}</span>
                    )}
                  </div>

                  {isOpecMember ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                      <button
                        type="button"
                        disabled={oilCooldownLeft > 0}
                        title={oilCooldownLeft > 0 ? `يمكنك الدعوة إلى تصويت جديد بعد ${daysAr(oilCooldownLeft)}` : undefined}
                        onClick={() => handlePropose('opec_plus', 'OIL_CUT')}
                        className="flex flex-col items-start rounded-xl border border-emerald-500/40 bg-emerald-500/12 p-3 text-right transition hover:bg-emerald-500/20 disabled:opacity-40"
                      >
                        <TrendingUp size={15} className="text-emerald-300" />
                        <span className="mt-1.5 text-xs font-extrabold text-emerald-200">خفض الإنتاج</span>
                        <span className="mt-0.5 text-[11px] text-slate-300">
                          يرفع السعر وعوائد المصدّرين ويضغط على تضخم وعلاقات المستوردين.
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={oilCooldownLeft > 0}
                        title={oilCooldownLeft > 0 ? `يمكنك الدعوة إلى تصويت جديد بعد ${daysAr(oilCooldownLeft)}` : undefined}
                        onClick={() => handlePropose('opec_plus', 'OIL_HOLD')}
                        className="flex flex-col items-start rounded-xl border border-sky-500/40 bg-sky-500/12 p-3 text-right transition hover:bg-sky-500/20 disabled:opacity-40"
                      >
                        <CheckCircle2 size={15} className="text-sky-300" />
                        <span className="mt-1.5 text-xs font-extrabold text-sky-200">تثبيت الإنتاج</span>
                        <span className="mt-0.5 text-[11px] text-slate-300">
                          يحافظ على استقرار السوق والتوازن الدبلوماسي العالمي.
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={oilCooldownLeft > 0}
                        title={oilCooldownLeft > 0 ? `يمكنك الدعوة إلى تصويت جديد بعد ${daysAr(oilCooldownLeft)}` : undefined}
                        onClick={() => handlePropose('opec_plus', 'OIL_BOOST')}
                        className="flex flex-col items-start rounded-xl border border-amber-500/40 bg-amber-500/12 p-3 text-right transition hover:bg-amber-500/20 disabled:opacity-40"
                      >
                        <TrendingDown size={15} className="text-amber-300" />
                        <span className="mt-1.5 text-xs font-extrabold text-amber-200">رفع الإنتاج</span>
                        <span className="mt-0.5 text-[11px] text-slate-300">
                          يخفض السعر والتضخم العالمي ويحسّن العلاقات مع كبار المستوردين.
                        </span>
                      </button>
                    </div>
                  ) : (
                    <p className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                      دولتك ({countryNameAr(playerCountry)}) ليست عضواً في منظمة أوبك+. يمكنك مراقبة سعر النفط الحي وقرارات المنظمة وأثرها على التضخم والنمو من هنا.
                    </p>
                  )}
                </div>
              </div>

              {/* Recent OPEC Votes */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 lg:col-span-5">
                <h3 className="mb-2.5 text-xs font-extrabold text-slate-200"><Bidi>سجل قرارات أوبك+</Bidi></h3>
                {renderVoteHistory(['opec_plus'])}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-8">
                {defenseBlocs.map(renderDefenseBlocCard)}
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5 lg:col-span-4">
                <h3 className="mb-2.5 text-xs font-extrabold text-slate-200">سجل تصويت التكتلات الدفاعية</h3>
                {renderVoteHistory(['gcc_shield', 'nato', 'eastern_axis'])}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
