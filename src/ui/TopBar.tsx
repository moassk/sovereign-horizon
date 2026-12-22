import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Briefcase,
  Coins,
  Crown,
  Download,
  Droplets,
  GitBranch,
  Globe,
  Landmark,
  Pause,
  Play,
  Save,
  Settings,
  Shield,
  StepForward,
  Trophy,
  Upload,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatSimDateAr, UI_AR } from '../i18n/ar';
import {
  getEconomicCycleModifiers,
  INTERNAL_COLLAPSE_DAYS,
  VICTORY_PATH_LABELS_AR,
} from '../sim-core';
import type { SimSpeed } from '../worker/protocol';
import { downloadSaveJson, listSaveSlots, loadFromSlot, parseSaveFile, saveToSlot } from './saveLoad';
import { useSimStore } from './store';

const SPEED_OPTIONS: Array<Exclude<SimSpeed, 0>> = [1, 2, 3, 4, 5];

export function TopBar() {
  const day = useSimStore((s) => s.day);
  const paused = useSimStore((s) => s.paused);
  const speed = useSimStore((s) => s.speed);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const fields = useSimStore((s) => s.fields);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const victory = useSimStore((s) => s.victory);
  const economicCycle = useSimStore((s) => s.economicCycle);
  const focusTreeOpen = useSimStore((s) => s.focusTreeOpen);
  const ledgerOpen = useSimStore((s) => s.ledgerOpen);
  const influenceMarketOpen = useSimStore((s) => s.influenceMarketOpen);
  const blocsOpen = useSimStore((s) => s.blocsOpen);
  const oilPrice = useSimStore((s) => s.oilPrice);
  const unscOpen = useSimStore((s) => s.unscOpen);
  const unscActiveMeasures = useSimStore((s) => s.unscActiveMeasures);
  const causalityOpen = useSimStore((s) => s.causalityOpen);
  const saveMenuOpen = useSimStore((s) => s.saveMenuOpen);
  const settingsOpen = useSimStore((s) => s.settingsOpen);
  const campaignMode = useSimStore((s) => s.campaignMode);

  const togglePause = useSimStore((s) => s.togglePause);
  const setSpeed = useSimStore((s) => s.setSpeed);
  const stepDay = useSimStore((s) => s.stepDay);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const setLedgerOpen = useSimStore((s) => s.setLedgerOpen);
  const setInfluenceMarketOpen = useSimStore((s) => s.setInfluenceMarketOpen);
  const setBlocsOpen = useSimStore((s) => s.setBlocsOpen);
  const setUnscOpen = useSimStore((s) => s.setUnscOpen);
  const setCausalityOpen = useSimStore((s) => s.setCausalityOpen);
  const setSaveMenuOpen = useSimStore((s) => s.setSaveMenuOpen);
  const setSettingsOpen = useSimStore((s) => s.setSettingsOpen);
  const exportSave = useSimStore((s) => s.exportSave);
  const loadSave = useSimStore((s) => s.loadSave);
  const showToast = useSimStore((s) => s.showToast);

  const inspectorTab = useSimStore((s) => s.inspectorTab);
  const [victoryPopoverOpen, setVictoryPopoverOpen] = useState(false);
  const victoryPopoverRef = useRef<HTMLDivElement | null>(null);
  const saveMenuRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Close popovers on tab switch or modal changes
  useEffect(() => {
    setVictoryPopoverOpen(false);
    setSaveMenuOpen(false);
  }, [
    inspectorTab,
    focusTreeOpen,
    ledgerOpen,
    influenceMarketOpen,
    blocsOpen,
    unscOpen,
    causalityOpen,
    settingsOpen,
    setSaveMenuOpen,
  ]);

  // Close popovers on outside click or Escape
  useEffect(() => {
    if (!victoryPopoverOpen && !saveMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (victoryPopoverOpen && victoryPopoverRef.current && !victoryPopoverRef.current.contains(target)) {
        setVictoryPopoverOpen(false);
      }
      if (saveMenuOpen && saveMenuRef.current && !saveMenuRef.current.contains(target)) {
        setSaveMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setVictoryPopoverOpen(false);
        setSaveMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [victoryPopoverOpen, saveMenuOpen, setSaveMenuOpen]);
  const playerDef = COUNTRIES[playerCountry];
  void dataVersion;
  const treasury = fields.treasury[playerCountry] ?? 0;
  const monthlyIncome = fields.monthlyIncome[playerCountry] ?? 0;
  const monthlyExpenses = fields.monthlyExpenses[playerCountry] ?? 0;
  const monthlyNet = fields.monthlyNet[playerCountry] ?? 0;
  const politicalPower = fields.politicalPower[playerCountry] ?? 0;
  const dailyPpGain = fields.dailyPoliticalPowerGain[playerCountry] ?? 0;
  const cfBreakdown = playerDetail?.cashflowBreakdown;
  const ppBreakdown = playerDetail?.politicalPowerBreakdown;
  const daysToSettlement = 30 - (day % 30);
  const fmtMoney = (v: number, signed = false) =>
    `${signed && v > 0 ? '+' : v < 0 ? '-' : ''}$${Math.abs(v).toFixed(Math.abs(v) >= 100 ? 0 : 1)}B`;
  const bestVictoryPct = Math.max(victory.economicPct, victory.blocPct, victory.militaryPct);
  const activeFocus = playerDetail?.activeFocus;
  const focusPct = activeFocus ? Math.round((activeFocus.daysDone / activeFocus.durationDays) * 100) : 0;
  const cycleMod = getEconomicCycleModifiers(economicCycle);

  const cycleTone =
    economicCycle === 'BOOM'
      ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-300'
      : economicCycle === 'STABLE'
        ? 'border-sky-400/35 bg-sky-500/10 text-sky-300'
        : economicCycle === 'SLOWDOWN'
          ? 'border-amber-400/45 bg-amber-500/12 text-amber-300'
          : 'border-rose-500/50 bg-rose-500/15 text-rose-300';

  const slots = saveMenuOpen ? listSaveSlots() : [];

  const handleSlotSave = async (slot: number) => {
    try {
      const data = await exportSave();
      saveToSlot(slot, data);
      showToast(`تم الحفظ في الخانة ${slot}`);
      setSaveMenuOpen(false);
    } catch {
      showToast('تعذر حفظ اللعبة');
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await exportSave();
      downloadSaveJson(data);
      showToast('تم تصدير ملف الحفظ JSON');
      setSaveMenuOpen(false);
    } catch {
      showToast('تعذر تصدير ملف الحفظ');
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const save = await parseSaveFile(file);
      loadSave(save);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل قراءة ملف الحفظ');
    }
  };

  const topRivalName =
    victory.topAiRival && victory.topAiRival.countryIndex >= 0
      ? COUNTRIES[victory.topAiRival.countryIndex]?.nameAr
      : null;

  return (
    <header className="fixed top-3 right-3 left-3 z-30 flex h-14 items-center justify-between gap-1.5 rounded-xl border border-border bg-surface/94 px-2.5 shadow-2xl backdrop-blur-md 2xl:gap-2.5 2xl:px-3">
      {/* Right: Brand + Player Country */}
      <div className="flex shrink-0 items-center gap-1.5 2xl:gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-gold/45 bg-gold/12 text-gold 2xl:h-8 2xl:w-8">
          <Shield size={15} />
        </div>
        <div className="hidden 2xl:block">
          <h1 className="whitespace-nowrap text-xs font-extrabold tracking-tight text-slate-100">
            {UI_AR.title}
          </h1>
          <p className="whitespace-nowrap text-[9px] text-slate-400">2000 – 2040 · غرفة العمليات</p>
        </div>

        {playerDef && (
          <button
            type="button"
            onClick={() => selectCountry(playerCountry)}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-gold/50 bg-gold/12 px-2 py-1 text-[11px] font-extrabold text-amber-100 transition duration-150 hover:bg-gold/20 2xl:gap-1.5 2xl:px-2.5 2xl:py-1.5 2xl:text-xs"
            title={
              campaignMode === 'sandbox'
                ? 'عرض لوحة دولتك · نمط فوضى مفتوحة / ساندبوكس'
                : 'عرض لوحة دولتك · الحملة التاريخية (2000–2026+)'
            }
          >
            <span>{playerDef.nameAr}</span>
            {campaignMode === 'sandbox' && (
              <span className="rounded bg-fuchsia-500/25 px-1 py-0.5 text-[9px] font-extrabold text-fuchsia-200">
                فوضى
              </span>
            )}
          </button>
        )}

        {/* Treasury Indicator with Instant Hover Breakdown */}
        <div className="group relative shrink-0">
          <div className="flex cursor-default items-center gap-1 whitespace-nowrap rounded-lg border border-air-green/40 bg-panel/95 px-1.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-100 transition duration-150 hover:border-air-green/70 2xl:px-2 2xl:text-[11px]">
            <Coins size={12} className="shrink-0 text-emerald-400" />
            <span>{fmtMoney(treasury)}</span>
            <span
              className={`rounded px-1 py-0.5 text-[9px] font-extrabold ${
                monthlyNet >= 0 ? 'bg-air-green/20 text-emerald-300' : 'bg-contested-red/20 text-rose-300'
              }`}
            >
              {fmtMoney(monthlyNet, true)}
            </span>
          </div>
          <div className="pointer-events-none invisible absolute top-full right-0 z-50 mt-2 w-64 rounded-xl border border-border bg-surface/98 p-3 text-right opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
            <div className="mb-1.5 flex items-center justify-between border-b border-border pb-1.5 text-xs font-extrabold text-emerald-200">
              <span>الخزينة والتدفق الشهري</span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-400">التسوية خلال {daysToSettlement}ي</span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">+ الدخل الشهري</span>
                <strong className="font-mono tabular-nums text-emerald-300">+{fmtMoney(cfBreakdown?.income ?? monthlyIncome)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">- المصروفات الشهرية</span>
                <strong className="font-mono tabular-nums text-rose-300">-{fmtMoney(cfBreakdown?.expenses ?? monthlyExpenses)}</strong>
              </div>
              {cfBreakdown && (
                <div className="mr-2 space-y-0.5 border-r border-border pr-2 text-[10px] text-slate-400">
                  <div className="flex justify-between">
                    <span>صيانة عسكرية</span>
                    <span className="font-mono tabular-nums text-rose-300/90">-{fmtMoney(cfBreakdown.military)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>استثمارات وبنية</span>
                    <span className="font-mono tabular-nums text-amber-300/90">-{fmtMoney(cfBreakdown.investments)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>إنفاق داخلي ودين</span>
                    <span className="font-mono tabular-nums text-slate-300">-{fmtMoney(cfBreakdown.domestic)}</span>
                  </div>
                </div>
              )}
              <div className="mt-1 flex items-center justify-between border-t border-border pt-1.5 font-extrabold">
                <span className="text-slate-200">الصافي الشهري</span>
                <span className={`font-mono tabular-nums ${monthlyNet >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {fmtMoney(monthlyNet, true)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Political Power Indicator with Instant Hover Breakdown */}
        <div className="group relative shrink-0">
          <div className="flex cursor-default items-center gap-1 whitespace-nowrap rounded-lg border border-violet-500/35 bg-panel/95 px-1.5 py-1 font-mono text-[10px] font-bold tabular-nums text-slate-100 transition duration-150 hover:border-violet-400/60 2xl:px-2 2xl:text-[11px]">
            <Crown size={12} className="shrink-0 text-violet-300" />
            <span>{Math.floor(politicalPower)}</span>
            <span className="rounded bg-violet-500/20 px-1 py-0.5 text-[9px] font-extrabold text-violet-200">
              +{dailyPpGain.toFixed(1)}/ي
            </span>
          </div>
          <div className="pointer-events-none invisible absolute top-full right-0 z-50 mt-2 w-60 rounded-xl border border-border bg-surface/98 p-3 text-right opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
            <div className="mb-1.5 flex items-center justify-between border-b border-border pb-1.5 text-xs font-extrabold text-violet-200">
              <span>النقاط السياسية</span>
              <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-400">{Math.floor(politicalPower)} ن.س</span>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">+ الاقتصاد</span>
                <strong className="text-emerald-300">+{(ppBreakdown?.economy ?? 0).toFixed(2)}/ي</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">+ العسكرية</span>
                <strong className="text-sky-300">+{(ppBreakdown?.military ?? 0).toFixed(2)}/ي</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">+ القادة</span>
                <strong className={(ppBreakdown?.leaders ?? 0) >= 0 ? 'text-amber-300' : 'text-rose-300'}>
                  {(ppBreakdown?.leaders ?? 0) >= 0 ? '+' : ''}
                  {(ppBreakdown?.leaders ?? 0).toFixed(2)}/ي
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">+ الشجرة</span>
                <strong className="text-violet-300">+{(ppBreakdown?.focusTree ?? 0).toFixed(2)}/ي</strong>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-slate-800 pt-1.5 font-extrabold">
                <span className="text-slate-200">الكسب اليومي</span>
                <span className="text-violet-200">+{dailyPpGain.toFixed(2)} / يوم</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Center: Primary Actions + World Pulse + Grouped Secondary Tools */}
      <div className="flex min-w-0 items-center gap-1 2xl:gap-1.5">
        {/* Focus Tree */}
        <button
          type="button"
          onClick={() => {
            setVictoryPopoverOpen(false);
            setSaveMenuOpen(false);
            setFocusTreeOpen(!focusTreeOpen);
          }}
          title={`${UI_AR.focusTree} (1)`}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1 text-[11px] font-bold transition duration-150 2xl:gap-1.5 2xl:px-2.5 2xl:py-1.5 2xl:text-xs ${
            focusTreeOpen
              ? 'border-sky-400/70 bg-sky-500/20 text-sky-200'
              : 'border-border bg-panel/95 text-slate-200 hover:border-gold/60 hover:text-amber-100'
          }`}
        >
          <Landmark size={13} className="shrink-0 text-sky-400" />
          <span className="hidden 2xl:inline">{UI_AR.focusTree}</span>
          <span className="2xl:hidden">القرارات</span>
          {activeFocus ? (
            <span className="rounded bg-sky-500/25 px-1 py-0.5 font-mono text-[10px] tabular-nums text-sky-200 2xl:px-1.5">{focusPct}%</span>
          ) : (
            <span className="h-2 w-2 shrink-0 rounded-full bg-gold" title="لا يوجد قرار نشط" />
          )}
        </button>

        {/* World Ledger */}
        <button
          type="button"
          onClick={() => {
            setVictoryPopoverOpen(false);
            setSaveMenuOpen(false);
            setLedgerOpen(!ledgerOpen);
          }}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1 text-[11px] font-bold transition duration-150 2xl:gap-1.5 2xl:px-2 2xl:py-1.5 2xl:text-xs ${
            ledgerOpen
              ? 'border-gold/75 bg-gold/20 text-amber-100'
              : 'border-border bg-panel/95 text-slate-200 hover:border-gold/55 hover:text-amber-200'
          }`}
          title={`${UI_AR.worldLedger} (5)`}
        >
          <BarChart3 size={13} className="shrink-0 text-gold" />
          <span className="hidden 2xl:inline">سجل الدول</span>
          <span className="2xl:hidden">الدول</span>
        </button>

        {/* Influence & Global Arms Market Hub */}
        <button
          type="button"
          onClick={() => setInfluenceMarketOpen(!influenceMarketOpen)}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1 text-[11px] font-bold transition duration-150 2xl:gap-1.5 2xl:px-2 2xl:py-1.5 2xl:text-xs ${
            influenceMarketOpen
              ? 'border-air-green/75 bg-air-green/20 text-emerald-200'
              : 'border-border bg-panel/95 text-slate-200 hover:border-air-green/60 hover:text-emerald-200'
          }`}
          title={UI_AR.influenceMarket}
        >
          <Briefcase size={13} className="shrink-0 text-emerald-400" />
          <span className="hidden 2xl:inline">النفوذ والسلاح</span>
          <span className="2xl:hidden">النفوذ</span>
        </button>

        {/* Unified Blocs & OPEC+ Council */}
        <button
          type="button"
          onClick={() => setBlocsOpen(!blocsOpen)}
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1 text-[11px] font-bold transition duration-150 2xl:gap-1.5 2xl:px-2 2xl:py-1.5 2xl:text-xs ${
            blocsOpen
              ? 'border-gold/75 bg-gold/20 text-amber-100'
              : 'border-border bg-panel/95 text-slate-200 hover:border-gold/55 hover:text-amber-200'
          }`}
          title={`${UI_AR.blocsCouncil} · النفط $${oilPrice.toFixed(1)}/برميل`}
        >
          <Droplets size={13} className="shrink-0 text-gold" />
          <span>التكتلات</span>
          <span className="rounded bg-gold/20 px-1 py-0.5 font-mono text-[10px] font-extrabold tabular-nums text-amber-100 2xl:px-1.5">
            ${Math.round(oilPrice)}
          </span>
        </button>

        {/* Economic Cycle Compact Badge */}
        <div
          className={`hidden shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-bold 2xl:flex ${cycleTone}`}
          title={`${cycleMod.labelAr} · النمو ${cycleMod.growthDelta >= 0 ? '+' : ''}${cycleMod.growthDelta}% · الضرائب ${Math.round(cycleMod.taxYieldMul * 100)}%`}
        >
          <Activity size={12} className="shrink-0" />
          <span>{cycleMod.shortLabelAr}</span>
        </div>

        {/* Victory Progress Pill with 3-Path Popover */}
        <div ref={victoryPopoverRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setVictoryPopoverOpen((v) => !v);
              setSaveMenuOpen(false);
            }}
            className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-panel/95 px-1.5 py-1 text-[11px] transition duration-150 hover:border-gold/60 2xl:gap-1.5 2xl:px-2.5 2xl:py-1.5 2xl:text-xs"
            title="تقدم مسارات النصر الثلاثة وسباق المنافسين"
          >
            <Trophy size={13} className={victory.achieved ? 'text-gold' : 'text-emerald-400'} />
            <span className="hidden text-[11px] font-semibold text-slate-300 2xl:inline">النصر</span>
            <div className="h-1.5 w-8 overflow-hidden rounded-full bg-surface 2xl:w-12">
              <div
                className="h-full rounded-full bg-gradient-to-l from-gold to-air-green transition-all"
                style={{ width: `${Math.min(100, bestVictoryPct)}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-extrabold tabular-nums text-emerald-300">{bestVictoryPct}%</span>
            {victory.lowStabilityDays > 0 && (
              <AlertTriangle size={12} className="text-contested-red" />
            )}
          </button>

          {victoryPopoverOpen && (
            <div className="absolute left-0 mt-2 w-76 rounded-xl border border-border bg-surface/98 p-3 text-right shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-amber-200">
                <span>مسارات النصر الاستراتيجي (3)</span>
                <span className="text-[10px] font-semibold text-slate-400">#{victory.gdpRank} عالمياً</span>
              </div>
              <div className="space-y-2 text-[11px]">
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-200">1. القطب الاقتصادي</span>
                    <strong className="text-emerald-300">{victory.economicPct}%</strong>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-emerald-400" style={{ width: `${victory.economicPct}%` }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    حصة الناتج: {victory.gdpSharePct}%/{victory.targetGdpSharePct}% · دين ≤ 60% · استقرار ≥ 70
                  </div>
                </div>
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-200">2. زعيم التكتل والنفوذ</span>
                    <strong className="text-sky-300">{victory.blocPct}%</strong>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-sky-400" style={{ width: `${victory.blocPct}%` }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    أقوى تحالف: {victory.inStrongestAlliance ? 'نعم' : 'لا'} · نفوذ ≥75: {victory.highRelKeyNations}/{victory.targetKeyNations}
                  </div>
                </div>
                <div>
                  <div className="flex justify-between">
                    <span className="text-slate-200">3. السيادة العسكرية والتقنية</span>
                    <strong className="text-amber-300">{victory.militaryPct}%</strong>
                  </div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-800">
                    <div className="h-full bg-amber-400" style={{ width: `${victory.militaryPct}%` }} />
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400">
                    صناعة L3 + دبابة وطنية ({victory.hasCustomTank ? 'نعم' : 'لا'}) · ترتيب عسكري #{victory.milRank}
                  </div>
                </div>
              </div>

              {victory.topAiRival && topRivalName && (
                <div className="mt-2.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[10px] text-rose-200">
                  أقرب منافس دولي: <strong>{topRivalName}</strong> — {VICTORY_PATH_LABELS_AR[victory.topAiRival.path]} ({victory.topAiRival.pct}%)
                </div>
              )}

              {victory.lowStabilityDays > 0 && (
                <div className="mt-2 rounded-lg border border-rose-500/50 bg-rose-500/15 px-2.5 py-1.5 text-[10px] font-bold text-rose-200">
                  تحذير انهيار داخلي: الاستقرار أقل من 10 منذ {victory.lowStabilityDays}/{INTERNAL_COLLAPSE_DAYS} يوماً!
                </div>
              )}
            </div>
          )}
        </div>

        {/* Grouped Secondary Tools Pill */}
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-panel/90 p-0.5">
          <button
            type="button"
            onClick={() => setUnscOpen(!unscOpen)}
            title={UI_AR.unscCouncil}
            className={`flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11px] font-bold transition 2xl:px-2 ${
              unscOpen
                ? 'bg-indigo-500/25 text-indigo-200'
                : 'text-slate-300 hover:bg-slate-800 hover:text-indigo-200'
            }`}
          >
            <Globe size={13} className="shrink-0 text-indigo-400" />
            <span className="hidden 2xl:inline">مجلس الأمن</span>
            {unscActiveMeasures.length > 0 && (
              <span className="rounded bg-indigo-500/30 px-1 text-[9px] text-indigo-200">
                {unscActiveMeasures.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setVictoryPopoverOpen(false);
              setSaveMenuOpen(false);
              setCausalityOpen(!causalityOpen);
            }}
            title={`${UI_AR.whyHappened} (6)`}
            className={`flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11px] font-bold transition 2xl:px-2 ${
              causalityOpen
                ? 'bg-cyan-500/25 text-cyan-200'
                : 'text-slate-300 hover:bg-slate-800 hover:text-cyan-200'
            }`}
          >
            <GitBranch size={13} className="shrink-0 text-cyan-400" />
            <span className="hidden 2xl:inline">السببية</span>
          </button>

          {/* Save / Load Popover */}
          <div ref={saveMenuRef} className="relative">
            <button
              type="button"
              onClick={() => {
                setSaveMenuOpen(!saveMenuOpen);
                setVictoryPopoverOpen(false);
              }}
              title={UI_AR.saveLoad}
              className={`flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11px] font-bold transition 2xl:px-2 ${
                saveMenuOpen
                  ? 'bg-emerald-500/25 text-emerald-200'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-emerald-200'
              }`}
            >
              <Save size={13} className="shrink-0 text-emerald-400" />
              <span className="hidden 2xl:inline">حفظ</span>
            </button>

            {saveMenuOpen && (
              <div className="absolute left-0 mt-2 w-72 rounded-xl border border-border bg-surface/98 p-3 shadow-2xl backdrop-blur-md">
                <div className="mb-2 text-xs font-bold text-slate-200">خانات الحفظ المحلية</div>
                <div className="space-y-1.5">
                  {[1, 2, 3].map((slot, idx) => {
                    const meta = slots[idx];
                    return (
                      <div
                        key={slot}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-panel/90 px-2.5 py-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-200">خانة {slot}</div>
                          <div className="truncate text-[10px] text-slate-400">
                            {meta ? `${meta.countryNameAr} · ${meta.dateAr}` : 'فارغة'}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => handleSlotSave(slot)}
                            className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            حفظ
                          </button>
                          {meta && (
                            <button
                              type="button"
                              onClick={() => {
                                const s = loadFromSlot(slot);
                                if (s) loadSave(s);
                              }}
                              className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[10px] font-bold text-sky-300 hover:bg-sky-500/25"
                            >
                              تحميل
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex gap-1.5 border-t border-slate-800 pt-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-400/50"
                  >
                    <Download size={13} />
                    <span>تصدير JSON</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-400/50"
                  >
                    <Upload size={13} />
                    <span>استيراد JSON</span>
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={handleImportJson}
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setSettingsOpen(!settingsOpen);
              setVictoryPopoverOpen(false);
            }}
            title="الإعدادات والصوت"
            aria-label="الإعدادات والصوت"
            className={`flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-1 text-[11px] font-bold transition 2xl:px-2 ${
              settingsOpen
                ? 'bg-sky-500/25 text-sky-200'
                : 'text-slate-300 hover:bg-slate-800 hover:text-sky-200'
            }`}
          >
            <Settings size={13} className="shrink-0 text-slate-300" />
          </button>
        </div>
      </div>

      {/* Left: Clock & Speed Controls */}
      <div className="flex shrink-0 items-center gap-1 border-r border-border pr-2 2xl:gap-1.5 2xl:pr-2.5">
        <div
          className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1 text-[10px] font-extrabold 2xl:px-2 2xl:text-[11px] ${
            paused
              ? 'border-tension-amber/55 bg-tension-amber/15 text-amber-200'
              : 'border-air-green/55 bg-air-green/15 text-emerald-200'
          }`}
          role="status"
          aria-live="polite"
        >
          {paused ? <Pause size={11} className="shrink-0" /> : <Play size={11} className="shrink-0" />}
          <span>{paused ? UI_AR.statusPaused : UI_AR.statusRunning}</span>
        </div>

        <div className="flex min-w-[88px] items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-border bg-panel/95 px-1.5 py-1 font-mono text-[11px] font-bold tabular-nums text-slate-100 2xl:min-w-[118px] 2xl:gap-1.5 2xl:px-2.5 2xl:py-1.5 2xl:text-xs">
          <Activity size={12} className={paused ? 'text-slate-500' : 'text-emerald-400'} />
          <span>{formatSimDateAr(day)}</span>
        </div>

        <button
          type="button"
          onClick={togglePause}
          title={`${paused ? UI_AR.play : UI_AR.pause} (Space)`}
          aria-label={paused ? UI_AR.play : UI_AR.pause}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition duration-150 2xl:h-8 2xl:w-8 ${
            paused
              ? 'border-air-green/60 bg-air-green/18 text-emerald-300 hover:bg-air-green/28'
              : 'border-tension-amber/60 bg-tension-amber/18 text-amber-300 hover:bg-tension-amber/28'
          }`}
        >
          {paused ? <Play size={13} /> : <Pause size={13} />}
        </button>

        <button
          type="button"
          onClick={stepDay}
          title={UI_AR.stepDay}
          aria-label={UI_AR.stepDay}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-panel/95 text-slate-200 transition duration-150 hover:border-gold/60 hover:text-amber-200 2xl:h-8 2xl:w-8"
        >
          <StepForward size={13} />
        </button>

        <div
          className="flex shrink-0 overflow-hidden rounded-lg border border-border bg-panel/95"
          role="group"
          aria-label="سرعة المحاكاة"
        >
          {SPEED_OPTIONS.map((s) => {
            const active = !paused && speed === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                title={`سرعة ${s}x (+ / -)`}
                className={`border-l border-border px-1.5 py-1 font-mono text-[10px] font-bold tabular-nums transition duration-150 last:border-l-0 2xl:px-2 2xl:py-1.5 2xl:text-[11px] ${
                  active
                    ? 'bg-gold/25 text-amber-100'
                    : 'text-slate-400 hover:bg-surface hover:text-slate-200'
                }`}
              >
                {s}x
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
