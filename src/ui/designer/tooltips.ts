import { daysAr } from '../../i18n/ar';
import { BATTALION_DEFS, SUPPORT_COMPANY_DEFS, type BattalionType, type SupportCompanyType } from '../../sim-core';

export interface HoverTooltipInfo {
  title: string;
  subtitle: string;
  costLabel?: string;
  ppCost?: number;
  pros: string[];
  cons: string[];
}

export function fmtNum(v: number): string {
  return Math.round(v).toLocaleString('en-US');
}

export function buildBattalionTooltip(type: BattalionType): HoverTooltipInfo {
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

export function buildSupportTooltip(type: SupportCompanyType): HoverTooltipInfo {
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
