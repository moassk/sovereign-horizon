import { COUNTRY_BY_ID } from '../countries';
import type { CountryId, CountryMetadata } from '../types';
import type {
  DefenseIndustryLevel,
  HistoricalWeaponSystem,
  PortraitFallbackStyle,
  TankDesignConfig,
} from './extendedTypes';
import type { CountryProfile, FocusNode, MilitaryCommander, PoliticalLeader } from './types';

function headRoleAr(c: CountryMetadata): string {
  if (
    c.countryId === 'GBR' ||
    c.countryId === 'JPN' ||
    c.countryId === 'ESP' ||
    c.countryId === 'MAR' ||
    c.countryId === 'JOR'
  ) {
    return 'رئيس الحكومة التنفيذية';
  }
  if (c.gov === 'dem') return 'رئيس الدولة المنتخب';
  if (c.gov === 'auth') return 'رئيس الدولة والقائد الأعلى';
  return 'رئيس الجمهورية';
}

function defaultPortraitStyle(c: CountryMetadata): PortraitFallbackStyle {
  if (c.bloc === 'gcc') return 'gulf_bisht';
  if (c.bloc === 'iran') return 'turban_cloak';
  if (c.gov === 'auth' && c.geoRegion === 'mena') return 'military_uniform';
  return 'western_suit';
}

function inferIndustryLevel(c: CountryMetadata): DefenseIndustryLevel {
  if (['DEU', 'FRA', 'GBR', 'JPN', 'ISR'].includes(c.countryId)) return 3;
  if (['IND', 'KOR', 'ITA', 'SWE', 'BRA', 'UKR'].includes(c.countryId)) return 2;
  if (c.aiTier <= 2 && c.gdpBillions >= 40) return 1;
  return 0;
}

function inferSupplier(c: CountryMetadata): CountryId {
  if (['DEU', 'FRA', 'GBR', 'JPN', 'ISR', 'SWE', 'ITA', 'KOR', 'IND', 'BRA'].includes(c.countryId)) {
    return c.countryId;
  }
  if (c.bloc === 'west') return 'USA';
  if (c.bloc === 'gcc') return 'USA';
  if (c.bloc === 'cis') return 'RUS';
  if (c.bloc === 'china') return 'CHN';
  if (c.bloc === 'iran') return 'IRN';
  return c.doctrine === 'c' ? 'RUS' : 'USA';
}

function buildGenericTank(c: CountryMetadata): TankDesignConfig {
  const eastern = c.bloc === 'cis' || c.bloc === 'china' || c.bloc === 'iran' || c.doctrine === 'c';
  const camo =
    c.geoRegion === 'mena' ? 'desert' : c.bloc === 'west' ? 'natoGrey' : 'olive';
  return {
    nameAr: eastern ? 'دبابة قتال رئيسية (طراز شرقي)' : 'دبابة قتال رئيسية (طراز غربي)',
    camo,
    hull: c.aiTier === 1 ? 'heavy' : 'standard',
    turret: eastern ? 'eastern' : 'western',
    cannon: eastern ? '125mm_auto' : '120mm',
    armor: c.aiTier === 1 ? 'era_bricks' : 'none',
  };
}

function buildGenericArsenal(c: CountryMetadata, tank: TankDesignConfig): HistoricalWeaponSystem[] {
  const mainSupplier = inferSupplier(c);
  const secondary: CountryId =
    mainSupplier === 'USA' ? 'FRA' : mainSupplier === 'RUS' ? 'CHN' : mainSupplier;
  return [
    {
      id: `${c.countryId.toLowerCase()}_mbt`,
      nameAr: `${tank.nameAr} (${mainSupplier})`,
      category: 'tank',
      originCountryId: mainSupplier,
      arsenalShare: 0.45,
      tankPreset: tank,
    },
    {
      id: `${c.countryId.toLowerCase()}_air`,
      nameAr: `مقاتلات تفوق جوي (${mainSupplier})`,
      category: 'air',
      originCountryId: mainSupplier,
      arsenalShare: 0.35,
    },
    {
      id: `${c.countryId.toLowerCase()}_ad`,
      nameAr: `بطاريات دفاع جوي (${secondary})`,
      category: 'ad',
      originCountryId: secondary,
      arsenalShare: 0.2,
    },
  ];
}

