import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const iranContentPack: NationContentPack = {
  id: 'irn',
  name: 'الجمهورية الإسلامية الإيرانية',
  code: 'IRN',
  leaders: [
    {
      id: 'irn_khamenei',
      name: 'علي خامنئي',
      title: 'المرشد الأعلى',
      startYear: 2000,
      endYear: null,
      portraitId: 'irn_khamenei',
      traits: [
        { name: 'عقيدة المقاومة والصلابة', description: 'إدارة ملفات النووي والنفوذ الإقليمي بمركزية عالية.', modifiers: { strategicDeterrence: 0.14, internalSecurity: 0.12, investmentRate: -0.08 } }
      ]
    }
  ],
  ministers: [
    {
      id: 'irn_ahmadinejad',
      name: 'محمود أحمدي نجاد',
      role: 'رئيس الجمهورية',
      startYear: 2005,
      endYear: 2013,
      portraitId: 'irn_ahmadinejad',
      traits: [
        { name: 'شعبوية الطاقة وتحدي الغرب', description: 'توسيع البرنامج النووي ومواجهة مباشرة للعقوبات.', modifiers: { oilRevenueMultiplier: 0.08, diplomaticInfluence: -0.09, unrestRate: 0.07 } }
      ]
    },
    {
      id: 'irn_rouhani',
      name: 'حسن روحاني',
      role: 'رئيس الجمهورية',
      startYear: 2013,
      endYear: 2021,
      portraitId: 'irn_rouhani',
      traits: [
        { name: 'دبلوماسية الاتفاق النووي', description: 'إبرام خطة العمل الشاملة ورفع مؤقت للقيود المالية.', modifiers: { diplomaticInfluence: 0.12, investmentRate: 0.09, stability: 0.05 } }
      ]
    },
    {
      id: 'irn_pezeshkian',
      name: 'مسعود بزشكيان',
      role: 'رئيس الجمهورية',
      startYear: 2024,
      endYear: null,
      portraitId: 'irn_pezeshkian',
      traits: [
        { name: 'الانفتاح التكنوقراطي والتهدئة', description: 'محاولة تخفيف العزلة الاقتصادية وإصلاح الإدارة.', modifiers: { bureaucraticEfficiency: 0.08, diplomaticInfluence: 0.09, stability: 0.06 } }
      ]
    },
    {
      id: 'irn_zarif',
      name: 'محمد جواد ظريف',
      role: 'وزير الخارجية (2013 - 2021)',
      startYear: 2013,
      endYear: 2021,
      portraitId: 'irn_zarif',
      traits: [
        { name: 'مفاوض الملف النووي', description: 'إدارة مفاوضات فيينا وبناء خطاب دولي.', modifiers: { diplomaticInfluence: 0.13, internationalStanding: 0.08 } }
      ]
    },
    {
      id: 'irn_zangeneh',
      name: 'بيجن زنغنة',
      role: 'وزير النفط (1997 - 2021)',
      startYear: 2000,
      endYear: 2021,
      portraitId: 'irn_zangeneh',
      traits: [
        { name: 'مهندس عقود الطاقة', description: 'إدارة الإنتاج والغاز في ظل الحظر.', modifiers: { oilProduction: 0.10, oilRevenueMultiplier: 0.07 } }
      ]
    },
    {
      id: 'irn_amirabdollahian',
      name: 'حسين أمير عبد اللهيان',
      role: 'وزير الخارجية (2021 - 2024)',
      startYear: 2021,
      endYear: 2024,
      portraitId: 'irn_amirabdollahian',
      traits: [
        { name: 'دبلوماسية المحور والتهدئة', description: 'تنسيق المسارات الإقليمية ومحادثات الجوار.', modifiers: { diplomaticInfluence: 0.09, strategicDeterrence: 0.05 } }
      ]
    }
  ],
  commanders: [
    {
      id: 'irn_soleimani',
      name: 'اللواء قاسم سليماني',
      rank: 'قائد فيلق القدس',
      specialty: 'special_forces',
      portraitId: 'irn_soleimani',
      traits: [
        { name: 'العمليات غير المتماثلة', description: 'إدارة الشبكات الإقليمية والعمليات الخاصة.', modifiers: { intelligenceEfficiency: 0.14, groundCombat: 0.09 } }
      ]
    },
    {
      id: 'irn_salami',
      name: 'اللواء حسين سلامي',
      rank: 'القائد العام للحرس الثوري',
      specialty: 'joint_operations',
      portraitId: 'irn_salami',
      traits: [
        { name: 'الردع الصاروخي والمسيّر', description: 'تطوير عقيدة الإغراق الصاروخي والمسيّرات.', modifiers: { strategicDeterrence: 0.14, airDefense: 0.07 } }
      ]
    },
    {
      id: 'irn_hajizadeh',
      name: 'العميد أمير علي حاجي زادة',
      rank: 'قائد القوة الجوفضائية',
      specialty: 'air_defense',
      portraitId: 'irn_hajizadeh',
      traits: [
        { name: 'هندسة الصواريخ الباليستية', description: 'توسيع دقة ومدى الصواريخ والمسيّرات.', modifiers: { strategicDeterrence: 0.15, airSuperiority: 0.06 } }
      ]
    },
    {
      id: 'irn_mousavi',
      name: 'اللواء عبد الرحيم موسوي',
      rank: 'القائد العام للجيش',
      specialty: 'armor',
      portraitId: 'irn_mousavi',
      traits: [
        { name: 'الدفاع البري التقليدي', description: 'تحديث التشكيلات البرية والدفاع الجوي النظامي.', modifiers: { groundCombat: 0.09, militaryTraining: 0.08 } }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['USA', 'ISR', 'SAU'],
    alliances: ['RUS', 'CHN', 'SYR', 'IRQ'],
    nationalStrengths: ['منظومة صواريخ باليستية ومسيّرات واسعة المدى', 'نفوذ إقليمي عبر شبكات حليفة', 'قاعدة علمية وهندسية محلية تحت الضغط'],
    structuralWeaknesses: ['عقوبات مالية وتقنية طويلة الأمد', 'تضخم وهبوط العملة وتآكل البنية التحتية', 'تحديات شرعية داخلية وتوازن الأجيال']
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'T-72S / Zulfiqar-1',
      tankVisual: { camo: 'desert', hull: 'standard', turret: 'eastern', cannon: '125mm_auto', armor: 'era_bricks' },
      fighterName: 'F-14 Tomcat / MiG-29',
      airDefenseName: 'Hawk / Rapier',
      droneMissileName: 'شهاب-3 / مهاجر-2',
      navalName: 'فرقاطات ألوند وزوارق هجومية',
      stats: { firepower: 60, protection: 56, mobility: 58, airSuperiority: 52, strategicDeterrence: 68, navalCapability: 50 }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'Zulfiqar-1M / T-72M',
      tankVisual: { camo: 'darkSand', hull: 'standard', turret: 'eastern', cannon: '125mm_auto', armor: 'era_bricks' },
      fighterName: 'Su-24MK / F-4E',
      airDefenseName: 'Tor-M1 / Raad',
      droneMissileName: 'سجيل / شاهد-129',
      navalName: 'غواصات كيلو وغواصات غدير',
      stats: { firepower: 68, protection: 64, mobility: 62, airSuperiority: 56, strategicDeterrence: 78, navalCapability: 58 }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'Karrar (تحديث الدروع)',
      tankVisual: { camo: 'darkSand', hull: 'heavy', turret: 'eastern', cannon: '125mm_auto', armor: 'slat_cage' },
      fighterName: 'F-14 / Su-24 / Kowsar',
      airDefenseName: 'Bavar-373 / Khordad-15',
      droneMissileName: 'شاهد-136 / عماد / ذو الفقار',
      navalName: 'مدمرات جماران وزوارق صاروخية',
      stats: { firepower: 77, protection: 74, mobility: 68, airSuperiority: 62, strategicDeterrence: 87, navalCapability: 66 }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'Karrar-2 (حماية نشطة)',
      tankVisual: { camo: 'urban', hull: 'heavy', turret: 'stealth', cannon: '125mm_auto', armor: 'aps_radar' },
      fighterName: 'أسطول مختلط محدّث + مسيّرات نفاثة',
      airDefenseName: 'Bavar-373 II / شبكة رادار مدمجة',
      droneMissileName: 'فتاح / خيبر شكن / أسراب مسيّرات',
      navalName: 'سفن إسناد بحري ومسيّرات بحرية',
      stats: { firepower: 85, protection: 82, mobility: 74, airSuperiority: 70, strategicDeterrence: 94, navalCapability: 74 }
    }
  ],
  decisionTree: [
    {
      id: 'irn_h_01',
      name: 'قرار إيراني 1',
      description: 'مسار استراتيجي 1 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 350,
      costPoliticalPower: 35,
      prerequisites: [],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_i_01',
      name: 'قرار إيراني 2',
      description: 'مسار استراتيجي 2 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 1,
      costDays: 50,
      costMoney: 500,
      costPoliticalPower: 45,
      prerequisites: [],
      effects: { industrialCapacity: 0.10, techLocalization: 0.08, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 1. سلبية: استنزاف سيولة الخزينة لـ 50 يوماً.'
    },
    {
      id: 'irn_m_01',
      name: 'قرار إيراني 3',
      description: 'مسار استراتيجي 3 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 650,
      costPoliticalPower: 55,
      prerequisites: [],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_h_02',
      name: 'قرار إيراني 4',
      description: 'مسار استراتيجي 4 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 800,
      costPoliticalPower: 65,
      prerequisites: ['irn_h_01'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_m_02',
      name: 'قرار إيراني 5',
      description: 'مسار استراتيجي 5 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 950,
      costPoliticalPower: 75,
      prerequisites: ['irn_m_01'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_h_03',
      name: 'قرار إيراني 6',
      description: 'مسار استراتيجي 6 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 1100,
      costPoliticalPower: 85,
      prerequisites: ['irn_h_02'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_i_02',
      name: 'قرار إيراني 7',
      description: 'مسار استراتيجي 7 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1250,
      costPoliticalPower: 35,
      prerequisites: ['irn_i_01'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 70 يوماً.'
    },
    {
      id: 'irn_i_03',
      name: 'قرار إيراني 8',
      description: 'مسار استراتيجي 8 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 45,
      prerequisites: ['irn_i_02'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'irn_m_03',
      name: 'قرار إيراني 9',
      description: 'مسار استراتيجي 9 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1550,
      costPoliticalPower: 55,
      prerequisites: ['irn_m_02'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_h_04',
      name: 'قرار إيراني 10',
      description: 'مسار استراتيجي 10 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 1700,
      costPoliticalPower: 65,
      prerequisites: ['irn_h_03'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_m_04',
      name: 'قرار إيراني 11',
      description: 'مسار استراتيجي 11 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1850,
      costPoliticalPower: 75,
      prerequisites: ['irn_m_03'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_h_05',
      name: 'قرار إيراني 12',
      description: 'مسار استراتيجي 12 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 3,
      costDays: 90,
      costMoney: 2000,
      costPoliticalPower: 85,
      prerequisites: ['irn_h_04'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_i_04',
      name: 'قرار إيراني 13',
      description: 'مسار استراتيجي 13 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2150,
      costPoliticalPower: 35,
      prerequisites: ['irn_i_03'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'irn_i_05',
      name: 'قرار إيراني 14',
      description: 'مسار استراتيجي 14 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2300,
      costPoliticalPower: 45,
      prerequisites: ['irn_i_04'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'irn_m_05',
      name: 'قرار إيراني 15',
      description: 'مسار استراتيجي 15 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 2450,
      costPoliticalPower: 55,
      prerequisites: ['irn_m_04'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_m_06',
      name: 'قرار إيراني 16',
      description: 'مسار استراتيجي 16 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 2600,
      costPoliticalPower: 65,
      prerequisites: ['irn_m_05'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_h_06',
      name: 'قرار إيراني 17',
      description: 'مسار استراتيجي 17 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 2750,
      costPoliticalPower: 75,
      prerequisites: ['irn_h_05'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_h_07',
      name: 'قرار إيراني 18',
      description: 'مسار استراتيجي 18 لإدارة الملف النووي والصناعة والردع.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['irn_h_06'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'irn_i_06',
      name: 'قرار إيراني 19',
      description: 'مسار استراتيجي 19 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3050,
      costPoliticalPower: 35,
      prerequisites: ['irn_i_05'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'irn_i_07',
      name: 'قرار إيراني 20',
      description: 'مسار استراتيجي 20 لإدارة الملف النووي والصناعة والردع.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3200,
      costPoliticalPower: 45,
      prerequisites: ['irn_i_06'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'irn_m_07',
      name: 'قرار إيراني 21',
      description: 'مسار استراتيجي 21 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 3350,
      costPoliticalPower: 55,
      prerequisites: ['irn_m_06'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'irn_m_08',
      name: 'قرار إيراني 22',
      description: 'مسار استراتيجي 22 لإدارة الملف النووي والصناعة والردع.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 3500,
      costPoliticalPower: 65,
      prerequisites: ['irn_m_07'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'irn_ev_01',
      title: 'انكشاف الملف النووي (2002)',
      approxDate: '2002-08-14',
      headline: 'طهران تحت المجهر الدولي.. سباق التخصيب والعقوبات',
      newspaperText: 'تقارير دولية تفتح ملف منشآت التخصيب وتضع الاقتصاد أمام ضغوط متصاعدة.',
      options: [
        { text: 'التفاوض الفني المحدود', description: 'تخفيف العقوبات جزئياً.', effects: { treasuryChange: -300, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'مواصلة التخصيب والتسريع', description: 'رفع الردع وتعميق العزلة.', effects: { treasuryChange: -600, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'irn_ev_02',
      title: 'الاتفاق النووي JCPOA (2015)',
      approxDate: '2015-07-14',
      headline: 'اتفاق فيينا يفتح نافذة مالية مشروطة',
      newspaperText: 'رفع جزئي للعقوبات مقابل قيود على التخصيب والرقابة.',
      options: [
        { text: 'الالتزام الكامل وجذب الاستثمار', description: 'إنعاش النفط والطيران.', effects: { treasuryChange: 900, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'الإبقاء على أولوية الصواريخ', description: 'حماية الردع الإقليمي.', effects: { treasuryChange: -300, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'irn_ev_03',
      title: 'الانسحاب الأمريكي والضغوط القصوى (2018)',
      approxDate: '2018-05-08',
      headline: 'عودة العقوبات النفطية والمصرفية',
      newspaperText: 'تراجع حاد في صادرات النفط واختبار الاقتصاد المقاوم.',
      options: [
        { text: 'توسيع المقايضة والشرق', description: 'التحول نحو آسيا.', effects: { treasuryChange: -500, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'توسيع التخصيب والردع', description: 'رفع مستوى التوتر.', effects: { treasuryChange: -700, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'irn_ev_04',
      title: 'اتفاق بكين مع الرياض (2023)',
      approxDate: '2023-03-10',
      headline: 'عودة العلاقات الدبلوماسية في الخليج',
      newspaperText: 'تفاهم إقليمي لخفض التصعيد وحماية الممرات.',
      options: [
        { text: 'تثبيت التهدئة والتجارة', description: 'فتح السفارات.', effects: { treasuryChange: 400, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'حذر أمني مع تواصل محدود', description: 'إبقاء الجاهزية.', effects: { treasuryChange: -100, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'irn_ev_05',
      title: 'مواجهة 2024 وتوازن الردع',
      approxDate: '2024-04-14',
      headline: 'تبادل رسائل صاروخية وجوية في الإقليم',
      newspaperText: 'اختبار حقيقي لمنظومات الدفاع الجوي والإنذار.',
      options: [
        { text: 'ضبط إيقاع التصعيد', description: 'تجنب حرب شاملة.', effects: { treasuryChange: -400, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'رفع الجاهزية الصاروخية', description: 'توسيع المخزون.', effects: { treasuryChange: -800, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'irn_ev_06',
      title: 'إصلاح الطاقة والعملة (2025)',
      approxDate: '2025-02-01',
      headline: 'مواجهة عجز الكهرباء والغاز',
      newspaperText: 'ضغط على الصناعة والمنازل يستدعي إصلاحاً.',
      options: [
        { text: 'تحديث الشبكات والغاز', description: 'استثمار طويل الأمد.', effects: { treasuryChange: -600, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'ترشيد فوري ودعم مستهدف', description: 'تخفيف الاحتقان.', effects: { treasuryChange: -300, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    }
  ]
};
