import { useEffect, useState } from 'react';
import { Crown, Star, UserPlus, X } from 'lucide-react';
import { PLAIN_LABEL_AR, STAFF_AR, moneyAr, ppAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import {
  GENERAL_TRAIT_DEFS,
  GENERAL_TRAITS,
  MAX_ACTIVE_MERCENARY_CONTRACTS,
  MAX_DIVISIONS_PER_GENERAL,
  MAX_GENERALS_PER_NATION,
  MERCENARY_CONTRACT_TYPES,
  MERCENARY_POOL,
  RECRUIT_GENERAL_PP_COST,
  computeDivisionStats,
  computeMercenaryMonthlyUpkeepB,
  type CountryDetailView,
  type DivisionUnit,
  type GeneralTraitId,
  type MercenaryContract,
  type MercenaryContractType,
  type MilitaryOfficer,
} from '../../sim-core';
import { getGeneralPortraitSrc } from '../../map/unitSprites';
import { officerName } from '../commanderCard';
import { LeaderPortrait } from '../components/LeaderPortrait';
import type { HoverTooltipInfo } from '../DivisionDesignerModal';
import { useSimStore } from '../store';

const DISCOVERED_GENERAL_FILES = Object.keys(
  import.meta.glob('/public/assets/generals/*.webp', { eager: false }),
);

function buildTraitTooltip(traitId: GeneralTraitId): HoverTooltipInfo {
  const def = GENERAL_TRAIT_DEFS[traitId];
  const pros: string[] = [];
  if (def.attackBonus > 0) pros.push(`هجوم عام +${Math.round(def.attackBonus * 100)}%`);
  if (def.hardAttackBonus > 0) pros.push(`هجوم مدرع/صلب +${Math.round(def.hardAttackBonus * 100)}%`);
  if (def.defenseBonus > 0) pros.push(`دفاع +${Math.round(def.defenseBonus * 100)}%`);
  if (def.supplyReduction > 0) pros.push(`خفض استهلاك الإمداد -${Math.round(def.supplyReduction * 100)}%`);
  if (def.fortAttackBonus > 0) pros.push(`هجوم التحصينات +${Math.round(def.fortAttackBonus * 100)}%`);
  if (def.speedBonus > 0) pros.push(`سرعة الحركة +${Math.round(def.speedBonus * 100)}%`);
  return {
    title: def.nameAr,
    subtitle: 'سمة قيادية للضباط',
    costLabel: 'نقطة سمة واحدة (تُفتح كل مستويين)',
    pros,
    cons: ['لا يمكن استبدال السمة بعد اختيارها للضابط'],
  };
}

export function GeneralPortrait({
  generalId,
  nameAr,
  traits = [],
  countryId,
  isFieldMarshal = false,
  size = 'md',
}: {
  generalId: number;
  nameAr: string;
  traits?: readonly string[];
  countryId?: string;
  isFieldMarshal?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const portraitMode = useSimStore((s) => s.portraitMode);
  const [imgFailed, setImgFailed] = useState(false);

  const src = getGeneralPortraitSrc(isFieldMarshal, generalId, traits, countryId);
  const publicPath = `/public${src}`;
  const hasAsset = DISCOVERED_GENERAL_FILES.includes(publicPath);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeClass = size === 'lg' ? 'h-14 w-14' : size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  const showImg = portraitMode !== 'svg_only' && hasAsset && !imgFailed;

  if (showImg) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden rounded-lg border ${
          isFieldMarshal ? 'border-amber-400/70' : 'border-slate-700/80'
        } bg-slate-900 shadow-inner ${sizeClass}`}
      >
        <img
          src={src}
          alt={nameAr}
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
        />
      </div>
    );
  }

  return (
    <LeaderPortrait
      portraitId={`gen_${generalId}`}
      nameAr={nameAr}
      fallbackStyle="military_uniform"
      size={size === 'lg' ? 'lg' : size === 'sm' ? 'sm' : 'md'}
      className={isFieldMarshal ? 'border-amber-400/70' : ''}
    />
  );
}

interface GeneralsSectionProps {
  countryIndex: number;
  countryId: string;
  isPlayer: boolean;
  pp: number;
  armyXp: number;
  fieldMarshal: MilitaryOfficer | null;
  generals: MilitaryOfficer[];
  divisions: DivisionUnit[];
  unassignedDivisions: DivisionUnit[];
  compact?: boolean;
  setHoverInfo: (info: HoverTooltipInfo | null) => void;
}

export function GeneralsSection({
  countryIndex,
  countryId,
  isPlayer,
  pp,
  armyXp,
  fieldMarshal,
  generals,
  divisions,
  unassignedDivisions,
  compact,
  setHoverInfo,
}: GeneralsSectionProps) {
  const sendCommand = useSimStore((s) => s.sendCommand);

  const renderOfficerTraits = (officer: MilitaryOfficer) => (
    <div className="mt-2 space-y-1.5">
      {officer.traits.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {officer.traits.map((tid) => (
            <span
              key={tid}
              onMouseEnter={() => setHoverInfo(buildTraitTooltip(tid))}
              onMouseLeave={() => setHoverInfo(null)}
              className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-200"
            >
              {GENERAL_TRAIT_DEFS[tid].nameAr}
            </span>
          ))}
        </div>
      )}
      {isPlayer && officer.availableTraitPoints > 0 && (
        <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/25 p-1.5">
          <div className="mb-1 text-[11px] font-bold text-emerald-300">
            نقاط سمات متاحة: {officer.availableTraitPoints} (اختر سمة)
          </div>
          <div className="flex flex-wrap gap-1">
            {GENERAL_TRAITS.filter((tid) => !officer.traits.includes(tid)).map((tid) => (
              <button
                key={tid}
                type="button"
                onMouseEnter={() => setHoverInfo(buildTraitTooltip(tid))}
                onMouseLeave={() => setHoverInfo(null)}
                onClick={() => {
                  sendCommand(
                    {
                      type: 'selectOfficerTrait',
                      country: countryIndex,
                      officerId: officer.id,
                      trait: tid,
                    },
                    `تم منح ${officerName(officer.nameAr)} سمة «${GENERAL_TRAIT_DEFS[tid].nameAr}»`,
                  );
                }}
                className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                <Bidi>+ {GENERAL_TRAIT_DEFS[tid].nameAr}</Bidi>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      {/* Army XP Banner */}
      <div className="flex items-center justify-between rounded-lg border border-gold/40 bg-panel/85 px-3 py-2 text-xs">
        <span className="font-bold text-slate-200">خبرة الجيش المتراكمة</span>
        <strong className="font-mono text-sm font-bold text-amber-300">
          <Bidi>{Math.floor(armyXp)} خبرة</Bidi>
        </strong>
      </div>

      {/* Supreme Commander / Field Marshal Card */}
      {fieldMarshal && (
        <section className="rounded-xl border border-amber-400/55 bg-gradient-to-br from-amber-950/40 via-slate-900/90 to-slate-950 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
              <Crown size={14} className="text-amber-400" />
              <span>القائد العام (المشير)</span>
            </span>
            <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px] font-bold text-amber-200">
              <Bidi>ينقل 50% من مكافآته</Bidi>
            </span>
          </div>

          <div className="flex items-start gap-2.5">
            <GeneralPortrait
              generalId={fieldMarshal.id}
              nameAr={officerName(fieldMarshal.nameAr)}
              traits={fieldMarshal.traits}
              countryId={countryId}
              isFieldMarshal
              size="lg"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-slate-100">{officerName(fieldMarshal.nameAr)}</span>
                <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-amber-200">
                  م{fieldMarshal.level}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                <span>خبرة</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-amber-400"
                    style={{
                      width: `${Math.min(100, (fieldMarshal.xp / Math.max(1, fieldMarshal.xpToNext)) * 100)}%`,
                    }}
                  />
                </div>
                <span className="font-mono">
                  {Math.floor(fieldMarshal.xp)}/{fieldMarshal.xpToNext}
                </span>
              </div>

              <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[11px]">
                <div className="rounded bg-slate-950/70 py-1">
                  <div className="text-slate-400">هجوم</div>
                  <div className="font-mono font-bold text-rose-300">{fieldMarshal.attack}</div>
                </div>
                <div className="rounded bg-slate-950/70 py-1">
                  <div className="text-slate-400">دفاع</div>
                  <div className="font-mono font-bold text-emerald-300">{fieldMarshal.defense}</div>
                </div>
                <div className="rounded bg-slate-950/70 py-1">
                  <div className="text-slate-400">تخطيط</div>
                  <div className="font-mono font-bold text-sky-300">{fieldMarshal.planning}</div>
                </div>
                <div className="rounded bg-slate-950/70 py-1">
                  <div className="text-slate-400">إمداد</div>
                  <div className="font-mono font-bold text-amber-300">{fieldMarshal.logistics}</div>
                </div>
              </div>
            </div>
          </div>

          {renderOfficerTraits(fieldMarshal)}
        </section>
      )}

      {/* Generals Header + Recruit Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Star size={14} className="text-sky-400" />
          <span>
            الجنرالات الميدانيون ({generals.length}/{MAX_GENERALS_PER_NATION})
          </span>
        </div>
        {isPlayer && (
          <button
            type="button"
            disabled={generals.length >= MAX_GENERALS_PER_NATION || pp < RECRUIT_GENERAL_PP_COST}
            onClick={() => {
              sendCommand(
                { type: 'recruitGeneral', country: countryIndex },
                'تم تجنيد جنرال ميداني جديد',
              );
            }}
            className="flex items-center gap-1 rounded-md border border-sky-500/45 bg-sky-500/15 px-2 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <UserPlus size={12} />
            <span>جنرال جديد ({ppAr(RECRUIT_GENERAL_PP_COST)})</span>
          </button>
        )}
      </div>

      {/* Generals Grid */}
      <div className={compact ? 'space-y-2' : 'grid gap-2 lg:grid-cols-2'}>
        {generals.map((gen) => {
          const assignedDivs = divisions.filter((d) => gen.assignedDivisionIds.includes(d.id));
          const xpPct = Math.min(100, (gen.xp / Math.max(1, gen.xpToNext)) * 100);
          const isFull = assignedDivs.length >= MAX_DIVISIONS_PER_GENERAL;

          return (
            <div key={gen.id} className="rounded-xl border border-slate-800 bg-slate-900/85 p-2.5">
              <div className="flex items-start gap-2.5">
                <GeneralPortrait
                  generalId={gen.id}
                  nameAr={officerName(gen.nameAr)}
                  traits={gen.traits}
                  countryId={countryId}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-slate-100">{officerName(gen.nameAr)}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[11px] font-bold text-sky-200">
                        {PLAIN_LABEL_AR.level(gen.level)}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                          isFull ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {assignedDivs.length}/{MAX_DIVISIONS_PER_GENERAL} فرق
                      </span>
                    </div>
                  </div>

                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${xpPct}%` }} />
                    </div>
                    <span className="font-mono">
                      {Math.floor(gen.xp)}/{gen.xpToNext}
                    </span>
                  </div>

                  <div className="mt-1.5 grid grid-cols-4 gap-1 text-center text-[11px]">
                    <div className="rounded bg-slate-950/75 py-0.5">
                      <span className="text-slate-400">{STAFF_AR.attack} </span>
                      <strong className="font-mono text-rose-300">{gen.attack}</strong>
                    </div>
                    <div className="rounded bg-slate-950/75 py-0.5">
                      <span className="text-slate-400">{STAFF_AR.defense} </span>
                      <strong className="font-mono text-emerald-300">{gen.defense}</strong>
                    </div>
                    <div className="rounded bg-slate-950/75 py-0.5">
                      <span className="text-slate-400">{STAFF_AR.planning} </span>
                      <strong className="font-mono text-sky-300">{gen.planning}</strong>
                    </div>
                    <div className="rounded bg-slate-950/75 py-0.5">
                      <span className="text-slate-400">{STAFF_AR.logistics} </span>
                      <strong className="font-mono text-amber-300">{gen.logistics}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {renderOfficerTraits(gen)}

              <div className="mt-2 space-y-1 border-t border-slate-800 pt-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span>
                    الفرق الموكلة إليه ({assignedDivs.length}/{MAX_DIVISIONS_PER_GENERAL})
                  </span>
                </div>

                {assignedDivs.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {assignedDivs.map((div) => (
                      <span
                        key={div.id}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-950/80 px-1.5 py-0.5 text-[11px] font-bold text-slate-200"
                      >
                        <span>{div.nameAr}</span>
                        {isPlayer && (
                          <button
                            type="button"
                            onClick={() => {
                              sendCommand(
                                {
                                  type: 'assignDivisionToGeneral',
                                  country: countryIndex,
                                  divisionId: div.id,
                                  generalId: null,
                                },
                                `تم فك ارتباط ${div.nameAr}`,
                              );
                            }}
                            className="text-slate-400 hover:text-rose-400"
                            title="فك ارتباط الفرقة"
                          >
                            <X size={10} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                )}

                {isPlayer && !isFull && unassignedDivisions.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const divId = Number(e.target.value);
                      if (!divId) return;
                      sendCommand(
                        {
                          type: 'assignDivisionToGeneral',
                          country: countryIndex,
                          divisionId: divId,
                          generalId: gen.id,
                        },
                        `تم إسناد الفرقة إلى ${officerName(gen.nameAr)}`,
                      );
                      e.target.value = '';
                    }}
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-sky-200 outline-none focus:border-sky-400"
                  >
                    <option value="">+ إسناد فرقة غير معينة...</option>
                    {unassignedDivisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameAr}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface MercenariesSectionProps {
  countryIndex: number;
  playerCountry: number;
  isPlayer: boolean;
  treasury: number;
  gdpBillions: number;
  detail: CountryDetailView | null;
  mercenaryContracts: MercenaryContract[];
  compact?: boolean;
  setHoverInfo: (info: HoverTooltipInfo | null) => void;
}

export function MercenariesSection({
  countryIndex,
  playerCountry,
  isPlayer,
  treasury,
  gdpBillions,
  detail,
  mercenaryContracts,
  compact,
  setHoverInfo,
}: MercenariesSectionProps) {
  const sendCommand = useSimStore((s) => s.sendCommand);
  const activeMercs = mercenaryContracts.filter((mc) => mc.active && mc.countryIndex === countryIndex);
  const totalUpkeep = activeMercs.reduce((acc, mc) => acc + mc.monthlyUpkeepB, 0);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-2.5 text-[11px] text-amber-200">
        <div className="flex items-center justify-between font-extrabold">
          <span>عقود الشركات العسكرية الخاصة</span>
          <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[11px]">
            {activeMercs.length}/{MAX_ACTIVE_MERCENARY_CONTRACTS}
          </span>
        </div>
        <div className="mt-1 text-[11px] leading-relaxed text-amber-100/90">
          لا تستهلك المرتزقة <strong>القوة البشرية</strong> الوطنية، لكنها تنسحب وتُسرّح تلقائياً وفوراً إذا نفد رصيد الخزينة.
        </div>
        {activeMercs.length > 0 && (
          <div className="mt-1.5 flex items-center justify-between rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[11px]">
            <span className="text-slate-300">إجمالي الصيانة الشهرية</span>
            <strong className="text-rose-300">{totalUpkeep.toFixed(1)} مليار $ شهريًا</strong>
          </div>
        )}
      </div>

      {activeMercs.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-emerald-300">العقود النشطة حالياً</div>
          {activeMercs.map((mc) => (
            <div
              key={mc.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-2.5 text-[11px]"
            >
              <div>
                <div className="font-bold text-slate-100">{mc.nameAr}</div>
                <div className="text-[11px] text-emerald-300">صيانة: {mc.monthlyUpkeepB} مليار $ شهريًا</div>
              </div>
              {isPlayer && (
                <button
                  type="button"
                  onClick={() => {
                    sendCommand(
                      { type: 'dismissMercenary', country: playerCountry, contractId: mc.id },
                      `تم إنهاء عقد ${mc.nameAr}`,
                    );
                  }}
                  className="rounded-md border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 text-[11px] font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  إنهاء العقد
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className={compact ? 'space-y-2' : 'grid gap-2 lg:grid-cols-2'}>
        <div className="col-span-full text-[11px] font-bold text-slate-200">العقود المتاحة للتعاقد</div>
        {MERCENARY_CONTRACT_TYPES.map((type: MercenaryContractType) => {
          const def = MERCENARY_POOL[type];
          const isAlreadyHired = activeMercs.some((mc) => mc.type === type);
          const capReached = activeMercs.length >= MAX_ACTIVE_MERCENARY_CONTRACTS;
          const canAfford = treasury >= def.upfrontCostB;
          const upkeepB = computeMercenaryMonthlyUpkeepB(gdpBillions, type);
          const canHire = isPlayer && !isAlreadyHired && !capReached && canAfford;
          const stats = computeDivisionStats(
            {
              id: `pmc_${type}`,
              nameAr: def.nameAr,
              battalions: def.battalions,
              supportCompanies: def.supportCompanies,
            },
            null,
            Math.max(2, detail?.industryLevel ?? 2),
          );
          return (
            <div
              key={type}
              onMouseEnter={() =>
                setHoverInfo({
                  title: def.nameAr,
                  subtitle: `خبرة قتالية ${def.experience}% · ${def.battalions.length} كتائب`,
                  costLabel: `${moneyAr(def.upfrontCostB, 2)} مقدمًا · ${moneyAr(upkeepB, 2)} شهريًا`,
                  pros: [
                    'صفر استنزاف من القوة البشرية الوطنية والمخزون',
                    `هجوم ${stats.softAttack.toFixed(0)} · دفاع ${stats.defense.toFixed(0)} · تنظيم ${stats.organization.toFixed(0)}`,
                  ],
                  cons: [
                    `صيانة شهرية عالية (${moneyAr(upkeepB, 2)})`,
                    `ترفع التوتر العالمي +${def.tensionDelta}%`,
                    'تنسحب تلقائياً إذا نفدت الخزينة',
                  ],
                })
              }
              onMouseLeave={() => setHoverInfo(null)}
              className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 text-[11px]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-100">{def.nameAr}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    <Bidi>{def.descAr}</Bidi>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
                  {moneyAr(def.upfrontCostB)}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="rounded bg-slate-950/70 py-1">
                  <span className="text-slate-400">هجوم </span>
                  <strong className="text-sky-300">{stats.softAttack.toFixed(0)}</strong>
                </div>
                <div className="rounded bg-slate-950/70 py-1">
                  <span className="text-slate-400">دفاع </span>
                  <strong className="text-emerald-300">{stats.defense.toFixed(0)}</strong>
                </div>
                <div className="rounded bg-slate-950/70 py-1">
                  <span className="text-slate-400">شهرياً </span>
                  <strong className="text-rose-300">{moneyAr(upkeepB, 2)}</strong>
                </div>
              </div>
              {isPlayer && (
                <button
                  type="button"
                  disabled={!canHire}
                  onClick={() => {
                    sendCommand(
                      { type: 'hireMercenary', country: playerCountry, contractType: type },
                      `تم التعاقد مع ${def.nameAr}`,
                    );
                  }}
                  className="mt-2 w-full rounded-lg border border-sky-400/45 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-100 transition hover:bg-sky-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isAlreadyHired
                    ? 'العقد نشط حالياً'
                    : capReached
                      ? `تم بلوغ الحد الأقصى (${MAX_ACTIVE_MERCENARY_CONTRACTS})`
                      : !canAfford
                        ? `الرصيد غير كافٍ (${moneyAr(def.upfrontCostB)})`
                        : `تعاقد (${moneyAr(def.upfrontCostB, 2)})`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
