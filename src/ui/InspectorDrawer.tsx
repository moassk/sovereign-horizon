import { useMemo } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Crown,
  Flame,
  Handshake,
  Landmark,
  Minus,
  Scale,
  ShieldCheck,
  Swords,
  TrendingUp,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { COUNTRIES, getCountryProfile, getFocusNode } from '../data';
import {
  formatGdpAr,
  formatPct,
  WINDOWS_AR,
  GEO_REGION_AR,
  PLAIN_LABEL_AR,
  TIER_LABEL_AR,
  UI_AR,
} from '../i18n/ar';
import { dayToDate, getNationContentPack, INTERNAL_COLLAPSE_DAYS, VICTORY_PATH_LABELS_AR } from '../sim-core';
import { DiplomacyTab } from './DiplomacyTab';
import { EconomyPolicyTab } from './EconomyPolicyTab';
import { MilitaryTab } from './MilitaryTab';
import { LeaderPortrait } from './components/LeaderPortrait';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

function TrendBadge({
  delta,
  positiveIsGood,
  suffix = '',
}: {
  delta: number;
  positiveIsGood: boolean;
  suffix?: string;
}) {
  if (Math.abs(delta) < 0.03) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-400">
        <Minus size={11} />
        <span>مستقر</span>
      </span>
    );
  }
  const isUp = delta > 0;
  const good = positiveIsGood ? isUp : !isUp;
  const tone = good ? 'text-emerald-400' : 'text-rose-400';
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${tone}`}>
      {isUp ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      <span><Bidi>
        {isUp ? '+' : ''}
        {delta.toFixed(1)}
        {suffix}
      </Bidi></span>
    </span>
  );
}

export function InspectorDrawer() {
  const tab = useSimStore((s) => s.inspectorTab);
  const setTab = useSimStore((s) => s.setInspectorTab);
  const setCommandWindow = useSimStore((s) => s.setCommandWindow);
  const selected = useSimStore((s) => s.selectedCountry);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const day = useSimStore((s) => s.day);
  const crisisChapters = useSimStore((s) => s.crisisChapters);
  const victory = useSimStore((s) => s.victory);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const fields = useSimStore((s) => s.fields);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);

  void dataVersion;
  const def = selected !== null ? COUNTRIES[selected] : null;
  const profile = useMemo(() => (def ? getCountryProfile(def.countryId) : null), [def]);
  const contentPack = useMemo(() => (def ? getNationContentPack(def.countryId) : null), [def]);

  if (selected === null || !def || !profile) return null;

  const isPlayer = selected === playerCountry;
  const detail = isPlayer ? playerDetail : selectedDetail;
  const activeFocus = detail?.activeFocus;
  const activeFocusNameAr = activeFocus
    ? contentPack?.decisionTree.find((d) => d.id === activeFocus.focusId)?.name ??
      getFocusNode(def.countryId, activeFocus.focusId)?.nameAr
    : undefined;
  const totalFocusNodes =
    contentPack && contentPack.decisionTree.length > 0
      ? contentPack.decisionTree.length
      : profile.focusTree.length;

  const gdp = fields.gdpBillions[selected];
  const gdpTrend = fields.gdpTrendPct[selected];
  const debt = fields.debtToGdp[selected];
  const debtTrend = fields.debtTrend[selected];
  const inflation = fields.inflation[selected];
  const inflationTrend = fields.inflationTrend[selected];
  const stability = fields.stability[selected];
  const stabilityTrend = fields.stabilityTrend[selected];
  const energy = fields.energyBalance[selected];
  const energyTrend = fields.energyTrend[selected];

  const stabilityBarColor =
    stability >= 65 ? 'bg-emerald-400' : stability >= 40 ? 'bg-amber-400' : 'bg-rose-400';

  const energyTag =
    energy > 12 ? UI_AR.energyExporter : energy < -12 ? UI_AR.energyImporter : UI_AR.energyBalanced;

  return (
    <aside className="fixed top-20 right-3 bottom-3 z-25 flex w-[372px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-xl border border-border bg-surface/94 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-editorial text-lg font-bold text-slate-50">{def.nameAr}</h2>
            {isPlayer && (
              <span className="rounded-full border border-gold/55 bg-gold/15 px-2 py-0.5 text-[11px] font-bold text-amber-200">
                دولتك
              </span>
            )}
            <span className="rounded-full border border-sky-400/40 bg-sky-500/12 px-2 py-0.5 text-[11px] font-bold text-sky-300"><Bidi>
              {PLAIN_LABEL_AR.tierShort(def.aiTier)}
            </Bidi></span>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-300"><Bidi>
              {PLAIN_LABEL_AR.industry(detail?.industryLevel ?? profile.initialIndustryLevel)}
            </Bidi></span>
            {detail?.underSanctions && (
              <span className="rounded-full border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                عقوبات
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
            <span>{GEO_REGION_AR[def.geoRegion]}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => selectCountry(null)}
          aria-label={UI_AR.close}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-border bg-panel/90 text-slate-400 transition duration-150 hover:border-gold/55 hover:text-slate-100"
        >
          <X size={15} />
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="grid grid-cols-4 gap-1 border-b border-border bg-panel/70 p-1.5 text-[11px] font-bold">
        {(
          [
            ['overview', 'نظرة عامة', Crown],
            ['economy', 'الاقتصاد', Landmark],
            ['military', 'القوات', Swords],
            ['diplomacy', 'الدبلوماسية', Handshake],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 transition duration-150 ${
              tab === id
                ? 'border border-gold/45 bg-gold/18 text-amber-100 shadow-inner'
                : 'border border-transparent text-slate-400 hover:bg-surface/80 hover:text-slate-200'
            }`}
          >
            <Icon size={12} />
            <span><Bidi>{label}</Bidi></span>
          </button>
        ))}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-4 py-3">
        {tab === 'overview' && (
          <div className="space-y-3.5">
            {/* Quick actions: the wide windows hold every spending and military control. */}
            {isPlayer && (
              <section className="space-y-1.5">
                <h3 className="text-[11px] font-bold text-slate-400">{WINDOWS_AR.quickActions}</h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['economy', WINDOWS_AR.economy, Landmark],
                      ['forces', WINDOWS_AR.forces, Swords],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCommandWindow(id)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-gold/55 bg-gold/12 py-2 text-[11px] font-bold text-amber-100 transition duration-150 hover:bg-gold/25"
                    >
                      <Icon size={13} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Active Focus Widget (for player) */}
            {isPlayer && (
              <button
                type="button"
                onClick={() => setFocusTreeOpen(true)}
                className="w-full rounded-lg border border-sky-500/35 bg-sky-500/10 p-2.5 text-right transition hover:bg-sky-500/15"
              >
                <div className="flex items-center justify-between text-xs font-bold text-sky-200">
                  <span>{UI_AR.focusTree}</span>
                  <span className="text-[11px] text-sky-300">
                    {detail?.completedFocuses.length ?? 0} / {totalFocusNodes} منجز
                  </span>
                </div>
                {activeFocus && activeFocusNameAr ? (
                  <div className="mt-1.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-100">
                      <span>{activeFocusNameAr}</span>
                      <span className="font-mono text-[11px] text-sky-300">
                        {activeFocus.daysDone}/{activeFocus.durationDays} يوم
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-sky-400 transition-all"
                        style={{
                          width: `${Math.min(100, (activeFocus.daysDone / activeFocus.durationDays) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="mt-1 text-[11px] text-amber-300">
                    لا يوجد قرار استراتيجي قيد التنفيذ — انقر لاختيار مسارك القادم
                  </div>
                )}
              </button>
            )}

            {/* 5 Core Metrics */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>{UI_AR.coreMetrics}</span>
                <span className="text-[11px] font-normal text-slate-500">{TIER_LABEL_AR[def.aiTier]}</span>
              </div>

              <div className="rounded-lg border border-border bg-panel/85 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <TrendingUp size={13} className="text-sky-400" />
                    {UI_AR.gdp}
                  </span>
                  <TrendBadge delta={gdpTrend} positiveIsGood suffix="% سنوياً" />
                </div>
                <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-100"><Bidi>{formatGdpAr(gdp)}</Bidi></div>
              </div>

              <div className="rounded-lg border border-border bg-panel/85 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <ShieldCheck size={13} className="text-emerald-400" />
                    {UI_AR.stability}
                  </span>
                  <TrendBadge delta={stabilityTrend} positiveIsGood />
                </div>
                <div className="mt-0.5 text-base font-bold text-slate-100">{Math.round(stability)} / 100</div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${stabilityBarColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, stability))}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Flame size={12} className="text-amber-400" />
                      التضخم
                    </span>
                    <TrendBadge delta={inflationTrend} positiveIsGood={false} suffix="%" />
                  </div>
                  <div
                    className={`mt-1 text-sm font-bold ${
                      inflation >= 12 ? 'text-rose-400' : inflation >= 6 ? 'text-amber-300' : 'text-slate-100'
                    }`}
                  ><Bidi>
                    {formatPct(inflation)}
                  </Bidi></div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Scale size={12} className="text-indigo-400" />
                      الدين
                    </span>
                    <TrendBadge delta={debtTrend} positiveIsGood={false} suffix="%" />
                  </div>
                  <div className={`mt-1 text-sm font-bold ${debt >= 115 ? 'text-amber-300' : 'text-slate-100'}`}><Bidi>
                    {Math.round(debt)}%
                  </Bidi></div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Zap size={13} className="text-cyan-400" />
                    {UI_AR.energyBalance}
                  </span>
                  <TrendBadge delta={energyTrend} positiveIsGood />
                </div>
                <div className="mt-0.5 flex items-center justify-between">
                  <strong
                    className={`text-sm font-bold ${
                      energy > 12 ? 'text-emerald-400' : energy < -12 ? 'text-amber-300' : 'text-slate-100'
                    }`}
                  ><Bidi>
                    {energy > 0 ? `+${Math.round(energy)}` : Math.round(energy)}
                  </Bidi></strong>
                  <span className="text-[11px] text-slate-400">{energyTag}</span>
                </div>
              </div>
            </section>

            {/* Political Leaders with Dynamic Succession (2000–2026+) & LeaderPortrait SVG Fallback */}
            <section className="space-y-1.5 border-t border-slate-800 pt-3">
              <div className="flex items-center justify-between gap-1.5 text-xs font-bold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <Crown size={14} className="text-amber-300" />
                  <span>القيادة السياسية ومجلس الوزراء ({dayToDate(day).year})</span>
                </span>
                {detail?.activeLeader && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-200">
                    تعاقب تاريخي
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                {detail?.activeLeader ? (
                  <>
                    <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/35 bg-slate-900/80 px-2.5 py-2 text-xs">
                      <LeaderPortrait
                        portraitId={detail.activeLeader.portraitId}
                        nameAr={detail.activeLeader.nameAr}
                        fallbackStyle={profile.politicalLeaders[0]?.fallbackStyle ?? 'western_suit'}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-100">{detail.activeLeader.nameAr}</div>
                        <div className="text-[11px] text-sky-300/90">
                          {detail.activeLeader.titleAr} ({detail.activeLeader.startYear}–
                          {detail.activeLeader.endYear ?? 'حالياً'})
                        </div>
                        {detail.activeLeader.traitNamesAr.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {detail.activeLeader.traitNamesAr.map((tr, i) => (
                              <span
                                key={i}
                                className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300"
                              >
                                {tr}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    {detail.activeMinisters.slice(0, 2).map((min) => (
                      <div
                        key={min.id}
                        className="flex items-center gap-2.5 rounded-lg border border-slate-800/90 bg-slate-900/65 px-2.5 py-1.5 text-xs"
                      >
                        <LeaderPortrait
                          portraitId={min.portraitId}
                          nameAr={min.nameAr}
                          fallbackStyle={profile.politicalLeaders[1]?.fallbackStyle ?? profile.politicalLeaders[0]?.fallbackStyle ?? 'western_suit'}
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-bold text-slate-200">{min.nameAr}</div>
                          <div className="truncate text-[11px] text-slate-400">{min.roleAr}</div>
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  profile.politicalLeaders.map((leader) => (
                    <div
                      key={leader.id}
                      className="flex items-start gap-2.5 rounded-lg border border-slate-800/90 bg-slate-900/70 px-2.5 py-2 text-xs"
                    >
                      <LeaderPortrait
                        portraitId={leader.portraitId ?? leader.id}
                        nameAr={leader.nameAr}
                        fallbackStyle={leader.fallbackStyle ?? 'western_suit'}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-slate-100">{leader.nameAr}</div>
                        <div className="text-[11px] text-sky-300/90">{leader.roleAr}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{leader.traitAr}</div>
                        {leader.traitBadgesAr && leader.traitBadgesAr.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {leader.traitBadgesAr.map((badge, i) => (
                              <span
                                key={i}
                                className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${
                                  badge.startsWith('-') && !badge.includes('كلفة') && !badge.includes('صيانة') && !badge.includes('توتر')
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {badge}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* 3 Historical Crisis Chapters Timeline (Player only) */}
            {isPlayer && crisisChapters.length > 0 && (
              <section className="space-y-1.5 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-200">
                  <span className="flex items-center gap-1.5">
                    <BookOpen size={13} className="text-amber-400" />
                    <span>فصول الأزمات الكبرى (3)</span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {crisisChapters.filter((ch) => ch.state === 'resolved').length} / {crisisChapters.length} منجز
                  </span>
                </div>
                <div className="space-y-1.5">
                  {crisisChapters.map((ch) => (
                    <div
                      key={ch.id}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] ${
                        ch.state === 'resolved'
                          ? 'border-emerald-500/35 bg-emerald-500/10'
                          : ch.state === 'active'
                            ? 'border-amber-400/60 bg-amber-500/15'
                            : 'border-slate-800 bg-slate-900/65'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-slate-100">{ch.titleAr}</span>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold ${
                            ch.state === 'resolved'
                              ? 'bg-emerald-500/20 text-emerald-200'
                              : ch.state === 'active'
                                ? 'bg-amber-500/25 text-amber-200'
                                : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {ch.state === 'resolved'
                            ? 'منجز'
                            : ch.state === 'active'
                              ? 'نشط الآن'
                              : ch.eraLabelAr}
                        </span>
                      </div>
                      {ch.chosenLabelAr && (
                        <div className="mt-0.5 truncate text-[11px] text-emerald-300/90"><Bidi>
                          القرار: {ch.chosenLabelAr}
                        </Bidi></div>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Victory Progress (3 Paths + AI Rival) */}
            {isPlayer && (
              <section className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span className="flex items-center gap-1.5">
                    <Trophy size={14} />
                    <span>مسارات النصر وسباق السيادة</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">#{victory.gdpRank} عالمياً</span>
                </div>
                <div className="space-y-2.5 rounded-lg border border-slate-800 bg-slate-900/75 p-2.5 text-[11px]">
                  <div>
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-200">1. القطب الاقتصادي</span>
                      <strong className="text-emerald-300"><Bidi>{victory.economicPct}%</Bidi></strong>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-emerald-400" style={{ width: `${victory.economicPct}%` }} />
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400"><Bidi>
                      الحصة: {victory.gdpSharePct}%/{victory.targetGdpSharePct}% · دين ≤ 60% · استقرار ≥ 70
                    </Bidi></div>
                  </div>

                  <div>
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-200">2. زعيم التكتل والنفوذ</span>
                      <strong className="text-sky-300"><Bidi>{victory.blocPct}%</Bidi></strong>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-sky-400" style={{ width: `${victory.blocPct}%` }} />
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      أقوى تحالف: {victory.inStrongestAlliance ? 'نعم' : 'لا'} · نفوذ ≥75: {victory.highRelKeyNations}/{victory.targetKeyNations} دول
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between">
                      <span className="font-semibold text-slate-200">3. السيادة العسكرية والتقنية</span>
                      <strong className="text-amber-300"><Bidi>{victory.militaryPct}%</Bidi></strong>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full bg-amber-400" style={{ width: `${victory.militaryPct}%` }} />
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400"><Bidi>
                      {PLAIN_LABEL_AR.industryOf(detail?.industryLevel ?? 0, 3)} · دبابة وطنية: {victory.hasCustomTank ? 'جاهزة' : 'لا'} · عسكرياً: {PLAIN_LABEL_AR.rank(victory.milRank)}
                    </Bidi></div>
                  </div>

                  {victory.topAiRival && COUNTRIES[victory.topAiRival.countryIndex] && (
                    <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200"><Bidi>
                      أقرب منافس: <strong>{COUNTRIES[victory.topAiRival.countryIndex].nameAr}</strong> ({VICTORY_PATH_LABELS_AR[victory.topAiRival.path]} · {victory.topAiRival.pct}%)
                    </Bidi></div>
                  )}

                  {victory.lowStabilityDays > 0 && (
                    <div className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200">
                      خطر الانهيار الداخلي: {victory.lowStabilityDays}/{INTERNAL_COLLAPSE_DAYS} يوماً تحت 10 استقرار!
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {tab === 'economy' && <EconomyPolicyTab countryIndex={selected} isPlayer={isPlayer} />}
        {tab === 'military' && <MilitaryTab countryIndex={selected} isPlayer={isPlayer} />}
        {tab === 'diplomacy' && <DiplomacyTab countryIndex={selected} isPlayer={isPlayer} />}
      </div>
    </aside>
  );
}
