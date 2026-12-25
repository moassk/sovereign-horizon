/**
 * Pure Headless Foreign Investments, Bilateral Influence, Global Arms Market & L3 National Tank Export Engine (M2.5-B).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import type { TankDesignConfig } from '../data';
import { listRestrictedHighTechParts } from './industry';
import { COUNTRIES } from '../data/countries';
import { FP_INDEX } from '../data/forcePackages';
import { emitEvent, getCause, setCause } from './causality';
import { spendTreasuryOrDebt, creditBlockReason } from './economy';
import { addEquipment, getEquipmentCount } from './equipment';
import { chance, nextFloat } from './rng';
import { CORE_RESOURCE_BASELINES_2000 } from './strategicResources';
import {
  CAUSE_SLOT,
  type ArmsCategory,
  type ArmsMarketDeal,
  type ArmsPackageDef,
  type CustomTankExportListing,
  type ForeignInvestment,
  type InvestmentProjectType,
  type StrategicResourceId,
  type WorldState,
} from './types';
import { hasActiveUnscMeasure, isUnderAnySanctions } from './unsc';
import { addRelation, clamp, findWar, hasSanctions, leaderBonuses, rel, treasuryFloor } from './util';

/** Units per month of one quick-import contract. */
export const QUICK_IMPORT_AMOUNT = 8;
/** Tanks in one export batch of a national design. */
export const TANK_EXPORT_BATCH = 80;

/** Year-2000 output from which a country counts as a surplus exporter of each resource. */
const SURPLUS_THRESHOLDS: ReadonlyArray<readonly [StrategicResourceId, number]> = [
  ['oil', 55],
  ['steel', 55],
  ['aluminum', 48],
  ['chromium', 22],
  ['rareEarths', 20],
];

export interface QuickImportOffer {
  exporterId: string;
  resource: StrategicResourceId;
}

/** Every surplus exporter a country can ask for a quick import, without any cut-off. */
export function listQuickImportOffers(importerId: string): QuickImportOffer[] {
  return Object.entries(CORE_RESOURCE_BASELINES_2000).flatMap(([exporterId, base]) =>
    exporterId === importerId
      ? []
      : SURPLUS_THRESHOLDS.filter(([resource, min]) => base[resource] >= min).map(([resource]) => ({
          exporterId,
          resource,
        })),
  );
}

export interface InvestmentProjectDef {
  type: InvestmentProjectType;
  nameAr: string;
  descAr: string;
  baseCostDebtPct: number;
  monthlyReturnPct: number;
  influenceGain: number;
  relationBonus: number;
  investorGrowthBonus: number;
  targetGrowthBonus: number;
  targetEnergyBonus: number;
}

export const INVESTMENT_PROJECTS: Record<InvestmentProjectType, InvestmentProjectDef> = {
  power_infra: {
    type: 'power_infra',
    nameAr: 'محطة طاقة / بنية تحتية',
    descAr: 'كلفة متوسطة، عائد مالي مستقر، وزيادة مباشرة في النفوذ الثنائي والطاقة.',
    baseCostDebtPct: 1.8,
    monthlyReturnPct: 0.28,
    influenceGain: 6,
    relationBonus: 4,
    investorGrowthBonus: 0.02,
    targetGrowthBonus: 0.06,
    targetEnergyBonus: 2.5,
  },
  logistics_port: {
    type: 'logistics_port',
    nameAr: 'ميناء / محور لوجستي',
    descAr: 'كلفة أعلى، عائد تجاري قوي وتعزيز ملحوظ للنفوذ في طرق التجارة.',
    baseCostDebtPct: 3.0,
    monthlyReturnPct: 0.48,
    influenceGain: 10,
    relationBonus: 6,
    investorGrowthBonus: 0.06,
    targetGrowthBonus: 0.1,
    targetEnergyBonus: 0,
  },
  industrial_zone: {
    type: 'industrial_zone',
    nameAr: 'منطقة صناعية مشتركة',
    descAr: 'استثمار استراتيجي طويل المدى يرفع نمو الناتج المحلي للطرفين ويمنح أعلى نفوذ.',
    baseCostDebtPct: 3.8,
    monthlyReturnPct: 0.42,
    influenceGain: 12,
    relationBonus: 8,
    investorGrowthBonus: 0.14,
    targetGrowthBonus: 0.2,
    targetEnergyBonus: 0,
  },
};

export const ARMS_CATEGORY_LABELS_AR: Record<ArmsCategory, string> = {
  tanks: 'دبابات ومدرعات',
  aircraft: 'مقاتلات جوية',
  air_defense: 'دفاع جوي وصاروخي',
};

export const MAJOR_ARMS_EXPORTERS = ['USA', 'RUS', 'CHN', 'FRA', 'DEU'] as const;

