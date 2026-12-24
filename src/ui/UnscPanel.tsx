import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Gavel,
  Globe,
  Plane,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../data';
import { countryNameAr, formatSimDateAr, UI_AR, UNSC_UI_AR } from '../i18n/ar';
import {
  P5_IDS,
  UNSC_RESOLUTION_COOLDOWN_DAYS,
  UNSC_RESOLUTION_LABELS_AR,
  UNSC_RESOLUTION_PP_COST,
  estimateUnscVotesForUi,
  type P5Vote,
  type UnscResolutionType,
} from '../sim-core';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

const RESOLUTION_OPTIONS: Array<{
  type: UnscResolutionType;
  labelAr: string;
  descAr: string;
  Icon: typeof Ban;
}> = [
  {
    type: 'ARMS_EMBARGO_SANCTIONS',
    labelAr: 'حظر تسليح وعقوبات',
    descAr: 'يرفع التضخم ويضعف النمو ويقفل التقنية المتقدمة',
    Icon: Ban,
  },
  {
    type: 'NO_FLY_ZONE',
    labelAr: 'منطقة حظر طيران',
    descAr: 'يخفض قوة السلاح الجوي والضربات بنسبة 30%',
    Icon: Plane,
  },
  {
    type: 'INTERVENTION_MANDATE',
    labelAr: 'تفويض تدخل دولي',
    descAr: 'يضعف الاستقرار ويمنح التحالف +12% قوة قتالية',
    Icon: ShieldAlert,
  },
  {
    type: 'CEASEFIRE_PEACEKEEPERS',
    labelAr: 'وقف إطلاق نار وحفظ سلام',
    descAr: 'ينهي الحروب النشطة للهدف ويخفض التوتر العالمي',
    Icon: Scale,
  },
];

