import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  BookOpen,
  Building2,
  Coins,
  Crown,
  Factory,
  Flame,
  Hammer,
  HeartHandshake,
  Landmark,
  Package,
  Percent,
  Shield,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import { COUNTRY_INDEX_BY_ID, RESOURCES } from '../data';
import { countryNameAr, formatPct } from '../i18n/ar';
import {
  BUILDING_DEFS,
  COMPANY_SECTORS,
  COMPANY_SECTOR_DEFS,
  CORE_RESOURCE_BASELINES_2000,
  PILLAR_LEVEL_LABELS_AR,
  PP_COSTS,
  STRATEGIC_RESOURCE_META,
  corruptionIndustryCostMul,
  corruptionInfraCostMul,
  corruptionTaxSkimRate,
  getEconomicCycleModifiers,
  type BudgetPillarLevel,
  type BuildingType,
  type CompanySectorId,
  type StrategicResourceId,
} from '../sim-core';
import { UnitSprite } from '../map/unitSprites';
import { useSimStore } from './store';

interface EconomyPolicyTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

type EconSubTab = 'policies' | 'resources' | 'construction' | 'companies';
type SliderPolicyField = 'taxLevel' | 'milSpendPct' | 'infraInvestment' | 'debtRepayment';

const SLIDER_COMMIT_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'Enter',
  ' ',
]);

interface HoverTooltipInfo {
  title: string;
  subtitle: string;
  costLabel?: string;
  buildTimeLabel?: string;
  monthlyTreasuryDeltaB?: number;
  ppCost?: number;
  pros: string[];
  cons: string[];
}

const BUILDING_IMAGE_MAP: Record<BuildingType, string> = {
  civilianFactory: '/assets/buildings/civilian_factory.webp',
  militaryFactory: '/assets/buildings/military_factory.webp',
  navalDockyard: '/assets/buildings/dockyard.webp',
  refinery: '/assets/buildings/oil_refinery.webp',
  extractionSite: '/assets/buildings/oil_refinery.webp',
  railwayLevel: '/assets/buildings/railway_hub.webp',
  supplyHub: '/assets/buildings/railway_hub.webp',
  powerPlant: '/assets/buildings/power_station.webp',
  fuelMunitionsSilo: '/assets/buildings/oil_refinery.webp',
  airbase: '/assets/buildings/radar_station.webp',
  navalBase: '/assets/buildings/dockyard.webp',
  landFort: '/assets/buildings/fortification.webp',
  coastalFort: '/assets/buildings/fortification.webp',
  radar: '/assets/buildings/radar_station.webp',
  antiAir: '/assets/buildings/anti_air.webp',
};

const BUILDING_CATEGORIES: Array<{
  id: string;
  titleAr: string;
  items: BuildingType[];
}> = [
  {
    id: 'industry',
    titleAr: 'الصناعة والموارد',
    items: ['civilianFactory', 'militaryFactory', 'navalDockyard', 'refinery', 'extractionSite'],
  },
  {
    id: 'logistics',
    titleAr: 'اللوجستيات والطاقة والتخزين',
    items: ['railwayLevel', 'supplyHub', 'powerPlant', 'fuelMunitionsSilo'],
  },
  {
    id: 'defense',
    titleAr: 'القواعد والدفاعات',
    items: ['airbase', 'navalBase', 'landFort', 'coastalFort', 'radar', 'antiAir'],
  },
];

const CORE_EXPORTERS: Array<{ id: string; resource: StrategicResourceId }> = Object.entries(
  CORE_RESOURCE_BASELINES_2000,
).flatMap(([id, base]) => {
  const picks: Array<{ id: string; resource: StrategicResourceId }> = [];
  if (base.oil >= 55) picks.push({ id, resource: 'oil' });
  if (base.steel >= 55) picks.push({ id, resource: 'steel' });
  if (base.aluminum >= 48) picks.push({ id, resource: 'aluminum' });
  if (base.chromium >= 22) picks.push({ id, resource: 'chromium' });
  if (base.rareEarths >= 20) picks.push({ id, resource: 'rareEarths' });
  return picks;
});

const RESOURCE_COLORS: Record<StrategicResourceId, string> = {
  oil: 'text-amber-300',
  steel: 'text-slate-200',
  aluminum: 'text-sky-300',
  chromium: 'text-emerald-300',
  rareEarths: 'text-violet-300',
};

const PILLAR_LEVELS: BudgetPillarLevel[] = [0, 1, 2];

const TAX_TRIAD_VALUES: Record<BudgetPillarLevel, number> = { 0: 14, 1: 22, 2: 32 };
const MIL_TRIAD_VALUES: Record<BudgetPillarLevel, number> = { 0: 2.0, 1: 4.5, 2: 9.0 };
const INFRA_TRIAD_VALUES: Record<BudgetPillarLevel, number> = { 0: 1.0, 1: 2.5, 2: 5.0 };

function levelFromValue(v: number, lowMax: number, highMin: number): BudgetPillarLevel {
  if (v <= lowMax) return 0;
  if (v >= highMin) return 2;
  return 1;
}

