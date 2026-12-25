import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Crown,
  HeartPulse,
  Mountain,
  Package,
  PackagePlus,
  Plus,
  Radio,
  Save,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { TankSvg } from '../assets/units/TankSvg';
import { DIVISION_ICON_TONE, DivisionIconSvg, FighterJetSvg, getTechEraYear, UnitSprite } from '../map/unitSprites';
import { COUNTRIES, getCountryProfile } from '../data';
import { DIVISION_DESIGNER_AR, ppAr, daysAr, TREE_AR } from '../i18n/ar';
import {
  BATTALION_DEFS,
  MAX_BATTALIONS_PER_DIVISION,
  MAX_SUPPORT_COMPANIES,
  SPECIAL_FORCES_BATTALIONS,
  SUPPORT_COMPANY_DEFS,
  computeDivisionStats,
  ARMOR_BREAKTHROUGH,
  getArmorShare,
  type BattalionType,
  type DivisionTemplate,
  type SupportCompanyType,
} from '../sim-core';
import { ConfirmDialog } from './components/ConfirmDialog';
import { WideModal } from './components/WideModal';
import { disbandAction, type PendingAction } from './confirmActions';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

export interface HoverTooltipInfo {
  title: string;
  subtitle: string;
  costLabel?: string;
  ppCost?: number;
  pros: string[];
  cons: string[];
}

const ALL_BATTALIONS: BattalionType[] = [
  'infantry',
  'armor',
  'artillery',
  'mountaineer',
  'marine',
  'paratrooper',
];

const ALL_SUPPORT: SupportCompanyType[] = ['radio', 'engineer', 'logistics', 'medical'];

const BATTALION_SHORT_AR: Record<BattalionType, string> = {
  infantry: 'مشاة',
  armor: 'مدرعات',
  artillery: 'مدفعية',
  mountaineer: 'جبلي',
  marine: 'بحري',
  paratrooper: 'مظلات',
};

const SUPPORT_SHORT_AR: Record<SupportCompanyType, string> = {
  radio: 'راديو/إشارة',
  engineer: 'هندسة/حفر',
  logistics: 'إمداد/خيمة',
  medical: 'إسعاف',
};

