import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const uaeContentPack: NationContentPack = {
  id: 'are',
  name: 'الإمارات العربية المتحدة',
  code: 'ARE',
  leaders: [
    {
      id: 'are_zayed',
      name: 'الشيخ زايد بن سلطان آل نهيان',
      title: 'رئيس الدولة',
      startYear: 2000,
      endYear: 2004,
      portraitId: 'are_zayed',
      traits: [
        { name: 'مأسسة الاتحاد والتوازن', description: 'ترسيخ الاستقرار والعمل الخليجي المشترك.', modifiers: { stability: 0.14, diplomaticInfluence: 0.12 } }
      ]
    },
    {
      id: 'are_khalifa',
      name: 'الشيخ خليفة بن زايد آل نهيان',
      title: 'رئيس الدولة',
      startYear: 2004,
      endYear: 2022,
      portraitId: 'are_khalifa',
      traits: [
        { name: 'النهضة المالية والسيادية', description: 'توسيع الصناديق السيادية والبنية التحتية.', modifiers: { investmentRate: 0.16, industrialCapacity: 0.11 } }
      ]
    },
    {
      id: 'are_mbz',
      name: 'الشيخ محمد بن زايد آل نهيان',
      title: 'رئيس الدولة',
      startYear: 2022,
      endYear: null,
      portraitId: 'are_mbz',
      traits: [
        { name: 'القوة الذكية والصناعة الدفاعية', description: 'بناء منظومة إيدج والنفوذ اللوجستي والفضائي.', modifiers: { techLocalization: 0.16, diplomaticInfluence: 0.14, strategicDeterrence: 0.11 } }
      ]
    }
  ],
  ministers: [
    {
      id: 'are_abdullah_bin_zayed',
      name: 'الشيخ عبدالله بن زايد آل نهيان',
      role: 'نائب رئيس الوزراء وزير الخارجية',
      startYear: 2006,
      endYear: null,
      portraitId: 'are_abdullah_bin_zayed',
      traits: [
        { name: 'شبكة الشراكات الدولية', description: 'توسيع الاتفاقات الاقتصادية والدبلوماسية.', modifiers: { diplomaticInfluence: 0.14, internationalStanding: 0.12 } }
      ]
    },
    {
      id: 'are_sultan_al_jaber',
      name: 'الدكتور سلطان الجابر',
      role: 'وزير الصناعة والتكنولوجيا المتقدمة',
      startYear: 2020,
      endYear: null,
      portraitId: 'are_sultan_al_jaber',
      traits: [
        { name: 'الطاقة والهيدروجين والذكاء الاصطناعي', description: 'ربط الطاقة النظيفة بالاستثمار الصناعي.', modifiers: { oilProduction: 0.10, investmentRate: 0.13, industrialCapacity: 0.11 } }
      ]
    },
    {
      id: 'are_khaldoon_al_mubarak',
      name: 'خلدون المبارك',
      role: 'العضو المنتدب لمبادلة',
      startYear: 2006,
      endYear: null,
      portraitId: 'are_khaldoon_al_mubarak',
      traits: [
        { name: 'الاستثمار التقني العابر للحدود', description: 'بناء محفظة عالمية في الفضاء والرقائق.', modifiers: { investmentRate: 0.12, researchSpeed: 0.09 } }
      ]
    }
  ],
  commanders: [
    {
      id: 'are_gen_hamad_al_rumaithi',
      name: 'الفريق الركن حمد محمد ثاني الرميثي',
      rank: 'رئيس الأركان السابق',
      specialty: 'joint_operations',
      portraitId: 'are_gen_hamad_al_rumaithi',
      traits: [
        { name: 'العمليات المشتركة والردع', description: 'تطوير الجاهزية والانتشار الإقليمي.', modifiers: { militaryTraining: 0.10, commandEfficiency: 0.09 } }
      ]
    },
    {
      id: 'are_gen_issa_al_mazrouei',
      name: 'الفريق الركن عيسى سيف المزروعي',
      rank: 'رئيس أركان القوات المسلحة',
      specialty: 'joint_operations',
      portraitId: 'are_gen_issa_al_mazrouei',
      traits: [
        { name: 'التكامل الدفاعي الحديث', description: 'دمج الدفاع الجوي والمسيّرات والبحرية.', modifiers: { airDefense: 0.11, strategicDeterrence: 0.10 } }
      ]
    },
    {
      id: 'are_faisal_al_bannai',
      name: 'فيصل البنائي',
      rank: 'قيادة التكنولوجيا الدفاعية (EDGE)',
      specialty: 'air_defense',
      portraitId: 'are_faisal_al_bannai',
      traits: [
        { name: 'الذخائر الذكية والمسيّرات', description: 'تسريع الإنتاج الدفاعي الوطني.', modifiers: { techLocalization: 0.14, defenseProcurementCost: -0.10 } }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['IRN', 'YEM_HOUTHI'],
    alliances: ['SAU', 'USA', 'EGY', 'IND', 'FRA'],
    nationalStrengths: ['موانئ وطيران عالمي (موانئ دبي وطيران الإمارات)', 'صناديق سيادية ضخمة (مبادلة وأبوظبي للاستثمار)', 'توطين تقني ودفاعي سريع (إيدج EDGE)'],
    structuralWeaknesses: ['مساحة جغرافية محدودة وحساسية أمن الممرات', 'اعتماد كبير على العمالة والواردات الغذائية', 'توازن دقيق بين القوى الكبرى']
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'AMX-30 / Leclerc (الدفعة الأولى)',
      tankVisual: { camo: 'desert', hull: 'standard', turret: 'western', cannon: '120mm', armor: 'none' },
      fighterName: 'F-16E/F Block 60 Desert Falcon',
      airDefenseName: 'Patriot PAC-2 / Hawk',
      droneMissileName: 'مسيّرات استطلاع أولية',
      navalName: 'كورفيتات بينونة (بدايات)',
      stats: { firepower: 68, protection: 66, mobility: 68, airSuperiority: 78, strategicDeterrence: 60, navalCapability: 58 }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'Leclerc UAE (تحديث التبريد والصحراء)',
      tankVisual: { camo: 'desert', hull: 'standard', turret: 'western', cannon: '120mm', armor: 'slat_cage' },
      fighterName: 'F-16E/F Block 60 + Mirage 2000-9',
      airDefenseName: 'Patriot PAC-3 / Pantsir-S1',
      droneMissileName: 'United 40 / Seeker',
      navalName: 'كورفيتات بينونة / غوث',
      stats: { firepower: 76, protection: 74, mobility: 73, airSuperiority: 84, strategicDeterrence: 70, navalCapability: 66 }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'Leclerc UAE Heavy',
      tankVisual: { camo: 'darkSand', hull: 'heavy', turret: 'western', cannon: '120mm', armor: 'era_bricks' },
      fighterName: 'F-16E/F + Mirage 2000-9 مطوّرة',
      airDefenseName: 'THAAD (نشر مبكر) / Patriot',
      droneMissileName: 'Reach-S / ذخائر EDGE الذكية',
      navalName: 'سفن إسناد ودوريات متقدمة',
      stats: { firepower: 84, protection: 83, mobility: 78, airSuperiority: 88, strategicDeterrence: 84, navalCapability: 76 }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'Leclerc XLR / مدرعات نمر وحسم (EDGE)',
      tankVisual: { camo: 'darkSand', hull: 'heavy', turret: 'stealth', cannon: '120mm', armor: 'aps_radar' },
      fighterName: 'Rafale F4 / F-16E/F Block 60',
      airDefenseName: 'THAAD + Cheongung-II (KM-SAM II)',
      droneMissileName: 'مسيّرات هجومية وأنظمة مضادة وطنية',
      navalName: 'كورفيتات فلج-3 الشبحية',
      stats: { firepower: 91, protection: 90, mobility: 84, airSuperiority: 92, strategicDeterrence: 92, navalCapability: 85 }
    }
  ],
  decisionTree: [
    {
      id: 'are_h_01',
      name: 'قرار إماراتي 1',
      description: 'مسار استراتيجي 1 للوجستيات والطاقة والصناعة الدفاعية.',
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
      id: 'are_i_01',
      name: 'قرار إماراتي 2',
      description: 'مسار استراتيجي 2 للوجستيات والطاقة والصناعة الدفاعية.',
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
      id: 'are_m_01',
      name: 'قرار إماراتي 3',
      description: 'مسار استراتيجي 3 للوجستيات والطاقة والصناعة الدفاعية.',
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
      id: 'are_h_02',
      name: 'قرار إماراتي 4',
      description: 'مسار استراتيجي 4 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 800,
      costPoliticalPower: 65,
      prerequisites: ['are_h_01'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'are_m_02',
      name: 'قرار إماراتي 5',
      description: 'مسار استراتيجي 5 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 950,
      costPoliticalPower: 75,
      prerequisites: ['are_m_01'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'are_h_03',
      name: 'قرار إماراتي 6',
      description: 'مسار استراتيجي 6 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 1100,
      costPoliticalPower: 85,
      prerequisites: ['are_h_02'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'are_i_02',
      name: 'قرار إماراتي 7',
      description: 'مسار استراتيجي 7 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1250,
      costPoliticalPower: 35,
      prerequisites: ['are_i_01'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 70 يوماً.'
    },
    {
      id: 'are_i_03',
      name: 'قرار إماراتي 8',
      description: 'مسار استراتيجي 8 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 45,
      prerequisites: ['are_i_02'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'are_m_03',
      name: 'قرار إماراتي 9',
      description: 'مسار استراتيجي 9 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1550,
      costPoliticalPower: 55,
      prerequisites: ['are_m_02'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'are_h_04',
      name: 'قرار إماراتي 10',
      description: 'مسار استراتيجي 10 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 1700,
      costPoliticalPower: 65,
      prerequisites: ['are_h_03'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'are_m_04',
      name: 'قرار إماراتي 11',
      description: 'مسار استراتيجي 11 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1850,
      costPoliticalPower: 75,
      prerequisites: ['are_m_03'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'are_h_05',
      name: 'قرار إماراتي 12',
      description: 'مسار استراتيجي 12 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'historical',
      era: 3,
      costDays: 90,
      costMoney: 2000,
      costPoliticalPower: 85,
      prerequisites: ['are_h_04'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'are_i_04',
      name: 'قرار إماراتي 13',
      description: 'مسار استراتيجي 13 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2150,
      costPoliticalPower: 35,
      prerequisites: ['are_i_03'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'are_i_05',
      name: 'قرار إماراتي 14',
      description: 'مسار استراتيجي 14 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2300,
      costPoliticalPower: 45,
      prerequisites: ['are_i_04'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'are_m_05',
      name: 'قرار إماراتي 15',
      description: 'مسار استراتيجي 15 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 2450,
      costPoliticalPower: 55,
      prerequisites: ['are_m_04'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'are_m_06',
      name: 'قرار إماراتي 16',
      description: 'مسار استراتيجي 16 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 2600,
      costPoliticalPower: 65,
      prerequisites: ['are_m_05'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'are_h_06',
      name: 'قرار إماراتي 17',
      description: 'مسار استراتيجي 17 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 2750,
      costPoliticalPower: 75,
      prerequisites: ['are_h_05'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'are_h_07',
      name: 'قرار إماراتي 18',
      description: 'مسار استراتيجي 18 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['are_h_06'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'are_i_06',
      name: 'قرار إماراتي 19',
      description: 'مسار استراتيجي 19 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3050,
      costPoliticalPower: 35,
      prerequisites: ['are_i_05'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'are_i_07',
      name: 'قرار إماراتي 20',
      description: 'مسار استراتيجي 20 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3200,
      costPoliticalPower: 45,
      prerequisites: ['are_i_06'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'are_m_07',
      name: 'قرار إماراتي 21',
      description: 'مسار استراتيجي 21 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 3350,
      costPoliticalPower: 55,
      prerequisites: ['are_m_06'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'are_m_08',
      name: 'قرار إماراتي 22',
      description: 'مسار استراتيجي 22 للوجستيات والطاقة والصناعة الدفاعية.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 3500,
      costPoliticalPower: 65,
      prerequisites: ['are_m_07'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'are_ev_01',
      title: 'تأسيس موانئ دبي العالمية والربط اللوجستي',
      approxDate: '2005-03-01',
      headline: 'شبكة موانئ عالمية تعيد تعريف التجارة البحرية',
      newspaperText: 'توسع استراتيجي يربط آسيا وأفريقيا وأوروبا عبر محاور إماراتية.',
      options: [
        { text: 'توسيع الامتيازات البحرية', description: 'تعزيز العائدات.', effects: { treasuryChange: 700, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'التركيز على المناطق الحرة', description: 'جذب الصناعة الخفيفة.', effects: { treasuryChange: 450, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'are_ev_02',
      title: 'نشر منظومة ثاد THAAD (2015)',
      approxDate: '2015-10-01',
      headline: 'أول تشغيل إقليمي لاعتراض الصواريخ الباليستية',
      newspaperText: 'تعزيز المظلة الدفاعية لحماية المراكز المالية والنفطية.',
      options: [
        { text: 'دمج كامل مع الرادارات', description: 'رفع الردع.', effects: { treasuryChange: -900, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تنويع الموردين الدفاعيين', description: 'توسيع الخيارات.', effects: { treasuryChange: -700, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'are_ev_03',
      title: 'مسبار الأمل ومحطة براكة النووية (2020)',
      approxDate: '2020-07-20',
      headline: 'دخول عصر الفضاء والطاقة النووية السلمية',
      newspaperText: 'تنويع مزيج الكهرباء وتأسيس قاعدة بحثية متقدمة.',
      options: [
        { text: 'توسيع المفاعلات والبحث', description: 'أمن كهربائي.', effects: { treasuryChange: -1100, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'التركيز على الطاقة الشمسية', description: 'خفض الكلفة.', effects: { treasuryChange: -700, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'are_ev_04',
      title: 'تأسيس مجموعة إيدج EDGE الدفاعية',
      approxDate: '2019-11-05',
      headline: 'تجميع الصناعات الدفاعية تحت مظلة وطنية',
      newspaperText: 'الانتقال من الشراء إلى التطوير والذخائر الذكية.',
      options: [
        { text: 'شراكات نقل تقنية دولية', description: 'تسريع التوطين.', effects: { treasuryChange: -800, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تطوير محلي للأنظمة المسيرة', description: 'استقلالية أكبر.', effects: { treasuryChange: -600, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'are_ev_05',
      title: 'استضافة COP28 وصفقات المناخ (2023)',
      approxDate: '2023-12-13',
      headline: 'دبي تقود توافق الطاقة العالمي',
      newspaperText: 'تعزيز الدور التمويلي في التحول الطاقي.',
      options: [
        { text: 'صناديق تمويل مناخي', description: 'نفوذ دبلوماسي.', effects: { treasuryChange: 500, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'توازن النفط والغاز النظيف', description: 'حماية الإيرادات.', effects: { treasuryChange: 600, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'are_ev_06',
      title: 'أمن الممرات والبحر الأحمر (2024)',
      approxDate: '2024-04-10',
      headline: 'حماية سلاسل الإمداد والربط البري',
      newspaperText: 'تعزيز البدائل اللوجستية وتأمين السفن.',
      options: [
        { text: 'توسيع الممرات البرية', description: 'مرونة تجارية.', effects: { treasuryChange: -400, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'دعم الدوريات البحرية', description: 'أمن الملاحة.', effects: { treasuryChange: -500, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    }
  ]
};