function buildGenericLeaders(c: CountryMetadata): PoliticalLeader[] {
  const style = defaultPortraitStyle(c);
  return [
    {
      id: `${c.countryId}_hos`,
      portraitId: `${c.countryId.toLowerCase()}_hos`,
      fallbackStyle: style,
      nameAr: c.countryId === 'PSE' ? 'ياسر عرفات' : `قيادة ${c.nameAr} التنفيذية`,
      roleAr: c.countryId === 'PSE' ? 'رئيس السلطة الفلسطينية' : headRoleAr(c),
      isHeadOfState: true,
      traitAr: c.gov === 'dem' ? 'توافق برلماني ومؤسسي' : 'مركزية القرار التنفيذي',
      traitBadgesAr: ['+0.15 استقرار شهري'],
      bonuses: { stabilityMonthly: 0.15, gdpGrowthPct: c.aiTier === 1 ? 0.2 : 0.1 },
    },
    {
      id: `${c.countryId}_fin`,
      portraitId: `${c.countryId.toLowerCase()}_fin`,
      fallbackStyle: style === 'gulf_bisht' ? 'gulf_bisht' : 'western_suit',
      nameAr: `وزير المالية والاقتصاد`,
      roleAr: 'وزارة المالية والتخطيط',
      traitAr: 'إدارة الميزانية والسياسة النقدية',
      traitBadgesAr: ['+0.2% نمو'],
      bonuses: { gdpGrowthPct: 0.2 },
    },
    {
      id: `${c.countryId}_def`,
      portraitId: `${c.countryId.toLowerCase()}_def`,
      fallbackStyle: 'military_uniform',
      nameAr: `وزير الدفاع الوطني`,
      roleAr: 'وزارة الدفاع',
      traitAr: 'رفع الجاهزية القتالية واللوجستية',
      traitBadgesAr: ['-8% كلفة تسليح'],
      bonuses: { defenseEfficiency: 0.08 },
    },
    {
      id: `${c.countryId}_fm`,
      portraitId: `${c.countryId.toLowerCase()}_fm`,
      fallbackStyle: style === 'gulf_bisht' ? 'gulf_bisht' : 'western_suit',
      nameAr: `وزير الشؤون الخارجية`,
      roleAr: 'وزارة الخارجية',
      traitAr: 'توسيع الشراكات والتحالفات الدولية',
      traitBadgesAr: ['+14% دبلوماسية'],
      bonuses: { diplomacyBonus: 0.14 },
    },
  ];
}

function buildGenericCommanders(c: CountryMetadata): MilitaryCommander[] {
  return [
    {
      id: `${c.countryId}_cmd_chief`,
      portraitId: `${c.countryId.toLowerCase()}_cmd_chief`,
      fallbackStyle: 'military_uniform',
      nameAr: `رئيس الأركان العامة (${c.nameAr})`,
      rankAr: 'فريق أول ركن',
      specialtyAr: 'إدارة العمليات المشتركة والإمداد',
      combatBonus: 0.09,
      supplyBonus: 0.13,
      airDefenseBonus: 0.05,
    },
    {
      id: `${c.countryId}_cmd_ground`,
      portraitId: `${c.countryId.toLowerCase()}_cmd_ground`,
      fallbackStyle: 'military_uniform',
      nameAr: `قائد القوات البرية والمدرعة`,
      rankAr: 'فريق ركن',
      specialtyAr: 'المناورة المدرعة والهجوم البري',
      combatBonus: 0.13,
      supplyBonus: 0.07,
    },
    {
      id: `${c.countryId}_cmd_air`,
      portraitId: `${c.countryId.toLowerCase()}_cmd_air`,
      fallbackStyle: 'military_uniform',
      nameAr: `قائد القوات الجوية والدفاع الجوي`,
      rankAr: 'فريق طيار',
      specialtyAr: 'الاعتراض الجوي وحماية الأجواء',
      combatBonus: 0.11,
      supplyBonus: 0.08,
      airDefenseBonus: 0.14,
    },
  ];
}