export const ARMS_MARKET_CATALOG: readonly ArmsPackageDef[] = [
  // USA
  {
    id: 'usa_abrams',
    sellerId: 'USA',
    category: 'tanks',
    nameAr: 'حزمة دبابات M1A2 Abrams',
    descAr: 'لواء مدرع أمريكي متطور عالي الدقة والحماية.',
    forcePackageIndex: FP_INDEX.armor,
    units: 2.4,
    costDebtPct: 2.4,
    leverageWeight: 0.46,
    firepowerRating: 91,
    reliabilityRating: 89,
  },
  {
    id: 'usa_f16',
    sellerId: 'USA',
    category: 'aircraft',
    nameAr: 'سرب مقاتلات F-16C / F-15E',
    descAr: 'تفوق جوي وضربات دقيقة متعددة المهام.',
    forcePackageIndex: FP_INDEX.air,
    units: 2.0,
    ammoBonusKind: 'missiles',
    ammoBonusAmount: 24,
    costDebtPct: 3.1,
    leverageWeight: 0.52,
    firepowerRating: 93,
    reliabilityRating: 90,
  },
  {
    id: 'usa_patriot',
    sellerId: 'USA',
    category: 'air_defense',
    nameAr: 'بطاريات Patriot PAC-2/3',
    descAr: 'منظومة دفاع جوي بعيدة المدى لاعتراض الصواريخ الباليستية.',
    forcePackageIndex: FP_INDEX.ad,
    units: 2.2,
    ammoBonusKind: 'interceptors',
    ammoBonusAmount: 45,
    costDebtPct: 2.8,
    leverageWeight: 0.48,
    firepowerRating: 88,
    reliabilityRating: 91,
  },
  // RUS
  {
    id: 'rus_t90',
    sellerId: 'RUS',
    category: 'tanks',
    nameAr: 'حزمة دبابات T-90S',
    descAr: 'قوة نارية كثيفة بدروع تفاعلية وتكلفة اقتصادية.',
    forcePackageIndex: FP_INDEX.armor,
    units: 2.6,
    costDebtPct: 1.9,
    leverageWeight: 0.44,
    firepowerRating: 85,
    reliabilityRating: 86,
  },
  {
    id: 'rus_su30',
    sellerId: 'RUS',
    category: 'aircraft',
    nameAr: 'سرب مقاتلات Su-30MKK',
    descAr: 'مقاتلات سيادة جوية طويلة المدى ومناورة عالية.',
    forcePackageIndex: FP_INDEX.air,
    units: 2.1,
    ammoBonusKind: 'missiles',
    ammoBonusAmount: 22,
    costDebtPct: 2.5,
    leverageWeight: 0.48,
    firepowerRating: 87,
    reliabilityRating: 83,
  },
  {
    id: 'rus_s300',
    sellerId: 'RUS',
    category: 'air_defense',
    nameAr: 'منظومة S-300PMU للدفاع الجوي',
    descAr: 'مظلة دفاع جوي كثيفة ضد الطائرات والصواريخ الجوالة.',
    forcePackageIndex: FP_INDEX.ad,
    units: 2.5,
    ammoBonusKind: 'interceptors',
    ammoBonusAmount: 50,
    costDebtPct: 2.3,
    leverageWeight: 0.5,
    firepowerRating: 90,
    reliabilityRating: 87,
  },
  // CHN
  {
    id: 'chn_ztz99',
    sellerId: 'CHN',
    category: 'tanks',
    nameAr: 'حزمة دبابات ZTZ-99 / VT-1',
    descAr: 'دبابات حديثة بتكلفة منخفضة وشروط سياسية مرنة.',
    forcePackageIndex: FP_INDEX.armor,
    units: 2.5,
    costDebtPct: 1.6,
    leverageWeight: 0.38,
    firepowerRating: 81,
    reliabilityRating: 84,
  },
  {
    id: 'chn_j10',
    sellerId: 'CHN',
    category: 'aircraft',
    nameAr: 'سرب مقاتلات J-10 + مسيّرات',
    descAr: 'مقاتلات خفيفة مرفقة بحزمة طائرات مسيّرة استطلاعية.',
    forcePackageIndex: FP_INDEX.air,
    units: 1.9,
    ammoBonusKind: 'drones',
    ammoBonusAmount: 45,
    costDebtPct: 2.0,
    leverageWeight: 0.42,
    firepowerRating: 80,
    reliabilityRating: 83,
  },
  {
    id: 'chn_hq9',
    sellerId: 'CHN',
    category: 'air_defense',
    nameAr: 'بطاريات HQ-9 للدفاع الجوي',
    descAr: 'نظام دفاع جوي بعيد المدى بتكلفة تنافسية.',
    forcePackageIndex: FP_INDEX.ad,
    units: 2.2,
    ammoBonusKind: 'interceptors',
    ammoBonusAmount: 40,
    costDebtPct: 1.85,
    leverageWeight: 0.42,
    firepowerRating: 83,
    reliabilityRating: 84,
  },
  // FRA
  {
    id: 'fra_leclerc',
    sellerId: 'FRA',
    category: 'tanks',
    nameAr: 'حزمة دبابات Leclerc الفرنسية',
    descAr: 'دبابات قتال رئيسية بملقم آلي وإلكترونيات نيرانية متقدمة.',
    forcePackageIndex: FP_INDEX.armor,
    units: 2.2,
    costDebtPct: 2.3,
    leverageWeight: 0.42,
    firepowerRating: 89,
    reliabilityRating: 87,
  },
  {
    id: 'fra_rafale',
    sellerId: 'FRA',
    category: 'aircraft',
    nameAr: 'سرب مقاتلات Rafale / Mirage-2000',
    descAr: 'مرونة قتالية أوروبية ممتازة لتنويع مصادر التسليح.',
    forcePackageIndex: FP_INDEX.air,
    units: 2.0,
    ammoBonusKind: 'missiles',
    ammoBonusAmount: 20,
    costDebtPct: 2.9,
    leverageWeight: 0.45,
    firepowerRating: 90,
    reliabilityRating: 88,
  },
  {
    id: 'fra_aster',
    sellerId: 'FRA',
    category: 'air_defense',
    nameAr: 'منظومة Aster-30 الأوروبية',
    descAr: 'دفاع جوي متقدم مستقل عن القيود الأمريكية والروسية.',
    forcePackageIndex: FP_INDEX.ad,
    units: 2.1,
    ammoBonusKind: 'interceptors',
    ammoBonusAmount: 42,
    costDebtPct: 2.5,
    leverageWeight: 0.44,
    firepowerRating: 87,
    reliabilityRating: 89,
  },
  // DEU
  {
    id: 'deu_leopard2',
    sellerId: 'DEU',
    category: 'tanks',
    nameAr: 'حزمة دبابات Leopard 2A6',
    descAr: 'أعلى توازن هندسي بين التدريع والدقة والاعتمادية.',
    forcePackageIndex: FP_INDEX.armor,
    units: 2.3,
    costDebtPct: 2.4,
    leverageWeight: 0.43,
    firepowerRating: 92,
    reliabilityRating: 93,
  },
  {
    id: 'deu_eurofighter',
    sellerId: 'DEU',
    category: 'aircraft',
    nameAr: 'سرب مقاتلات Eurofighter',
    descAr: 'اعتراض جوي أوروبي متفوق بتقنيات رادار حديثة.',
    forcePackageIndex: FP_INDEX.air,
    units: 2.0,
    ammoBonusKind: 'missiles',
    ammoBonusAmount: 20,
    costDebtPct: 3.0,
    leverageWeight: 0.46,
    firepowerRating: 91,
    reliabilityRating: 89,
  },
  {
    id: 'deu_iris',
    sellerId: 'DEU',
    category: 'air_defense',
    nameAr: 'بطاريات الدفاع الجوي الألماني',
    descAr: 'حماية دقيقة ضد الصواريخ الجوالة والمسيّرات.',
    forcePackageIndex: FP_INDEX.ad,
    units: 2.0,
    ammoBonusKind: 'interceptors',
    ammoBonusAmount: 38,
    costDebtPct: 2.2,
    leverageWeight: 0.4,
    firepowerRating: 85,
    reliabilityRating: 92,
  },
];

