import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  AlertTriangle,
  Anchor,
  BarChart3,
  Coins,
  Crown,
  Download,
  Droplets,
  Factory,
  Fuel,
  GitBranch,
  Globe,
  HeartPulse,
  Home,
  Pause,
  Play,
  Save,
  Scale,
  Settings,
  Swords,
  StepForward,
  Trophy,
  Truck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { DEV_UI_AR, ECON_CYCLE_SHORT_AR, formatSimDateAr, HUD_AR, MENU_STRIP_AR, U9_AR, UI_AR, moneyAr } from '../i18n/ar';
import { CountryMiniFlag } from '../map/unitSprites';
import {
  CONSCRIPTION_LAW_DEFS,
  CONSCRIPTION_LAWS,
  type CountryDetailView,
  getEconomicCycleModifiers,
} from '../sim-core';
import type { SimSpeed } from '../worker/protocol';
import {
  downloadSaveJson,
  listAutosaveSlots,
  listSaveSlots,
  loadAutosaveSlot,
  loadFromSlot,
  loadUiCompanion,
  parseSaveFile,
  saveErrorReasonAr,
  saveToSlot,
  type SaveSlotMeta,
} from './saveLoad';
import { useUnitLens } from './LensBar';
import { VictoryPathsContent } from './VictoryPanel';
import { savingShare } from '../sim-core/economy';
import { TreasuryExtras } from './panels/TreasuryExtras';
import { useSimStore } from './store';
import { PANELS_AR } from '../i18n/panelsAr';
import { Bidi, isolateNumbers } from '../i18n/numberFormat';

const SPEED_OPTIONS: Array<Exclude<SimSpeed, 0>> = [1, 2, 3, 4, 5];

/** Which warnings the top bar should raise for the player. */
export function topBarAlerts(detail: CountryDetailView | null) {
  if (!detail) return { idleFactories: false, missingEquipment: false, emptySlot: false };
  const stock = detail.equipmentStockpile;
  return {
    idleFactories: detail.buildQueue.length === 0 && detail.buildingSlotsUsed < detail.buildingSlotsMax,
    missingEquipment: [stock.infantryGear, stock.armor, stock.artillery, stock.supportGear].some((v) => v < 1),
    emptySlot: !detail.activeFocus,
  };
}

/** 1 250 000 → «1.3 مليون», 42 000 → «42 ألف». */
export function compactNumber(v: number): string {
  const n = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  if (n >= 1e6) return `${sign}${(n / 1e6).toFixed(1)} مليون`;
  if (n >= 1e3) return `${sign}${Math.round(n / 1e3)} ألف`;
  return `${sign}${Math.round(n)}`;
}

/** Formats a signed delta with explicit +/- and green (good) / red (bad) color. */
export function formatSignedDelta(value: number, suffix = '', decimals = 1): string {
  const fixed = decimals === 0 ? Math.round(value).toString() : value.toFixed(decimals);
  return `${value >= 0 ? '+' : ''}${fixed}${suffix}`;
}

function DeltaValue({
  value,
  suffix = '',
  decimals = 1,
  invertGood = false,
  formatted,
}: {
  value: number;
  suffix?: string;
  decimals?: number;
  invertGood?: boolean;
  formatted?: string;
}) {
  const isGood = invertGood ? value <= 0 : value >= 0;
  const tone =
    value === 0 ? 'text-slate-300' : isGood ? 'text-emerald-400' : 'text-rose-400';
  const text = formatted ?? formatSignedDelta(value, suffix, decimals);
  return (
    <strong className={`font-mono tabular-nums ${tone}`}>
      <Bidi>{text}</Bidi>
    </strong>
  );
}

/** One labelled figure with a hover card. Labels show on 1920 screens; the card always names it. */
function Stat({
  icon,
  label,
  value,
  tone = 'text-slate-100',
  badgeClass = '',
  tip,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  value: string | number;
  tone?: string;
  badgeClass?: string;
  tip?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <div className="group relative shrink-0">
      <button
        type="button"
        onClick={onClick}
        aria-label={`${label}: ${value}`}
        className={`flex flex-col items-center justify-center rounded-lg px-1.5 py-0.5 leading-tight transition duration-150 hover:bg-panel ${badgeClass} ${onClick ? '' : 'cursor-default'}`}
      >
        <span className="hidden whitespace-nowrap text-[11px] text-slate-400 min-[1800px]:block">
          <Bidi>{label}</Bidi>
        </span>
        <span className={`flex items-center gap-1 whitespace-nowrap font-mono text-[11px] font-bold tabular-nums ${tone}`}>
          {icon}
          <Bidi>{value}</Bidi>
        </span>
      </button>
      <div className="pointer-events-none invisible absolute top-full right-0 z-50 mt-2 w-max min-w-48 max-w-72 rounded-xl border border-border bg-surface/98 p-2.5 text-right text-[11px] text-slate-300 opacity-0 shadow-2xl transition-opacity duration-150 group-hover:visible group-hover:opacity-100">
        <div className="mb-1 flex items-center justify-between gap-3 border-b border-border/70 pb-1 font-bold text-slate-100">
          <span><Bidi>{label}</Bidi></span>
          <span className={`font-mono tabular-nums ${tone}`}><Bidi>{value}</Bidi></span>
        </div>
        <div className="space-y-0.5">{tip}</div>
      </div>
    </div>
  );
}

