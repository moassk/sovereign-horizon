import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const russiaContentPack: NationContentPack = {
  id: 'rus',
  name: 'الاتحاد الروسي',
  code: 'RUS',
  leaders: [
    {
      id: 'rus_putin',
      name: 'فلاديمير بوتين',
      title: 'رئيس الاتحاد الروسي',
      startYear: 2000,
      endYear: 2008,
      portraitId: 'rus_putin',
      traits: [
        { name: 'إعادة بناء الدولة والردع', description: 'مركزية القرار وتحديث الثالوث النووي.', modifiers: { strategicDeterrence: 0.16, internalSecurity: 0.12, investmentRate: -0.06 } }
      ]
    },
    {
      id: 'rus_medvedev',
      name: 'ديمتري ميدفيديف',
      title: 'رئيس الاتحاد الروسي',
      startYear: 2008,
      endYear: 2012,
      portraitId: 'rus_medvedev',
      traits: [
        { name: 'تحديث الجيش والرقمنة', description: 'إطلاق إصلاحات عسكرية واقتصادية مؤقتة.', modifiers: { militaryTraining: 0.08, researchSpeed: 0.07 } }
      ]
    },
    // عودة بوتين: نفس أسماء السمات بلا معدِّلات كي لا تُحتسب مكافآت عام 2000 مرتين
    {
      id: 'rus_putin_2012',
      name: 'فلاديمير بوتين',
      title: 'رئيس الاتحاد الروسي',
      startYear: 2012,
      endYear: null,
      portraitId: 'rus_putin',
      traits: [
        { name: 'إعادة بناء الدولة والردع', description: 'مركزية القرار وتحديث الثالوث النووي.', modifiers: {} }
      ]
    }
  ],
  ministers: [
    {
      id: 'rus_lavrov',
      name: 'سيرغي لافروف',
      role: 'وزير الخارجية (2004 - حالياً)',
      startYear: 2004,
      endYear: null,
      portraitId: 'rus_lavrov',
      traits: [
        { name: 'دبلوماسية تعددية الأقطاب', description: 'إدارة التوازنات الدولية ومجلس الأمن.', modifiers: { diplomaticInfluence: 0.12, internationalStanding: 0.08 } }
      ]
    },
    {
      id: 'rus_shoigu',
      name: 'سيرغي شويغو',
      role: 'وزير الدفاع السابق / مجلس الأمن',
      startYear: 2012,
      endYear: 2024,
      portraitId: 'rus_shoigu',
      traits: [
        { name: 'إعادة انتشار القوات', description: 'توسيع القواعد والعمليات الخارجية.', modifiers: { groundCombat: 0.08, defenseBudgetCost: 0.07 } }
      ]
    },
    {
      id: 'rus_belousov',
      name: 'أندريه بيلوسوف',
      role: 'وزير الدفاع (2024 - حالياً)',
      startYear: 2024,
      endYear: null,
      portraitId: 'rus_belousov',
      traits: [
        { name: 'اقتصاد الحرب والكفاءة الصناعية', description: 'ضبط كلفة التسليح والابتكار الدفاعي.', modifiers: { defenseProcurementCost: -0.09, industrialCapacity: 0.09 } }
      ]
    }
  ],
  commanders: [
    {
      id: 'rus_gerasimov',
      name: 'الجنرال فاليري غيراسيموف',
      rank: 'رئيس هيئة الأركان العامة',
      specialty: 'joint_operations',
      portraitId: 'rus_gerasimov',
      traits: [
        { name: 'الحرب الهجينة والمدفعية', description: 'تنسيق العمليات الكبرى والردع.', modifiers: { commandEfficiency: 0.11, groundCombat: 0.09 } }
      ]
    },
    {
      id: 'rus_surovikin',
      name: 'الجنرال سيرغي سوروفيكين',
      rank: 'قائد عمليات سابق',
      specialty: 'armor',
      portraitId: 'rus_surovikin',
      traits: [
        { name: 'التحصين الدفاعي العميق', description: 'بناء خطوط دفاع متعددة الطبقات.', modifiers: { groundCombat: 0.12, airDefense: 0.07 } }
      ]
    },
    {
      id: 'rus_moiseev',
      name: 'الأدميرال ألكسندر مويسيف',
      rank: 'قائد البحرية الروسية',
      specialty: 'naval',
      portraitId: 'rus_moiseev',
      traits: [
        { name: 'الردع البحري والغواصات', description: 'تحديث الغواصات الاستراتيجية.', modifiers: { navalPower: 0.10, strategicDeterrence: 0.09 } }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['USA', 'NATO'],
    alliances: ['CHN', 'IRN', 'BLR', 'SYR'],
    nationalStrengths: ['ترسانة نووية وصاروخية هائلة', 'عمق في الطاقة والغذاء والمعادن', 'خبرة في الحرب الإلكترونية والمدفعية'],
    structuralWeaknesses: ['ضغوط العقوبات والقيود التقنية الغربية', 'تحديات ديموغرافية وتنويع اقتصادي', 'استنزاف مالي وبشري في الحروب الطويلة']
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'T-80U / T-72B',
      tankVisual: { camo: 'olive', hull: 'standard', turret: 'eastern', cannon: '125mm_auto', armor: 'era_bricks' },
      fighterName: 'Su-27 / MiG-29',
      airDefenseName: 'S-300PM / Buk-M1',
      droneMissileName: 'إسكندر-M (بدايات)',
      navalName: 'طرادات كيروف وغواصات أكولا',
      stats: { firepower: 74, protection: 70, mobility: 72, airSuperiority: 75, strategicDeterrence: 92, navalCapability: 76 }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'T-90A',
      tankVisual: { camo: 'olive', hull: 'standard', turret: 'eastern', cannon: '125mm_auto', armor: 'era_bricks' },
      fighterName: 'Su-30SM / MiG-31BM',
      airDefenseName: 'S-400 Triumf / Pantsir-S1',
      droneMissileName: 'إسكندر-M / كاليبر',
      navalName: 'فرقاطات أدميرال غورشكوف (بدايات)',
      stats: { firepower: 81, protection: 78, mobility: 76, airSuperiority: 82, strategicDeterrence: 95, navalCapability: 80 }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'T-72B3M / T-90M Proryv',
      tankVisual: { camo: 'olive', hull: 'heavy', turret: 'eastern', cannon: '125mm_auto', armor: 'slat_cage' },
      fighterName: 'Su-35S / Su-34',
      airDefenseName: 'S-400 / Tor-M2',
      droneMissileName: 'أورلان-10 / كينجال / تسيركون',
      navalName: 'غواصات ياسن + غورشكوف',
      stats: { firepower: 87, protection: 84, mobility: 79, airSuperiority: 86, strategicDeterrence: 97, navalCapability: 84 }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'T-90M-25 / T-14 Armata (دفعات محدودة)',
      tankVisual: { camo: 'urban', hull: 'heavy', turret: 'stealth', cannon: '125mm_auto', armor: 'aps_radar' },
      fighterName: 'Su-57 / Su-35S',
      airDefenseName: 'S-500 Prometheus / S-400',
      droneMissileName: 'لانسيت / جيران / صواريخ فرط صوتية',
      navalName: 'غواصات بوري-A وياسن-M',
      stats: { firepower: 92, protection: 88, mobility: 82, airSuperiority: 89, strategicDeterrence: 98, navalCapability: 87 }
    }
  ],
  decisionTree: [
    {
      id: 'rus_h_01',
      name: 'قرار روسي 1',
      description: 'مسار استراتيجي 1 للردع النووي والصناعة والطاقة.',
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
      id: 'rus_i_01',
      name: 'قرار روسي 2',
      description: 'مسار استراتيجي 2 للردع النووي والصناعة والطاقة.',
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
      id: 'rus_m_01',
      name: 'قرار روسي 3',
      description: 'مسار استراتيجي 3 للردع النووي والصناعة والطاقة.',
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
      id: 'rus_h_02',
      name: 'قرار روسي 4',
      description: 'مسار استراتيجي 4 للردع النووي والصناعة والطاقة.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 800,
      costPoliticalPower: 65,
      prerequisites: ['rus_h_01'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'rus_m_02',
      name: 'قرار روسي 5',
      description: 'مسار استراتيجي 5 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 950,
      costPoliticalPower: 75,
      prerequisites: ['rus_m_01'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'rus_h_03',
      name: 'قرار روسي 6',
      description: 'مسار استراتيجي 6 للردع النووي والصناعة والطاقة.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 1100,
      costPoliticalPower: 85,
      prerequisites: ['rus_h_02'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'rus_i_02',
      name: 'قرار روسي 7',
      description: 'مسار استراتيجي 7 للردع النووي والصناعة والطاقة.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1250,
      costPoliticalPower: 35,
      prerequisites: ['rus_i_01'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 70 يوماً.'
    },
    {
      id: 'rus_i_03',
      name: 'قرار روسي 8',
      description: 'مسار استراتيجي 8 للردع النووي والصناعة والطاقة.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 45,
      prerequisites: ['rus_i_02'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'rus_m_03',
      name: 'قرار روسي 9',
      description: 'مسار استراتيجي 9 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1550,
      costPoliticalPower: 55,
      prerequisites: ['rus_m_02'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'rus_h_04',
      name: 'قرار روسي 10',
      description: 'مسار استراتيجي 10 للردع النووي والصناعة والطاقة.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 1700,
      costPoliticalPower: 65,
      prerequisites: ['rus_h_03'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'rus_m_04',
      name: 'قرار روسي 11',
      description: 'مسار استراتيجي 11 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1850,
      costPoliticalPower: 75,
      prerequisites: ['rus_m_03'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'rus_h_05',
      name: 'قرار روسي 12',
      description: 'مسار استراتيجي 12 للردع النووي والصناعة والطاقة.',
      path: 'historical',
      era: 3,
      costDays: 90,
      costMoney: 2000,
      costPoliticalPower: 85,
      prerequisites: ['rus_h_04'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'rus_i_04',
      name: 'قرار روسي 13',
      description: 'مسار استراتيجي 13 للردع النووي والصناعة والطاقة.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2150,
      costPoliticalPower: 35,
      prerequisites: ['rus_i_03'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'rus_i_05',
      name: 'قرار روسي 14',
      description: 'مسار استراتيجي 14 للردع النووي والصناعة والطاقة.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2300,
      costPoliticalPower: 45,
      prerequisites: ['rus_i_04'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'rus_m_05',
      name: 'قرار روسي 15',
      description: 'مسار استراتيجي 15 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 2450,
      costPoliticalPower: 55,
      prerequisites: ['rus_m_04'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'rus_m_06',
      name: 'قرار روسي 16',
      description: 'مسار استراتيجي 16 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 2600,
      costPoliticalPower: 65,
      prerequisites: ['rus_m_05'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'rus_h_06',
      name: 'قرار روسي 17',
      description: 'مسار استراتيجي 17 للردع النووي والصناعة والطاقة.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 2750,
      costPoliticalPower: 75,
      prerequisites: ['rus_h_05'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'rus_h_07',
      name: 'قرار روسي 18',
      description: 'مسار استراتيجي 18 للردع النووي والصناعة والطاقة.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['rus_h_06'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'rus_i_06',
      name: 'قرار روسي 19',
      description: 'مسار استراتيجي 19 للردع النووي والصناعة والطاقة.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3050,
      costPoliticalPower: 35,
      prerequisites: ['rus_i_05'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'rus_i_07',
      name: 'قرار روسي 20',
      description: 'مسار استراتيجي 20 للردع النووي والصناعة والطاقة.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3200,
      costPoliticalPower: 45,
      prerequisites: ['rus_i_06'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'rus_m_07',
      name: 'قرار روسي 21',
      description: 'مسار استراتيجي 21 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 3350,
      costPoliticalPower: 55,
      prerequisites: ['rus_m_06'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'rus_m_08',
      name: 'قرار روسي 22',
      description: 'مسار استراتيجي 22 للردع النووي والصناعة والطاقة.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 3500,
      costPoliticalPower: 65,
      prerequisites: ['rus_m_07'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'rus_ev_01',
      title: 'إصلاحات الطاقة وسداد الديون (2000 - 2006)',
      approxDate: '2006-08-22',
      headline: 'موسكو تستعيد احتياطياتها النقدية',
      newspaperText: 'ارتفاع أسعار الطاقة يعزز الموازنة والاحتياطيات.',
      options: [
        { text: 'تأسيس صندوق سيادي للطاقة', description: 'حماية الاستقرار.', effects: { treasuryChange: 1200, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'توسيع الإنفاق الدفاعي', description: 'بدء التحديث.', effects: { treasuryChange: -600, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'rus_ev_02',
      title: 'حرب جورجيا (2008)',
      approxDate: '2008-08-08',
      headline: 'اختبار سريع للجاهزية العسكرية',
      newspaperText: 'إبراز الحاجة لتسريع إصلاح القيادة والاتصالات.',
      options: [
        { text: 'إصلاح هيكلي للجيش', description: 'رفع الكفاءة.', effects: { treasuryChange: -700, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تثبيت النفوذ الحدودي', description: 'دعم الأقاليم.', effects: { treasuryChange: -500, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'rus_ev_03',
      title: 'ضم القرم وعقوبات 2014',
      approxDate: '2014-03-18',
      headline: 'تحول حاد في العلاقات مع الغرب',
      newspaperText: 'عقوبات مالية وتقنية تدفع نحو إحلال الواردات.',
      options: [
        { text: 'الزراعة والبدائل المحلية', description: 'أمن غذائي.', effects: { treasuryChange: -600, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تعميق الشراكة مع الصين', description: 'توجيه الصادرات.', effects: { treasuryChange: 400, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'rus_ev_04',
      title: 'التدخل العسكري في سوريا (2015)',
      approxDate: '2015-09-30',
      headline: 'عودة النفوذ العسكري للشرق الأوسط',
      newspaperText: 'اختبار منظومات الدفاع الجوي والذخائر.',
      options: [
        { text: 'تثبيت القواعد البحرية والجوية', description: 'نفوذ متوسطي.', effects: { treasuryChange: -800, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تسوية سياسية إقليمية', description: 'تقليل الكلفة.', effects: { treasuryChange: -300, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'rus_ev_05',
      title: 'حرب أوكرانيا وتعبئة الصناعة (2022 - 2024)',
      approxDate: '2022-02-24',
      headline: 'اقتصاد حرب ومسيّرات ومدفعية',
      newspaperText: 'إعادة توجيه المصانع واللوجستيات نحو آسيا.',
      options: [
        { text: 'توسيع خطوط الذخائر والمسيّرات', description: 'استنزاف مستمر.', effects: { treasuryChange: -1800, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تثبيت خطوط الدفاع والاحتياطي', description: 'إدارة الموارد.', effects: { treasuryChange: -1100, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'rus_ev_06',
      title: 'ممر الشمال والجنوب والطاقة (2025)',
      approxDate: '2025-05-01',
      headline: 'ربط بحر قزوين بالمحيط الهندي',
      newspaperText: 'تطوير بدائل النقل البحري والسككي.',
      options: [
        { text: 'استثمار مشترك في الموانئ', description: 'نفاذ تجاري.', effects: { treasuryChange: -600, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تعزيز خطوط الغاز الآسيوية', description: 'عوائد طويلة.', effects: { treasuryChange: 500, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    }
  ]
};