export function getInfluence(w: WorldState, investor: number, target: number): number {
  if (investor < 0 || target < 0 || investor >= w.n || target >= w.n || investor === target) return 0;
  return w.influence[investor * w.n + target];
}

export function addInfluence(w: WorldState, investor: number, target: number, delta: number): number {
  if (investor < 0 || target < 0 || investor >= w.n || target >= w.n || investor === target) return 0;
  const idx = investor * w.n + target;
  w.influence[idx] = clamp(w.influence[idx] + delta, 0, 100);
  return w.influence[idx];
}

/** Recomputes passive fiscal revenue bonus (% of GDP) from active foreign investments. */
export function recomputeInvestmentIncome(w: WorldState): void {
  w.investmentIncomePct.fill(0);
  for (const inv of w.foreignInvestments) {
    if (findWar(w, inv.investorIndex, inv.targetIndex)) continue;
    const infBonus = 1 + getInfluence(w, inv.investorIndex, inv.targetIndex) / 160;
    w.investmentIncomePct[inv.investorIndex] = clamp(
      w.investmentIncomePct[inv.investorIndex] + inv.monthlyReturnPct * infBonus,
      0,
      4.5,
    );
  }
}

/** AI deterrence penalty against `attacker` attacking `target` when `target` holds strong influence over `attacker`. */
export function influenceDeterrenceAgainstAttack(w: WorldState, attacker: number, target: number): number {
  const targetInfluenceInAttacker = getInfluence(w, target, attacker);
  const attackerInfluenceInTarget = getInfluence(w, attacker, target);
  // Strong investor influence makes attacking the investor economically & politically costly
  return (targetInfluenceInAttacker / 30) * 0.95 + (attackerInfluenceInTarget / 60) * 0.35;
}

