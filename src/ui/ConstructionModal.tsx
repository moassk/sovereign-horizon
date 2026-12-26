import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Crown, Trash2, TrendingUp, Zap } from 'lucide-react';
import { CONSTRUCTION_UI_AR, COMPANY_UI_AR, moneyAr, ppAr, daysAr } from '../i18n/ar';
import {
  BUILDING_DEFS,
  COMPANY_SECTORS,
  COMPANY_SECTOR_DEFS,
  type BuildingType,
  type CompanySectorId,
  type CountryDetailView,
} from '../sim-core';
import { UnitSprite } from '../map/unitSprites';
import { WideModal } from './components/WideModal';
import { queueDays } from './buildDays';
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

const BUILDING_IMAGE_MAP: Record<BuildingType, string> = {
  civilianFactory: '/assets/buildings/civilian_factory.webp',
  militaryFactory: '/assets/buildings/military_factory.webp',
  navalDockyard: '/assets/buildings/dockyard.webp',
  refinery: '/assets/buildings/oil_refinery.webp',
  extractionSite: '/assets/buildings/extraction_site.webp',
  railwayLevel: '/assets/buildings/railway_hub.webp',
  supplyHub: '/assets/buildings/supply_hub.webp',
  powerPlant: '/assets/buildings/power_station.webp',
  fuelMunitionsSilo: '/assets/buildings/fuel_silo.webp',
  airbase: '/assets/buildings/airbase.webp',
  navalBase: '/assets/buildings/naval_base.webp',
  landFort: '/assets/buildings/fortification.webp',
  coastalFort: '/assets/buildings/coastal_fort.webp',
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
  const supplyEff = detail?.supplyThroughput ?? 1;
  const isCoastal = detail?.isCoastal ?? true;
  const buildSpeedMul = (() => {
    const lv = detail?.companies.constructionLogistics ?? 1;
    return lv === 3 ? 1.38 : lv === 2 ? 1.18 : 1.0;
  })();
  const pointsPerFactory = 10 * powerEff * buildSpeedMul;
  const queue = detail?.buildQueue ?? [];
  const daysLeft = queueDays(queue, availableCivFactories, pointsPerFactory);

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
        <div className="space-y-2.5">
          {/* Compact Industrial Stats */}
          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
              <div className="text-slate-400">المصانع المدنية</div>
              <div className="font-bold text-emerald-300">
                {availableCivFactories} من {totalCivFactories}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
              <div className="text-slate-400">خانات البناء</div>
              <div className="font-bold text-sky-300">
                {detail?.buildingSlotsUsed ?? 0} من {detail?.buildingSlotsMax ?? 0}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
              <div className="flex items-center justify-center gap-0.5 text-slate-400">
                <Zap size={9} className="text-amber-400" />
                <span>الطاقة</span>
              </div>
              <div className="font-bold text-amber-300"><Bidi>{Math.round(powerEff * 100)}%</Bidi></div>
            </div>
          </div>

          {/* Active Construction Queue */}
          <div className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-slate-200">
              <span>طابور البناء النشط ({detail?.buildQueue.length ?? 0}/8)</span>
              <span className="text-[11px] font-normal text-slate-400"><Bidi>
                إمداد الحدود: {Math.round(supplyEff * 100)}%
              </Bidi></span>
            </div>
            {!detail?.buildQueue.length ? (
              <div className="text-[11px] text-slate-500">لا توجد مشاريع قيد الإنشاء حالياً.</div>
            ) : (
              <div className="space-y-1.5">
                {detail.buildQueue.map((item, queueIndex) => {
                  const def = BUILDING_DEFS[item.type];
                  const pct = Math.min(100, Math.round((item.progress / Math.max(1, item.cost)) * 100));
                  const remDays = daysLeft[queueIndex];
                  return (
                    <div
                      key={item.id}
                      className="rounded border border-slate-800 bg-slate-950/75 p-2 text-[11px]"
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
                              <span className="text-sky-300"><Bidi>{pct}% ({remDays === null ? 'ينتظر مصنعًا فارغًا' : `~${daysAr(remDays)}`})</Bidi></span>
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
          <div className={wide ? 'grid grid-cols-3 items-start gap-2.5' : 'space-y-2.5'}>
          {BUILDING_CATEGORIES.map((cat) => (
            <div key={cat.id} className="rounded-lg border border-slate-800 bg-slate-900/75 p-2.5">
              <div className="mb-1.5 text-[11px] font-bold text-slate-200">{cat.titleAr}</div>
              <div className={`grid gap-1.5 ${wide ? 'grid-cols-1' : 'grid-cols-2'}`}>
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
                  const estDays = queueDays([...queue, { cost: def.buildCost, progress: 0 }], availableCivFactories, pointsPerFactory).at(-1) ?? null;

                  return (
                    <button
                      key={bType}
                      type="button"
                      disabled={disabled}
                      onMouseEnter={() =>
                        setHoverInfo({
                          title: def.nameAr,
                          subtitle: `الحالي: ${count} / ${def.maxCount}${def.usesSlot ? ' · يشغل خانة' : ' · بدون خانة'}`,
                          costLabel: `${moneyAr(def.treasuryCostB, 1)} (${def.buildCost} نقطة)`,
                          buildTimeLabel: estDays === null ? 'ينتظر مصنعًا فارغًا' : `~${daysAr(estDays)}`,
                          pros: [def.descAr, 'يدعم البناء المتواصل عبر المصانع المدنية المتاحة'],
                          cons: [
                            def.powerDemand > 0 ? `استهلاك كهرباء: ${def.powerDemand.toFixed(1)} وحدة` : 'عرضة لهجمات تعطيل الشبكات السيبرانية',
                            coastalBlocked
                              ? 'يتطلب منفذاً ساحلياً (الدولة حبيسة)'
                              : slotBlocked
                                ? 'لا توجد خانات بناء شاغرة حالياً'
                                : `يُخصم ${moneyAr(def.treasuryCostB, 1)} فور الإدراج`,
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
                      className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-950/75 px-1.5 py-1.5 text-right text-[11px] transition hover:border-emerald-400/50 hover:bg-slate-900 disabled:cursor-not-allowed disabled:opacity-45"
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
                        <div className="mt-0.5 flex w-full items-center justify-between text-[11px] text-slate-400">
                          <span>{moneyAr(def.treasuryCostB, 1)}</span>
                          <span>{estDays === null ? 'ينتظر' : `~${daysAr(estDays)}`}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          </div>
        </div>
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
