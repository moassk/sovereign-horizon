import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Anchor,
  Briefcase,
  CheckCircle2,
  Factory,
  Handshake,
  Lock,
  Plane,
  Shield,
  ShieldAlert,
  TrendingUp,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import { COUNTRIES, COUNTRY_INDEX_BY_ID, getCountryProfile } from '../data';
import { countryNameAr, formatSimDateAr } from '../i18n/ar';
import {
  ARMS_CATEGORY_LABELS_AR,
  ARMS_MARKET_CATALOG,
  INVESTMENT_PROJECTS,
  MAJOR_ARMS_EXPORTERS,
  type ArmsCategory,
  type InvestmentProjectType,
} from '../sim-core';
import { useSimStore } from './store';

type HubTab = 'investments' | 'arms';

const PROJECT_ORDER: Array<{
  type: InvestmentProjectType;
  Icon: typeof Zap;
  accent: string;
}> = [
  { type: 'power_infra', Icon: Zap, accent: 'text-amber-300 border-amber-500/35 bg-amber-500/10' },
  { type: 'logistics_port', Icon: Anchor, accent: 'text-sky-300 border-sky-500/35 bg-sky-500/10' },
  { type: 'industrial_zone', Icon: Factory, accent: 'text-emerald-300 border-emerald-500/35 bg-emerald-500/10' },
];