/** Cash price of a foreign project or arms package, in billions. */
const investmentCostB = (w: WorldState, investor: number, costDebtPct: number): number =>
  Math.round(clamp((costDebtPct / 100) * w.gdpBillions[investor] * 0.5, 0.25, 45) * 100) / 100;
const armsCostB = (w: WorldState, buyer: number, costDebtPct: number): number =>
  Math.round(clamp((costDebtPct / 100) * w.gdpBillions[buyer] * 0.55, 0.25, 45) * 100) / 100;

export function canInvestInCountry(
  w: WorldState,
  investor: number,
  target: number,
  projectType: InvestmentProjectType,
): { ok: boolean; reasonAr?: string; costDebtPct: number } {
  const def = INVESTMENT_PROJECTS[projectType];
  if (!def) return { ok: false, reasonAr: 'نوع المشروع غير صالح', costDebtPct: 0 };
  if (investor < 0 || target < 0 || investor >= w.n || target >= w.n || investor === target) {
    return { ok: false, reasonAr: 'دولة مستهدفة غير صالحة', costDebtPct: def.baseCostDebtPct };
  }
  const gdpRatio = clamp(Math.pow(w.gdpBillions[target] / Math.max(15, w.gdpBillions[investor]), 0.2), 0.65, 1.65);
  const leader = leaderBonuses(w, investor);
  const discount = clamp(leader.investmentBonus + leader.tradeIncomeBonus * 0.5, 0, 0.25);
  const costDebtPct = Math.round(def.baseCostDebtPct * gdpRatio * (1 - discount) * 10) / 10;

  if (findWar(w, investor, target)) {
    return { ok: false, reasonAr: 'لا يمكن الاستثمار في دولة في حالة حرب معك', costDebtPct };
  }
  if (rel(w, investor, target) < -20) {
    return { ok: false, reasonAr: 'العلاقات معادية (يتطلب علاقات -20 على الأقل)', costDebtPct };
  }
  if (hasSanctions(w, investor, target) || hasSanctions(w, target, investor)) {
    return { ok: false, reasonAr: 'العقوبات الثنائية تمنع الاستثمار الخارجي', costDebtPct };
  }
  if (w.debtToGdp[investor] + costDebtPct > 275) {
    return { ok: false, reasonAr: 'سقف الدين العام لا يسمح بتمويل الاستثمار حالياً', costDebtPct };
  }
  const existingPair = w.foreignInvestments.filter(
    (inv) => inv.investorIndex === investor && inv.targetIndex === target,
  );
  if (existingPair.length >= 6) {
    return { ok: false, reasonAr: 'بلغت الحد الأقصى للمشاريع في هذه الدولة (6 مشاريع)', costDebtPct };
  }
  const sameType = existingPair.filter((inv) => inv.projectType === projectType).length;
  if (sameType >= 2) {
    return { ok: false, reasonAr: 'تم بناء مشروعين من هذا النوع في هذه الدولة بالفعل', costDebtPct };
  }
  const blocked = creditBlockReason(w, investor, investmentCostB(w, investor, costDebtPct));
  if (blocked) return { ok: false, reasonAr: blocked, costDebtPct };
  return { ok: true, costDebtPct };
}

export function launchForeignInvestment(
  w: WorldState,
  investor: number,
  target: number,
  projectType: InvestmentProjectType,
): ForeignInvestment | null {
  const check = canInvestInCountry(w, investor, target, projectType);
  if (!check.ok) return null;

  const def = INVESTMENT_PROJECTS[projectType];
  const costBillions = investmentCostB(w, investor, check.costDebtPct);
  spendTreasuryOrDebt(w, investor, costBillions, check.costDebtPct);

  const inv: ForeignInvestment = {
    id: w.nextInvestmentId++,
    investorIndex: investor,
    targetIndex: target,
    projectType,
    startedDay: w.day,
    costDebtPct: check.costDebtPct,
    monthlyReturnPct: def.monthlyReturnPct,
    influenceGain: def.influenceGain,
  };
  w.foreignInvestments.push(inv);

  const newInfluence = addInfluence(w, investor, target, def.influenceGain);
  addRelation(w, investor, target, def.relationBonus);

  if (def.investorGrowthBonus > 0) {
    w.baseGrowthPct[investor] = clamp(w.baseGrowthPct[investor] + def.investorGrowthBonus, -4, 10.5);
  }
  if (def.targetGrowthBonus > 0) {
    w.baseGrowthPct[target] = clamp(w.baseGrowthPct[target] + def.targetGrowthBonus, -4, 10.5);
  }
  if (def.targetEnergyBonus > 0) {
    w.baseEnergyBalance[target] = clamp(w.baseEnergyBalance[target] + def.targetEnergyBonus, -100, 100);
    w.energyBalance[target] = clamp(w.energyBalance[target] + def.targetEnergyBonus, -100, 100);
  }

  recomputeInvestmentIncome(w);
  w.stats.foreignInvestments++;

  const id = emitEvent(
    w,
    'foreign_investment',
    investor,
    target,
    [getCause(w, investor, CAUSE_SLOT.diplomacy)],
    Math.round(newInfluence),
    `${def.nameAr} (+${def.influenceGain} نفوذ)`,
  );
  setCause(w, investor, CAUSE_SLOT.diplomacy, id);
  setCause(w, target, CAUSE_SLOT.gdp, id);
  return inv;
}