function buildGenericFocusTree(c: CountryMetadata): FocusNode[] {
  const id = c.countryId.toLowerCase();
  const scale = c.aiTier === 1 ? 1.5 : c.aiTier === 2 ? 1.0 : 0.6;
  const f = (n: number) => Math.max(1, Math.round(n * scale));
  const a = (n: number) => Math.max(15, Math.round(n * scale));

  return [
    // Branch 1: Economic Stabilization & Reform (4 nodes)
    {
      id: `${id}_econ_fiscal`,
      branch: 'historical',
      branchAr: 'الاستقرار والإصلاح المالي',
      tier: 1,
      nameAr: 'حزمة الانضباط المالي ومكافحة التضخم',
      descriptionAr: 'ضبط الإنفاق العام وتقليص العجز لخفض التضخم وتحسين ثقة المستثمرين.',
      durationDays: 65,
      prerequisites: [],
      effects: { debtDelta: -6, inflationDelta: -1.5, stabilityDelta: 2 },
      effectSummaryAr: ['-6% دين عام', '-1.5% تضخم', '+2 استقرار'],
    },
    {
      id: `${id}_econ_trade`,
      branch: 'historical',
      branchAr: 'الاستقرار والإصلاح المالي',
      tier: 2,
      nameAr: 'اتفاقيات التجارة الإقليمية وجذب الاستثمار',
      descriptionAr: 'تسهيل حركة الصادرات والواردات وفتح ممرات استثمارية جديدة مع الشركاء.',
      durationDays: 80,
      prerequisites: [`${id}_econ_fiscal`],
      effects: { baseGrowthDelta: 0.45, relationsScope: 'neighbors', relationsDelta: 10 },
      effectSummaryAr: ['+0.45% نمو هيكلي', '+10 علاقات مع الجوار'],
    },
    {
      id: `${id}_econ_banking`,
      branch: 'historical',
      branchAr: 'الاستقرار والإصلاح المالي',
      tier: 3,
      nameAr: 'تحديث القطاع المصرفي وسداد الديون',
      descriptionAr: 'إعادة هيكلة الدين السيادي وتعزيز احتياطيات البنك المركزي.',
      durationDays: 95,
      prerequisites: [`${id}_econ_trade`],
      mutuallyExclusive: [`${id}_ind_mega_stimulus`],
      effects: { debtDelta: -12, baseGrowthDelta: 0.35, stabilityDelta: 3 },
      effectSummaryAr: ['-12% دين عام', '+0.35% نمو', '+3 استقرار (حصري مع التحفيز الصناعي الضخم)'],
    },
    {
      id: `${id}_econ_global_hub`,
      branch: 'historical',
      branchAr: 'الاستقرار والإصلاح المالي',
      tier: 4,
      nameAr: 'التكامل في الأسواق العالمية',
      descriptionAr: 'ترسيخ مكانة الدولة كمركز تجاري ومالي إقليمي جاذب للاستثمارات طويلة الأجل.',
      durationDays: 110,
      prerequisites: [`${id}_econ_banking`],
      effects: {
        baseGrowthDelta: 0.6,
        gdpPctBoost: 0.045,
        relationsScope: 'major',
        relationsDelta: 10,
        stabilityDelta: 3,
      },
      effectSummaryAr: ['+0.6% نمو هيكلي', '+4.5% ناتج فوري', '+10 علاقات دولية', '+3 استقرار'],
    },

    // Branch 2: Industrial Modernization (4 nodes)
    {
      id: `${id}_ind_grid`,
      branch: 'industrial',
      branchAr: 'التحديث الصناعي والدفاعي',
      tier: 1,
      nameAr: 'توسعة شبكات الطاقة والنقل الوطني',
      descriptionAr: 'رفع كفاءة محطات الكهرباء والطرق السريعة والموانئ لدعم الإنتاج الصناعي.',
      durationDays: 75,
      prerequisites: [],
      effects: { baseGrowthDelta: 0.4, energyDelta: 5, debtDelta: 4 },
      effectSummaryAr: ['+0.4% نمو هيكلي', '+5 ميزان الطاقة', '+4% دين عام'],
    },
    {
      id: `${id}_ind_manufacturing`,
      branch: 'industrial',
      branchAr: 'التحديث الصناعي والدفاعي',
      tier: 2,
      nameAr: 'المناطق الصناعية والتجميع المرخّص',
      descriptionAr: 'دعم المصانع الوطنية وتخفيض الاعتماد على السلع المستوردة.',
      durationDays: 85,
      prerequisites: [`${id}_ind_grid`],
      effects: { baseGrowthDelta: 0.5, gdpPctBoost: 0.025, debtDelta: 4.5, inflationDelta: 0.6, industryLevelUp: true },
      effectSummaryAr: ['ترقية الصناعة الدفاعية +1', '+0.5% نمو', '+2.5% ناتج فوري', '+4.5% دين عام'],
    },
    {
      id: `${id}_ind_mega_stimulus`,
      branch: 'industrial',
      branchAr: 'التحديث الصناعي والدفاعي',
      tier: 3,
      nameAr: 'خطة التحفيز الصناعي والتقني الضخم',
      descriptionAr: 'تمويل قفزة صناعية واسعة في الصناعات الثقيلة والإلكترونيات عبر استثمار حكومي جريء.',
      durationDays: 100,
      prerequisites: [`${id}_ind_manufacturing`],
      mutuallyExclusive: [`${id}_econ_banking`],
      effects: { baseGrowthDelta: 0.75, gdpPctBoost: 0.055, debtDelta: 9, inflationDelta: 1.2 },
      effectSummaryAr: ['+0.75% نمو هيكلي', '+5.5% ناتج فوري', '+9% دين عام (حصري مع سداد الديون)'],
    },
    {
      id: `${id}_ind_defense_base`,
      branch: 'industrial',
      branchAr: 'التحديث الصناعي والدفاعي',
      tier: 4,
      nameAr: 'قاعدة الصناعات الدفاعية والتطوير الوطني',
      descriptionAr: 'إنشاء خطوط إنتاج ومراكز أبحاث محلية للذخائر الموجهة والمدرعات والمسيّرات.',
      durationDays: 110,
      prerequisites: [`${id}_ind_mega_stimulus`],
      effects: {
        forceAdds: { mech: f(4), armor: f(3) },
        missilesAdd: a(55),
        dronesAdd: a(110),
        debtDelta: 5,
        industryLevelUp: true,
      },
      effectSummaryAr: ['ترقية الصناعة الدفاعية +1', `+${f(4)} مشاة، +${f(3)} مدرعات`, `+${a(55)} صاروخ`],
    },

    // Branch 3: Defense & Regional Deterrence (4 nodes)
    {
      id: `${id}_det_readiness`,
      branch: 'deterrence',
      branchAr: 'الجاهزية والردع الدفاعي',
      tier: 1,
      nameAr: 'رفع الجاهزية القتالية والتعبئة المهنية',
      descriptionAr: 'تدريب مكثف للقوات البرية وتحديث منظومات القيادة والسيطرة.',
      durationDays: 65,
      prerequisites: [],
      effects: { forceAdds: { mech: f(5), sof: f(2) }, milSpendDelta: 0.35, stabilityDelta: 2 },
      effectSummaryAr: [`+${f(5)} مشاة آلية، +${f(2)} قوات خاصة`, '+0.35% إنفاق دفاعي', '+2 استقرار'],
    },
    {
      id: `${id}_det_air_defense`,
      branch: 'deterrence',
      branchAr: 'الجاهزية والردع الدفاعي',
      tier: 2,
      nameAr: 'مظلة الدفاع الجوي والرادارات',
      descriptionAr: 'تحصين الأجواء الوطنية ببطاريات دفاع جوي وذخائر اعتراضية متقدمة.',
      durationDays: 85,
      prerequisites: [`${id}_det_readiness`],
      effects: { forceAdds: { ad: f(4) }, interceptorsAdd: a(140), debtDelta: 4 },
      effectSummaryAr: [`+${f(4)} دفاع جوي`, `+${a(140)} صاروخ اعتراضي`, '+4% دين عام'],
    },
    {
      id: `${id}_det_air_naval`,
      branch: 'deterrence',
      branchAr: 'الجاهزية والردع الدفاعي',
      tier: 3,
      nameAr: 'تحديث القوة الجوية والبحرية',
      descriptionAr: 'تطوير قدرات الضربة البعيدة والإسقاط العسكري لحماية المصالح الاستراتيجية.',
      durationDays: 100,
      prerequisites: [`${id}_det_air_defense`],
      effects: { forceAdds: { air: f(4), naval: f(3) }, missilesAdd: a(70), dronesAdd: a(90), debtDelta: 5 },
      effectSummaryAr: [`+${f(4)} سلاح جو، +${f(3)} بحرية`, `+${a(70)} صاروخ، +${a(90)} مسيّرة`, '+5% دين عام'],
    },
    {
      id: `${id}_det_doctrine`,
      branch: 'deterrence',
      branchAr: 'الجاهزية والردع الدفاعي',
      tier: 4,
      nameAr: 'الردع الاستراتيجي الشامل',
      descriptionAr: 'تكامل جميع أفرع القوات المسلحة مع مخزون استراتيجي كامل للعمليات طويلة الأمد.',
      durationDays: 115,
      prerequisites: [`${id}_det_air_naval`],
      effects: {
        forceAdds: { armor: f(4), air: f(3), ad: f(3) },
        missilesAdd: a(100),
        interceptorsAdd: a(160),
        stabilityDelta: 4,
        debtDelta: 5,
      },
      effectSummaryAr: [`+${f(4)} مدرعات، +${f(3)} جو، +${f(3)} دفاع جوي`, `+${a(100)} صاروخ، +${a(160)} اعتراضي`],
    },
  ];
}