function voteBadge(vote: P5Vote): { label: string; cls: string } {
  switch (vote) {
    case 'YES':
      return { label: 'موافق', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
    case 'VETO':
      return { label: 'فيتو', cls: 'bg-rose-500/25 text-rose-200 border-rose-500/50' };
    case 'NO':
      return { label: 'رافض', cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
    default:
      return { label: 'امتناع', cls: 'bg-slate-700/60 text-slate-300 border-slate-600' };
  }
}

export function UnscPanel() {
  const open = useSimStore((s) => s.unscOpen);
  const day = useSimStore((s) => s.day);
  const tension = useSimStore((s) => s.tension);
  const fields = useSimStore((s) => s.fields);
  const wars = useSimStore((s) => s.wars);
  const blocs = useSimStore((s) => s.blocs);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const playerInfluence = useSimStore((s) => s.playerInfluence);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const unscActiveMeasures = useSimStore((s) => s.unscActiveMeasures);
  const unscResolutions = useSimStore((s) => s.unscResolutions);
  const setUnscOpen = useSimStore((s) => s.setUnscOpen);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const sendCommand = useSimStore((s) => s.sendCommand);

  const defaultTarget = useMemo(() => {
    if (selectedCountry !== null && selectedCountry !== playerCountry) return selectedCountry;
    const irq = COUNTRY_INDEX_BY_ID['IRQ'] ?? 0;
    return irq !== playerCountry ? irq : (COUNTRY_INDEX_BY_ID['IRN'] ?? 1);
  }, [selectedCountry, playerCountry]);

  const [targetIdx, setTargetIdx] = useState<number>(defaultTarget);
  const [selectedType, setSelectedType] = useState<UnscResolutionType>('ARMS_EMBARGO_SANCTIONS');

  if (!open) return null;

  const effectiveTarget = targetIdx === playerCountry ? defaultTarget : targetIdx;
  const leverage = playerDetail?.armsLeverage;
  const vetoShield = playerDetail?.vetoProtection;
  const playerPp = fields.politicalPower[playerCountry] ?? 0;

  let cooldownDaysRemaining = 0;
  for (let i = unscResolutions.length - 1; i >= 0; i--) {
    const r = unscResolutions[i];
    if (r.proposerIndex === playerCountry) {
      const elapsed = day - r.day;
      if (elapsed < UNSC_RESOLUTION_COOLDOWN_DAYS) {
        cooldownDaysRemaining = UNSC_RESOLUTION_COOLDOWN_DAYS - elapsed;
      }
      break;
    }
  }
  const hasEnoughPp = playerPp >= UNSC_RESOLUTION_PP_COST;
  const proposalDisabledReason =
    cooldownDaysRemaining > 0
      ? UNSC_UI_AR.cooldownBlocked(cooldownDaysRemaining)
      : !hasEnoughPp
        ? UNSC_UI_AR.ppBlocked(UNSC_RESOLUTION_PP_COST, playerPp)
        : null;

  const targetDetailMatch = selectedDetail && selectedDetail.countryIndex === effectiveTarget ? selectedDetail : null;
  const votePreview = estimateUnscVotesForUi({
    proposer: playerCountry,
    target: effectiveTarget,
    type: selectedType,
    day,
    tension,
    energyBalance: fields.energyBalance,
    wars,
    playerRelations,
    playerInfluence,
    targetVetoProtection: targetDetailMatch?.vetoProtection ?? null,
    targetAllies: targetDetailMatch?.allies ?? null,
    blocs,
    unscActiveMeasures,
  });

  const targetCandidates = COUNTRIES.map((c, idx) => ({ idx, c }))
    .filter(({ idx, c }) => idx !== playerCountry && (c.aiTier <= 2 || idx === effectiveTarget))
    .slice(0, 35);

  const handlePropose = () => {
    sendCommand(
      {
        type: 'proposeUnscResolution',
        country: playerCountry,
        target: effectiveTarget,
        resolutionType: selectedType,
      },
      UNSC_UI_AR.proposalSubmitted(UNSC_RESOLUTION_LABELS_AR[selectedType], countryNameAr(effectiveTarget)),
    );
  };

  const handleLobby = (p5Index: number, p5Name: string) => {
    sendCommand(
      { type: 'lobbyP5Veto', country: playerCountry, p5Country: p5Index },
      UNSC_UI_AR.lobbySubmitted(p5Name),
    );
  };

  return (
    <div className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[89vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1120]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-400/40 bg-indigo-500/15 text-indigo-300">
              <Globe size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-50">{UI_AR.unscCouncil}</h2>
              <p className="text-xs text-slate-400">
                حق النقض (الفيتو) للأعضاء الخمسة الدائمين، العقوبات الدولية، ونفوذ مورّدي السلاح
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUnscOpen(false)}
            aria-label={UI_AR.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-sky-400/50 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Column 1: P5 Veto Council + Arms Supplier Leverage */}
          <div className="space-y-4 lg:col-span-6">
            {/* P5 Permanent Members & Veto Lobby */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-indigo-300">
                  <Shield size={14} />
                  الأعضاء الخمسة الدائمون (حق الفيتو P5)
                </span>
                {vetoShield && (
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    حماية فيتو: {vetoShield.p5Id}
                  </span>
                )}
              </div>

              <div className="space-y-1.5">
                {P5_IDS.map((p5Id) => {
                  const p5Idx = COUNTRY_INDEX_BY_ID[p5Id];
                  if (p5Idx === undefined) return null;
                  const isSelf = p5Idx === playerCountry;
                  const relation = isSelf ? 100 : (playerRelations[p5Idx] ?? 0);
                  const isShielding = vetoShield?.p5Id === p5Id;

                  return (
                    <div
                      key={p5Id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/65 px-2.5 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-300">
                          {p5Id}
                        </span>
                        <span className="font-bold text-slate-100">{countryNameAr(p5Idx)}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            relation >= 25
                              ? 'text-emerald-400'
                              : relation <= -25
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }`}
                        ><Bidi>
                          ({relation > 0 ? `+${relation}` : relation})
                        </Bidi></span>
                      </div>

                      {isSelf ? (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                          دولتك (فيتو دائم)
                        </span>
                      ) : isShielding ? (
                        <span className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <ShieldCheck size={12} />
                          فيتو نشط
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={relation < -20}
                          onClick={() => handleLobby(p5Idx, countryNameAr(p5Idx))}
                          className="rounded-md border border-indigo-400/45 bg-indigo-500/15 px-2.5 py-1 text-[10px] font-bold text-indigo-200 transition hover:bg-indigo-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                          title="يتطلب علاقات أعلى من -20 (+1% دين عام مقابل حماية فيتو لعامين)"
                        >
                          حشد حماية فيتو
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Arms Supplier Leverage Meter */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="mb-2 flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <AlertTriangle size={14} />
                  مؤشر اعتماد السلاح ونفوذ المورّدين ({countryNameAr(playerCountry)})
                </span>
                <span className="text-[10px] text-slate-400"><Bidi>عتبة الخطر: 40%</Bidi></span>
              </div>

              {leverage ? (
                <div className="space-y-2">
                  {leverage.shares.map((s) => {
                    const pct = Math.round(s.share * 100);
                    const isDomestic = s.supplierId === COUNTRIES[playerCountry]?.countryId;
                    const overLimit = !isDomestic && s.share > 0.4;
                    return (
                      <div key={s.supplierId}>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-200">
                            {isDomestic ? `تصنيع وطني (${s.supplierId})` : `مورّد خارجي: ${s.supplierId}`}
                          </span>
                          <span
                            className={`font-mono font-bold ${
                              isDomestic
                                ? 'text-emerald-300'
                                : overLimit
                                  ? 'text-rose-400'
                                  : 'text-slate-300'
                            }`}
                          ><Bidi>
                            {pct}%
                          </Bidi></span>
                        </div>
                        <div className="relative mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              isDomestic
                                ? 'bg-emerald-400'
                                : overLimit
                                  ? 'bg-rose-500'
                                  : 'bg-sky-400'
                            }`}
                            style={{ width: `${Math.min(100, pct)}%` }}
                          />
                          <div
                            className="absolute top-0 bottom-0 w-0.5 bg-amber-300/80"
                            style={{ right: '40%' }}
                            title="عتبة النفوذ الدبلوماسي 40%"
                          />
                        </div>
                      </div>
                    );
                  })}

                  <div
                    className={`mt-2 rounded-lg border px-2.5 py-2 text-[11px] ${
                      leverage.sparePartsCutoffActive
                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                        : leverage.isVulnerable
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                    }`}
                  ><Bidi>
                    {leverage.sparePartsCutoffActive
                      ? `تحذير حرج: ${leverage.dominantSupplierId} أوقف قطع الغيار! انخفضت اعتمادية القوات بـ -25% في القتال.`
                      : leverage.isVulnerable
                        ? `نفوذ مرتفع لـ ${leverage.dominantSupplierId} (${Math.round(leverage.dominantShare * 100)}%). أي توتر أو حرب ضده يخفض الاعتمادية -25% ما لم تطور الصناعة إلى L2/L3.`
                        : 'استقلالية تسليحية آمنة: لا يمتلك أي مورّد أجنبي أكثر من 40% من ترسانتك.'}
                  </Bidi></div>
                </div>
              ) : null}
            </section>

            {/* Active International Sanctions & UNSC Measures */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="mb-2 text-xs font-bold text-rose-300">
                القرارات الأممية والعقوبات النشطة (عام 2000 وما بعده)
              </div>
              <div className="space-y-1.5">
                {unscActiveMeasures.map((m, idx) => (
                  <div
                    key={`${m.resolutionId}-${m.targetIndex}-${m.type}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        selectCountry(m.targetIndex);
                        setUnscOpen(false);
                      }}
                      className="font-bold text-rose-200 hover:underline"
                    >
                      {countryNameAr(m.targetIndex)} — {UNSC_RESOLUTION_LABELS_AR[m.type]}
                    </button>
                    <span className="text-[10px] text-slate-400">
                      متبقي {Math.max(0, Math.round((m.expiresDay - day) / 30))} شهراً
                    </span>
                  </div>
                ))}

                {unscActiveMeasures.length === 0 && (
                  <p className="text-[11px] text-slate-500">لا توجد قرارات أممية عقابية نافذة حالياً.</p>
                )}
              </div>
            </section>
          </div>

          {/* Column 2: Propose Resolution + Voting Record */}
          <div className="space-y-4 lg:col-span-6">
            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <Gavel size={14} />
                <span>طرح مشروع قرار في مجلس الأمن</span>
              </div>

              <div className="mb-3">
                <label className="mb-1 block text-[11px] text-slate-400" htmlFor="unsc-target-select">
                  الدولة المستهدفة بالقرار
                </label>
                <select
                  id="unsc-target-select"
                  value={effectiveTarget}
                  onChange={(e) => setTargetIdx(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                >
                  {targetCandidates.map(({ idx, c }) => (
                    <option key={c.countryId} value={idx}>
                      {c.nameAr} ({c.countryId})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {RESOLUTION_OPTIONS.map(({ type, labelAr, descAr, Icon }) => {
                  const active = selectedType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSelectedType(type)}
                      className={`rounded-lg border p-2.5 text-right transition ${
                        active
                          ? 'border-indigo-400 bg-indigo-500/18 text-slate-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <Icon size={13} className="text-indigo-300" />
                        <span>{labelAr}</span>
                      </div>
                      <div className="mt-1 text-[10px] text-slate-400"><Bidi>{descAr}</Bidi></div>
                    </button>
                  );
                })}
              </div>

              {/* P5 Vote Preview Before Submitting */}
              <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950/75 p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                  <span className="font-bold text-indigo-200">{UNSC_UI_AR.votePreviewTitle}</span>
                  <span className="font-mono text-slate-400"><Bidi>
                    {UNSC_UI_AR.costAndCooldown(UNSC_RESOLUTION_PP_COST, UNSC_RESOLUTION_COOLDOWN_DAYS)}
                  </Bidi></span>
                </div>
                <div className="mt-2 grid grid-cols-5 gap-1">
                  {P5_IDS.map((p5Id) => {
                    const p5Idx = COUNTRY_INDEX_BY_ID[p5Id];
                    const vote = votePreview.votes[p5Id] ?? 'ABSTAIN';
                    const badge = voteBadge(vote);
                    return (
                      <div
                        key={p5Id}
                        className="flex flex-col items-center gap-1 rounded-md border border-slate-800 bg-slate-900/70 px-1 py-1.5 text-center"
                      >
                        <span className="font-mono text-[10px] font-bold text-slate-200">{p5Id}</span>
                        <span className="truncate text-[9px] text-slate-400">
                          {p5Idx !== undefined ? countryNameAr(p5Idx) : p5Id}
                        </span>
                        <span className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${badge.cls}`}><Bidi>
                          {badge.label}
                        </Bidi></span>
                      </div>
                    );
                  })}
                </div>
                <div
                  className={`mt-2 rounded-md border px-2 py-1 text-[10px] font-bold ${
                    votePreview.projectedOutcome === 'passed'
                      ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-200'
                      : votePreview.projectedOutcome === 'vetoed'
                        ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                        : 'border-amber-500/40 bg-amber-500/12 text-amber-200'
                  }`}
                ><Bidi>
                  {votePreview.projectedOutcome === 'passed'
                    ? UNSC_UI_AR.projectedPassed(votePreview.yesCount)
                    : votePreview.projectedOutcome === 'vetoed'
                      ? UNSC_UI_AR.projectedVetoed(votePreview.vetoedById ?? '')
                      : UNSC_UI_AR.projectedFailed(votePreview.yesCount)}
                </Bidi></div>
              </div>

              {proposalDisabledReason && (
                <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/12 px-2.5 py-1.5 text-[10px] font-bold text-amber-200">
                  <AlertTriangle size={12} className="mt-0.5 shrink-0 text-amber-400" />
                  <span>{proposalDisabledReason}</span>
                </div>
              )}

              <button
                type="button"
                disabled={Boolean(proposalDisabledReason)}
                title={proposalDisabledReason ?? undefined}
                onClick={handlePropose}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-indigo-600 to-sky-600 py-2.5 text-xs font-extrabold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Gavel size={15} />
                <span>
                  طرح القرار للتصويت ضد {countryNameAr(effectiveTarget)} ({UNSC_RESOLUTION_PP_COST} ن.س)
                </span>
              </button>
            </section>

            {/* Recent Resolutions & P5 Vote Breakdown */}
            <section className="rounded-xl border border-slate-800 bg-slate-900/75 p-3.5">
              <div className="mb-2 text-xs font-bold text-slate-200">
                سجل التصويت والفيتو في مجلس الأمن ({unscResolutions.length})
              </div>
              {unscResolutions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-800 bg-slate-950/40 px-3 py-6 text-center text-xs text-slate-400">
                  لم يُطرح أي مشروع قرار جديد بعد — يمكنك طرح قرار أعلاه لمشاهدة تصويت الدول الخمس الكبرى.
                </div>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {unscResolutions
                    .slice()
                    .reverse()
                    .map((r) => (
                      <div
                        key={r.id}
                        className="rounded-lg border border-slate-800 bg-slate-950/75 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-100">
                            {UNSC_RESOLUTION_LABELS_AR[r.type]} ← {countryNameAr(r.targetIndex)}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              r.status === 'passed'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : r.status === 'vetoed'
                                  ? 'bg-rose-500/25 text-rose-200'
                                  : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            {r.status === 'passed'
                              ? 'تم الإقرار'
                              : r.status === 'vetoed'
                                ? `فيتو (${r.vetoedById})`
                                : 'لم يُمرر'}
                          </span>
                        </div>
                        <div className="mt-1 text-[10px] text-slate-400">
                          المُقترِح: {countryNameAr(r.proposerIndex)} · {formatSimDateAr(r.day)}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {P5_IDS.map((p5Id) => {
                            const v = r.votes[p5Id] ?? 'ABSTAIN';
                            const badge = voteBadge(v);
                            return (
                              <span
                                key={p5Id}
                                className={`rounded border px-1.5 py-0.5 text-[9px] font-bold ${badge.cls}`}
                              ><Bidi>
                                {p5Id}: {badge.label}
                              </Bidi></span>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
