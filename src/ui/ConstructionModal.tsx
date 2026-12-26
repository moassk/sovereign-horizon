import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Crown, TrendingUp } from 'lucide-react';
import { CONSTRUCTION_UI_AR, COMPANY_UI_AR, moneyAr, ppAr } from '../i18n/ar';
import {
  COMPANY_SECTORS,
  COMPANY_SECTOR_DEFS,
  type CompanySectorId,
  type CountryDetailView,
} from '../sim-core';
import { WideModal } from './components/WideModal';
import { BuildSection } from './BuildSection';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

export interface HoverTooltipInfo {
  title: string;
  subtitle: string;
  costLabel?: string;
  buildTimeLabel?: string;
  monthlyTreasuryDeltaB?: number;
  ppCost?: number;
  pros: string[];
  cons: string[];
}

/** Fixed card with the costs, benefits and drawbacks of the hovered control. */
export function EconomyHoverCard({ info }: { info: HoverTooltipInfo | null }) {
  if (!info) return null;
  return (
        <div
          dir="rtl"
          className="pointer-events-none fixed right-4 bottom-4 z-50 w-80 rounded-xl border border-sky-400/50 bg-[#0b1120]/96 p-3.5 text-right shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
            <div>
              <div className="text-xs font-extrabold text-slate-100">{info.title}</div>
              <div className="text-[11px] font-bold text-sky-300"><Bidi>{info.subtitle}</Bidi></div>
            </div>
            {info.ppCost !== undefined && (
              <span className="flex shrink-0 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-200">
                <Crown size={10} />
                {ppAr(info.ppCost)}
              </span>
            )}
          </div>

          {(info.costLabel || info.buildTimeLabel) && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">الكلفة / المدة</span>
              <strong className="text-amber-300"><Bidi>
                {[info.costLabel, info.buildTimeLabel].filter(Boolean).join(' · ')}
              </Bidi></strong>
            </div>
          )}

          {info.monthlyTreasuryDeltaB !== undefined && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">التأثير الشهري المتوقع على الخزينة</span>
              <strong
                className={
                  info.monthlyTreasuryDeltaB > 0
                    ? 'text-emerald-300'
                    : info.monthlyTreasuryDeltaB < 0
                      ? 'text-rose-300'
                      : 'text-slate-200'
                }
              ><Bidi>
                {info.monthlyTreasuryDeltaB > 0 ? '+' : ''}
                {moneyAr(info.monthlyTreasuryDeltaB, 2)} شهريًا
              </Bidi></strong>
            </div>
          )}

          <div className="mt-2 space-y-1">
            <div className="text-[11px] font-extrabold text-emerald-400">الميزات</div>
            {info.pros.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-300">
                <span>•</span>
                <span><Bidi>{item}</Bidi></span>
              </div>
            ))}
          </div>

          <div className="mt-2 space-y-1">
            <div className="text-[11px] font-extrabold text-rose-400">الكلفة / السلبيات</div>
            {info.cons.map((item, idx) => (
              <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-300">
                <span>•</span>
                <span><Bidi>{item}</Bidi></span>
              </div>
            ))}
          </div>
        </div>
      
  );
}

interface PanelProps {
  countryIndex: number;
  isPlayer: boolean;
  /** Which part to show; the modal shows both. */
  section: 'construction' | 'companies';
  wide?: boolean;
}