export function EconomyPolicyTab({ countryIndex, isPlayer }: EconomyPolicyTabProps) {
  const fields = useSimStore((s) => s.fields);
  const marketPrices = useSimStore((s) => s.marketPrices);
  const economicCycle = useSimStore((s) => s.economicCycle);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const resourceTrades = useSimStore((s) => s.resourceTrades);
  const wars = useSimStore((s) => s.wars);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);
  const [subTab, setSubTab] = useState<EconSubTab>('policies');
  const [hoverInfo, setHoverInfo] = useState<HoverTooltipInfo | null>(null);
  const [sliderDraft, setSliderDraft] = useState<Partial<Record<SliderPolicyField, number>>>({});
  const sliderDraftRef = useRef<Partial<Record<SliderPolicyField, number>>>({});

  useEffect(() => {
    sliderDraftRef.current = {};
    setSliderDraft({});
  }, [countryIndex]);

  void dataVersion;
  const detail =
    (isPlayer ? playerDetail : selectedDetail)?.countryIndex === countryIndex
      ? isPlayer
        ? playerDetail
        : selectedDetail
      : selectedDetail?.countryIndex === countryIndex
        ? selectedDetail
        : playerDetail?.countryIndex === countryIndex
          ? playerDetail
          : null;
  const tax = fields.taxLevel[countryIndex];
  const mil = fields.milSpendPct[countryIndex];
  const infra = fields.infraInvestment[countryIndex];
  const repay = fields.debtRepayment[countryIndex];
  const displayTax = sliderDraft.taxLevel ?? tax;
  const displayMil = sliderDraft.milSpendPct ?? mil;
  const displayInfra = sliderDraft.infraInvestment ?? infra;
  const displayRepay = sliderDraft.debtRepayment ?? repay;
  const budget = fields.budgetBalance[countryIndex];
  const gdp = fields.gdpBillions[countryIndex];
  const treasury = fields.treasury[countryIndex];
  const monthlyNet = fields.monthlyNet[countryIndex];
  const politicalPower = fields.politicalPower[countryIndex];
  const corruption = fields.corruption[countryIndex];
  const eduBudget = Math.round(fields.eduBudget[countryIndex]) as BudgetPillarLevel;
  const secBudget = Math.round(fields.secBudget[countryIndex]) as BudgetPillarLevel;
  const welfareBudget = Math.round(fields.welfareBudget[countryIndex]) as BudgetPillarLevel;

  const milBudgetB = (gdp * displayMil) / 100;
  const skimRate = corruptionTaxSkimRate(corruption);
  const infraMul = corruptionInfraCostMul(corruption);
  const skimPct = Math.round(skimRate * 100);
  const infraSurchargePct = Math.round((infraMul - 1) * 100);
  const indSurchargePct = Math.round((corruptionIndustryCostMul(corruption) - 1) * 100);
  const cycleMod = getEconomicCycleModifiers(economicCycle);
  const monthlyScale = gdp / 1200;

  const cycleBadgeTone =
    economicCycle === 'BOOM'
      ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
      : economicCycle === 'STABLE'
        ? 'border-sky-400/40 bg-sky-500/12 text-sky-200'
        : economicCycle === 'SLOWDOWN'
          ? 'border-amber-400/45 bg-amber-500/15 text-amber-200'
          : 'border-rose-500/50 bg-rose-500/18 text-rose-200';

  const corruptionTone =
    corruption >= 60 ? 'text-rose-400' : corruption >= 35 ? 'text-amber-300' : 'text-emerald-300';
  const corruptionBar =
    corruption >= 60 ? 'bg-rose-400' : corruption >= 35 ? 'bg-amber-400' : 'bg-emerald-400';

  const updatePolicy = (patch: {
    taxLevel?: number;
    milSpendPct?: number;
    infraInvestment?: number;
    debtRepayment?: number;
    eduBudget?: BudgetPillarLevel;
    secBudget?: BudgetPillarLevel;
    welfareBudget?: BudgetPillarLevel;
  }) => {
    if (!isPlayer) return;
    const isPillar =
      patch.eduBudget !== undefined || patch.secBudget !== undefined || patch.welfareBudget !== undefined;
    const cost = isPillar ? PP_COSTS.policyPillarShift : PP_COSTS.policySliderShift;
    if (politicalPower < cost) {
      showToast(`تحتاج إلى ${cost} نقطة سياسية لتعديل هذه السياسة (المتوفر: ${Math.floor(politicalPower)})`);
      return;
    }
    sendCommand(
      { type: 'setPolicy', country: countryIndex, ...patch },
      `تم تحديث السياسة الاقتصادية (-${cost} نقطة سياسية)`,
    );
  };

  const setDraftSlider = (field: SliderPolicyField, value: number) => {
    sliderDraftRef.current = { ...sliderDraftRef.current, [field]: value };
    setSliderDraft((prev) => ({ ...prev, [field]: value }));
  };

  const clearDraftSlider = (field: SliderPolicyField) => {
    if (sliderDraftRef.current[field] === undefined) return;
    const next = { ...sliderDraftRef.current };
    delete next[field];
    sliderDraftRef.current = next;
    setSliderDraft((prev) => {
      if (prev[field] === undefined) return prev;
      const copy = { ...prev };
      delete copy[field];
      return copy;
    });
  };

  const commitSlider = (field: SliderPolicyField, committedValue: number) => {
    const draftVal = sliderDraftRef.current[field];
    if (draftVal === undefined) return;
    clearDraftSlider(field);
    if (Math.abs(draftVal - committedValue) < 1e-4) return;
    updatePolicy({ [field]: draftVal });
  };

  const bindSliderHandlers = (field: SliderPolicyField, committedValue: number) => ({
    onPointerDown: () => {
      const onEnd = () => {
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onEnd);
        commitSlider(field, committedValue);
      };
      window.addEventListener('pointerup', onEnd, { once: true });
      window.addEventListener('pointercancel', onEnd, { once: true });
    },
    onPointerUp: () => commitSlider(field, committedValue),
    onPointerCancel: () => commitSlider(field, committedValue),
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape' && sliderDraftRef.current[field] !== undefined) {
        e.stopPropagation();
        clearDraftSlider(field);
      }
    },
    onKeyUp: (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (SLIDER_COMMIT_KEYS.has(e.key)) {
        commitSlider(field, committedValue);
      }
    },
    onBlur: () => commitSlider(field, committedValue),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!isPlayer) return;
      setDraftSlider(field, Number(e.target.value));
    },
  });

  const buildPillarHover = (
    kind: 'edu' | 'sec' | 'welfare',
    current: BudgetPillarLevel,
    lvl: BudgetPillarLevel,
  ): HoverTooltipInfo => {
    const costTable: Record<'edu' | 'sec' | 'welfare', Record<BudgetPillarLevel, number>> = {
      edu: { 0: -0.6, 1: 0, 2: 0.8 },
      sec: { 0: -0.55, 1: 0, 2: 0.75 },
      welfare: { 0: -0.7, 1: 0, 2: 0.95 },
    };
    const deltaPct = -(costTable[kind][lvl] - costTable[kind][current]);
    const monthlyTreasuryDeltaB = Math.round(deltaPct * monthlyScale * 100) / 100;
    if (kind === 'edu') {
      return {
        title: 'التعليم والأبحاث',
        subtitle: `المستوى: ${PILLAR_LEVEL_LABELS_AR[lvl]}`,
        monthlyTreasuryDeltaB,
        ppCost: PP_COSTS.policyPillarShift,
        pros:
          lvl === 2
            ? ['تسريع القرارات وأبحاث الصناعة +20%', 'دفع النمو الهيكلي +0.55% سنوياً']
            : lvl === 0
              ? ['وفر مباشر للخزينة الشهرية وتقليص العجز']
              : ['توازن مالي بدون ضغط إضافي على الخزينة'],
        cons:
          lvl === 2
            ? ['زيادة الإنفاق الحكومي +0.8% من الناتج']
            : lvl === 0
              ? ['تباطؤ البحث والقرارات -15%', 'تراجع النمو طويل الأجل -0.35%']
              : ['لا يمنح مكافأة تسريع بحثية إضافية'],
      };
    }
    if (kind === 'sec') {
      return {
        title: 'الأمن والرقابة ومكافحة الفساد',
        subtitle: `المستوى: ${PILLAR_LEVEL_LABELS_AR[lvl]}`,
        monthlyTreasuryDeltaB,
        ppCost: PP_COSTS.policyPillarShift,
        pros:
          lvl === 2
            ? ['خفض الفساد الإداري -0.75 شهرياً', 'تعزيز الاستقرار الداخلي +2.0']
            : lvl === 0
              ? ['توفير مالي شهري فوري للخزينة']
              : ['انضباط إداري متوازن مع تراجع طفيف للفساد'],
        cons:
          lvl === 2
            ? ['كلفة مالية +0.75% من الناتج', 'احتكاك نخبوي مؤقت (-1.8 استقرار عند ارتفاع الفساد)']
            : lvl === 0
              ? ['ارتفاع الفساد +0.45 شهرياً وتسرّب ضريبي أعلى', 'تراجع الاستقرار -1.5']
              : ['خفض بطيء للفساد الإداري (-0.05 شهرياً)'],
      };
    }
    return {
      title: 'الرعاية الاجتماعية',
      subtitle: `المستوى: ${PILLAR_LEVEL_LABELS_AR[lvl]}`,
      monthlyTreasuryDeltaB,
      ppCost: PP_COSTS.policyPillarShift,
      pros:
        lvl === 2
          ? ['رفع الاستقرار +3.5 وتدفق شهري +0.4', 'تخفيف ألم التضخم بنسبة 35%']
          : lvl === 0
            ? ['توفير كبير للخزينة الشهرية (-0.7% من الناتج)']
            : ['حماية اجتماعية مستقرة بدون أعباء إضافية'],
      cons:
        lvl === 2
          ? ['أعلى بند إنفاق داخلي (+0.95% من الناتج)']
          : lvl === 0
            ? ['هبوط الاستقرار -2.5 وتراجع شهري -0.35', 'مضاعفة أثر التضخم على الشارع +20%']
            : ['لا يوفّر درعاً إضافياً ضد موجات التضخم'],
    };
  };

  const buildTriadHover = (
    kind: 'tax' | 'mil' | 'infra',
    lvl: BudgetPillarLevel,
  ): HoverTooltipInfo => {
    if (kind === 'tax') {
      const target = TAX_TRIAD_VALUES[lvl];
      const netRevDeltaPct = (target - tax) * cycleMod.taxYieldMul * (1 - skimRate);
      return {
        title: 'الضرائب والتعريفات',
        subtitle: `المستوى: ${PILLAR_LEVEL_LABELS_AR[lvl]} (${target}%)`,
        monthlyTreasuryDeltaB: Math.round(netRevDeltaPct * monthlyScale * 100) / 100,
        ppCost: PP_COSTS.policySliderShift,
        pros:
          lvl === 0
            ? ['تحفيز قوي لنمو الناتج المحلي والاستثمار', 'تخفيف الضغط الشعبي وتعزيز الاستقرار']
            : lvl === 2
              ? ['قفزة فورية في إيرادات الخزينة الشهرية', 'تسريع خفض الدين العام والعجز']
              : ['إيرادات متوازنة دون خنق النشاط الاقتصادي'],
        cons:
          lvl === 0
            ? ['تراجع حاد في إيرادات الخزينة الشهرية', 'توسّع العجز المالي عند ارتفاع الإنفاق']
            : lvl === 2
              ? ['تباطؤ النمو الاقتصادي بشكل ملحوظ', 'ضغط مستمر على الاستقرار فوق 26%']
              : ['عائد ضريبي أقل من التعبئة المالية القصوى'],
      };
    }
    if (kind === 'mil') {
      const target = MIL_TRIAD_VALUES[lvl];
      const deltaPct = -(target - mil);
      return {
        title: 'الإنفاق الدفاعي',
        subtitle: `المستوى: ${PILLAR_LEVEL_LABELS_AR[lvl]} (${target}%)`,
        monthlyTreasuryDeltaB: Math.round(deltaPct * monthlyScale * 100) / 100,
        ppCost: PP_COSTS.policySliderShift,
        pros:
          lvl === 2
            ? ['تسريع إنتاج القوات الست والذخائر والاعتراضية', 'ردع إقليمي مرتفع واستعداد للحروب']
            : lvl === 0
              ? ['توفير مالي ضخم للخزينة والتنمية المدنية']
              : ['صيانة مستقرة للقوات المسلحة دون استنزاف مالي'],
        cons:
          lvl === 2
            ? ['استنزاف شهري مرتفع للخزينة والعجز', 'زيادة أعباء الصيانة العسكرية']
            : lvl === 0
              ? ['بطء تعويض القوات والذخائر', 'تراجع الجاهزية والردع أمام المنافسين']
              : ['توسع عسكري تدريجي فقط'],
      };
    }
    const target = INFRA_TRIAD_VALUES[lvl];
    const deltaPct = -(target - infra) * infraMul;
    return {
      title: 'إنفاق البنية التحتية',
      subtitle: `المستوى: ${PILLAR_LEVEL_LABELS_AR[lvl]} (${target}%)`,
      monthlyTreasuryDeltaB: Math.round(deltaPct * monthlyScale * 100) / 100,
      ppCost: PP_COSTS.policySliderShift,
      pros:
        lvl === 2
          ? ['دفع قوي للنمو (+2.1% سنوياً) والاستقرار الداخلي', 'رفع الطاقة الإنتاجية على المدى الطويل']
          : lvl === 0
            ? ['تخفيف فوري للإنفاق الاستثماري والتضخم']
            : ['نمو مستقر دون تسخين مفرط للأسعار'],
      cons:
        lvl === 2
          ? ['كلفة شهرية مرتفعة تتضاعف مع الفساد', 'إفراط فوق 3% يرفع ضغط التضخم']
          : lvl === 0
            ? ['تباطؤ النمو وتراجع مكاسب الاستقرار']
            : ['معدل توسّع متوسط للبنية التحتية'],
    };
  };

  const renderPillarRow = (
    kind: 'edu' | 'sec' | 'welfare',
    title: string,
    icon: React.ReactNode,
    current: BudgetPillarLevel,
    hint: string,
    onSelect: (lvl: BudgetPillarLevel) => void,
  ) => (
    <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-slate-200">
          {icon}
          <span>{title}</span>
        </span>
        <div className="flex overflow-hidden rounded-md border border-slate-700/80 bg-slate-950/80">
          {PILLAR_LEVELS.map((lvl) => {
            const active = current === lvl;
            return (
              <button
                key={lvl}
                type="button"
                disabled={!isPlayer}
                onMouseEnter={() => setHoverInfo(buildPillarHover(kind, current, lvl))}
                onMouseLeave={() => setHoverInfo(null)}
                onClick={() => onSelect(lvl)}
                className={`border-l border-slate-800 px-2 py-0.5 text-[10px] font-bold transition last:border-l-0 disabled:cursor-default ${
                  active
                    ? lvl === 2
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : lvl === 0
                        ? 'bg-amber-500/25 text-amber-200'
                        : 'bg-sky-500/25 text-sky-200'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                }`}
              >
                {PILLAR_LEVEL_LABELS_AR[lvl]}
              </button>
            );
          })}
        </div>
      </div>
      <p className="mt-1 text-[10px] leading-snug text-slate-400">{hint}</p>
    </div>
  );

  const totalCivFactories = detail?.buildings.civilianFactory ?? 0;
  const activeImports = resourceTrades.filter((t) => t.active && t.importerIndex === countryIndex);
  const allocatedCivFactories = activeImports.reduce((sum, t) => sum + t.civFactoriesAllocated, 0);
  const availableCivFactories = Math.max(1, totalCivFactories - allocatedCivFactories);
  const powerEff = detail?.powerEfficiency ?? 1;
  const supplyEff = detail?.supplyThroughput ?? 1;
  const isCoastal = detail?.isCoastal ?? true;
  const underSanctions = detail?.underSanctions ?? false;
  const buildSpeedMul = (() => {
    const lv = detail?.companies.constructionLogistics ?? 1;
    return lv === 3 ? 1.38 : lv === 2 ? 1.18 : 1.0;
  })();
  const dailyBuildPts = Math.max(1, availableCivFactories * 10 * powerEff * buildSpeedMul);

  const isTradeBlockedWith = (exporterIdx: number) => {
    if (exporterIdx < 0 || exporterIdx === countryIndex) return true;
    if (underSanctions) return true;
    if (detail?.sanctionsImposedOn.includes(exporterIdx)) return true;
    if (detail?.sanctionedBy.includes(exporterIdx)) return true;
    if (
      wars.some(
        (w) =>
          (w.attacker === countryIndex && w.defender === exporterIdx) ||
          (w.defender === countryIndex && w.attacker === exporterIdx),
      )
    ) {
      return true;
    }
    return false;
  };

  const computeCompanyUpgradeCost = (sector: CompanySectorId, nextLevel: 2 | 3) => {
    const def = COMPANY_SECTOR_DEFS[sector];
    const raw = gdp * def.gdpTreasuryFactorByNextLevel[nextLevel];
    const treasuryCostB =
      Math.round(
        Math.min(def.maxTreasuryByNextLevel[nextLevel], Math.max(def.minTreasuryByNextLevel[nextLevel], raw)) * 100,
      ) / 100;
    const ppCost = def.ppCostByNextLevel[nextLevel];
    return { treasuryCostB, ppCost };
  };

  const subTabs: Array<{ id: EconSubTab; label: string; icon: React.ReactNode }> = [
    { id: 'policies', label: 'السياسات', icon: <Landmark size={11} /> },
    { id: 'resources', label: 'الموارد والتجارة', icon: <Package size={11} /> },
    { id: 'construction', label: 'البناء والمنشآت', icon: <Hammer size={11} /> },
    { id: 'companies', label: 'الشركات', icon: <Factory size={11} /> },
  ];

  return (
    <div className="space-y-3">
      {/* Compact Internal Sub-Tabs (No TopBar overflow) */}
      <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-800 bg-slate-950/80 p-1">
        {subTabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id);
                setHoverInfo(null);
              }}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[9.5px] font-bold transition ${
                active
                  ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
              }`}
            >
              {t.icon}
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Budget & Treasury Summary (always visible) */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <Coins size={11} className="text-emerald-400" />
            <span>الخزينة السائلة (الصافي الشهري)</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="text-sm font-bold text-slate-100">${treasury.toFixed(1)}B</span>
            <span className={`text-[11px] font-bold ${monthlyNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              ({monthlyNet >= 0 ? '+' : ''}
              {monthlyNet.toFixed(2)}B/ش)
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">الميزانية ({formatPct(budget, true)}) · الدفاع</div>
          <div className="mt-0.5 text-sm font-bold text-sky-300">{milBudgetB.toFixed(1)} مليار $</div>
        </div>
      </div>

      {subTab === 'policies' && (
        <>
          {/* Global Economic Cycle Compact Strip */}
          <div className={`rounded-lg border px-2.5 py-2 text-[11px] ${cycleBadgeTone}`}>
            <div className="flex items-center justify-between font-bold">
              <span className="flex items-center gap-1.5">
                <Activity size={13} />
                <span>الدورة العالمية: {cycleMod.labelAr}</span>
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-2 text-[10px] opacity-90">
              <span>النمو: {cycleMod.growthDelta >= 0 ? `+${cycleMod.growthDelta}%` : `${cycleMod.growthDelta}%`}</span>
              <span>·</span>
              <span>الضرائب: {Math.round(cycleMod.taxYieldMul * 100)}%</span>
              <span>·</span>
              <span>التضخم: {cycleMod.inflationDelta >= 0 ? `+${cycleMod.inflationDelta}%` : `${cycleMod.inflationDelta}%`}</span>
            </div>
          </div>

      {/* Administrative Corruption Index (Merged Domestic Finance) */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-bold text-slate-200">
            <AlertOctagon size={13} className={corruptionTone} />
            <span>مؤشر الفساد الإداري</span>
          </span>
          <strong className={corruptionTone}>{Math.round(corruption)} / 100</strong>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full rounded-full transition-all ${corruptionBar}`}
            style={{ width: `${Math.min(100, Math.max(0, corruption))}%` }}
          />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-400">
          <span>تسرب ضريبي: <strong className="text-rose-300">-{skimPct}%</strong></span>
          <span>كلفة البنية: <strong className="text-amber-300">+{infraSurchargePct}%</strong></span>
          <span>كلفة الصناعة: <strong className="text-amber-300">+{indSurchargePct}%</strong></span>
        </div>
      </div>

      {/* 3-Pillar Budget (Merged Concise Controls) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
          <span>الميزانية الثلاثية المختصرة</span>
          {!isPlayer && <span className="text-[10px] font-normal text-slate-500">للعرض فقط</span>}
        </div>

        {renderPillarRow(
          'edu',
          'التعليم والأبحاث',
          <BookOpen size={12} className="text-sky-400" />,
          eduBudget,
          'يسرّع القرارات وأبحاث الصناعة الدفاعية (+20%) ويعزز النمو طويل الأجل.',
          (lvl) => updatePolicy({ eduBudget: lvl }),
        )}

        {renderPillarRow(
          'sec',
          'الأمن والرقابة ومكافحة الفساد',
          <ShieldCheck size={12} className="text-emerald-400" />,
          secBudget,
          'يخفض الفساد الإداري شهرياً ويعزز النظام (مع احتكاك نخبوي مؤقت عند التصعيد).',
          (lvl) => updatePolicy({ secBudget: lvl }),
        )}

        {renderPillarRow(
          'welfare',
          'الرعاية الاجتماعية',
          <HeartHandshake size={12} className="text-amber-400" />,
          welfareBudget,
          'يرفع الاستقرار الشهري ويخفف ألم التضخم بنسبة 35% مقابل كلفة مالية أعلى.',
          (lvl) => updatePolicy({ welfareBudget: lvl }),
        )}
      </div>

      {/* 4 Interactive Fiscal Policy Levers */}
      <div className="space-y-2 border-t border-slate-800 pt-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Landmark size={14} className="text-sky-400" />
            السياسات المالية والإنفاق
          </span>
        </div>

        {/* 1. Tax & Tariffs Level */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Percent size={13} className="text-amber-400" />
              الضرائب والتعريفات
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex overflow-hidden rounded-md border border-slate-700/80 bg-slate-950/80">
                {PILLAR_LEVELS.map((lvl) => {
                  const active = levelFromValue(displayTax, 17, 28) === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!isPlayer}
                      onMouseEnter={() => setHoverInfo(buildTriadHover('tax', lvl))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        clearDraftSlider('taxLevel');
                        updatePolicy({ taxLevel: TAX_TRIAD_VALUES[lvl] });
                      }}
                      className={`border-l border-slate-800 px-1.5 py-0.5 text-[10px] font-bold transition last:border-l-0 disabled:cursor-default ${
                        active ? 'bg-amber-500/25 text-amber-200' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {PILLAR_LEVEL_LABELS_AR[lvl]}
                    </button>
                  );
                })}
              </div>
              <strong className="w-9 text-left text-amber-300">{displayTax.toFixed(1)}%</strong>
            </div>
          </div>
          <input
            type="range"
            min={10}
            max={38}
            step={0.5}
            disabled={!isPlayer}
            value={Number(displayTax.toFixed(1))}
            {...bindSliderHandlers('taxLevel', tax)}
            className="mt-1.5 w-full accent-amber-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يحسّن فائض الميزانية ويخفض الدين، لكنه يبطئ النمو ويضغط على الاستقرار فوق 26%.
          </p>
        </div>

        {/* 2. Defense Spending */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Shield size={13} className="text-rose-400" />
              الإنفاق الدفاعي
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex overflow-hidden rounded-md border border-slate-700/80 bg-slate-950/80">
                {PILLAR_LEVELS.map((lvl) => {
                  const active = levelFromValue(displayMil, 2.5, 7.0) === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!isPlayer}
                      onMouseEnter={() => setHoverInfo(buildTriadHover('mil', lvl))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        clearDraftSlider('milSpendPct');
                        updatePolicy({ milSpendPct: MIL_TRIAD_VALUES[lvl] });
                      }}
                      className={`border-l border-slate-800 px-1.5 py-0.5 text-[10px] font-bold transition last:border-l-0 disabled:cursor-default ${
                        active ? 'bg-rose-500/25 text-rose-200' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {PILLAR_LEVEL_LABELS_AR[lvl]}
                    </button>
                  );
                })}
              </div>
              <strong className="w-9 text-left text-rose-300">{displayMil.toFixed(1)}%</strong>
            </div>
          </div>
          <input
            type="range"
            min={0.5}
            max={15}
            step={0.5}
            disabled={!isPlayer}
            value={Number(displayMil.toFixed(1))}
            {...bindSliderHandlers('milSpendPct', mil)}
            className="mt-1.5 w-full accent-rose-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يرفع إنتاج القوات الست والذخائر الصاروخية والاعتراضية على حساب العجز المالي.
          </p>
        </div>

        {/* 3. Infrastructure Investment */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Building2 size={13} className="text-emerald-400" />
              الاستثمار في البنية التحتية
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex overflow-hidden rounded-md border border-slate-700/80 bg-slate-950/80">
                {PILLAR_LEVELS.map((lvl) => {
                  const active = levelFromValue(displayInfra, 1.5, 4.0) === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      disabled={!isPlayer}
                      onMouseEnter={() => setHoverInfo(buildTriadHover('infra', lvl))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        clearDraftSlider('infraInvestment');
                        updatePolicy({ infraInvestment: INFRA_TRIAD_VALUES[lvl] });
                      }}
                      className={`border-l border-slate-800 px-1.5 py-0.5 text-[10px] font-bold transition last:border-l-0 disabled:cursor-default ${
                        active ? 'bg-emerald-500/25 text-emerald-200' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                      }`}
                    >
                      {PILLAR_LEVEL_LABELS_AR[lvl]}
                    </button>
                  );
                })}
              </div>
              <strong className="w-9 text-left text-emerald-300">{displayInfra.toFixed(1)}%</strong>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={6}
            step={0.5}
            disabled={!isPlayer}
            value={Number(displayInfra.toFixed(1))}
            {...bindSliderHandlers('infraInvestment', infra)}
            className="mt-1.5 w-full accent-emerald-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يعزز النمو والاستقرار الداخلي، لكن الإفراط فوق 3% يرفع التضخم والعجز.
          </p>
        </div>

        {/* 4. Debt Repayment */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Wallet size={13} className="text-indigo-400" />
              برنامج سداد الدين العام
            </span>
            <strong className="text-indigo-300">{displayRepay.toFixed(1)}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={5}
            step={0.5}
            disabled={!isPlayer}
            value={Number(displayRepay.toFixed(1))}
            {...bindSliderHandlers('debtRepayment', repay)}
            className="mt-1.5 w-full accent-indigo-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يسرّع خفض الدين السيادي ويكبح التضخم مع تباطؤ طفيف في النمو قصير الأجل.
          </p>
        </div>
      </div>

      {/* Global Resource Prices Ticker */}
      <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
        <div className="mb-1.5 text-[11px] font-bold text-slate-300">الأسعار العالمية للموارد (2000+)</div>
        <div className="grid grid-cols-2 gap-1.5 text-[10px]">
          {RESOURCES.map((r, ri) => (
            <div
              key={r.id}
              className="flex items-center justify-between rounded border border-slate-800/80 bg-slate-950/60 px-2 py-1"
            >
              <span className="text-slate-400">{r.nameAr}</span>
              <strong className="text-slate-100">
                {(marketPrices[ri] ?? r.basePrice).toFixed(1)} {r.unitAr}
              </strong>
            </div>
          ))}
        </div>
      </div>
        </>
      )}

      {/* SUB-TAB 2: STRATEGIC RESOURCES & TRADE */}
      {subTab === 'resources' && (
        <div className="space-y-2.5">
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-slate-200">
              <span className="flex items-center gap-1.5">
                <Flame size={13} className="text-amber-400" />
                <span>الموارد الاستراتيجية الـ 5 (خط أساس 2000)</span>
              </span>
              <span className="text-[10px] text-slate-400">
                مصانع مدنية متاحة: <strong className="text-emerald-300">{availableCivFactories}</strong>/{totalCivFactories}
              </span>
            </div>
            {underSanctions && (
              <div className="mb-2 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[10px] text-rose-200">
                تحذير: تخضع الدولة لعقوبات/حظر يعطّل عقود الاستيراد الجديدة.
              </div>
            )}
            <div className="space-y-1.5">
              {(detail?.strategicResources ?? []).map((sr) => {
                const meta = STRATEGIC_RESOURCE_META[sr.resource];
                const netTone = sr.net < 0 ? 'text-rose-400' : sr.net > 0 ? 'text-emerald-300' : 'text-slate-300';
                const stockPct = Math.min(100, Math.round((sr.stockpile / Math.max(1, sr.stockpileCap)) * 100));
                return (
                  <div
                    key={sr.resource}
                    onMouseEnter={() =>
                      setHoverInfo({
                        title: meta.nameAr,
                        subtitle: `خط أساس 2000: ${sr.baseProd.toFixed(1)} · السعر المرجعي $${meta.unitPriceB.toFixed(2)}B/وحدة`,
                        costLabel: `مخزون ${sr.stockpile.toFixed(0)}/${sr.stockpileCap}`,
                        pros: [
                          `إنتاج محلي فعلي: ${sr.prod.toFixed(1)} وحدة`,
                          `واردات نشطة: +${sr.imported.toFixed(1)} وحدة`,
                          'المخزون يمتص العجز المؤقت ويحمي المصانع العسكرية',
                        ],
                        cons: [
                          `استهلاك محلي: -${sr.cons.toFixed(1)} وحدة`,
                          sr.deficit > 0
                            ? `عجز حالي (${sr.deficit.toFixed(1)}) يبطئ الإنتاج الحربي`
                            : `صادرات نشطة: -${sr.exported.toFixed(1)} وحدة`,
                        ],
                      })
                    }
                    onMouseLeave={() => setHoverInfo(null)}
                    className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-2 text-[10px] transition hover:border-sky-500/40"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className={RESOURCE_COLORS[sr.resource]}>{meta.nameAr}</span>
                      <span className={netTone}>
                        الصافي: {sr.net > 0 ? '+' : ''}
                        {sr.net.toFixed(1)}
                      </span>
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-1 text-[9.5px] text-slate-400">
                      <span>إنتاج: <strong className="text-emerald-300">{sr.prod.toFixed(1)}</strong></span>
                      <span>استهلاك: <strong className="text-rose-300">{sr.cons.toFixed(1)}</strong></span>
                      <span>مخزون: <strong className="text-slate-200">{sr.stockpile.toFixed(0)}/{sr.stockpileCap}</strong></span>
                    </div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${sr.net < 0 ? 'bg-rose-400' : 'bg-emerald-400'}`}
                        style={{ width: `${stockPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Import Buttons from Surplus Nations */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-1.5 text-[11px] font-bold text-slate-200">استيراد سريع من دول الفائض (8 وحدات/شهر)</div>
            <div className="grid grid-cols-1 gap-1.5">
              {CORE_EXPORTERS.filter((e) => COUNTRY_INDEX_BY_ID[e.id] !== countryIndex)
                .slice(0, 8)
                .map((exp) => {
                  const expIdx = COUNTRY_INDEX_BY_ID[exp.id] ?? -1;
                  const blocked = isTradeBlockedWith(expIdx);
                  const meta = STRATEGIC_RESOURCE_META[exp.resource];
                  const monthlyCost = Math.round(8 * meta.unitPriceB * 100) / 100;
                  const disabled = !isPlayer || blocked || availableCivFactories < 1 || treasury < monthlyCost;
                  return (
                    <button
                      key={`${exp.id}-${exp.resource}`}
                      type="button"
                      disabled={disabled}
                      onMouseEnter={() =>
                        setHoverInfo({
                          title: `استيراد ${meta.nameAr} من ${countryNameAr(expIdx)}`,
                          subtitle: 'عقد شهري ثابت (8 وحدات)',
                          costLabel: `$${monthlyCost.toFixed(2)}B/ش · 1 مصنع مدني`,
                          monthlyTreasuryDeltaB: -monthlyCost,
                          pros: [`يرفع صافي ${meta.nameAr} بمقدار +8 وحدات`, 'يقلل عقوبات العجز على المصانع العسكرية'],
                          cons: [
                            blocked ? 'محظور بسبب العقوبات أو الحظر الأممي أو الحرب' : 'يخصص مصنعاً مدنياً واحداً من سرعة البناء',
                            `يخصم $${monthlyCost.toFixed(2)}B شهرياً من الخزينة`,
                          ],
                        })
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        if (disabled) return;
                        sendCommand(
                          {
                            type: 'createResourceTrade',
                            country: countryIndex,
                            exporter: expIdx,
                            resource: exp.resource,
                            amount: 8,
                          },
                          `طلب استيراد 8 ${meta.nameAr} من ${countryNameAr(expIdx)}`,
                        );
                      }}
                      className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1.5 text-[10px] transition hover:border-sky-400/50 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <span className="font-bold text-slate-200">
                        {countryNameAr(expIdx)} · <span className={RESOURCE_COLORS[exp.resource]}>{meta.nameAr}</span>
                      </span>
                      <span className={blocked ? 'text-rose-400' : 'text-emerald-300'}>
                        {blocked ? 'محظور' : `$${monthlyCost.toFixed(2)}B/ش`}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Active Trade Contracts */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-1.5 text-[11px] font-bold text-slate-200">
              عقود الاستيراد النشطة ({activeImports.length})
            </div>
            {activeImports.length === 0 ? (
              <div className="text-[10px] text-slate-500">لا توجد عقود استيراد نشطة حالياً.</div>
            ) : (
              <div className="space-y-1">
                {activeImports.map((tr) => (
                  <div
                    key={tr.id}
                    className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px]"
                  >
                    <span className="text-slate-200">
                      {STRATEGIC_RESOURCE_META[tr.resource].nameAr} +{tr.amount} ({countryNameAr(tr.exporterIndex)})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-amber-300">-${tr.monthlyCostBillions.toFixed(2)}B/ش</span>
                      {isPlayer && (
                        <button
                          type="button"
                          onClick={() =>
                            sendCommand({ type: 'cancelResourceTrade', country: countryIndex, contractId: tr.id })
                          }
                          className="text-rose-400 hover:text-rose-300"
                          title="إلغاء العقد"
                        >
                          <Trash2 size={11} />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: CONSTRUCTION & BUILDINGS */}
      {subTab === 'construction' && (
        <div className="space-y-2.5">
          {/* Compact Industrial Stats */}
          <div className="grid grid-cols-3 gap-1.5 text-center text-[10px]">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
              <div className="text-slate-400">المصانع المدنية</div>
              <div className="font-bold text-emerald-300">
                {availableCivFactories} / {totalCivFactories}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
              <div className="text-slate-400">خانات البناء</div>
              <div className="font-bold text-sky-300">
                {detail?.buildingSlotsUsed ?? 0} / {detail?.buildingSlotsMax ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
              <div className="flex items-center justify-center gap-0.5 text-slate-400">
                <Zap size={9} className="text-amber-400" />
                <span>الطاقة</span>
              </div>
              <div className="font-bold text-amber-300">{Math.round(powerEff * 100)}%</div>
            </div>
          </div>

          {/* Active Construction Queue */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-200">
              <span>طابور البناء النشط ({detail?.buildQueue.length ?? 0}/8)</span>
              <span className="text-[10px] font-normal text-slate-400">
                إمداد الحدود: {Math.round(supplyEff * 100)}%
              </span>
            </div>
            {!detail?.buildQueue.length ? (
              <div className="text-[10px] text-slate-500">لا توجد مشاريع قيد الإنشاء حالياً.</div>
            ) : (
              <div className="space-y-1.5">
                {detail.buildQueue.map((item) => {
                  const def = BUILDING_DEFS[item.type];
                  const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.cost)) * 100));
                  const remDays = Math.max(1, Math.ceil((item.cost - item.progress) / dailyBuildPts));
                  return (
                    <div
                      key={item.id}
                      className="rounded border border-slate-800 bg-slate-950/75 p-2 text-[10px]"
                    >
                      <div className="flex items-center gap-2">
                        <UnitSprite
                          src={BUILDING_IMAGE_MAP[item.type]}
                          alt={def.nameAr}
                          className="h-8 w-10 shrink-0 rounded border border-slate-700/80 bg-slate-900 object-cover"
                          fallback={
                            <div className="flex h-8 w-10 shrink-0 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-400">
                              <Building2 size={14} />
                            </div>
                          }
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="truncate font-bold text-slate-200">{def.nameAr}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-sky-300">{pct}% (~{remDays} يوم)</span>
                              {isPlayer && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    sendCommand({ type: 'cancelBuilding', country: countryIndex, itemId: item.id })
                                  }
                                  className="text-rose-400 hover:text-rose-300"
                                  title="إلغاء المشروع (استرداد 70%)"
                                >
                                  <Trash2 size={11} />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                            <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Categorized Build Buttons */}
          {BUILDING_CATEGORIES.map((cat) => (
            <div key={cat.id} className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
              <div className="mb-1.5 text-[11px] font-bold text-slate-200">{cat.titleAr}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {cat.items.map((bType) => {
                  const def = BUILDING_DEFS[bType];
                  const count = detail?.buildings[bType] ?? 0;
                  const coastalBlocked = def.coastalOnly && !isCoastal;
                  const slotBlocked =
                    def.usesSlot && (detail?.buildingSlotsUsed ?? 0) >= (detail?.buildingSlotsMax ?? 0);
                  const queueFull = (detail?.buildQueue.length ?? 0) >= 8;
                  const noMoney = treasury < def.treasuryCostB;
                  const maxReached = count >= def.maxCount;
                  const disabled = !isPlayer || coastalBlocked || slotBlocked || queueFull || noMoney || maxReached;
                  const estDays = Math.max(1, Math.ceil(def.buildCost / dailyBuildPts));

                  return (
                    <button
                      key={bType}
                      type="button"
                      disabled={disabled}
                      onMouseEnter={() =>
                        setHoverInfo({
                          title: def.nameAr,
                          subtitle: `الحالي: ${count} / ${def.maxCount}${def.usesSlot ? ' · يشغل خانة' : ' · بدون خانة'}`,
                          costLabel: `$${def.treasuryCostB.toFixed(1)}B (${def.buildCost} نقطة)`,
                          buildTimeLabel: `~${estDays} يوم`,
                          pros: [def.descAr, 'يدعم البناء المتواصل عبر المصانع المدنية المتاحة'],
                          cons: [
                            def.powerDemand > 0 ? `استهلاك كهرباء: ${def.powerDemand.toFixed(1)} وحدة` : 'عرضة لهجمات تعطيل الشبكات السيبرانية',
                            coastalBlocked
                              ? 'يتطلب منفذاً ساحلياً (الدولة حبيسة)'
                              : slotBlocked
                                ? 'لا توجد خانات بناء شاغرة حالياً'
                                : `يُخصم $${def.treasuryCostB.toFixed(1)}B فور الإدراج`,
                          ],
                        })
                      }
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => {
                        if (disabled) return;
                        sendCommand(
                          { type: 'queueBuilding', country: countryIndex, buildingType: bType },
                          `تمت إضافة ${def.nameAr} إلى طابور البناء`,
                        );
                      }}
                      className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-950/75 px-1.5 py-1.5 text-right text-[10px] transition hover:border-emerald-400/50 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <UnitSprite
                        src={BUILDING_IMAGE_MAP[bType]}
                        alt={def.nameAr}
                        className="h-9 w-9 shrink-0 rounded border border-slate-700/80 bg-slate-900 object-cover"
                        fallback={
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-400">
                            <Building2 size={14} />
                          </div>
                        }
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex w-full items-center justify-between gap-1 font-bold text-slate-200">
                          <span className="truncate">{def.nameAr}</span>
                          <span className="text-sky-300">{count}</span>
                        </div>
                        <div className="mt-0.5 flex w-full items-center justify-between text-[9px] text-slate-400">
                          <span>${def.treasuryCostB.toFixed(1)}B</span>
                          <span>~{estDays}ي</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SUB-TAB 4: SPECIALIZED ECONOMIC COMPANIES */}
      {subTab === 'companies' && (
        <div className="space-y-2">
          {COMPANY_SECTORS.map((sector) => {
            const def = COMPANY_SECTOR_DEFS[sector];
            const lvl = detail?.companies[sector] ?? 1;
            const isMax = lvl >= 3;
            const nextLvl = isMax ? null : ((lvl + 1) as 2 | 3);
            const cost = nextLvl ? computeCompanyUpgradeCost(sector, nextLvl) : null;
            const canAfford =
              cost !== null && treasury >= cost.treasuryCostB && politicalPower >= cost.ppCost;
            const disabled = !isPlayer || isMax || !canAfford;

            const activeBonusText =
              sector === 'energyMining'
                ? lvl === 3
                  ? '+32% استخراج موارد'
                  : lvl === 2
                    ? '+15% استخراج موارد'
                    : 'أساسي (+0%)'
                : sector === 'constructionLogistics'
                  ? lvl === 3
                    ? '+38% بناء · +25% إمداد'
                    : lvl === 2
                      ? '+18% بناء · +12% إمداد'
                      : 'أساسي (+0%)'
                  : sector === 'defenseIndustrial'
                    ? lvl === 3
                      ? '+16% جودة · -20% تجنيد'
                      : lvl === 2
                        ? '+8% جودة · -10% تجنيد'
                        : 'أساسي (+0%)'
                    : lvl === 3
                      ? '+25% بحث · +45% صمود سيبراني'
                      : lvl === 2
                        ? '+12% بحث · +22% صمود سيبراني'
                        : 'أساسي (+0%)';

            return (
              <div
                key={sector}
                onMouseEnter={() =>
                  setHoverInfo({
                    title: def.nameAr,
                    subtitle: `المستوى الحالي: Lv ${lvl} / 3`,
                    costLabel: cost ? `$${cost.treasuryCostB.toFixed(1)}B` : 'أعلى مستوى',
                    ppCost: cost?.ppCost,
                    pros: [def.descAr, `المكافأة النشطة حالياً: ${activeBonusText}`],
                    cons: cost
                      ? [
                          `خصم $${cost.treasuryCostB.toFixed(1)}B من الخزينة السائلة`,
                          `يستهلك ${cost.ppCost} نقطة سياسية (PP)`,
                        ]
                      : ['بلغت الشركة الحد الأقصى للترقية (Lv 3)'],
                  })
                }
                onMouseLeave={() => setHoverInfo(null)}
                className="rounded-lg border border-slate-800 bg-slate-900/80 p-2.5 transition hover:border-sky-400/45"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-100">
                      <TrendingUp size={12} className="text-emerald-400" />
                      <span>{def.nameAr}</span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400">{def.descAr}</div>
                  </div>
                  <span className="shrink-0 rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-200">
                    Lv {lvl}/3
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                  <span className="text-[10px] font-bold text-emerald-300">{activeBonusText}</span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (disabled || !nextLvl) return;
                      sendCommand(
                        { type: 'upgradeCompany', country: countryIndex, sector },
                        `ترقية ${def.nameAr} إلى Lv ${nextLvl}`,
                      );
                    }}
                    className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isMax
                      ? 'الحد الأقصى'
                      : `ترقية Lv ${nextLvl} · $${cost!.treasuryCostB.toFixed(1)}B · ${cost!.ppCost}PP`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Instant Fixed Bottom-Right Hover Info Card (Arabic RTL, no click required) */}
      {hoverInfo && (
        <div
          dir="rtl"
          className="pointer-events-none fixed right-4 bottom-4 z-50 w-80 rounded-xl border border-sky-400/50 bg-[#0b1120]/96 p-3.5 text-right shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <div className="text-xs font-extrabold text-slate-100">{hoverInfo.title}</div>
              <div className="text-[10px] font-bold text-sky-300">{hoverInfo.subtitle}</div>
            </div>
            {hoverInfo.ppCost !== undefined && (
              <span className="flex shrink-0 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                <Crown size={10} />
                {hoverInfo.ppCost} ن.س
              </span>
            )}
          </div>

          {(hoverInfo.costLabel || hoverInfo.buildTimeLabel) && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">الكلفة / المدة</span>
              <strong className="text-amber-300">
                {[hoverInfo.costLabel, hoverInfo.buildTimeLabel].filter(Boolean).join(' · ')}
              </strong>
            </div>
          )}

          {hoverInfo.monthlyTreasuryDeltaB !== undefined && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">التأثير الشهري المتوقع على الخزينة</span>
              <strong
                className={
                  hoverInfo.monthlyTreasuryDeltaB > 0
                    ? 'text-emerald-300'
                    : hoverInfo.monthlyTreasuryDeltaB < 0
                      ? 'text-rose-300'
                      : 'text-slate-200'
                }
              >
                {hoverInfo.monthlyTreasuryDeltaB > 0 ? '+' : hoverInfo.monthlyTreasuryDeltaB < 0 ? '-' : ''}$
                {Math.abs(hoverInfo.monthlyTreasuryDeltaB).toFixed(2)} مليار/ش
              </strong>
            </div>
          )}

          <div className="mt-2 space-y-1">
            <div className="text-[10px] font-extrabold text-emerald-400">الميزات</div>
            {hoverInfo.pros.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-300">
                <span>•</span>
                <span>{item}</span>
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-1">
            <div className="text-[10px] font-extrabold text-rose-400">الكلفة / السلبيات</div>
            {hoverInfo.cons.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-300">
                <span>•</span>
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