function Row({ name, value }: { name: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-400">{name}</span>
      <span className="font-mono font-bold tabular-nums text-slate-100"><Bidi>{value}</Bidi></span>
    </div>
  );
}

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
  const setBlocsOpen = useSimStore((s) => s.setBlocsOpen);
  const setUnscOpen = useSimStore((s) => s.setUnscOpen);
  const setCausalityOpen = useSimStore((s) => s.setCausalityOpen);
  const setSaveMenuOpen = useSimStore((s) => s.setSaveMenuOpen);
  const setSettingsOpen = useSimStore((s) => s.setSettingsOpen);
  const setActiveSidePanel = useSimStore((s) => s.setActiveSidePanel);
  const exportSave = useSimStore((s) => s.exportSave);
  const loadSave = useSimStore((s) => s.loadSave);
  const showToast = useSimStore((s) => s.showToast);
  const fleets = useSimStore((s) => s.fleets);

  const inspectorTab = useSimStore((s) => s.inspectorTab);
  const victoryPopoverOpen = useSimStore((s) => s.victoryPopoverOpen);
  const setVictoryPopoverOpen = useSimStore((s) => s.setVictoryPopoverOpen);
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
    setVictoryPopoverOpen,
  ]);

  // Close popovers on outside click (Escape is handled by the store chain)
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
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [victoryPopoverOpen, saveMenuOpen, setSaveMenuOpen, setVictoryPopoverOpen]);
  const playerDef = COUNTRIES[playerCountry];
  void dataVersion;
  const treasury = fields.treasury[playerCountry] ?? 0;
  const monthlyIncome = fields.monthlyIncome[playerCountry] ?? 0;
  const monthlyExpenses = fields.monthlyExpenses[playerCountry] ?? 0;
  const monthlyNet = fields.monthlyNet[playerCountry] ?? 0;
  const politicalPower = fields.politicalPower[playerCountry] ?? 0;
  // Above 1000 points the engine lets less of the daily gain through.
  const fullPpGain = fields.dailyPoliticalPowerGain[playerCountry] ?? 0;
  const ppShare = fullPpGain > 0 ? savingShare(politicalPower) : 1;
  const dailyPpGain = fullPpGain * ppShare;
  const cfBreakdown = playerDetail?.cashflowBreakdown;
  const ppBreakdown = playerDetail?.politicalPowerBreakdown;
  const daysToSettlement = 30 - (day % 30);
  const fmtMoney = (v: number, signed = false) =>
    `${signed && v > 0 ? '+' : ''}${moneyAr(v)}`;
  const bestVictoryPct = Math.max(victory.economicPct, victory.blocPct, victory.militaryPct);
  const cycleMod = getEconomicCycleModifiers(economicCycle);

  const cycleTone =
    economicCycle === 'BOOM'
      ? 'border-emerald-400/45 bg-emerald-500/12 text-emerald-300'
      : economicCycle === 'STABLE'
        ? 'border-sky-400/35 bg-sky-500/10 text-sky-300'
        : economicCycle === 'SLOWDOWN'
          ? 'border-amber-400/45 bg-amber-500/12 text-amber-300'
          : 'border-rose-500/50 bg-rose-500/15 text-rose-300';

  const politicsOpen = useSimStore((s) => s.politicsOpen);
  const setPoliticsOpen = useSimStore((s) => s.setPoliticsOpen);
  const confirmOpen = useSimStore((s) => s.confirmDialogOpen);
  const setConfirmOpen = useSimStore((s) => s.setConfirmDialogOpen);
  const startNewCampaign = useSimStore((s) => s.startNewCampaign);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const setInspectorTab = useSimStore((s) => s.setInspectorTab);
  const setCommandWindow = useSimStore((s) => s.setCommandWindow);
  const setUnitLens = useUnitLens((s) => s.setLens);

  const stability = Math.round(fields.stability[playerCountry] ?? 0);
  const stabilityTrend = fields.stabilityTrend[playerCountry] ?? 0;
  const weariness = Math.round(fields.warWeariness[playerCountry] ?? 0);
  const debtToGdp = Math.round(fields.debtToGdp[playerCountry] ?? 0);
  const debtTrend = fields.debtTrend[playerCountry] ?? 0;
  const gdpBillions = fields.gdpBillions[playerCountry] ?? 0;
  const civil = playerDetail?.buildings.civilianFactory ?? 0;
  const military = playerDetail?.buildings.militaryFactory ?? 0;
  const oil = playerDetail?.strategicResources.find((r) => r.resource === 'oil');
  const manpower = playerDetail?.manpowerPool ?? 0;
  const divisions = playerDetail?.divisions ?? [];
  const avgOrg = divisions.length
    ? Math.round(divisions.reduce((sum, d) => sum + d.organization, 0) / divisions.length)
    : 0;
  const lowSupplyDivs = divisions.filter((d) => d.supplyStatus < 60).length;
  const rawSupply = playerDetail?.supplyThroughput ?? 1;
  const supplyPct = Math.round(rawSupply <= 1.5 ? rawSupply * 100 : rawSupply);
  const playerFleetsCount = fleets.filter((f) => f.countryIndex === playerCountry).length;
  const conscriptionLawDef = playerDetail ? CONSCRIPTION_LAW_DEFS[playerDetail.conscriptionLaw] : null;
  const S = MENU_STRIP_AR.stats;

  const openWindow = (window: 'economy' | 'forces') => {
    setPoliticsOpen(false);
    setCommandWindow(window);
  };

  const openTab = (tab: 'overview' | 'diplomacy') => {
    setPoliticsOpen(false);
    selectCountry(playerCountry);
    setInspectorTab(tab);
  };

  const [overwriteSlot, setOverwriteSlot] = useState<{ slot: number; desc: string } | null>(null);
  const [slots, setSlots] = useState<Array<SaveSlotMeta | null>>([null, null, null]);
  const [autoSlots, setAutoSlots] = useState<Array<SaveSlotMeta | null>>([null, null, null]);
  const [saveListTick, setSaveListTick] = useState(0);

  useEffect(() => {
    if (!saveMenuOpen) return;
    let active = true;
    void Promise.all([listSaveSlots(), listAutosaveSlots()]).then(([manual, auto]) => {
      if (!active) return;
      setSlots(manual);
      setAutoSlots(auto);
    });
    return () => {
      active = false;
    };
  }, [saveMenuOpen, saveListTick]);

  const doSlotSave = async (slot: number) => {
    try {
      const st = useSimStore.getState();
      const data = await exportSave();
      await saveToSlot(slot, data, {
        quickGuideDismissed: st.quickGuideDismissed,
        guideProgress: st.guideProgress,
        speed: st.speed,
      });
      setSaveListTick((t) => t + 1);
      showToast(`تم الحفظ في الخانة ${slot}`);
      setOverwriteSlot(null);
      setSaveMenuOpen(false);
    } catch (err) {
      showToast(U9_AR.saveFailedWithReason(saveErrorReasonAr(err)));
    }
  };

  const handleSlotSave = (slot: number, existingDesc?: string) => {
    if (existingDesc) {
      setOverwriteSlot({ slot, desc: existingDesc });
      return;
    }
    void doSlotSave(slot);
  };

  const loadWithCompanion = async (
    loader: () => Promise<Awaited<ReturnType<typeof loadFromSlot>>>,
    companionKey: string,
  ) => {
    const save = await loader();
    if (!save) return;
    loadSave(save);
    const ui = await loadUiCompanion(companionKey);
    if (ui) {
      if (typeof ui.quickGuideDismissed === 'boolean' && ui.quickGuideDismissed) {
        useSimStore.getState().dismissQuickGuide();
      }
      if (ui.guideProgress) {
        useSimStore.setState({ guideProgress: ui.guideProgress });
      }
      if (ui.speed && ui.speed >= 1 && ui.speed <= 5) {
        setSpeed(ui.speed as Exclude<SimSpeed, 0>, true);
      }
    }
  };

  const handleExportJson = async () => {
    try {
      const data = await exportSave();
      downloadSaveJson(data);
      showToast('تم حفظ اللعبة في ملف على جهازك');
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

  return (
    <>
    <header className="fixed top-0 right-0 left-0 z-[31] flex h-14 items-center justify-between gap-1 border-b border-border bg-surface/96 px-2.5 shadow-lg backdrop-blur-md">
      {/* Right to left: flag, PP, stability, manpower, divisions, factories, fuel, supply, ships */}
      <div className="flex shrink-0 items-center gap-0.5">
        <button
          type="button"
          onClick={() => setPoliticsOpen(!politicsOpen)}
          title={`${playerDef?.nameAr ?? ''} · ${HUD_AR.politicsOpen}`}
          aria-label={HUD_AR.politicsOpen}
          aria-expanded={politicsOpen}
          className="flex h-9 w-10 shrink-0 items-center justify-center rounded-lg border border-gold/60 bg-gold/12 transition duration-150 hover:bg-gold/25"
        >
          <CountryMiniFlag
            countryId={playerDef?.countryId}
            fallbackColor={playerDef?.mapColor}
            className="h-5 w-[30px] rounded-[2px] ring-1 ring-black/50"
          />
        </button>

        <Stat
          icon={<Crown size={12} className="text-violet-300" />}
          label={HUD_AR.politicalPower}
          value={Math.floor(politicalPower)}
          tone="text-violet-100"
          onClick={() => setPoliticsOpen(!politicsOpen)}
          tip={
            <>
              <Row name={HUD_AR.economy} value={<DeltaValue value={ppBreakdown?.economy ?? 0} decimals={2} />} />
              <Row name={HUD_AR.military} value={<DeltaValue value={ppBreakdown?.military ?? 0} decimals={2} />} />
              <Row name={HUD_AR.leaders} value={<DeltaValue value={ppBreakdown?.leaders ?? 0} decimals={2} />} />
              <Row name={HUD_AR.tree} value={<DeltaValue value={ppBreakdown?.focusTree ?? 0} decimals={2} />} />
              <div className="mt-1 border-t border-border/60 pt-1">
                {ppShare < 1 && <div className="text-amber-300"><Bidi>{PANELS_AR.pp.slower(Math.round((1 - ppShare) * 100))}</Bidi></div>}
                <Row name={HUD_AR.perDay} value={<DeltaValue value={dailyPpGain} decimals={2} />} />
              </div>
            </>
          }
        />

        <Stat
          icon={<HeartPulse size={12} className={stability >= 40 ? 'text-emerald-400' : 'text-rose-400'} />}
          label={HUD_AR.stability}
          value={`${stability}%`}
          tone={stability >= 40 ? 'text-emerald-200' : 'text-rose-300'}
          tip={
            <>
              <Row name={S.stabilityTrend} value={<DeltaValue value={stabilityTrend} suffix="%" decimals={1} />} />
              <Row name={HUD_AR.warSupport} value={`${Math.max(0, 100 - weariness)}%`} />
              <div className="text-slate-400"><Bidi>{HUD_AR.weariness(weariness)}</Bidi></div>
            </>
          }
        />

        <Stat
          icon={<Users size={12} className="text-sky-300" />}
          label={HUD_AR.manpower}
          value={compactNumber(manpower)}
          tone="text-sky-100"
          onClick={() => setPoliticsOpen(!politicsOpen)}
          tip={
            <>
              <Row name={S.available} value={compactNumber(manpower)} />
              <Row name={S.inService} value={compactNumber(playerDetail?.manpowerUsed ?? 0)} />
              <Row name={S.maxPool} value={compactNumber(playerDetail?.manpowerMax ?? 0)} />
              {conscriptionLawDef && <Row name={S.conscriptionLaw} value={conscriptionLawDef.nameAr} />}
            </>
          }
        />

        <Stat
          icon={<Swords size={12} className="text-amber-300" />}
          label={HUD_AR.army}
          value={`${divisions.length} ف`}
          tone="text-amber-100"
          onClick={() => openWindow('forces')}
          tip={
            <>
              <Row name={HUD_AR.army} value={divisions.length} />
              <Row name={S.trainingQueue} value={<DeltaValue value={playerDetail?.divisionTrainingQueue.length ?? 0} decimals={0} />} />
              <Row name={S.avgOrg} value={`${avgOrg}%`} />
            </>
          }
        />

        <Stat
          icon={<Factory size={12} className="text-slate-300" />}
          label={HUD_AR.factories}
          value={`${civil}/${military}`}
          tone="text-slate-100"
          onClick={() => openWindow('economy')}
          tip={
            <>
              <Row name={S.civFactories} value={civil} />
              <Row name={S.milFactories} value={military} />
              <Row name={S.slotsUsed} value={`${playerDetail?.buildingSlotsUsed ?? 0}/${playerDetail?.buildingSlotsMax ?? 0}`} />
              <Row
                name={S.powerEff}
                value={<DeltaValue value={Math.round((playerDetail?.powerEfficiency ?? 1) * 100) - 100} suffix="%" decimals={0} formatted={`${Math.round((playerDetail?.powerEfficiency ?? 1) * 100)}%`} />}
              />
            </>
          }
        />

        <Stat
          icon={<Fuel size={12} className="text-amber-400" />}
          label={HUD_AR.fuel}
          value={compactNumber(oil?.stockpile ?? 0)}
          tone={(oil?.net ?? 0) >= 0 ? 'text-amber-200' : 'text-rose-300'}
          tip={
            <>
              <Row name={S.oilProd} value={<DeltaValue value={oil?.prod ?? 0} decimals={0} />} />
              <Row name={S.oilCons} value={<DeltaValue value={-(oil?.cons ?? 0)} decimals={0} />} />
              <div className="mt-1 border-t border-border/60 pt-1">
                <Row name={S.oilNet} value={<DeltaValue value={oil?.net ?? 0} decimals={0} />} />
              </div>
              {playerDetail?.fuel && (
                <>
                  <Row name={PANELS_AR.fuel.title} value={PANELS_AR.fuel.perMonth(playerDetail.fuel.armyPerMonth)} />
                  <div className={playerDetail.fuel.outOfFuel ? 'text-rose-300' : 'text-slate-400'}>
                    <Bidi>{playerDetail.fuel.textAr}</Bidi>
                  </div>
                </>
              )}
            </>
          }
        />

        <Stat
          icon={<Truck size={12} className={supplyPct < 60 || lowSupplyDivs > 0 ? 'text-rose-400' : 'text-cyan-300'} />}
          label={S.supply}
          value={`${supplyPct}%`}
          tone={supplyPct < 60 || lowSupplyDivs > 0 ? 'text-rose-300' : 'text-cyan-200'}
          onClick={() => setUnitLens('supply')}
          tip={
            <>
              <Row name={S.supplyThroughput} value={`${supplyPct}%`} />
              <Row
                name={S.lowSupplyDivs}
                value={<DeltaValue value={lowSupplyDivs} decimals={0} invertGood formatted={lowSupplyDivs > 0 ? `-${lowSupplyDivs}` : '+0'} />}
              />
            </>
          }
        />

        <Stat
          icon={<Anchor size={12} className="text-blue-300" />}
          label={HUD_AR.tradeShips}
          value={playerDetail?.merchantConvoys ?? 0}
          tone="text-blue-200"
          tip={
            <>
              <Row name={S.merchantConvoys} value={playerDetail?.merchantConvoys ?? 0} />
              <Row name={S.navalFleets} value={playerFleetsCount} />
              <div className="text-slate-400">{HUD_AR.tradeDetail}</div>
            </>
          }
        />
      </div>

      {/* Center: treasury & debt side by side, plus utility actions */}
      <div className="flex shrink-0 items-center gap-1">
        <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border/80 bg-panel/70 px-1 py-0.5">
          <Stat
            icon={<Coins size={12} className="text-emerald-400" />}
            label={HUD_AR.treasury}
            value={fmtMoney(treasury)}
            tone={monthlyNet >= 0 ? 'text-emerald-200' : 'text-rose-300'}
            onClick={() => openWindow('economy')}
            tip={
              <>
                <Row
                  name={HUD_AR.income}
                  value={<DeltaValue value={cfBreakdown?.income ?? monthlyIncome} formatted={`+${moneyAr(cfBreakdown?.income ?? monthlyIncome)}`} />}
                />
                <Row
                  name={HUD_AR.expenses}
                  value={<DeltaValue value={-(cfBreakdown?.expenses ?? monthlyExpenses)} formatted={`-${moneyAr(cfBreakdown?.expenses ?? monthlyExpenses)}`} />}
                />
                <div className="mt-1 border-t border-border/60 pt-1">
                  <Row
                    name={HUD_AR.net}
                    value={<DeltaValue value={monthlyNet} formatted={fmtMoney(monthlyNet, true)} />}
                  />
                </div>
                <div className="text-slate-400"><Bidi>{HUD_AR.settlementIn(daysToSettlement)}</Bidi></div>
                <TreasuryExtras forceUpkeep={playerDetail?.forceUpkeep} moneyTrouble={playerDetail?.moneyTrouble} />
              </>
            }
          />
          <div className="h-6 w-px bg-border/80" />
          <Stat
            icon={<Scale size={12} className={debtToGdp >= 60 ? 'text-rose-400' : 'text-amber-300'} />}
            label={S.debt}
            value={`${debtToGdp}%`}
            tone={debtToGdp >= 60 ? 'text-rose-300' : 'text-amber-200'}
            onClick={() => openWindow('economy')}
            tip={
              <>
                <Row name={S.debtToGdp} value={`${debtToGdp}%`} />
                <Row name={S.debtTrend} value={<DeltaValue value={debtTrend} suffix="%" decimals={1} invertGood />} />
                <Row name={S.gdpBillions} value={moneyAr(gdpBillions)} />
              </>
            }
          />
        </div>

        <button
          type="button"
          onClick={() => setLedgerOpen(!ledgerOpen)}
          title={UI_AR.worldLedger}
          aria-label={UI_AR.worldLedger}
          className={`flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 text-[11px] font-bold transition duration-150 ${ledgerOpen ? 'border-gold/75 bg-gold/20 text-amber-100' : 'border-border bg-panel/95 text-slate-200 hover:border-gold/60'}`}
        >
          <BarChart3 size={13} className="shrink-0 text-gold" />
          <span className="hidden min-[1800px]:inline">سجل الدول</span>
        </button>
        <button
          type="button"
          onClick={() => setBlocsOpen(!blocsOpen)}
          title={`${UI_AR.blocsCouncil} · النفط ${oilPrice.toFixed(1)} $ للبرميل`}
          aria-label={`${UI_AR.blocsCouncil} · النفط ${oilPrice.toFixed(1)} $ للبرميل`}
          className={`flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 text-[11px] font-bold transition duration-150 ${blocsOpen ? 'border-gold/75 bg-gold/20 text-amber-100' : 'border-border bg-panel/95 text-slate-200 hover:border-gold/60'}`}
        >
          <Droplets size={13} className="shrink-0 text-gold" />
          <span className="hidden min-[1800px]:inline">التكتلات</span>
        </button>
        <div
          className={`hidden h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 text-[11px] font-bold min-[1800px]:flex ${cycleTone}`}
          title={isolateNumbers(`${cycleMod.labelAr} · النمو ${cycleMod.growthDelta >= 0 ? '+' : ''}${cycleMod.growthDelta}% · الضرائب ${Math.round(cycleMod.taxYieldMul * 100)}%`)}
        >
          <Activity size={12} className="shrink-0" />
          <span>{ECON_CYCLE_SHORT_AR[economicCycle] ?? cycleMod.shortLabelAr}</span>
        </div>

        {playerDetail?.dev?.used && (
          <button
            type="button"
            onClick={() => setActiveSidePanel('dev')}
            title={DEV_UI_AR.badgeUsedTip}
            className="flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-amber-400/65 bg-amber-500/20 px-1.5 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-500/35"
          >
            <span>{DEV_UI_AR.badgeUsed}</span>
          </button>
        )}

        <div ref={victoryPopoverRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => {
              setVictoryPopoverOpen(!victoryPopoverOpen);
              setSaveMenuOpen(false);
            }}
            className="flex h-8 items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-panel/95 px-1.5 text-[11px] transition duration-150 hover:border-gold/60"
            title="تقدم مسارات النصر الثلاثة وسباق المنافسين"
          >
            <Trophy size={13} className={victory.achieved ? 'text-gold' : 'text-emerald-400'} />
            <span className="font-mono text-[11px] font-extrabold tabular-nums text-emerald-300"><Bidi>{bestVictoryPct}%</Bidi></span>
            {victory.lowStabilityDays > 0 && <AlertTriangle size={12} className="text-contested-red" />}
          </button>

          {victoryPopoverOpen && (
            <div className="absolute left-0 mt-2 w-80 rounded-xl border border-border bg-surface/98 p-3 text-right shadow-2xl backdrop-blur-md">
              <div className="mb-2 flex items-center justify-between text-xs font-extrabold text-amber-200">
                <span>مسارات النصر الاستراتيجي (3)</span>
                <span className="text-[11px] font-semibold text-slate-400">#{victory.gdpRank} عالمياً</span>
              </div>
              <VictoryPathsContent compact />
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center rounded-lg border border-border bg-panel/90 p-0.5">
          <button
            type="button"
            onClick={() => setUnscOpen(!unscOpen)}
            title={UI_AR.unscCouncil}
            aria-label={UI_AR.unscCouncil}
            className={`flex items-center gap-0.5 rounded-md px-1 py-1 transition duration-150 ${unscOpen ? 'bg-indigo-500/25' : 'hover:bg-slate-800'}`}
          >
            <Globe size={13} className="shrink-0 text-indigo-400" />
            {unscActiveMeasures.length > 0 && (
              <span className="text-[11px] text-indigo-200">{unscActiveMeasures.length}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setVictoryPopoverOpen(false);
              setSaveMenuOpen(false);
              setCausalityOpen(!causalityOpen);
            }}
            title={`${UI_AR.whyHappened} (مفتاح 6)`}
            aria-label={UI_AR.whyHappened}
            className={`rounded-md px-1 py-1 transition duration-150 ${causalityOpen ? 'bg-cyan-500/25' : 'hover:bg-slate-800'}`}
          >
            <GitBranch size={13} className="shrink-0 text-cyan-400" />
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
              <span className="hidden min-[1800px]:inline">حفظ</span>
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
                          <div className="truncate text-[11px] text-slate-400">
                            {meta ? `${meta.countryNameAr} · ${meta.dateAr}` : 'فارغة'}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button
                            type="button"
                            onClick={() => handleSlotSave(slot, meta ? `${meta.countryNameAr} · ${meta.dateAr}` : undefined)}
                            className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            حفظ
                          </button>
                          {meta && (
                            <button
                              type="button"
                              onClick={() => void loadWithCompanion(() => loadFromSlot(slot), `manual_${slot}`)}
                              className="rounded border border-sky-500/40 bg-sky-500/15 px-2 py-1 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25"
                            >
                              تحميل
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {overwriteSlot && (
                  <div className="mt-2 rounded-lg border border-amber-500/60 bg-amber-950/35 p-2 text-[11px]">
                    <div className="font-bold text-amber-200">{U9_AR.overwriteConfirmTitle}</div>
                    <p className="mt-0.5 text-slate-200">{U9_AR.overwriteConfirmBody(overwriteSlot.slot, overwriteSlot.desc)}</p>
                    <div className="mt-1.5 flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOverwriteSlot(null)}
                        className="rounded border border-border bg-panel px-2 py-0.5 font-bold text-slate-300"
                      >
                        {HUD_AR.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => void doSlotSave(overwriteSlot.slot)}
                        className="rounded border border-amber-400/60 bg-amber-500/25 px-2 py-0.5 font-bold text-amber-100"
                      >
                        {U9_AR.overwriteConfirmBtn}
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-2.5 border-t border-slate-800 pt-2">
                  <div className="mb-1.5 text-[11px] font-bold text-slate-400">{U9_AR.autosavesTitle}</div>
                  <div className="space-y-1">
                    {[1, 2, 3].map((slot, idx) => {
                      const meta = autoSlots[idx];
                      return (
                        <div
                          key={`auto-${slot}`}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-panel/60 px-2 py-1 text-[11px]"
                        >
                          <div className="min-w-0">
                            <span className="font-bold text-slate-300">{U9_AR.autosaveSlot(slot)}: </span>
                            <span className="truncate text-slate-400">
                              {meta ? `${meta.countryNameAr} · ${meta.dateAr}` : 'فارغة'}
                            </span>
                          </div>
                          {meta && (
                            <button
                              type="button"
                              onClick={() => void loadWithCompanion(() => loadAutosaveSlot(slot), `auto_${slot}`)}
                              className="shrink-0 rounded border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25"
                            >
                              تحميل
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-2.5 flex gap-1.5 border-t border-slate-800 pt-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-400/50"
                  >
                    <Download size={13} />
                    <span>حفظ في ملف</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] font-bold text-slate-200 hover:border-sky-400/50"
                  >
                    <Upload size={13} />
                    <span>تحميل من ملف</span>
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
            className={`rounded-md px-1 py-1 transition duration-150 ${settingsOpen ? 'bg-sky-500/25' : 'hover:bg-slate-800'}`}
          >
            <Settings size={13} className="shrink-0 text-slate-300" />
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(!confirmOpen)}
            title={HUD_AR.mainMenu}
            aria-label={HUD_AR.mainMenu}
            className="rounded-md px-1 py-1 transition duration-150 hover:bg-slate-800"
          >
            <Home size={13} className="shrink-0 text-slate-300" />
          </button>
        </div>
      </div>

      {/* Left: date and speed */}
      <div className="flex shrink-0 items-center gap-1 border-r border-border pr-1.5">
        <div
          className={`flex h-7 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-1.5 text-[11px] font-extrabold ${
            paused
              ? 'border-tension-amber/55 bg-tension-amber/15 text-amber-200'
              : 'border-air-green/55 bg-air-green/15 text-emerald-200'
          }`}
          role="status"
          aria-live="polite"
          title={paused ? UI_AR.statusPaused : UI_AR.statusRunning}
        >
          {paused ? <Pause size={11} className="shrink-0" /> : <Play size={11} className="shrink-0" />}
          <span className="sr-only min-[1800px]:not-sr-only">{paused ? UI_AR.statusPaused : UI_AR.statusRunning}</span>
        </div>

        <div className="flex h-8 items-center whitespace-nowrap rounded-lg border border-border bg-panel/95 px-1.5 font-mono text-[11px] font-bold tabular-nums text-slate-100">
          {formatSimDateAr(day)}
        </div>

        <button
          type="button"
          onClick={togglePause}
          title={`${paused ? UI_AR.play : UI_AR.pause} (Space)`}
          aria-label={paused ? UI_AR.play : UI_AR.pause}
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition duration-150 ${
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
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-panel/95 text-slate-200 transition duration-150 hover:border-gold/60 hover:text-amber-200"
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
                className={`border-l border-border px-1 py-1 font-mono text-[11px] font-bold tabular-nums transition duration-150 last:border-l-0 ${
                  active ? 'bg-gold/25 text-amber-100' : 'text-slate-400 hover:bg-surface hover:text-slate-200'
                }`}
              >
                {s}x
              </button>
            );
          })}
        </div>
      </div>
    </header>

    {confirmOpen && (
      <div role="alertdialog" aria-label={HUD_AR.newCampaign} className="fixed top-[104px] left-1/2 z-50 w-72 -translate-x-1/2 rounded-xl border border-tension-amber/60 bg-surface p-3 text-right shadow-2xl">
        <p className="text-xs font-bold text-slate-100">{HUD_AR.confirmNew}</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setConfirmOpen(false);
              startNewCampaign();
            }}
            className="flex-1 rounded-lg border border-tension-amber/60 bg-tension-amber/20 py-1.5 text-xs font-bold text-amber-100 hover:bg-tension-amber/35"
          >
            {HUD_AR.confirm}
          </button>
          <button
            type="button"
            onClick={() => setConfirmOpen(false)}
            className="flex-1 rounded-lg border border-border bg-panel py-1.5 text-xs font-bold text-slate-200 hover:border-gold/60"
          >
            {HUD_AR.cancel}
          </button>
        </div>
      </div>
    )}

    {politicsOpen && (
      <section
        aria-label={HUD_AR.politicsTitle}
        className="fixed top-[104px] right-3 z-40 max-h-[calc(100vh-116px)] w-[372px] overflow-y-auto rounded-xl border border-gold/50 bg-surface p-3 text-right shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border pb-2">
          <h2 className="font-editorial text-base font-bold text-slate-50">{HUD_AR.politicsTitle}</h2>
          <button type="button" onClick={() => setPoliticsOpen(false)} aria-label={UI_AR.close} className="text-slate-400 hover:text-slate-100">
            <X size={15} />
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
          <span>
            {playerDef?.nameAr}
            {campaignMode === 'sandbox' ? ` · ${HUD_AR.sandbox}` : ''}
          </span>
          <strong className="flex items-center gap-1 font-mono tabular-nums text-violet-200"><Bidi>
            <Crown size={12} />
            {Math.floor(politicalPower)} (+{dailyPpGain.toFixed(1)} {HUD_AR.perDay})
          </Bidi></strong>
        </div>

        <h3 className="mt-3 text-xs font-extrabold text-slate-100">{HUD_AR.conscription}</h3>
        <div className="mt-1 space-y-1">
          {CONSCRIPTION_LAWS.map((id) => {
            const law = CONSCRIPTION_LAW_DEFS[id];
            const current = playerDetail?.conscriptionLaw === id;
            return (
              <button
                key={id}
                type="button"
                disabled={current || politicalPower < law.ppCost}
                onClick={() => sendCommand({ type: 'setConscriptionLaw', country: playerCountry, law: id }, HUD_AR.lawSet(law.nameAr))}
                className={`w-full rounded-lg border px-2 py-1.5 text-right transition duration-150 ${current ? 'border-gold/70 bg-gold/15' : 'border-border bg-panel hover:border-gold/50 disabled:opacity-55'}`}
              >
                <span className="flex items-center justify-between text-xs font-bold text-slate-100">
                  {law.nameAr}
                  <span className="text-[11px] text-violet-200"><Bidi>{current ? `✓ ${HUD_AR.current}` : HUD_AR.cost(law.ppCost)}</Bidi></span>
                </span>
                <span className="mt-0.5 block text-[11px] text-slate-400"><Bidi>{law.descAr}</Bidi></span>
              </button>
            );
          })}
        </div>

        <h3 className="mt-3 text-xs font-extrabold text-slate-100">{HUD_AR.otherSpending}</h3>
        <div className="mt-1 grid grid-cols-2 gap-1">
          {(
            [
              [HUD_AR.openEconomy, () => openWindow('economy')],
              [HUD_AR.openDiplomacy, () => openTab('diplomacy')],
              [HUD_AR.openTree, () => { setPoliticsOpen(false); setFocusTreeOpen(true); }],
              [HUD_AR.openCountry, () => openTab('overview')],
            ] as const
          ).map(([text, go]) => (
            <button
              key={text}
              type="button"
              onClick={go}
              className="rounded-lg border border-border bg-panel px-2 py-1.5 text-[11px] font-bold text-slate-200 transition duration-150 hover:border-gold/55"
            ><Bidi>
              {text}
            </Bidi></button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">{HUD_AR.partiesLater}</p>
      </section>
    )}
    </>
  );
}