/** Construction queue, build buttons and company upgrades; used by the side tab and the modal. */
export function ConstructionPanel({ countryIndex, isPlayer, section, wide = false }: PanelProps) {
  const fields = useSimStore((s) => s.fields);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const resourceTrades = useSimStore((s) => s.resourceTrades);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const [hoverInfo, setHoverInfo] = useState<HoverTooltipInfo | null>(null);

  void dataVersion;
  const detail: CountryDetailView | null =
    [isPlayer ? playerDetail : selectedDetail, selectedDetail, playerDetail].find(
      (d) => d?.countryIndex === countryIndex,
    ) ?? null;
  const treasury = fields.treasury[countryIndex];
  const gdp = fields.gdpBillions[countryIndex];
  const politicalPower = fields.politicalPower[countryIndex];
  const totalCivFactories = detail?.buildings.civilianFactory ?? 0;
  const allocatedCivFactories = resourceTrades
    .filter((t) => t.active && t.importerIndex === countryIndex)
    .reduce((sum, t) => sum + t.civFactoriesAllocated, 0);
  const availableCivFactories = Math.max(1, totalCivFactories - allocatedCivFactories);
  const powerEff = detail?.powerEfficiency ?? 1;
  const buildSpeedMul = (() => {
    const lv = detail?.companies.constructionLogistics ?? 1;
    return lv === 3 ? 1.38 : lv === 2 ? 1.18 : 1.0;
  })();
  const pointsPerFactory = 10 * powerEff * buildSpeedMul;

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

  return (
    <>
      {section === 'construction' && (
        <BuildSection
          countryIndex={countryIndex}
          isPlayer={isPlayer}
          detail={detail}
          factories={availableCivFactories}
          pointsPerFactory={pointsPerFactory}
          wide={wide}
        />
      )}

      {section === 'companies' && (
        <div className={wide ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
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
                    subtitle: COMPANY_UI_AR.currentLevel(lvl),
                    costLabel: cost ? `${moneyAr(cost.treasuryCostB, 1)}` : 'أعلى مستوى',
                    ppCost: cost?.ppCost,
                    pros: [def.descAr, `المكافأة النشطة حالياً: ${activeBonusText}`],
                    cons: cost
                      ? [
                          `خصم ${moneyAr(cost.treasuryCostB, 1)} من الخزينة السائلة`,
                          COMPANY_UI_AR.ppCost(cost.ppCost),
                        ]
                      : [COMPANY_UI_AR.maxed],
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
                    <div className="mt-0.5 text-[11px] text-slate-400"><Bidi>{def.descAr}</Bidi></div>
                  </div>
                  <span className="shrink-0 rounded border border-sky-400/40 bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-extrabold text-sky-200">
                    {COMPANY_UI_AR.level(lvl)}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                  <span className="text-[11px] font-bold text-emerald-300"><Bidi>{activeBonusText}</Bidi></span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      if (disabled || !nextLvl) return;
                      sendCommand(
                        { type: 'upgradeCompany', country: countryIndex, sector },
                        COMPANY_UI_AR.upgradedToast(def.nameAr, nextLvl),
                      );
                    }}
                    className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {isMax
                      ? 'الحد الأقصى'
                      : <Bidi>{COMPANY_UI_AR.upgradeButton(nextLvl!, cost!.treasuryCostB.toFixed(1), cost!.ppCost)}</Bidi>}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EconomyHoverCard info={hoverInfo} />
    </>
  );
}

interface ConstructionModalProps {
  open: boolean;
  onClose: () => void;
  countryIndex: number;
  isPlayer: boolean;
}

/** Construction and companies side by side in a wide window. */
export function ConstructionModal({ open, onClose, countryIndex, isPlayer }: ConstructionModalProps) {
  if (!open) return null;
  // Portal: the side panel's blur would otherwise trap a fixed-position window inside it.
  return createPortal(
    <WideModal open title={CONSTRUCTION_UI_AR.title} onClose={onClose}>
      <div className="space-y-5">
        <ConstructionPanel countryIndex={countryIndex} isPlayer={isPlayer} section="construction" wide />
        <section>
          <h3 className="mb-2 text-sm font-extrabold text-slate-100">{CONSTRUCTION_UI_AR.companies}</h3>
          <ConstructionPanel countryIndex={countryIndex} isPlayer={isPlayer} section="companies" wide />
        </section>
      </div>
    </WideModal>,
    document.body,
  );
}