export function canBuyArmsPackage(
  w: WorldState,
  buyer: number,
  packageId: string,
): { ok: boolean; reasonAr?: string; costDebtPct: number; pkg?: ArmsPackageDef; sellerIndex: number } {
  const pkg = ARMS_MARKET_CATALOG.find((p) => p.id === packageId);
  if (!pkg) return { ok: false, reasonAr: 'الحزمة غير موجودة', costDebtPct: 0, sellerIndex: -1 };
  const sellerIndex = w.index[pkg.sellerId] ?? -1;
  if (buyer < 0 || buyer >= w.n || sellerIndex < 0) {
    return { ok: false, reasonAr: 'دولة غير صالحة', costDebtPct: pkg.costDebtPct, pkg, sellerIndex };
  }
  if (buyer === sellerIndex) {
    return { ok: false, reasonAr: 'لا يمكنك شراء حزمة أجنبية من نفسك', costDebtPct: pkg.costDebtPct, pkg, sellerIndex };
  }

  const gdpScale = clamp(Math.pow(200 / Math.max(20, w.gdpBillions[buyer]), 0.22), 0.55, 1.85);
  const costDebtPct = Math.round(pkg.costDebtPct * gdpScale * 10) / 10;

  if (hasActiveUnscMeasure(w, buyer, 'ARMS_EMBARGO_SANCTIONS')) {
    return { ok: false, reasonAr: 'حظر التسليح الأممي يمنع استيراد الأسلحة', costDebtPct, pkg, sellerIndex };
  }
  if (findWar(w, buyer, sellerIndex)) {
    return { ok: false, reasonAr: 'لا يمكن الشراء من دولة في حالة حرب معك', costDebtPct, pkg, sellerIndex };
  }
  if (hasSanctions(w, sellerIndex, buyer)) {
    return { ok: false, reasonAr: 'الدولة المصدّرة تفرض عليك عقوبات', costDebtPct, pkg, sellerIndex };
  }
  if (rel(w, sellerIndex, buyer) < -35) {
    return { ok: false, reasonAr: 'العلاقات مع المصدّر متوترة للغاية (يتطلب ≥ -35)', costDebtPct, pkg, sellerIndex };
  }
  if (w.debtToGdp[buyer] + costDebtPct > 290) {
    return { ok: false, reasonAr: 'سقف الدين العام يمنع إتمام الصفقة حالياً', costDebtPct, pkg, sellerIndex };
  }
  const blocked = creditBlockReason(w, buyer, armsCostB(w, buyer, costDebtPct));
  if (blocked) return { ok: false, reasonAr: blocked, costDebtPct, pkg, sellerIndex };

  return { ok: true, costDebtPct, pkg, sellerIndex };
}

