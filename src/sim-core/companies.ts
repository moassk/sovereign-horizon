/**
 * Pure Headless Specialized Economic Companies Engine (Phase 2-A).
 * 4 sectors, upgradeable Lv 1–3 using Treasury & Political Power.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { leasedCompanyLevels } from './leases';
import { pledgedCompanyLevels } from './pledges';
import { emitEvent, getCause, setCause } from './causality';
import {
  CAUSE_SLOT,
  COMPANY_SECTORS,
  COMPANY_SECTOR_COUNT,
  COMPANY_SECTOR_INDEX,
  type CompanyLevel,
  type CompanySectorId,
  type WorldState,
} from './types';
import { clamp } from './util';

export interface CompanySectorDef {
  id: CompanySectorId;
  nameAr: string;
  descAr: string;
  ppCostByNextLevel: Record<2 | 3, number>;
  gdpTreasuryFactorByNextLevel: Record<2 | 3, number>;
  minTreasuryByNextLevel: Record<2 | 3, number>;
  maxTreasuryByNextLevel: Record<2 | 3, number>;
}

export const COMPANY_SECTOR_DEFS: Readonly<Record<CompanySectorId, CompanySectorDef>> = {
  energyMining: {
    id: 'energyMining',
    nameAr: 'شركة الطاقة والتعدين الوطنية',
    descAr: 'تعزز إنتاج النفط والمعادن الاستراتيجية والعناصر النادرة (+15% / +32%)',
    ppCostByNextLevel: { 2: 35, 3: 70 },
    gdpTreasuryFactorByNextLevel: { 2: 0.015, 3: 0.03 },
    minTreasuryByNextLevel: { 2: 1.5, 3: 3.5 },
    maxTreasuryByNextLevel: { 2: 45, 3: 95 },
  },
  constructionLogistics: {
    id: 'constructionLogistics',
    nameAr: 'شركة الإنشاءات واللوجستيات',
    descAr: 'تسرّع البناء (+18% / +38%) وترفع كفاءة السكك ومراكز الإمداد (+12% / +25%)',
    ppCostByNextLevel: { 2: 35, 3: 70 },
    gdpTreasuryFactorByNextLevel: { 2: 0.015, 3: 0.03 },
    minTreasuryByNextLevel: { 2: 1.5, 3: 3.5 },
    maxTreasuryByNextLevel: { 2: 45, 3: 95 },
  },
  defenseIndustrial: {
    id: 'defenseIndustrial',
    nameAr: 'مجمع الصناعات الدفاعية',
    descAr: 'يرفع جودة المعدات والإنتاج الحربي (+8% / +16%) ويخفض كلفة التجنيد (-10% / -20%)',
    ppCostByNextLevel: { 2: 40, 3: 80 },
    gdpTreasuryFactorByNextLevel: { 2: 0.018, 3: 0.036 },
    minTreasuryByNextLevel: { 2: 2.0, 3: 4.5 },
    maxTreasuryByNextLevel: { 2: 55, 3: 115 },
  },
  techComms: {
    id: 'techComms',
    nameAr: 'شركة التقنية والاتصالات والسيبرانية',
    descAr: 'تسرّع الأبحاث (+12% / +25%) وتقوّي الرادار والصمود السيبراني (22% / 45%)',
    ppCostByNextLevel: { 2: 40, 3: 80 },
    gdpTreasuryFactorByNextLevel: { 2: 0.018, 3: 0.036 },
    minTreasuryByNextLevel: { 2: 2.0, 3: 4.5 },
    maxTreasuryByNextLevel: { 2: 55, 3: 115 },
  },
};

export interface CompanyBonuses {
  resourceExtractionMul: number; // 1.0 | 1.15 | 1.32
  buildSpeedMul: number; // 1.0 | 1.18 | 1.38
  supplyEfficiencyMul: number; // 1.0 | 1.12 | 1.25
  equipmentQualityMul: number; // 1.0 | 1.08 | 1.16
  unitCostMul: number; // 1.0 | 0.90 | 0.80
  researchSpeedMul: number; // 1.0 | 1.12 | 1.25
  radarIntelBonus: number; // 0 | 8 | 16
  cyberResilience: number; // 0 | 0.22 | 0.45
}

export interface CompanyUpgradeQuote {
  sector: CompanySectorId;
  currentLevel: CompanyLevel;
  nextLevel: CompanyLevel | null;
  treasuryCostB: number;
  ppCost: number;
  canUpgrade: boolean;
  reasonAr?: string;
}

export function createInitialCompanies(n: number): Uint8Array {
  return new Uint8Array(n * COMPANY_SECTOR_COUNT).fill(1);
}

export function getCompanyLevel(w: WorldState, c: number, sector: CompanySectorId): CompanyLevel {
  if (!w.companies || c < 0 || c >= w.n) return 1;
  const raw = w.companies[c * COMPANY_SECTOR_COUNT + COMPANY_SECTOR_INDEX[sector]];
  const rented = sector === 'constructionLogistics' ? leasedCompanyLevels(w, c) : 0;
  return clamp((raw || 1) + pledgedCompanyLevels(w, c, sector) + rented, 1, 3) as CompanyLevel;
}

export function getCountryCompanyLevels(w: WorldState, c: number): Record<CompanySectorId, CompanyLevel> {
  return {
    energyMining: getCompanyLevel(w, c, 'energyMining'),
    constructionLogistics: getCompanyLevel(w, c, 'constructionLogistics'),
    defenseIndustrial: getCompanyLevel(w, c, 'defenseIndustrial'),
    techComms: getCompanyLevel(w, c, 'techComms'),
  };
}

export function getCompanyBonuses(w: WorldState, c: number): CompanyBonuses {
  const em = getCompanyLevel(w, c, 'energyMining');
  const cl = getCompanyLevel(w, c, 'constructionLogistics');
  const di = getCompanyLevel(w, c, 'defenseIndustrial');
  const tc = getCompanyLevel(w, c, 'techComms');

  return {
    resourceExtractionMul: em === 3 ? 1.32 : em === 2 ? 1.15 : 1.0,
    buildSpeedMul: cl === 3 ? 1.38 : cl === 2 ? 1.18 : 1.0,
    supplyEfficiencyMul: cl === 3 ? 1.25 : cl === 2 ? 1.12 : 1.0,
    equipmentQualityMul: di === 3 ? 1.16 : di === 2 ? 1.08 : 1.0,
    unitCostMul: di === 3 ? 0.8 : di === 2 ? 0.9 : 1.0,
    researchSpeedMul: tc === 3 ? 1.25 : tc === 2 ? 1.12 : 1.0,
    radarIntelBonus: tc === 3 ? 16 : tc === 2 ? 8 : 0,
    cyberResilience: tc === 3 ? 0.45 : tc === 2 ? 0.22 : 0,
  };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function getCompanyUpgradeQuote(
  w: WorldState,
  c: number,
  sector: CompanySectorId,
): CompanyUpgradeQuote {
  const currentLevel = getCompanyLevel(w, c, sector);
  if (currentLevel >= 3) {
    return {
      sector,
      currentLevel,
      nextLevel: null,
      treasuryCostB: 0,
      ppCost: 0,
      canUpgrade: false,
      reasonAr: 'بلغت الشركة أعلى مستوى (المستوى 3)',
    };
  }

  const nextLevel = (currentLevel + 1) as 2 | 3;
  const def = COMPANY_SECTOR_DEFS[sector];
  const treasuryCostB = r2(
    clamp(
      w.gdpBillions[c] * def.gdpTreasuryFactorByNextLevel[nextLevel],
      def.minTreasuryByNextLevel[nextLevel],
      def.maxTreasuryByNextLevel[nextLevel],
    ),
  );
  const ppCost = def.ppCostByNextLevel[nextLevel];

  if (w.treasury[c] < treasuryCostB) {
    return {
      sector,
      currentLevel,
      nextLevel,
      treasuryCostB,
      ppCost,
      canUpgrade: false,
      reasonAr: `الرصيد النقدي غير كافٍ (المطلوب ${treasuryCostB} مليار $)`,
    };
  }
  if (w.politicalPower[c] < ppCost) {
    return {
      sector,
      currentLevel,
      nextLevel,
      treasuryCostB,
      ppCost,
      canUpgrade: false,
      reasonAr: `القوة السياسية غير كافية (المطلوب ${ppCost} نقطة سياسية)`,
    };
  }

  return {
    sector,
    currentLevel,
    nextLevel,
    treasuryCostB,
    ppCost,
    canUpgrade: true,
  };
}

export function upgradeCompany(w: WorldState, c: number, sector: CompanySectorId): boolean {
  if (c < 0 || c >= w.n || !COMPANY_SECTORS.includes(sector)) return false;
  const quote = getCompanyUpgradeQuote(w, c, sector);
  if (!quote.canUpgrade || quote.nextLevel === null) return false;

  w.treasury[c] = r2(w.treasury[c] - quote.treasuryCostB);
  w.politicalPower[c] = r2(Math.max(0, w.politicalPower[c] - quote.ppCost));
  w.companies[c * COMPANY_SECTOR_COUNT + COMPANY_SECTOR_INDEX[sector]] = quote.nextLevel;
  w.stats.companyUpgrades++;

  const def = COMPANY_SECTOR_DEFS[sector];
  const id = emitEvent(
    w,
    'company_upgraded',
    c,
    -1,
    [getCause(w, c, CAUSE_SLOT.gdp)],
    quote.nextLevel,
    `${def.nameAr} (Lv ${quote.nextLevel})`,
  );
  setCause(w, c, CAUSE_SLOT.gdp, id);
  return true;
}