function BattalionIcon({ type, size = 14 }: { type: BattalionType; size?: number }) {
  const sizeClass = size >= 15 ? 'h-4 w-6' : 'h-3.5 w-5';
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${DIVISION_ICON_TONE[type]}`}>
      <DivisionIconSvg kind={type} className={sizeClass} />
    </span>
  );
}

function SupportIcon({ type, size = 13 }: { type: SupportCompanyType; size?: number }) {
  switch (type) {
    case 'radio':
      return <Radio size={size} className="text-sky-300" />;
    case 'engineer':
      return <Wrench size={size} className="text-amber-300" />;
    case 'logistics':
      return <Package size={size} className="text-emerald-300" />;
    case 'medical':
      return <HeartPulse size={size} className="text-rose-300" />;
  }
}

export function fmtNum(v: number): string {
  return Math.round(v).toLocaleString('en-US');
}

function buildBattalionTooltip(type: BattalionType): HoverTooltipInfo {
  const def = BATTALION_DEFS[type];
  const pros = [
    `هجوم على المشاة ${def.softAttack} · هجوم على المدرعات ${def.hardAttack}`,
    `دفاع ${def.defense} · تنظيم ${def.organization}`,
    `سرعة ${def.speed} · تدريب +${daysAr(def.extraTrainingDays)}`,
  ];
  if (def.isSpecialForces) {
    const tList: string[] = [];
    if (def.terrainBonus.mountain > 0) tList.push(`جبلي +${Math.round(def.terrainBonus.mountain * 100)}%`);
    if (def.terrainBonus.amphibious > 0) tList.push(`برمائي +${Math.round(def.terrainBonus.amphibious * 100)}%`);
    if (def.terrainBonus.airdrop > 0) tList.push(`إنزال جوي +${Math.round(def.terrainBonus.airdrop * 100)}%`);
    if (def.terrainBonus.urban > 0) tList.push(`مدن +${Math.round(def.terrainBonus.urban * 100)}%`);
    if (tList.length > 0) pros.push(`مكافأة تضاريس: ${tList.join(' · ')}`);
  }
  const eqParts: string[] = [];
  if (def.equipment.infantryGear > 0) eqParts.push(`${def.equipment.infantryGear} مشاة`);
  if (def.equipment.armor > 0) eqParts.push(`${def.equipment.armor} مدرعات`);
  if (def.equipment.artillery > 0) eqParts.push(`${def.equipment.artillery} مدفعية`);
  if (def.equipment.supportGear > 0) eqParts.push(`${def.equipment.supportGear} دعم`);
  const cons = [
    `قوى بشرية: ${fmtNum(def.manpower)} جندي`,
    `استهلاك إمداد: ${def.supplyUse}`,
  ];
  if (def.isSpecialForces) {
    cons.push('يُحتسب ضمن سقف القوات الخاصة (6% من الجيش)');
  }
  if (def.terrainBonus.mountain < 0) {
    cons.push(`عقوبة جبلية ${Math.round(def.terrainBonus.mountain * 100)}%`);
  }
  return {
    title: def.nameAr,
    subtitle: def.isSpecialForces ? 'كتيبة قوات خاصة' : 'كتيبة قتال نظامية',
    costLabel: eqParts.join(' · '),
    pros,
    cons,
  };
}

function buildSupportTooltip(type: SupportCompanyType): HoverTooltipInfo {
  const def = SUPPORT_COMPANY_DEFS[type];
  const pros: string[] = [];
  if (def.attackMul > 1) pros.push(`مضاعف هجوم +${Math.round((def.attackMul - 1) * 100)}%`);
  if (def.defenseMul > 1) pros.push(`مضاعف دفاع +${Math.round((def.defenseMul - 1) * 100)}%`);
  if (def.orgBonus > 0) pros.push(`تنظيم +${def.orgBonus}`);
  if (def.speedBonus > 0) pros.push(`سرعة +${def.speedBonus}`);
  if (def.supplyMul < 1) pros.push(`توفير إمداد -${Math.round((1 - def.supplyMul) * 100)}%`);
  if (def.urbanBonus > 0) pros.push(`قتال مدن +${Math.round(def.urbanBonus * 100)}%`);
  if (def.amphibiousBonus > 0) pros.push(`إنزال برمائي +${Math.round(def.amphibiousBonus * 100)}%`);
  const cons = [
    `قوى بشرية: ${fmtNum(def.manpower)} · دعم: ${def.supportGear}`,
    `إمداد أساسي +${def.supplyAdd} · تدريب +${daysAr(def.extraTrainingDays)}`,
  ];
  return {
    title: def.nameAr,
    subtitle: 'سرية دعم وإسناد',
    costLabel: `${def.supportGear} معدات دعم`,
    pros,
    cons,
  };
}

/** Fixed card with the details of the hovered control. */
export function MilitaryHoverCard({ info }: { info: HoverTooltipInfo | null }) {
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

          {info.costLabel && (
            <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
              <span className="text-slate-300">الكلفة</span>
              <strong className="text-amber-300"><Bidi>{info.costLabel}</Bidi></strong>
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
  wide?: boolean;
}

/** Division designer, training queue and active divisions; used by the side tab and the modal. */
export function DivisionDesignerPanel({ countryIndex, isPlayer, wide = false }: PanelProps) {
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const showToast = useSimStore((s) => s.showToast);
  const [hoverInfo, setHoverInfo] = useState<HoverTooltipInfo | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);

  void dataVersion;
  const detail = isPlayer ? playerDetail : selectedDetail;
  const profile = getCountryProfile(COUNTRIES[countryIndex].countryId);
  const activeTank = detail?.customTank ?? profile.defaultTankVisual;
  const manpowerPool = Math.round(detail?.manpowerPool ?? 0);
  const eq = detail?.equipmentStockpile;

  // Division designer draft state
  const templates = detail?.divisionTemplates ?? [];
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [creatingTemplateId, setCreatingTemplateId] = useState<string | null>(null);
  const [draftNameAr, setDraftNameAr] = useState<string>('فرقة مشاة قياسية');
  const [draftGrid, setDraftGrid] = useState<(BattalionType | null)[]>(() =>
    Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, () => null),
  );
  const [draftSupport, setDraftSupport] = useState<SupportCompanyType[]>([]);
  const [activeSlot, setActiveSlot] = useState<number>(0);

  const activeTemplate = useMemo(() => {
    if (creatingTemplateId !== null) return null;
    if (!templates.length) return null;
    return templates.find((t) => t.id === selectedTemplateId) ?? templates[0];
  }, [templates, selectedTemplateId, creatingTemplateId]);

  useEffect(() => {
    setCreatingTemplateId(null);
  }, [countryIndex]);

  useEffect(() => {
    if (creatingTemplateId && templates.some((t) => t.id === creatingTemplateId)) {
      setSelectedTemplateId(creatingTemplateId);
      setCreatingTemplateId(null);
    }
  }, [templates, creatingTemplateId]);

  useEffect(() => {
    if (!activeTemplate) return;
    setSelectedTemplateId(activeTemplate.id);
    setDraftNameAr(activeTemplate.nameAr);
    const grid: (BattalionType | null)[] = Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, (_, i) =>
      activeTemplate.battalions[i] ?? null,
    );
    setDraftGrid(grid);
    setDraftSupport(activeTemplate.supportCompanies.slice(0, MAX_SUPPORT_COMPANIES));
  }, [activeTemplate?.id, countryIndex]);

  const draftBattalions = useMemo(
    () => draftGrid.filter((b): b is BattalionType => b !== null),
    [draftGrid],
  );
  const draftTemplate: DivisionTemplate = useMemo(
    () => ({
      id: creatingTemplateId ?? activeTemplate?.id ?? 'custom_div',
      nameAr: draftNameAr.trim() || 'فرقة مخصصة',
      battalions: draftBattalions,
      supportCompanies: draftSupport,
    }),
    [creatingTemplateId, activeTemplate?.id, draftNameAr, draftBattalions, draftSupport],
  );

  const industryLevel = detail?.industryLevel ?? profile.initialIndustryLevel;
  const techEraYear = getTechEraYear(industryLevel);
  const draftStats = useMemo(
    () => computeDivisionStats(draftTemplate, detail?.customTankStats ?? null, industryLevel),
    [draftTemplate, detail?.customTankStats, industryLevel],
  );
  const hasArmorInDraft = draftBattalions.includes('armor');

  // Special Forces Cap & Save Requirement Validation
  const sfUsed = detail?.specialForcesUsed ?? 0;
  const sfCap = Math.max(1, detail?.specialForcesCap ?? 2);
  const sfPct = Math.min(100, Math.max(0, (sfUsed / sfCap) * 100));
  const draftSfCount = draftStats.specialForcesBattalions;
  const sfExceeds = draftSfCount > 0 && sfUsed + draftSfCount > sfCap;

  const draftValidationError = useMemo(() => {
    if (draftBattalions.length === 0) return DIVISION_DESIGNER_AR.needOneBattalion;
    if (sfExceeds) return DIVISION_DESIGNER_AR.sfCapExceeded(sfUsed + draftSfCount, sfCap);
    if (detail && manpowerPool < draftStats.manpowerCost) {
      return DIVISION_DESIGNER_AR.insufficientManpower(draftStats.manpowerCost);
    }
    if (eq) {
      if (eq.infantryGear < draftStats.equipmentCost.infantryGear) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqInfantryGear,
          draftStats.equipmentCost.infantryGear,
        );
      }
      if (eq.armor < draftStats.equipmentCost.armor) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqArmor,
          draftStats.equipmentCost.armor,
        );
      }
      if (eq.artillery < draftStats.equipmentCost.artillery) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqArtillery,
          draftStats.equipmentCost.artillery,
        );
      }
      if (eq.supportGear < draftStats.equipmentCost.supportGear) {
        return DIVISION_DESIGNER_AR.insufficientEquipment(
          DIVISION_DESIGNER_AR.eqSupportGear,
          draftStats.equipmentCost.supportGear,
        );
      }
    }
    return null;
  }, [draftBattalions.length, sfExceeds, sfUsed, draftSfCount, sfCap, detail, manpowerPool, draftStats, eq]);

  const divisions = detail?.divisions ?? [];
  const trainingQueue = detail?.divisionTrainingQueue ?? [];

  const handlePlaceBattalion = (type: BattalionType) => {
    if (!isPlayer) return;
    setDraftGrid((prev) => {
      const next = [...prev];
      const targetIdx = next[activeSlot] === null ? activeSlot : activeSlot;
      next[targetIdx] = type;
      return next;
    });
    const nextEmpty = draftGrid.findIndex((b, idx) => idx > activeSlot && b === null);
    if (nextEmpty >= 0) setActiveSlot(nextEmpty);
    else setActiveSlot((s) => (s + 1) % MAX_BATTALIONS_PER_DIVISION);
  };

  const handleClearSlot = (idx: number) => {
    if (!isPlayer) return;
    setDraftGrid((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    setActiveSlot(idx);
  };

  const handleToggleSupport = (type: SupportCompanyType) => {
    if (!isPlayer) return;
    setDraftSupport((prev) => {
      if (prev.includes(type)) return prev.filter((s) => s !== type);
      if (prev.length >= MAX_SUPPORT_COMPANIES) {
        showToast('الحد الأقصى لسرايا الدعم هو 4 سرايا');
        return prev;
      }
      return [...prev, type];
    });
  };

  const handleNewTemplate = () => {
    if (!isPlayer) return;
    if (templates.length >= 12) {
      showToast(DIVISION_DESIGNER_AR.templateLimitReached);
      return;
    }
    const existingIds = new Set(templates.map((t) => t.id));
    let k = templates.length + 1;
    while (existingIds.has(`custom_tpl_${k}`)) k++;
    const newId = `custom_tpl_${k}`;
    setCreatingTemplateId(newId);
    setSelectedTemplateId(newId);
    setDraftNameAr(DIVISION_DESIGNER_AR.defaultNewTemplateName(k));
    setDraftGrid(Array.from({ length: MAX_BATTALIONS_PER_DIVISION }, () => null));
    setDraftSupport([]);
    setActiveSlot(0);
  };

  const handleSaveTemplate = () => {
    if (draftBattalions.length === 0) {
      showToast(DIVISION_DESIGNER_AR.needOneBattalion);
      return;
    }
    sendCommand(
      {
        type: 'saveDivisionTemplate',
        country: countryIndex,
        template: draftTemplate,
      },
      DIVISION_DESIGNER_AR.templateSaved(draftTemplate.nameAr),
    );
  };

  const handleTrainDivision = () => {
    if (draftValidationError) {
      showToast(draftValidationError);
      return;
    }
    sendCommand({
      type: 'saveDivisionTemplate',
      country: countryIndex,
      template: draftTemplate,
    });
    sendCommand(
      {
        type: 'queueDivisionTraining',
        country: countryIndex,
        templateId: draftTemplate.id,
      },
      DIVISION_DESIGNER_AR.trainingStarted(draftTemplate.nameAr),
    );
  };

  const specialForces = (
          <section className="rounded-xl border border-violet-500/35 bg-slate-900/85 p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-bold text-violet-200">
                <Mountain size={13} className="text-violet-400" />
                سقف القوات الخاصة
              </span>
              <span className={`font-mono font-bold ${sfExceeds ? 'text-rose-400' : 'text-violet-300'}`}>
                {sfUsed} من {sfCap} كتيبة
                {draftSfCount > 0 ? ` (+${draftSfCount})` : ''}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${sfExceeds ? 'bg-rose-400' : 'bg-violet-400'}`}
                style={{ width: `${sfPct}%` }}
              />
            </div>
          </section>
  );
  const designer = (
          <section className="space-y-2.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-sky-200">مصمم الفرق القتالية (3×3)</span>
              <div className="flex items-center gap-1.5">
                {templates.length > 0 && (
                  <select
                    value={creatingTemplateId ?? activeTemplate?.id ?? ''}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      if (nextId === creatingTemplateId) return;
                      setCreatingTemplateId(null);
                      setSelectedTemplateId(nextId);
                    }}
                    className="rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-200 outline-none focus:border-sky-400"
                  >
                    {creatingTemplateId && (
                      <option value={creatingTemplateId}>{DIVISION_DESIGNER_AR.newDraftBadge}</option>
                    )}
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.nameAr}
                      </option>
                    ))}
                  </select>
                )}
                {isPlayer && (
                  <button
                    type="button"
                    disabled={templates.length >= 12}
                    onClick={handleNewTemplate}
                    title={
                      templates.length >= 12
                        ? DIVISION_DESIGNER_AR.templateLimitReached
                        : DIVISION_DESIGNER_AR.newTemplateTitle
                    }
                    className="flex items-center gap-1 rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Plus size={11} />
                    <span>{DIVISION_DESIGNER_AR.newTemplate}</span>
                  </button>
                )}
              </div>
            </div>

            {isPlayer && (
              <div className="text-[11px] text-slate-400">{DIVISION_DESIGNER_AR.editNoteNewOnly}</div>
            )}

            {isPlayer && (
              <input
                type="text"
                value={draftNameAr}
                onChange={(e) => setDraftNameAr(e.target.value)}
                placeholder="اسم قالب الفرقة..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-bold text-slate-100 outline-none focus:border-sky-400"
              />
            )}

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400">
                كتائب القتال (انقر على الخانة ثم اختر كتيبة)
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {draftGrid.map((bType, idx) => {
                  const selected = activeSlot === idx;
                  const isSf = bType ? SPECIAL_FORCES_BATTALIONS.has(bType) : false;
                  return (
                    <div
                      key={idx}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveSlot(idx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setActiveSlot(idx);
                      }}
                      onMouseEnter={() => bType && setHoverInfo(buildBattalionTooltip(bType))}
                      onMouseLeave={() => setHoverInfo(null)}
                      className={`relative flex ${wide ? 'h-20' : 'h-12'} cursor-pointer flex-col items-center justify-center rounded-lg border transition ${
                        selected
                          ? 'border-sky-400 bg-sky-500/20'
                          : bType
                            ? isSf
                              ? 'border-violet-500/45 bg-violet-500/12'
                              : 'border-slate-700 bg-slate-950/80'
                            : 'border-dashed border-slate-700/80 bg-slate-950/40'
                      }`}
                    >
                      {bType ? (
                        <>
                          <BattalionIcon type={bType} size={15} />
                          <span className="mt-0.5 text-[11px] font-bold text-slate-100">
                            {BATTALION_SHORT_AR[bType]}
                          </span>
                          {isPlayer && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleClearSlot(idx);
                              }}
                              className="absolute left-1 top-1 rounded bg-slate-900/80 p-0.5 text-slate-400 hover:text-rose-400"
                              aria-label="إزالة الكتيبة"
                            >
                              <X size={10} />
                            </button>
                          )}
                        </>
                      ) : (
                        <Plus size={14} className="text-slate-600" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {isPlayer && (
              <div className="space-y-1">
                <div className="text-[11px] font-bold text-slate-400">إضافة كتيبة إلى الخانة المحددة</div>
                <div className={`grid gap-1 ${wide ? 'grid-cols-6' : 'grid-cols-3'}`}>
                  {ALL_BATTALIONS.map((bType) => {
                    const isSf = SPECIAL_FORCES_BATTALIONS.has(bType);
                    return (
                      <button
                        key={bType}
                        type="button"
                        onMouseEnter={() => setHoverInfo(buildBattalionTooltip(bType))}
                        onMouseLeave={() => setHoverInfo(null)}
                        onClick={() => handlePlaceBattalion(bType)}
                        className={`flex items-center justify-center gap-1 rounded-md border px-1.5 py-1.5 text-[11px] font-bold transition ${
                          isSf
                            ? 'border-violet-500/40 bg-violet-500/12 text-violet-200 hover:bg-violet-500/25'
                            : 'border-slate-700 bg-slate-950/75 text-slate-200 hover:border-sky-400/50 hover:bg-slate-800'
                        }`}
                      >
                        <BattalionIcon type={bType} size={12} />
                        <span>{BATTALION_SHORT_AR[bType]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-1">
              <div className="text-[11px] font-bold text-slate-400">
                سرايا الدعم والإسناد ({draftSupport.length}/{MAX_SUPPORT_COMPANIES})
              </div>
              <div className={`grid gap-1.5 ${wide ? 'grid-cols-4' : 'grid-cols-2'}`}>
                {ALL_SUPPORT.map((sType) => {
                  const active = draftSupport.includes(sType);
                  return (
                    <button
                      key={sType}
                      type="button"
                      disabled={!isPlayer}
                      onMouseEnter={() => setHoverInfo(buildSupportTooltip(sType))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={() => handleToggleSupport(sType)}
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-1.5 py-1 text-[11px] font-bold transition ${
                        active
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <UnitSprite
                          src={`/assets/support/support_${sType}.webp`}
                          alt={SUPPORT_SHORT_AR[sType]}
                          className="h-7 w-7 shrink-0 rounded border border-slate-700/80 bg-slate-900 object-cover"
                          fallback={<SupportIcon type={sType} size={13} />}
                        />
                        <span className="truncate">{SUPPORT_SHORT_AR[sType]}</span>
                      </span>
                      <span className="shrink-0 text-[11px]"><Bidi>{active ? '✓' : '+'}</Bidi></span>
                    </button>
                  );
                })}
              </div>
              <div className={`grid gap-1.5 pt-1 ${wide ? 'grid-cols-4' : 'grid-cols-2'}`}>
                {(
                  [
                    ['medical', 'الإسناد الطبي', `/assets/tech/medical_${techEraYear}.webp`, true],
                    ['radio', 'الراديو والاتصالات', `/assets/tech/radio_${techEraYear}.webp`, true],
                    ['armor', 'الدبابة الرئيسية', `/assets/tech/tank_${techEraYear}.webp`, false],
                    ['air', 'المقاتلة الجوية', `/assets/tech/fighter_${techEraYear}.webp`, false],
                  ] as const
                ).map(([kind, label, src, isSupport]) => (
                  <div
                    key={kind}
                    className={`overflow-hidden rounded-lg border bg-slate-950/80 ${
                      isSupport && draftSupport.includes(kind)
                        ? 'border-emerald-400/50'
                        : kind === 'armor' && hasArmorInDraft
                          ? 'border-amber-400/50'
                          : 'border-slate-800'
                    }`}
                  >
                    <UnitSprite
                      src={src}
                      alt={`${label} ${techEraYear}`}
                      className="h-14 w-full object-cover"
                      fallback={
                        <div className="flex h-14 w-full items-center justify-center bg-slate-900">
                          {isSupport ? (
                            <SupportIcon type={kind} size={20} />
                          ) : kind === 'armor' ? (
                            <TankSvg config={activeTank} className="h-12 w-20" />
                          ) : (
                            <FighterJetSvg className="h-8 w-8" />
                          )}
                        </div>
                      }
                    />
                    <div className="flex items-center justify-between px-1.5 py-1 text-[11px] font-bold">
                      <span className="text-slate-200"><Bidi>{label}</Bidi></span>
                      <span className="font-mono text-sky-300">{techEraYear}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {hasArmorInDraft && (
              <div className="rounded-lg border border-gold/45 bg-surface p-2 text-center">
                <div className="mb-0.5 text-[11px] font-bold text-gold">
                  الدبابة الوطنية المعتمدة في هذه الفرقة
                </div>
                <TankSvg config={activeTank} className="mx-auto h-20 w-full max-w-[230px]" />
                <div className="text-[11px] font-bold text-slate-200">{activeTank.nameAr}</div>
              </div>
            )}

            <div className="rounded-lg border border-slate-800 bg-slate-950/80 p-2.5">
              <div className="mb-1.5 text-[11px] font-bold text-sky-300">الإحصاءات المحسوبة مباشرة</div>
              <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[11px] text-slate-400">على المشاة / المدرعات</div>
                  <div className="font-mono font-bold text-rose-300" dir="rtl">
                    <Bidi>{draftStats.softAttack}</Bidi> / <Bidi>{draftStats.hardAttack}</Bidi>
                  </div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[11px] text-slate-400">الدفاع</div>
                  <div className="font-mono font-bold text-emerald-300">{draftStats.defense}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[11px] text-slate-400">التنظيم</div>
                  <div className="font-mono font-bold text-sky-300">{draftStats.organization}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5" title={DIVISION_DESIGNER_AR.breakthroughTitle}>
                  <div className="text-[11px] text-slate-400">{DIVISION_DESIGNER_AR.breakthrough}</div>
                  <div className="font-mono font-bold text-violet-300">
                    <Bidi>{Math.round(ARMOR_BREAKTHROUGH * getArmorShare(draftStats) * 100)}%</Bidi>
                  </div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[11px] text-slate-400">السرعة</div>
                  <div className="font-mono font-bold text-amber-300">{draftStats.speed}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[11px] text-slate-400">استهلاك الإمداد</div>
                  <div className="font-mono font-bold text-orange-300">{draftStats.supplyUse}</div>
                </div>
                <div className="rounded bg-slate-900/90 p-1.5">
                  <div className="text-[11px] text-slate-400">التدريب</div>
                  <div className="font-mono font-bold text-slate-200">{daysAr(draftStats.trainingDays)}</div>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
                <span>القوة البشرية: <strong>{fmtNum(draftStats.manpowerCost)}</strong></span>
                <span>
                  المعدات: مشاة {draftStats.equipmentCost.infantryGear} · مدرعات {draftStats.equipmentCost.armor} ·
                  مدفعية {draftStats.equipmentCost.artillery} · دعم {draftStats.equipmentCost.supportGear}
                </span>
              </div>
            </div>

            {isPlayer && draftValidationError && (
              <div className="flex items-start gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/12 px-2.5 py-1.5 text-[11px] font-bold text-rose-200">
                <AlertTriangle size={12} className="mt-0.5 shrink-0 text-rose-400" />
                <span>{draftValidationError}</span>
              </div>
            )}

            {isPlayer && (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={handleSaveTemplate}
                  className="flex items-center justify-center gap-1 rounded-lg border border-sky-500/45 bg-sky-500/15 py-2 text-[11px] font-bold text-sky-200 transition hover:bg-sky-500/25"
                >
                  <Save size={13} />
                  <span>حفظ القالب</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(draftValidationError)}
                  onClick={handleTrainDivision}
                  className="flex items-center justify-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/20 py-2 text-[11px] font-bold text-emerald-100 transition hover:bg-emerald-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <PackagePlus size={13} />
                  <span>تدريب ونشر</span>
                </button>
              </div>
            )}
          </section>
  );
  const queue = (
          <section className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>طابور التدريب</span>
              <span className="font-mono text-[11px] text-sky-300">{trainingQueue.length} من 8</span>
            </div>

            {trainingQueue.length === 0 ? (
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 text-center text-[11px] text-slate-500">
                لا توجد فرق قيد التدريب حالياً
              </div>
            ) : (
              <div className="space-y-1.5">
                {trainingQueue.map((order) => {
                  const pct = Math.min(100, Math.round((order.daysDone / Math.max(1, order.totalDays)) * 100));
                  return (
                    <div
                      key={order.id}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 p-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-bold text-slate-200">{order.nameAr}</span>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="font-mono text-sky-300"><Bidi>
                            {TREE_AR.progress(order.daysDone, order.totalDays)} ({pct}%)
                          </Bidi></span>
                          {isPlayer && (
                            <button
                              type="button"
                              onClick={() => {
                                sendCommand(
                                  {
                                    type: 'cancelDivisionTraining',
                                    country: countryIndex,
                                    orderId: order.id,
                                  },
                                  'تم إلغاء تدريب الفرقة واسترداد 80% من المعدات',
                                );
                              }}
                              className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-bold text-rose-300 hover:bg-rose-500/25"
                            >
                              إلغاء
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-sky-400 transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
  );
  const activeDivisions = (
          <section className="space-y-1.5 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-200">
              <span>الفرق النشطة في الميدان</span>
              <span className="font-mono text-[11px] text-emerald-300">{divisions.length}</span>
            </div>
            <div className={`${wide ? 'max-h-80' : 'max-h-48'} space-y-1 overflow-y-auto pl-0.5`}>
              {divisions.map((div) => (
                <div
                  key={div.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/65 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-200">{div.nameAr}</div>
                    <div className="text-[11px] text-slate-400"><Bidi>
                      هجوم {div.stats.softAttack} · دفاع {div.stats.defense} · إمداد {Math.round(div.supplyStatus)}%
                    </Bidi></div>
                  </div>
                  {isPlayer && (
                    <button
                      type="button"
                      onClick={() => setPending(disbandAction(countryIndex, div.id, div.nameAr))}
                      className="rounded border border-rose-500/35 bg-rose-500/12 p-1 text-rose-300 hover:bg-rose-500/25"
                      title="تسريح الفرقة"
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
  );

  return (
    <>
      {wide ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[3fr_2fr]">
          {designer}
          <div className="space-y-3">
            {specialForces}
            {queue}
            {activeDivisions}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {specialForces}
          {designer}
          {queue}
          {activeDivisions}
        </div>
      )}
      <MilitaryHoverCard info={hoverInfo} />
      {pending && (
        <ConfirmDialog
          title={pending.title}
          body={pending.body}
          confirmLabel={pending.confirmLabel}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            sendCommand(pending.command, pending.successToast);
            setPending(null);
          }}
        />
      )}
    </>
  );
}

interface DivisionDesignerModalProps {
  open: boolean;
  onClose: () => void;
  countryIndex: number;
  isPlayer: boolean;
}

/** The designer and recruitment in a wide window. */
export function DivisionDesignerModal({ open, onClose, countryIndex, isPlayer }: DivisionDesignerModalProps) {
  if (!open) return null;
  // Portal: the side panel's blur would otherwise trap a fixed-position window inside it.
  return createPortal(
    <WideModal open title={DIVISION_DESIGNER_AR.windowTitle} onClose={onClose}>
      <ArmyXpToggle />
      <DivisionDesignerPanel countryIndex={countryIndex} isPlayer={isPlayer} wide />
    </WideModal>,
    document.body,
  );
}

/** Off by default. The engine has no Army XP yet, so the switch stays locked instead of pretending. */
export function ArmyXpToggle() {
  return (
    <label className="mb-3 flex cursor-not-allowed items-start gap-2 rounded-lg border border-border bg-panel px-3 py-2 text-[11px] text-slate-300">
      <input type="checkbox" checked={false} disabled readOnly className="mt-0.5 accent-gold" />
      <span>
        <span className="block font-bold text-slate-100">{DIVISION_DESIGNER_AR.armyXpToggle}</span>
        <span className="text-slate-400">{DIVISION_DESIGNER_AR.armyXpUnavailable}</span>
      </span>
    </label>
  );
}