export function buyArmsPackage(w: WorldState, buyer: number, packageId: string): ArmsMarketDeal | null {
  const check = canBuyArmsPackage(w, buyer, packageId);
  if (!check.ok || !check.pkg || check.sellerIndex < 0) return null;

  const pkg = check.pkg;
  const seller = check.sellerIndex;

  const costBillions = armsCostB(w, buyer, check.costDebtPct);
  spendTreasuryOrDebt(w, buyer, costBillions, check.costDebtPct);
  if (pkg.category === 'tanks') {
    addEquipment(w, buyer, 'armor', Math.round(pkg.units * 35));
  } else if (pkg.category === 'aircraft') {
    addEquipment(w, buyer, 'fighters', Math.round(pkg.units * 14));
    addEquipment(w, buyer, 'casBombers', Math.round(pkg.units * 6));
  } else if (pkg.category === 'air_defense') {
    addEquipment(w, buyer, 'supportGear', Math.round(pkg.units * 25));
    addEquipment(w, buyer, 'artillery', Math.round(pkg.units * 12));
  }
  if (pkg.ammoBonusKind && pkg.ammoBonusAmount) {
    if (pkg.ammoBonusKind === 'missiles') w.missiles[buyer] += pkg.ammoBonusAmount;
    else if (pkg.ammoBonusKind === 'drones') w.drones[buyer] += pkg.ammoBonusAmount;
    else w.interceptors[buyer] += pkg.ammoBonusAmount;
  }

  // Seller gets direct export revenue benefit (liquid treasury + debt relief)
  const revenueBenefitPct = clamp(
    (check.costDebtPct * w.gdpBillions[buyer]) / Math.max(50, w.gdpBillions[seller]) * 0.45,
    0.08,
    2.2,
  );
  w.treasury[seller] = Math.round(clamp(w.treasury[seller] + costBillions * 0.75, treasuryFloor(w, seller), 100_000) * 100) / 100;
  w.debtToGdp[seller] = clamp(w.debtToGdp[seller] - revenueBenefitPct, 0, 300);
  w.stimulus[seller] = clamp(w.stimulus[seller] + 0.15, 0, 5);

  // Immediately update buyer's foreign supplier weights -> live armsLeverage update
  const weights = w.armsOriginWeights[buyer];
  weights[pkg.sellerId] = Math.round(((weights[pkg.sellerId] ?? 0) + pkg.leverageWeight) * 1000) / 1000;
  // Purchasing foreign packages slightly dilutes domestic share unless country is already L3 self-sufficient
  if (w.domesticEquipmentShare[buyer] > 0.15) {
    w.domesticEquipmentShare[buyer] = clamp(w.domesticEquipmentShare[buyer] - 0.04, 0, 0.98);
  }

  addRelation(w, buyer, seller, 4);
  addInfluence(w, seller, buyer, 3);
  w.stats.armsDeals++;

  const deal: ArmsMarketDeal = {
    id: w.nextArmsDealId++,
    day: w.day,
    buyerIndex: buyer,
    sellerIndex: seller,
    category: pkg.category,
    packageNameAr: pkg.nameAr,
    units: pkg.units,
    costDebtPct: check.costDebtPct,
    revenueBenefitPct: Math.round(revenueBenefitPct * 100) / 100,
    isCustomL3Tank: false,
  };
  w.armsDeals.push(deal);
  if (w.armsDeals.length > 40) w.armsDeals.splice(0, w.armsDeals.length - 40);

  const id = emitEvent(
    w,
    'arms_market_purchase',
    buyer,
    seller,
    [getCause(w, buyer, CAUSE_SLOT.war)],
    Math.round(check.costDebtPct * 10) / 10,
    pkg.nameAr,
  );
  setCause(w, buyer, CAUSE_SLOT.war, id);
  setCause(w, buyer, CAUSE_SLOT.diplomacy, id);
  return deal;
}

const RESTRICTED_PART_AR: Record<string, string> = {
  stealth: 'البرج الشبحي',
  '130mm_rail': 'المدفع الكهرومغناطيسي 130 ملم',
  aps_radar: 'منظومة الحماية النشطة',
};

/** Why a sanctioned nation may not export this design, or nothing when it may. */
export function sanctionedExportReasonAr(design: TankDesignConfig, underSanctions: boolean): string | undefined {
  const parts = underSanctions ? listRestrictedHighTechParts(design) : [];
  return parts.length > 0
    ? `العقوبات تمنع تصدير دبابة بقطع مستوردة محظورة: ${parts.map((p) => RESTRICTED_PART_AR[p]).join('، ')}`
    : undefined;
}

export function canListCustomTankForExport(
  w: WorldState,
  exporter: number,
): { ok: boolean; reasonAr?: string } {
  if (exporter < 0 || exporter >= w.n) return { ok: false, reasonAr: 'دولة غير صالحة' };
  if (w.industryLevel[exporter] < 3) {
    return { ok: false, reasonAr: 'يتطلب الوصول إلى الصناعة الدفاعية المستوى 3' };
  }
  if (!w.customTank[exporter] || !w.customTankStats[exporter]) {
    return { ok: false, reasonAr: 'يجب تصميم دبابة وطنية أولاً عبر مُصمّم الدبابات' };
  }
  if (hasActiveUnscMeasure(w, exporter, 'ARMS_EMBARGO_SANCTIONS')) {
    return { ok: false, reasonAr: 'حظر التسليح الأممي يمنع تصدير الأسلحة' };
  }
  const refused = sanctionedExportReasonAr(w.customTank[exporter]!, isUnderAnySanctions(w, exporter));
  if (refused) return { ok: false, reasonAr: refused };
  return { ok: true };
}

