import { Building2, Landmark, Percent, Shield, Wallet } from 'lucide-react';
import { RESOURCES } from '../data';
import { formatPct } from '../i18n/ar';
import { useSimStore } from './store';

interface EconomyPolicyTabProps {
  countryIndex: number;
  isPlayer: boolean;
}

export function EconomyPolicyTab({ countryIndex, isPlayer }: EconomyPolicyTabProps) {
  const fields = useSimStore((s) => s.fields);
  const marketPrices = useSimStore((s) => s.marketPrices);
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
  const milBudgetB = (gdp * mil) / 100;

  const updatePolicy = (patch: {
    taxLevel?: number;
    milSpendPct?: number;
    infraInvestment?: number;
    debtRepayment?: number;
  }) => {
    if (!isPlayer) return;
    sendCommand({ type: 'setPolicy', country: countryIndex, ...patch });
    showToast('تم تحديث السياسة الاقتصادية');
  };

  return (
    <div className="space-y-3">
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

      {/* 4 Interactive Policy Levers */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs font-bold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Landmark size={14} className="text-sky-400" />
            السياسات المالية والاقتصادية
          </span>
          {!isPlayer && <span className="text-[10px] font-normal text-slate-500">للعرض فقط</span>}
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
            className="mt-2 w-full accent-amber-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            رفع الضرائب يحسّن فائض الميزانية ويخفض الدين، لكنه يبطئ النمو وقد يضغط على الاستقرار فوق 26%.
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
            className="mt-2 w-full accent-rose-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يرفع وتيرة إنتاج القوات الست والذخائر الصاروخية والاعتراضية، على حساب العجز المالي.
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
            className="mt-2 w-full accent-emerald-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يعزز نمو الناتج المحلي والاستقرار الداخلي، لكن الإفراط فوق 3% يرفع التضخم والعجز.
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
            className="mt-2 w-full accent-indigo-400 disabled:opacity-50"
          />
          <p className="mt-1 text-[10px] text-slate-400">
            يسرّع خفض الدين السيادي ويكبح التضخم، مع تباطؤ طفيف في النمو قصير الأجل.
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
