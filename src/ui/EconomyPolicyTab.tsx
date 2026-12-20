import {
  Activity,
  AlertOctagon,
  BookOpen,
  Building2,
  HeartHandshake,
  Landmark,
  Percent,
  Shield,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { RESOURCES } from '../data';
import { formatPct } from '../i18n/ar';
import {
  corruptionIndustryCostMul,
  corruptionInfraCostMul,
  corruptionTaxSkimRate,
  getEconomicCycleModifiers,
  PILLAR_LEVEL_LABELS_AR,
  type BudgetPillarLevel,
} from '../sim-core';
import { useSimStore } from './store';

interface EconomyPolicyTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

const PILLAR_LEVELS: BudgetPillarLevel[] = [0, 1, 2];

export function EconomyPolicyTab({ countryIndex, isPlayer }: EconomyPolicyTabProps) {
  const fields = useSimStore((s) => s.fields);
  const marketPrices = useSimStore((s) => s.marketPrices);
  const economicCycle = useSimStore((s) => s.economicCycle);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);

  void dataVersion;
  const tax = fields.taxLevel[countryIndex];
  const mil = fields.milSpendPct[countryIndex];
  const infra = fields.infraInvestment[countryIndex];
  const repay = fields.debtRepayment[countryIndex];
  const budget = fields.budgetBalance[countryIndex];
  const gdp = fields.gdpBillions[countryIndex];
  const corruption = fields.corruption[countryIndex];
  const eduBudget = Math.round(fields.eduBudget[countryIndex]) as BudgetPillarLevel;
  const secBudget = Math.round(fields.secBudget[countryIndex]) as BudgetPillarLevel;
  const welfareBudget = Math.round(fields.welfareBudget[countryIndex]) as BudgetPillarLevel;

  const milBudgetB = (gdp * mil) / 100;
  const skimPct = Math.round(corruptionTaxSkimRate(corruption) * 100);
  const infraSurchargePct = Math.round((corruptionInfraCostMul(corruption) - 1) * 100);
  const indSurchargePct = Math.round((corruptionIndustryCostMul(corruption) - 1) * 100);
  const cycleMod = getEconomicCycleModifiers(economicCycle);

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
    sendCommand({ type: 'setPolicy', country: countryIndex, ...patch });
    showToast('تم تحديث السياسة الاقتصادية والميزانية');
  };

  const renderPillarRow = (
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

  return (
    <div className="space-y-3">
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

      {/* Budget Summary */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">الميزانية العامة (% من الناتج)</div>
          <div className={`mt-0.5 text-sm font-bold ${budget >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatPct(budget, true)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="text-[10px] text-slate-400">ميزانية الدفاع السنوية</div>
          <div className="mt-0.5 text-sm font-bold text-sky-300">{milBudgetB.toFixed(1)} مليار $</div>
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
          'التعليم والأبحاث',
          <BookOpen size={12} className="text-sky-400" />,
          eduBudget,
          'يسرّع القرارات وأبحاث الصناعة الدفاعية (+20%) ويعزز النمو طويل الأجل.',
          (lvl) => updatePolicy({ eduBudget: lvl }),
        )}

        {renderPillarRow(
          'الأمن والرقابة ومكافحة الفساد',
          <ShieldCheck size={12} className="text-emerald-400" />,
          secBudget,
          'يخفض الفساد الإداري شهرياً ويعزز النظام (مع احتكاك نخبوي مؤقت عند التصعيد).',
          (lvl) => updatePolicy({ secBudget: lvl }),
        )}

        {renderPillarRow(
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

        {/* 1. Tax Level */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Percent size={13} className="text-amber-400" />
              مستوى الضرائب والإيرادات
            </span>
            <strong className="text-amber-300">{tax.toFixed(1)}%</strong>
          </div>
          <input
            type="range"
            min={10}
            max={38}
            step={0.5}
            disabled={!isPlayer}
            value={Number(tax.toFixed(1))}
            onChange={(e) => updatePolicy({ taxLevel: Number(e.target.value) })}
            className="mt-1.5 w-full accent-amber-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يحسّن فائض الميزانية ويخفض الدين، لكنه يبطئ النمو ويضغط على الاستقرار فوق 26%.
          </p>
        </div>

        {/* 2. Defense Spending */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Shield size={13} className="text-rose-400" />
              الإنفاق الدفاعي
            </span>
            <strong className="text-rose-300">{mil.toFixed(1)}%</strong>
          </div>
          <input
            type="range"
            min={0.5}
            max={15}
            step={0.5}
            disabled={!isPlayer}
            value={Number(mil.toFixed(1))}
            onChange={(e) => updatePolicy({ milSpendPct: Number(e.target.value) })}
            className="mt-1.5 w-full accent-rose-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يرفع إنتاج القوات الست والذخائر الصاروخية والاعتراضية على حساب العجز المالي.
          </p>
        </div>

        {/* 3. Infrastructure Investment */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-slate-200">
              <Building2 size={13} className="text-emerald-400" />
              الاستثمار في البنية التحتية
            </span>
            <strong className="text-emerald-300">{infra.toFixed(1)}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={6}
            step={0.5}
            disabled={!isPlayer}
            value={Number(infra.toFixed(1))}
            onChange={(e) => updatePolicy({ infraInvestment: Number(e.target.value) })}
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
            <strong className="text-indigo-300">{repay.toFixed(1)}%</strong>
          </div>
          <input
            type="range"
            min={0}
            max={5}
            step={0.5}
            disabled={!isPlayer}
            value={Number(repay.toFixed(1))}
            onChange={(e) => updatePolicy({ debtRepayment: Number(e.target.value) })}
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
    </div>
  );
}