export function listCustomTankForExport(
  w: WorldState,
  exporter: number,
  priceBillions: number,
): CustomTankExportListing | null {
  const check = canListCustomTankForExport(w, exporter);
  if (!check.ok) return null;

  const tank = w.customTank[exporter]!;
  const stats = w.customTankStats[exporter]!;
  const cleanPrice = Math.round(clamp(priceBillions, 2.0, 12.0) * 10) / 10;

  const existing = w.customTankListings.find((l) => l.exporterIndex === exporter);
  if (existing) {
    existing.tankNameAr = tank.nameAr;
    existing.priceBillions = cleanPrice;
    existing.firepower = stats.firepower;
    existing.protection = stats.protection;
    existing.reliability = stats.reliability;
    existing.active = true;
    existing.listedDay = w.day;
    emitEvent(
      w,
      'tank_export_listed',
      exporter,
      -1,
      [getCause(w, exporter, CAUSE_SLOT.focus)],
      cleanPrice,
      `${tank.nameAr} (${cleanPrice} مليار $/دفعة)`,
    );
    return existing;
  }

  const listing: CustomTankExportListing = {
    exporterIndex: exporter,
    tankNameAr: tank.nameAr,
    priceBillions: cleanPrice,
    firepower: stats.firepower,
    protection: stats.protection,
    reliability: stats.reliability,
    listedDay: w.day,
    batchesSold: 0,
    totalRevenueB: 0,
    active: true,
  };
  w.customTankListings.push(listing);

  const id = emitEvent(
    w,
    'tank_export_listed',
    exporter,
    -1,
    [getCause(w, exporter, CAUSE_SLOT.focus)],
    cleanPrice,
    `${tank.nameAr} (${cleanPrice} مليار $/دفعة)`,
  );
  setCause(w, exporter, CAUSE_SLOT.gdp, id);
  return listing;
}

export function unlistCustomTankForExport(w: WorldState, exporter: number): boolean {
  const existing = w.customTankListings.find((l) => l.exporterIndex === exporter && l.active);
  if (!existing) return false;
  existing.active = false;
  return true;
}

/** Computes how attractive a listed L3 custom tank is to a candidate AI buyer (0..100). */
export function evaluateCustomTankExportScore(
  w: WorldState,
  buyer: number,
  listing: CustomTankExportListing,
): number {
  const exp = listing.exporterIndex;
  if (!listing.active || buyer === exp) return -1;
  if (findWar(w, buyer, exp)) return -1;
  // The batch leaves the exporter's own factory stock.
  if (getEquipmentCount(w, exp, 'armor') < TANK_EXPORT_BATCH) return -1;
  if (hasSanctions(w, exp, buyer) || hasSanctions(w, buyer, exp)) return -1;
  if (isUnderAnySanctions(w, buyer) || hasActiveUnscMeasure(w, exp, 'ARMS_EMBARGO_SANCTIONS')) return -1;
  // A listing made before sanctions stops selling while they last.
  const design = w.customTank[exp];
  if (design && sanctionedExportReasonAr(design, isUnderAnySanctions(w, exp))) return -1;
  const r = rel(w, buyer, exp);
  if (r < 5) return -1;
  if (w.debtToGdp[buyer] > 155) return -1;

  const quality = listing.firepower * 0.45 + listing.protection * 0.3 + listing.reliability * 0.25;
  const valueRatio = quality / Math.max(2.0, listing.priceBillions * 14);
  const inf = getInfluence(w, exp, buyer);
  const relFactor = (r - 5) * 0.35 + inf * 0.35;
  return clamp(valueRatio * 42 + relFactor, 0, 100);
}

/** Executes an L3 custom national tank export batch sale to `buyer`. */
export function executeCustomTankExportSale(
  w: WorldState,
  buyer: number,
  listing: CustomTankExportListing,
): ArmsMarketDeal | null {
  const exp = listing.exporterIndex;
  if (evaluateCustomTankExportScore(w, buyer, listing) < 25) return null;

  const buyerCostDebtPct = clamp((listing.priceBillions / Math.max(15, w.gdpBillions[buyer])) * 100, 0.5, 6.0);
  if (w.debtToGdp[buyer] + buyerCostDebtPct > 280) return null;

  const exporterRevenuePct = clamp((listing.priceBillions / Math.max(30, w.gdpBillions[exp])) * 100 * 0.65, 0.25, 4.5);

  w.debtToGdp[buyer] = clamp(w.debtToGdp[buyer] + buyerCostDebtPct, 0, 300);
  addEquipment(w, exp, 'armor', -TANK_EXPORT_BATCH);
  addEquipment(w, buyer, 'armor', TANK_EXPORT_BATCH);
  w.treasury[exp] = Math.round(clamp(w.treasury[exp] + listing.priceBillions * 0.75, treasuryFloor(w, exp), 100_000) * 100) / 100;

  w.debtToGdp[exp] = clamp(w.debtToGdp[exp] - exporterRevenuePct, 0, 300);
  w.stimulus[exp] = clamp(w.stimulus[exp] + 0.35, 0, 5);

  // Grant exporter real diplomatic armsLeverage & influence over the buying nation!
  const expId = w.ids[exp];
  const bw = w.armsOriginWeights[buyer];
  bw[expId] = Math.round(((bw[expId] ?? 0) + 0.75) * 1000) / 1000;
  if (w.domesticEquipmentShare[buyer] > 0.2) {
    w.domesticEquipmentShare[buyer] = clamp(w.domesticEquipmentShare[buyer] - 0.06, 0, 0.98);
  }

  addInfluence(w, exp, buyer, 6);
  addRelation(w, exp, buyer, 5);

  listing.batchesSold++;
  listing.totalRevenueB = Math.round((listing.totalRevenueB + listing.priceBillions) * 10) / 10;
  w.stats.armsDeals++;
  w.stats.tankExportsSold++;

  const deal: ArmsMarketDeal = {
    id: w.nextArmsDealId++,
    day: w.day,
    buyerIndex: buyer,
    sellerIndex: exp,
    category: 'tanks',
    packageNameAr: `تصدير دبابة المستوى 3: ${listing.tankNameAr}`,
    units: 2.2,
    costDebtPct: Math.round(buyerCostDebtPct * 10) / 10,
    revenueBenefitPct: Math.round(exporterRevenuePct * 100) / 100,
    isCustomL3Tank: true,
  };
  w.armsDeals.push(deal);
  if (w.armsDeals.length > 40) w.armsDeals.splice(0, w.armsDeals.length - 40);

  const id = emitEvent(
    w,
    'tank_export_sold',
    exp,
    buyer,
    [getCause(w, exp, CAUSE_SLOT.focus)],
    listing.priceBillions,
    `${listing.tankNameAr} إلى ${COUNTRIES[buyer].nameAr} (${listing.priceBillions} مليار $)`,
  );
  setCause(w, exp, CAUSE_SLOT.gdp, id);
  setCause(w, buyer, CAUSE_SLOT.diplomacy, id);
  return deal;
}