export function InfluenceMarketModal() {
  const open = useSimStore((s) => s.influenceMarketOpen);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const playerRelations = useSimStore((s) => s.playerRelations);
  const playerInfluence = useSimStore((s) => s.playerInfluence);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const fields = useSimStore((s) => s.fields);
  const foreignInvestments = useSimStore((s) => s.foreignInvestments);
  const armsDeals = useSimStore((s) => s.armsDeals);
  const customTankListings = useSimStore((s) => s.customTankListings);
  const victory = useSimStore((s) => s.victory);

  const setOpen = useSimStore((s) => s.setInfluenceMarketOpen);
  const setTankCustomizerOpen = useSimStore((s) => s.setTankCustomizerOpen);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  const [tab, setTab] = useState<HubTab>('investments');
  const [armsCategory, setArmsCategory] = useState<ArmsCategory | 'all'>('all');
  const [armsSellerFilter, setArmsSellerFilter] = useState<string>('all');
  const [exportPrice, setExportPrice] = useState<number>(4.8);

  const defaultTarget = useMemo(() => {
    if (selectedCountry !== null && selectedCountry !== playerCountry) return selectedCountry;
    const egy = COUNTRY_INDEX_BY_ID['EGY'] ?? 1;
    return egy !== playerCountry ? egy : (COUNTRY_INDEX_BY_ID['TUR'] ?? 2);
  }, [selectedCountry, playerCountry]);

  const [targetIdx, setTargetIdx] = useState<number>(defaultTarget);

  if (!open) return null;

  const effectiveTarget = targetIdx === playerCountry ? defaultTarget : targetIdx;
  const targetRel = playerRelations[effectiveTarget] ?? 0;
  const targetInf = playerInfluence[effectiveTarget] ?? 0;
  const passiveIncomePct = fields.investmentIncomePct[playerCountry] ?? 0;
  const leverage = playerDetail?.armsLeverage;
  const industryLevel = playerDetail?.industryLevel ?? 0;
  const customTank = playerDetail?.customTank ?? null;
  const customTankStats = playerDetail?.customTankStats ?? null;
  const defaultVisual = getCountryProfile(COUNTRIES[playerCountry].countryId).defaultTankVisual;
  const playerListing = customTankListings.find((l) => l.exporterIndex === playerCountry) ?? null;

  const investCandidates = COUNTRIES.map((c, idx) => ({ idx, c }))
    .filter(({ idx, c }) => idx !== playerCountry && (c.aiTier <= 2 || idx === effectiveTarget))
    .sort((a, b) => (playerRelations[b.idx] ?? 0) - (playerRelations[a.idx] ?? 0))
    .slice(0, 42);

  const myInvestments = foreignInvestments.filter((inv) => inv.investorIndex === playerCountry);
  const topInfluenced = COUNTRIES.map((c, idx) => ({ idx, nameAr: c.nameAr, inf: playerInfluence[idx] ?? 0 }))
    .filter((x) => x.idx !== playerCountry && x.inf > 0)
    .sort((a, b) => b.inf - a.inf)
    .slice(0, 6);

  const filteredArms = ARMS_MARKET_CATALOG.filter((pkg) => {
    if (armsCategory !== 'all' && pkg.category !== armsCategory) return false;
    if (armsSellerFilter !== 'all' && pkg.sellerId !== armsSellerFilter) return false;
    return pkg.sellerId !== COUNTRIES[playerCountry].countryId;
  });

  const handleInvest = (projectType: InvestmentProjectType) => {
    sendCommand({
      type: 'investForeign',
      country: playerCountry,
      target: effectiveTarget,
      projectType,
    });
    showToast(`إطلاق «${INVESTMENT_PROJECTS[projectType].nameAr}» في ${countryNameAr(effectiveTarget)}`);
  };

  const handleBuyArms = (packageId: string, nameAr: string) => {
    sendCommand({
      type: 'buyArmsPackage',
      country: playerCountry,
      packageId,
    });
    showToast(`إبرام صفقة شراء «${nameAr}» وتحديث توازن التوريد`);
  };

  const handleListTank = () => {
    sendCommand({
      type: 'listCustomTankExport',
      country: playerCountry,
      priceBillions: exportPrice,
    });
    showToast(`طرح الدبابة الوطنية للتصدير بسعر $${exportPrice.toFixed(1)} مليار/دفعة`);
  };

  const handleUnlistTank = () => {
    sendCommand({ type: 'unlistCustomTankExport', country: playerCountry });
    showToast('إيقاف عرض تصدير الدبابة الوطنية مؤقتاً');
  };

  const canListL3 = industryLevel >= 3 && customTank !== null && !(playerDetail?.underSanctions && false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="مركز النفوذ الخارجي وسوق السلاح العالمي"
      className="fixed inset-0 z-45 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1120]/96 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
              <Briefcase size={18} />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-100">مركز النفوذ الخارجي وسوق السلاح العالمي</h2>
              <p className="text-[11px] text-slate-400">
                الاستثمار الاستراتيجي العابر للحدود · تنويع التسلح وكسر التبعية · تصدير الدبابة الوطنية L3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-slate-700 bg-slate-950/80 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setTab('investments')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                  tab === 'investments'
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Handshake size={14} />
                <span>الاستثمار الخارجي</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('arms')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                  tab === 'arms'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Shield size={14} />
                <span>سوق السلاح والتصدير</span>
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
          {tab === 'investments' ? (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Right column: Target selector + 3 project cards */}
              <div className="space-y-3 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <div className="flex items-center gap-2">
                    <label htmlFor="invest-target" className="text-xs font-bold text-slate-300">
                      الدولة المستهدفة:
                    </label>
                    <select
                      id="invest-target"
                      value={effectiveTarget}
                      onChange={(e) => setTargetIdx(Number(e.target.value))}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-100 outline-none focus:border-emerald-400"
                    >
                      {investCandidates.map(({ idx, c }) => (
                        <option key={c.countryId} value={idx}>
                          {c.nameAr} (علاقات {playerRelations[idx] ?? 0} · نفوذ {Math.round(playerInfluence[idx] ?? 0)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-3 text-xs">
                    <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-slate-300">
                      العلاقات:{' '}
                      <strong className={targetRel >= 20 ? 'text-emerald-300' : targetRel < -20 ? 'text-rose-300' : 'text-amber-300'}>
                        {targetRel > 0 ? `+${targetRel}` : targetRel}
                      </strong>
                    </span>
                    <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-emerald-200">
                      نفوذك هناك: <strong>{Math.round(targetInf)}/100</strong>
                    </span>
                  </div>
                </div>

                {targetRel < -20 && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                    <AlertTriangle size={14} className="shrink-0" />
                    <span>العلاقات مع {countryNameAr(effectiveTarget)} معادية (&lt; -20). حسّن العلاقات أولاً لفتح الاستثمار الخارجي.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {PROJECT_ORDER.map(({ type, Icon, accent }) => {
                    const def = INVESTMENT_PROJECTS[type];
                    const disabled = targetRel < -20;
                    return (
                      <div
                        key={type}
                        className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-3.5"
                      >
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${accent}`}>
                              <Icon size={16} />
                            </span>
                            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300">
                              +{def.influenceGain} نفوذ
                            </span>
                          </div>
                          <h3 className="text-xs font-extrabold text-slate-100">{def.nameAr}</h3>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{def.descAr}</p>

                          <div className="mt-3 space-y-1 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                            <div className="flex justify-between">
                              <span className="text-slate-400">الكلفة التقريبية:</span>
                              <strong className="text-amber-300">~{def.baseCostDebtPct}% دين</strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">العائد المالي:</span>
                              <strong className="text-emerald-300">+{def.monthlyReturnPct.toFixed(2)}% ميزانية</strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">تقارب دبلوماسي:</span>
                              <strong className="text-sky-300">+{def.relationBonus} علاقات</strong>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleInvest(type)}
                          className="mt-3 w-full rounded-lg border border-emerald-400/50 bg-emerald-500/15 py-2 text-xs font-extrabold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          إطلاق المشروع
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Left column: Influence portfolio & Victory Path #2 link */}
              <div className="space-y-3 lg:col-span-4">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3.5">
                  <div className="flex items-center justify-between text-xs font-extrabold text-emerald-200">
                    <span className="flex items-center gap-1.5">
                      <TrendingUp size={14} />
                      محفظة النفوذ الخارجي
                    </span>
                    <span>{myInvestments.length} مشروع نشط</span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                      <div className="text-[10px] text-slate-400">عائد استثماري تلقائي</div>
                      <div className="mt-0.5 text-sm font-extrabold text-emerald-300">
                        +{passiveIncomePct.toFixed(2)}%
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                      <div className="text-[10px] text-slate-400">مسار زعيم التكتل</div>
                      <div className="mt-0.5 text-sm font-extrabold text-sky-300">
                        {victory.blocPct}% ({victory.highRelKeyNations}/{victory.targetKeyNations})
                      </div>
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] leading-relaxed text-slate-400">
                    النفوذ العالي يدرّ عوائد شهرية، يعزّز وزنك في تصويت مجلس الأمن والتكتلات، ويردع الدول عن مهاجمتك.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                  <h4 className="mb-2 text-xs font-extrabold text-slate-200">أعلى الدول تحت نفوذك</h4>
                  {topInfluenced.length === 0 ? (
                    <p className="text-[11px] text-slate-400">
                      لا توجد استثمارات خارجية بعد — أطلق مشروعك الأول لبناء شبكة نفوذك.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {topInfluenced.map((item) => (
                        <div key={item.idx} className="space-y-0.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-bold text-slate-200">{item.nameAr}</span>
                            <span className="font-extrabold text-emerald-300">{Math.round(item.inf)}/100</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-emerald-400"
                              style={{ width: `${Math.min(100, item.inf)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Arms Leverage Status Banner */}
              {leverage && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                    leverage.isVulnerable
                      ? 'border-amber-500/45 bg-amber-500/12 text-amber-100'
                      : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-100'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {leverage.isVulnerable ? (
                      <ShieldAlert size={16} className="shrink-0 text-amber-300" />
                    ) : (
                      <CheckCircle2 size={16} className="shrink-0 text-emerald-300" />
                    )}
                    <div>
                      <span className="font-extrabold">
                        توزيع مصادر التسليح (التصنيع المحلي {Math.round(leverage.domesticShare * 100)}%)
                      </span>
                      {leverage.dominantSupplierId && (
                        <span className="mr-2 text-[11px] opacity-90">
                          · أكبر مورّد أجنبي: {leverage.dominantSupplierId} ({Math.round(leverage.dominantShare * 100)}%)
                          {leverage.isVulnerable ? ' — تحذير تبعية (>40%)' : ' — تنويع آمن'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {leverage.shares.slice(0, 4).map((s) => (
                      <span
                        key={s.supplierId}
                        className="rounded border border-slate-700/80 bg-slate-950/75 px-2 py-0.5 text-[10px] font-bold text-slate-200"
                      >
                        {s.supplierId}: {Math.round(s.share * 100)}%
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* Global Arms Market Catalog */}
                <div className="space-y-3 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1">
                      {(['all', 'tanks', 'aircraft', 'air_defense'] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setArmsCategory(cat)}
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                            armsCategory === cat
                              ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          {cat === 'all' ? 'الكل' : ARMS_CATEGORY_LABELS_AR[cat]}
                        </button>
                      ))}
                    </div>

                    <select
                      value={armsSellerFilter}
                      onChange={(e) => setArmsSellerFilter(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-bold text-slate-200"
                    >
                      <option value="all">جميع المصدّرين الكبار</option>
                      {MAJOR_ARMS_EXPORTERS.map((id) => (
                        <option key={id} value={id}>
                          {COUNTRY_INDEX_BY_ID[id] !== undefined ? countryNameAr(COUNTRY_INDEX_BY_ID[id]) : id} ({id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid max-h-[370px] grid-cols-1 gap-2.5 overflow-y-auto pl-1 sm:grid-cols-2">
                    {filteredArms.map((pkg) => {
                      const sellerIdx = COUNTRY_INDEX_BY_ID[pkg.sellerId];
                      const sellerName = sellerIdx !== undefined ? countryNameAr(sellerIdx) : pkg.sellerId;
                      return (
                        <div
                          key={pkg.id}
                          className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/80 p-3"
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                                {sellerName}
                              </span>
                              <span className="text-[10px] font-bold text-amber-300">~{pkg.costDebtPct}% دين</span>
                            </div>
                            <h4 className="mt-1.5 text-xs font-extrabold text-slate-100">{pkg.nameAr}</h4>
                            <p className="mt-0.5 text-[10px] text-slate-400">{pkg.descAr}</p>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                              <span className="rounded bg-slate-950 px-1.5 py-0.5 text-emerald-300">
                                +{pkg.units} وحدات
                              </span>
                              <span className="rounded bg-slate-950 px-1.5 py-0.5 text-slate-300">
                                قوة {pkg.firepowerRating} · اعتمادية {pkg.reliabilityRating}%
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleBuyArms(pkg.id, pkg.nameAr)}
                            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/50 bg-sky-500/15 py-1.5 text-[11px] font-extrabold text-sky-200 transition hover:bg-sky-500/25"
                          >
                            {pkg.category === 'aircraft' ? <Plane size={12} /> : <Shield size={12} />}
                            <span>شراء الحزمة</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* L3 National Tank Export Showcase */}
                <div className="space-y-3 lg:col-span-5">
                  <div className="rounded-xl border border-amber-500/35 bg-slate-900/85 p-3.5">
                    <div className="mb-2 flex items-center justify-between">
                      <h3 className="text-xs font-extrabold text-amber-200">تصدير دبابتك الوطنية (L3)</h3>
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        صناعة L{industryLevel}
                      </span>
                    </div>

                    <div className="flex items-center justify-center rounded-lg border border-slate-800 bg-slate-950/90 p-2">
                      <TankSvg
                        config={customTank ?? defaultVisual}
                        showLabel
                        className="h-28 w-full max-w-[260px]"
                      />
                    </div>

                    {customTankStats && (
                      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                        <div className="rounded bg-slate-950/80 p-1.5">
                          <div className="text-slate-400">القوة النارية</div>
                          <div className="font-extrabold text-amber-300">{customTankStats.firepower}</div>
                        </div>
                        <div className="rounded bg-slate-950/80 p-1.5">
                          <div className="text-slate-400">الحماية</div>
                          <div className="font-extrabold text-sky-300">{customTankStats.protection}</div>
                        </div>
                        <div className="rounded bg-slate-950/80 p-1.5">
                          <div className="text-slate-400">الاعتمادية</div>
                          <div className="font-extrabold text-emerald-300">{customTankStats.reliability}%</div>
                        </div>
                      </div>
                    )}

                    {canListL3 ? (
                      <div className="mt-3 space-y-2.5">
                        <div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-300">سعر التصدير للدفعة:</span>
                            <strong className="text-emerald-300">${exportPrice.toFixed(1)} مليار</strong>
                          </div>
                          <input
                            type="range"
                            min={2.5}
                            max={10.5}
                            step={0.5}
                            value={exportPrice}
                            onChange={(e) => setExportPrice(Number(e.target.value))}
                            className="mt-1 w-full accent-amber-400"
                          />
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={handleListTank}
                            className="flex-1 rounded-lg border border-amber-400/60 bg-amber-500/20 py-2 text-xs font-extrabold text-amber-200 hover:bg-amber-500/30"
                          >
                            {playerListing?.active ? 'تحديث سعر العرض' : 'طرح الدبابة للتصدير العالمي'}
                          </button>
                          {playerListing?.active && (
                            <button
                              type="button"
                              onClick={handleUnlistTank}
                              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-bold text-slate-300 hover:border-rose-500/50 hover:text-rose-200"
                            >
                              إيقاف
                            </button>
                          )}
                        </div>

                        {playerListing && (
                          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-200">
                            الدفعات المباعة: <strong>{playerListing.batchesSold}</strong> · إجمالي العوائد:{' '}
                            <strong>${playerListing.totalRevenueB.toFixed(1)} مليار</strong>
                            <div className="mt-0.5 text-[10px] text-slate-300">
                              كل صفقة تمنحك عوائد فورية ونفوذ تسليح دبلوماسي (Arms Leverage) على الدولة المشترية.
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-2 rounded-lg border border-slate-800 bg-slate-950/75 p-2.5 text-[11px] text-slate-300">
                        <div className="flex items-center gap-1.5 font-bold text-amber-300">
                          <Lock size={13} />
                          <span>مقفل حتى الصناعة الدفاعية L3 + تصميم دبابة وطنية</span>
                        </div>
                        <p className="text-[10px] text-slate-400">
                          طوّر صناعتك الدفاعية إلى المستوى L3 وصمّم دبابتك الخاصة لطرحها للتصدير وكسب النفوذ والعوائد.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            setTankCustomizerOpen(true);
                          }}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 py-1.5 text-[11px] font-bold text-amber-200 hover:bg-amber-500/20"
                        >
                          <Wrench size={12} />
                          <span>فتح مُصمّم الدبابة الوطنية</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Recent Arms Deals */}
                  <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-3">
                    <h4 className="mb-1.5 text-xs font-extrabold text-slate-200">أحدث صفقات السوق العالمية</h4>
                    {armsDeals.length === 0 ? (
                      <p className="text-[11px] text-slate-400">لا توجد صفقات تسليح مسجلة بعد.</p>
                    ) : (
                      <div className="max-h-28 space-y-1.5 overflow-y-auto text-[11px]">
                        {armsDeals
                          .slice(-6)
                          .reverse()
                          .map((d) => (
                            <div
                              key={d.id}
                              className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-bold text-slate-200">{d.packageNameAr}</div>
                                <div className="text-[10px] text-slate-400">
                                  {countryNameAr(d.buyerIndex)} ← {countryNameAr(d.sellerIndex)} · {formatSimDateAr(d.day)}
                                </div>
                              </div>
                              {d.isCustomL3Tank && (
                                <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-200">
                                  L3 تصدير
                                </span>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
