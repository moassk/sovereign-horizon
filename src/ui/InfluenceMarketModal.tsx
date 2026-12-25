import { useMemo, useState } from 'react';
import { SellAndPledge } from './SellAndPledge';
import { sanctionedExportReasonAr } from '../sim-core/tradeInfluence';
import {
  AlertTriangle,
  Anchor,
  CheckCircle2,
  Factory,
  Handshake,
  Lock,
  Package,
  Plane,
  Shield,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Wrench,
  Zap,
} from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import { COUNTRIES, COUNTRY_INDEX_BY_ID, RESOURCES, getCountryProfile } from '../data';
import { TRADE_UI_AR, countryNameAr, formatSimDateAr, countryIdNameAr, PLAIN_LABEL_AR, moneyAr } from '../i18n/ar';
import {
  ARMS_CATEGORY_LABELS_AR,
  ARMS_MARKET_CATALOG,
  INVESTMENT_PROJECTS,
  MAJOR_ARMS_EXPORTERS,
  QUICK_IMPORT_AMOUNT,
  STRATEGIC_RESOURCE_META,
  listQuickImportOffers,
  type ArmsCategory,
  type InvestmentProjectType,
} from '../sim-core';
import { SidePanel } from './components/SidePanel';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

type HubTab = 'resources' | 'investments' | 'arms';