const fallbackCache = new Map<CountryId, CountryProfile>();

export function buildFallbackProfile(countryId: CountryId): CountryProfile {
  const existing = fallbackCache.get(countryId);
  if (existing) return existing;
  const c = COUNTRY_BY_ID[countryId];
  if (!c) {
    throw new Error(`Unknown countryId for profile: ${countryId}`);
  }
  const defaultTank = buildGenericTank(c);
  const profile: CountryProfile = {
    countryId: c.countryId,
    eraTitleAr: `${c.nameAr} — عام 2000`,
    summaryAr: c.countryId === 'PSE'
      ? 'تقود فلسطين تحت الاحتلال عام 2000: أرض مقسومة، وشرطة بلا جيش، وأموال ضرائب تجمعها إسرائيل. التاريخ يمشي كما وقع، وقراراتك هي التي تغيّره. أمامك ثلاثة طرق صعبة إلى التحرر.'
      : `ملف قيادي واستراتيجي جاهز لقيادة ${c.nameAr} منذ مطلع عام 2000 عبر إصلاح الاقتصاد وبناء القوة الإقليمية.`,
    initialIndustryLevel: inferIndustryLevel(c),
    defaultTankVisual: defaultTank,
    arsenal: buildGenericArsenal(c, defaultTank),
    politicalLeaders: buildGenericLeaders(c),
    militaryCommanders: buildGenericCommanders(c),
    focusTree: buildGenericFocusTree(c),
  };
  fallbackCache.set(countryId, profile);
  return profile;
}
