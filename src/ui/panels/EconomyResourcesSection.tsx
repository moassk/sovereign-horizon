import { Flame, Trash2 } from 'lucide-react';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { countryNameAr, moneyAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import {
  CORE_RESOURCE_BASELINES_2000,
  STRATEGIC_RESOURCE_META,
  type CountryDetailView,
  type ResourceTradeContract,
  type StrategicResourceId,
} from '../../sim-core';
import type { HoverTooltipInfo } from '../ConstructionModal';
import { useSimStore } from '../store';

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

interface EconomyResourcesSectionProps {
  countryIndex: number;
  isPlayer: boolean;
  detail: CountryDetailView | null;
  treasury: number;
  underSanctions: boolean;
  availableCivFactories: number;
  totalCivFactories: number;
  activeImports: ResourceTradeContract[];
  marketPrice: (r: StrategicResourceId) => number;
  isTradeBlockedWith: (otherIdx: number) => boolean;
  setHoverInfo: (info: HoverTooltipInfo | null) => void;
}

/** Strategic resources production/consumption, quick imports, and active import contracts. */
export function EconomyResourcesSection({
  countryIndex,
  isPlayer,
  detail,
  treasury,
  underSanctions,
  availableCivFactories,
  totalCivFactories,
  activeImports,
  marketPrice,
  isTradeBlockedWith,
  setHoverInfo,
}: EconomyResourcesSectionProps) {
  const sendCommand = useSimStore((s) => s.sendCommand);

  return (
    <div className="space-y-2.5">
      <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
        <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-slate-200">
          <span className="flex items-center gap-1.5">
            <Flame size={13} className="text-amber-400" />
            <span>الموارد الاستراتيجية الـ 5 (إنتاج واستهلاك شهري)</span>
          </span>
          <span className="text-[11px] text-slate-400">
            مصانع مدنية متاحة: <strong className="text-emerald-300">{availableCivFactories}</strong>/{totalCivFactories}
          </span>
        </div>
        {underSanctions && (
          <div className="mb-2 rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-200">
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
                    subtitle: `إنتاج عام 2000: ${sr.baseProd.toFixed(1)} · سعر السوق الآن ${moneyAr(marketPrice(sr.resource), 2)} للوحدة شهريًا`,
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
                className="rounded-lg border border-slate-800/90 bg-slate-950/70 p-2 text-[11px] transition hover:border-sky-500/40"
              >
                <div className="flex items-center justify-between font-bold">
                  <span className={RESOURCE_COLORS[sr.resource]}>{meta.nameAr}</span>
                  <span className={netTone}>
                    <Bidi>
                      الصافي: {sr.net > 0 ? '+' : ''}
                      {sr.net.toFixed(1)}
                    </Bidi>
                  </span>
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1 text-[11px] text-slate-400">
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
        <div className="mb-1.5 text-[11px] font-bold text-slate-200">استيراد سريع من دول الفائض (8 وحدات شهريًا)</div>
        <div className="grid grid-cols-1 gap-1.5">
          {CORE_EXPORTERS.filter((e) => COUNTRY_INDEX_BY_ID[e.id] !== countryIndex)
            .slice(0, 8)
            .map((exp) => {
              const expIdx = COUNTRY_INDEX_BY_ID[exp.id] ?? -1;
              const blocked = isTradeBlockedWith(expIdx);
              const meta = STRATEGIC_RESOURCE_META[exp.resource];
              const monthlyCost = Math.round(8 * marketPrice(exp.resource) * 100) / 100;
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
                      costLabel: `${moneyAr(monthlyCost, 2)} شهريًا · 1 مصنع مدني`,
                      monthlyTreasuryDeltaB: -monthlyCost,
                      pros: [`يرفع صافي ${meta.nameAr} بمقدار +8 وحدات`, 'يقلل عقوبات العجز على المصانع العسكرية'],
                      cons: [
                        blocked ? 'محظور بسبب العقوبات أو الحظر الأممي أو الحرب' : 'يخصص مصنعاً مدنياً واحداً من سرعة البناء',
                        `يخصم ${moneyAr(monthlyCost, 2)} شهرياً من الخزينة`,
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
                  className="flex items-center justify-between rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1.5 text-[11px] transition hover:border-sky-400/50 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span className="font-bold text-slate-200">
                    {countryNameAr(expIdx)} · <span className={RESOURCE_COLORS[exp.resource]}>{meta.nameAr}</span>
                  </span>
                  <span className={blocked ? 'text-rose-400' : 'text-emerald-300'}>
                    {blocked ? 'محظور' : `${moneyAr(monthlyCost, 2)} شهريًا`}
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
          <div className="text-[11px] text-slate-500">لا توجد عقود استيراد نشطة حالياً.</div>
        ) : (
          <div className="space-y-1">
            {activeImports.map((tr) => (
              <div
                key={tr.id}
                className="flex items-center justify-between rounded border border-slate-800 bg-slate-950/70 px-2 py-1 text-[11px]"
              >
                <span className="text-slate-200">
                  <Bidi>
                    {STRATEGIC_RESOURCE_META[tr.resource].nameAr} +{tr.amount} ({countryNameAr(tr.exporterIndex)})
                  </Bidi>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-amber-300">
                    <Bidi>{moneyAr(-tr.monthlyCostBillions, 2)} شهريًا</Bidi>
                  </span>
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
  );
}