const TABS: Array<{ id: HubTab; label: string; Icon: typeof Zap }> = [
  { id: 'resources', label: TRADE_UI_AR.resources, Icon: Package },
  { id: 'investments', label: TRADE_UI_AR.investments, Icon: Handshake },
  { id: 'arms', label: TRADE_UI_AR.arms, Icon: Shield },
];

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

  const [tab, setTab] = useState<HubTab>('resources');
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
    sendCommand(
      {
        type: 'investForeign',
        country: playerCountry,
        target: effectiveTarget,
        projectType,
      },
      `إطلاق «${INVESTMENT_PROJECTS[projectType].nameAr}» في ${countryNameAr(effectiveTarget)}`,
    );
  };

  const handleBuyArms = (packageId: string, nameAr: string) => {
    sendCommand(
      {
        type: 'buyArmsPackage',
        country: playerCountry,
        packageId,
      },
      `إبرام صفقة شراء «${nameAr}» وتحديث توازن التوريد`,
    );
  };

  const handleListTank = () => {
    sendCommand(
      {
        type: 'listCustomTankExport',
        country: playerCountry,
        priceBillions: exportPrice,
      },
      `طرح الدبابة الوطنية للتصدير بسعر ${moneyAr(exportPrice)} للدفعة`,
    );
  };

  const handleUnlistTank = () => {
    sendCommand(
      { type: 'unlistCustomTankExport', country: playerCountry },
      'إيقاف عرض تصدير الدبابة الوطنية مؤقتاً',
    );
  };

  const exportRefusal = customTank
    ? sanctionedExportReasonAr(customTank, Boolean(playerDetail?.underSanctions))
    : undefined;
  const canListL3 = industryLevel >= 3 && customTank !== null && !exportRefusal;

  return (
    <SidePanel
      open
      title={TRADE_UI_AR.title}
      subtitle={COUNTRIES[playerCountry]?.nameAr}
      icon={<Package size={16} className="text-amber-300" />}
      onClose={() => setOpen(false)}
    >
      <div className="sticky -top-5 z-20 mb-4 flex flex-wrap gap-1 rounded-lg border border-border bg-panel p-1 text-xs font-bold">
        {TABS.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 transition duration-150 ${
              tab === id
                ? 'border-gold/70 bg-gold/15 text-amber-100'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon size={14} />
            <span><Bidi>{label}</Bidi></span>
          </button>
        ))}
      </div>
          {tab === 'resources' ? (
            <ResourcesSection />
          ) : tab === 'investments' ? (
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
                      <strong className={targetRel >= 20 ? 'text-emerald-300' : targetRel < -20 ? 'text-rose-300' : 'text-amber-300'}><Bidi>
                        {targetRel > 0 ? `+${targetRel}` : targetRel}
                      </Bidi></strong>
                    </span>
                    <span className="rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-emerald-200">
                      نفوذك هناك: <strong>{Math.round(targetInf)} من 100</strong>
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
                            <span className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-extrabold text-emerald-300"><Bidi>
                              +{def.influenceGain} نفوذ
                            </Bidi></span>
                          </div>
                          <h3 className="text-xs font-extrabold text-slate-100">{def.nameAr}</h3>
                          <p className="mt-1 text-[11px] leading-relaxed text-slate-400"><Bidi>{def.descAr}</Bidi></p>

                          <div className="mt-3 space-y-1 border-t border-slate-800 pt-2 text-[11px] text-slate-300">
                            <div className="flex justify-between">
                              <span className="text-slate-400">الكلفة:</span>
                              <strong className="text-amber-300"><Bidi>يزيد الدين نحو {def.baseCostDebtPct}%</Bidi></strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">العائد المالي:</span>
                              <strong className="text-emerald-300"><Bidi>+{def.monthlyReturnPct.toFixed(2)}% من الناتج للميزانية</Bidi></strong>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">تقارب دبلوماسي:</span>
                              <strong className="text-sky-300"><Bidi>+{def.relationBonus} علاقات</Bidi></strong>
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
                      <div className="text-[11px] text-slate-400">عائد استثماري تلقائي</div>
                      <div className="mt-0.5 text-sm font-extrabold text-emerald-300"><Bidi>
                        +{passiveIncomePct.toFixed(2)}%
                      </Bidi></div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                      <div className="text-[11px] text-slate-400">التقدم نحو نصر النفوذ</div>
                      <div className="mt-0.5 text-sm font-extrabold text-sky-300"><Bidi>
                        {victory.blocPct}% ({victory.highRelKeyNations}/{victory.targetKeyNations})
                      </Bidi></div>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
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
                            <span className="font-bold text-slate-200"><Bidi>{item.nameAr}</Bidi></span>
                            <span className="font-extrabold text-emerald-300"><Bidi>{Math.round(item.inf)}/100</Bidi></span>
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
                      <span className="font-extrabold"><Bidi>
                        توزيع مصادر التسليح (التصنيع المحلي {Math.round(leverage.domesticShare * 100)}%)
                      </Bidi></span>
                      {leverage.dominantSupplierId && (
                        <span className="mr-2 text-[11px] opacity-90"><Bidi>
                          · أكبر مورّد أجنبي: {countryIdNameAr(leverage.dominantSupplierId)} ({Math.round(leverage.dominantShare * 100)}%)
                          {leverage.isVulnerable ? ' — تحذير تبعية (>40%)' : ' — تنويع آمن'}
                        </Bidi></span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {leverage.shares.slice(0, 4).map((s) => (
                      <span
                        key={s.supplierId}
                        className="rounded border border-slate-700/80 bg-slate-950/75 px-2 py-0.5 text-[11px] font-bold text-slate-200"
                      ><Bidi>
                        {countryIdNameAr(s.supplierId)}: {Math.round(s.share * 100)}%
                      </Bidi></span>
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
                          {countryIdNameAr(id)}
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
                              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] font-bold text-sky-300">
                                {sellerName}
                              </span>
                              <span className="text-[11px] font-bold text-amber-300"><Bidi>يزيد الدين نحو {pkg.costDebtPct}%</Bidi></span>
                            </div>
                            <h4 className="mt-1.5 text-xs font-extrabold text-slate-100">{pkg.nameAr}</h4>
                            <p className="mt-0.5 text-[11px] text-slate-400"><Bidi>{pkg.descAr}</Bidi></p>
                            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                              <span className="rounded bg-slate-950 px-1.5 py-0.5 text-emerald-300"><Bidi>
                                +{pkg.units} وحدات
                              </Bidi></span>
                              <span className="rounded bg-slate-950 px-1.5 py-0.5 text-slate-300"><Bidi>
                                قوة {pkg.firepowerRating} · اعتمادية {pkg.reliabilityRating}%
                              </Bidi></span>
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
                      <h3 className="text-xs font-extrabold text-amber-200">تصدير دبابتك الوطنية (المستوى 3)</h3>
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        صناعة {PLAIN_LABEL_AR.level(industryLevel)}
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
                      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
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
                          <div className="font-extrabold text-emerald-300"><Bidi>{customTankStats.reliability}%</Bidi></div>
                        </div>
                      </div>
                    )}

                    {canListL3 ? (
                      <div className="mt-3 space-y-2.5">
                        <div>
                          <div className="flex justify-between text-[11px]">
                            <span className="text-slate-300">سعر التصدير للدفعة:</span>
                            <strong className="text-emerald-300"><Bidi>{moneyAr(exportPrice)}</Bidi></strong>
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
                            <strong><Bidi>{moneyAr(playerListing.totalRevenueB)}</Bidi></strong>
                            <div className="mt-0.5 text-[11px] text-slate-300">
                              كل صفقة تمنحك عوائد فورية ونفوذ تسليح دبلوماسي على الدولة المشترية.
                            </div>
                          </div>
                        )}
                      </div>
                    ) : exportRefusal ? (
                      <p className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-200">
                        <Bidi>{exportRefusal}</Bidi>
                      </p>
                    ) : (
                      <div className="mt-3 space-y-2 rounded-lg border border-slate-800 bg-slate-950/75 p-2.5 text-[11px] text-slate-300">
                        <div className="flex items-center gap-1.5 font-bold text-amber-300">
                          <Lock size={13} />
                          <span>مقفل حتى الصناعة الدفاعية المستوى 3 + تصميم دبابة وطنية</span>
                        </div>
                        <p className="text-[11px] text-slate-400">
                          طوّر صناعتك الدفاعية إلى المستوى 3 وصمّم دبابتك الخاصة لطرحها للتصدير وكسب النفوذ والعوائد.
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
                                <div className="text-[11px] text-slate-400">
                                  {countryNameAr(d.buyerIndex)} ← {countryNameAr(d.sellerIndex)} · {formatSimDateAr(d.day)}
                                </div>
                              </div>
                              {d.isCustomL3Tank && (
                                <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
                                  المستوى 3 تصدير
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
    </SidePanel>
  );
}

/** Stockpiles, every quick-import offer, active contracts and world prices. */
export function ResourcesSection() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const prices = playerDetail?.resourcePrices;
  const fields = useSimStore((s) => s.fields);
  const wars = useSimStore((s) => s.wars);
  const resourceTrades = useSimStore((s) => s.resourceTrades);
  const marketPrices = useSimStore((s) => s.marketPrices);
  const sendCommand = useSimStore((s) => s.sendCommand);

  const detail = playerDetail?.countryIndex === playerCountry ? playerDetail : null;
  const treasury = fields.treasury[playerCountry];
  const imports = resourceTrades.filter((t) => t.active && t.importerIndex === playerCountry);
  const freeFactories = Math.max(
    1,
    (detail?.buildings.civilianFactory ?? 0) - imports.reduce((sum, t) => sum + t.civFactoriesAllocated, 0),
  );
  const offers = listQuickImportOffers(COUNTRIES[playerCountry].countryId);

  const isBlocked = (exporter: number) =>
    detail?.underSanctions ||
    detail?.sanctionsImposedOn.includes(exporter) ||
    detail?.sanctionedBy.includes(exporter) ||
    wars.some(
      (w) =>
        (w.attacker === playerCountry && w.defender === exporter) ||
        (w.defender === playerCountry && w.attacker === exporter),
    );

  return (
    <div className="space-y-4">
      {detail?.underSanctions && (
        <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle size={14} className="shrink-0" />
          <span>{TRADE_UI_AR.sanctioned}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        {(detail?.strategicResources ?? []).map((r) => (
          <div key={r.resource} className="rounded-xl border border-border bg-panel p-2.5 text-[11px]">
            <div className="text-xs font-extrabold text-slate-100">{STRATEGIC_RESOURCE_META[r.resource].nameAr}</div>
            <div className={r.net < 0 ? 'text-rose-300' : 'text-emerald-300'}>
              {TRADE_UI_AR.net}{' '}
              <bdi dir="ltr">
                {r.net > 0 ? '+' : ''}
                {r.net.toFixed(1)}
              </bdi>
              {r.net < 0 ? ` · ${TRADE_UI_AR.deficit}` : ''}
            </div>
            <div className="text-slate-400">
              {TRADE_UI_AR.production} {r.prod.toFixed(1)} · {TRADE_UI_AR.consumption} {r.cons.toFixed(1)}
            </div>
            <div className="text-slate-400">
              {TRADE_UI_AR.stockpile} {r.stockpile.toFixed(0)}/{r.stockpileCap}
            </div>
          </div>
        ))}
      </div>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-extrabold text-slate-100"><Bidi>
            {TRADE_UI_AR.quickImport(QUICK_IMPORT_AMOUNT, offers.length)}
          </Bidi></h3>
          <span className="text-[11px] text-slate-400">
            {TRADE_UI_AR.freeFactories} <strong className="text-emerald-300">{freeFactories}</strong>
          </span>
        </div>
        <div className="grid max-h-72 grid-cols-1 gap-1.5 overflow-y-auto pl-1 sm:grid-cols-2 lg:grid-cols-3">
          {offers.map((offer) => {
            const exporter = COUNTRY_INDEX_BY_ID[offer.exporterId];
            if (exporter === undefined) return null;
            const name = STRATEGIC_RESOURCE_META[offer.resource].nameAr;
            const cost = Math.round(QUICK_IMPORT_AMOUNT * (prices?.[offer.resource] ?? 0) * 100) / 100;
            const blocked = isBlocked(exporter);
            const reason = blocked
              ? TRADE_UI_AR.blocked
              : treasury < cost
                ? TRADE_UI_AR.noMoney
                : null;
            return (
              <button
                key={`${offer.exporterId}-${offer.resource}`}
                type="button"
                data-offer
                disabled={reason !== null}
                onClick={() =>
                  sendCommand(
                    {
                      type: 'createResourceTrade',
                      country: playerCountry,
                      exporter,
                      resource: offer.resource,
                      amount: QUICK_IMPORT_AMOUNT,
                    },
                    TRADE_UI_AR.requested(QUICK_IMPORT_AMOUNT, name, countryNameAr(exporter)),
                  )
                }
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-panel px-2.5 py-2 text-[11px] transition duration-150 hover:border-gold/60 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="font-bold text-slate-200">
                  {countryNameAr(exporter)} · {name}
                </span>
                <span className={reason ? 'text-rose-300' : 'text-emerald-300'}><Bidi>
                  {reason ?? TRADE_UI_AR.perMonth(cost)}
                </Bidi></span>
              </button>
            );
          })}
        </div>
      </section>

      <SellAndPledge />

      <section>
        <h3 className="mb-2 text-xs font-extrabold text-slate-100"><Bidi>{TRADE_UI_AR.contracts(imports.length)}</Bidi></h3>
        {imports.length === 0 ? (
          <p className="text-[11px] text-slate-400">{TRADE_UI_AR.noContracts}</p>
        ) : (
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {imports.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-panel px-2.5 py-1.5 text-[11px]"
              >
                <span className="text-slate-200">
                  {STRATEGIC_RESOURCE_META[t.resource].nameAr} <bdi dir="ltr">+{t.amount}</bdi> (
                  {countryNameAr(t.exporterIndex)})
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-amber-300"><Bidi>{TRADE_UI_AR.perMonth(t.monthlyCostBillions)}</Bidi></span>
                  <button
                    type="button"
                    onClick={() =>
                      sendCommand({ type: 'cancelResourceTrade', country: playerCountry, contractId: t.id })
                    }
                    className="flex items-center gap-1 rounded border border-rose-500/40 px-1.5 py-0.5 text-rose-300 transition duration-150 hover:bg-rose-500/10"
                  >
                    <Trash2 size={11} />
                    <span>{TRADE_UI_AR.cancel}</span>
                  </button>
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-2 text-xs font-extrabold text-slate-100">{TRADE_UI_AR.prices}</h3>
        <div className="grid grid-cols-2 gap-1.5 text-[11px] md:grid-cols-3">
          {RESOURCES.map((r, i) => (
            <div key={r.id} className="flex justify-between rounded-lg border border-border bg-panel px-2.5 py-1.5">
              <span className="text-slate-400">{r.nameAr}</span>
              <strong className="text-slate-100">
                {(marketPrices[i] ?? r.basePrice).toFixed(1)} {r.unitAr}
              </strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