/** Monthly upkeep for Foreign Investments, Influence drift, Tier-1 AI investments, and L3 Tank Export AI demand. */
export function monthlyTradeInfluenceTick(w: WorldState): void {
  // 1. Maintain active foreign investments & gentle influence drift
  for (let i = w.foreignInvestments.length - 1; i >= 0; i--) {
    const inv = w.foreignInvestments[i];
    if (findWar(w, inv.investorIndex, inv.targetIndex)) {
      // War seizes/cancels bilateral investment
      w.foreignInvestments.splice(i, 1);
      addInfluence(w, inv.investorIndex, inv.targetIndex, -inv.influenceGain * 0.75);
      continue;
    }
    if (rel(w, inv.investorIndex, inv.targetIndex) >= -5) {
      addInfluence(w, inv.investorIndex, inv.targetIndex, 0.25);
    } else {
      addInfluence(w, inv.investorIndex, inv.targetIndex, -0.5);
    }
  }
  recomputeInvestmentIncome(w);

  // 2. Tier-1 AI occasional foreign investment in friendly Tier-2/Tier-3 partners (bounded)
  const types: InvestmentProjectType[] = ['power_infra', 'logistics_port', 'industrial_zone'];
  for (let c = 0; c < w.n; c++) {
    if (c === w.player || w.aiTier[c] !== 1) continue;
    if (w.debtToGdp[c] > 115 || w.stability[c] < 50) continue;
    if (!chance(w.rng, 0.05)) continue;

    // Pick a friendly non-hostile target with good potential
    let bestTarget = -1;
    let bestScore = -Infinity;
    for (let t = 0; t < w.n; t++) {
      if (t === c || w.aiTier[t] === 3) continue;
      if (rel(w, c, t) < 15 || findWar(w, c, t)) continue;
      const sc = rel(w, c, t) * 0.5 + (60 - getInfluence(w, c, t)) * 0.4 + nextFloat(w.rng) * 15;
      if (sc > bestScore) {
        bestScore = sc;
        bestTarget = t;
      }
    }
    if (bestTarget >= 0) {
      const pType = types[Math.floor(nextFloat(w.rng) * types.length) % types.length];
      launchForeignInvestment(w, c, bestTarget, pType);
    }
  }

  // 3. Evaluate AI buyer demand for active L3 Custom National Tank export listings
  for (const listing of w.customTankListings) {
    if (!listing.active) continue;
    // Check up to 1 buyer per month per listing so exports feel responsive & balanced
    let bestBuyer = -1;
    let bestScore = 38;
    for (let b = 0; b < w.n; b++) {
      if (b === w.player || b === listing.exporterIndex) continue;
      // Prefer countries without L3 industry (or regional allies needing armor)
      if (w.industryLevel[b] >= 3 && w.aiTier[b] === 1) continue;
      const sc = evaluateCustomTankExportScore(w, b, listing);
      if (sc > bestScore) {
        const jittered = sc + nextFloat(w.rng) * 12;
        if (jittered > bestScore) {
          bestScore = jittered;
          bestBuyer = b;
        }
      }
    }
    if (bestBuyer >= 0 && chance(w.rng, clamp((bestScore - 30) / 95, 0.12, 0.65))) {
      executeCustomTankExportSale(w, bestBuyer, listing);
    }
  }
}
