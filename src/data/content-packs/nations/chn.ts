import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const chinaContentPack: NationContentPack = {
  id: 'chn',
  name: 'جمهورية الصين الشعبية',
  code: 'CHN',
  leaders: [
    {
      id: 'chn_jiang',
      name: 'جيانغ زيمين',
      title: 'الرئيس والأمين العام',
      startYear: 2000,
      endYear: 2003,
      portraitId: 'chn_jiang',
      traits: [
        { name: 'الانضمام للتجارة العالمية', description: 'دمج الصين في سلاسل التصدير.', modifiers: { investmentRate: 0.14, industrialCapacity: 0.12 } }
      ]
    },
    {
      id: 'chn_hu',
      name: 'هو جينتاو',
      title: 'الرئيس والأمين العام',
      startYear: 2003,
      endYear: 2013,
      portraitId: 'chn_hu',
      traits: [
        { name: 'النمو المتوازن والبنية التحتية', description: 'توسيع السكك والموانئ والبحث.', modifiers: { industrialCapacity: 0.13, researchSpeed: 0.10 } }
      ]
    },
    {
      id: 'chn_xi',
      name: 'شي جين بينغ',
      title: 'الرئيس والأمين العام',
      startYear: 2013,
      endYear: null,
      portraitId: 'chn_xi',
      traits: [
        { name: 'التجديد الوطني والردع البحري', description: 'تحديث الجيش وتوطين التقنية العميقة.', modifiers: { techLocalization: 0.18, navalPower: 0.15, strategicDeterrence: 0.15 } }
      ]
    }
  ],
  ministers: [
    {
      id: 'chn_wang_yi',
      name: 'وانغ يي',
      role: 'وزير الخارجية',
      startYear: 2013,
      endYear: null,
      portraitId: 'chn_wang_yi',
      traits: [
        { name: 'دبلوماسية الوساطة والجنوب العالمي', description: 'رعاية تفاهمات إقليمية وتوسيع النفوذ.', modifiers: { diplomaticInfluence: 0.13, internationalStanding: 0.10 } }
      ]
    },
    {
      id: 'chn_liu_he',
      name: 'ليو خه',
      role: 'نائب رئيس الوزراء للشؤون الاقتصادية',
      startYear: 2018,
      endYear: 2023,
      portraitId: 'chn_liu_he',
      traits: [
        { name: 'إدارة المفاوضات التجارية', description: 'موازنة الأسواق والديون المحلية.', modifiers: { investmentRate: 0.09, taxRevenue: 0.07 } }
      ]
    },
    {
      id: 'chn_dong_jun',
      name: 'دونغ جون',
      role: 'وزير الدفاع الوطني',
      startYear: 2023,
      endYear: null,
      portraitId: 'chn_dong_jun',
      traits: [
        { name: 'الجاهزية البحرية والصاروخية', description: 'تعزيز الردع في المحيطين الهندي والهادئ.', modifiers: { navalPower: 0.10, strategicDeterrence: 0.09 } }
      ]
    }
  ],
  commanders: [
    {
      id: 'chn_xu_qiliang',
      name: 'الجنرال شو تشي ليانغ',
      rank: 'نائب رئيس اللجنة العسكرية سابق',
      specialty: 'air_force',
      portraitId: 'chn_xu_qiliang',
      traits: [
        { name: 'تحديث القوة الجوية', description: 'الانتقال نحو الجيل الخامس.', modifiers: { airSuperiority: 0.10, militaryTraining: 0.08 } }
      ]
    },
    {
      id: 'chn_zhang_youxia',
      name: 'الجنرال تشانغ يو شيا',
      rank: 'نائب رئيس اللجنة العسكرية',
      specialty: 'joint_operations',
      portraitId: 'chn_zhang_youxia',
      traits: [
        { name: 'العمليات المشتركة والتسليح', description: 'الإشراف على التحديث العسكري.', modifiers: { commandEfficiency: 0.12, groundCombat: 0.10 } }
      ]
    },
    {
      id: 'chn_wei_fenghe',
      name: 'الجنرال وي فنغ خه',
      rank: 'قائد قوة الصواريخ الاستراتيجية',
      specialty: 'air_defense',
      portraitId: 'chn_wei_fenghe',
      traits: [
        { name: 'الإغراق الصاروخي والفرط صوتي', description: 'توسيع الردع الباليستي.', modifiers: { strategicDeterrence: 0.15, airDefense: 0.08 } }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['USA', 'IND', 'JPN'],
    alliances: ['RUS', 'PAK', 'BRICS'],
    nationalStrengths: ['مصنع العالم وسلاسل التوريد والتصنيع', 'احتياطيات ضخمة ومبادرة الحزام والطريق', 'قفزات في البحرية والصواريخ والذكاء الاصطناعي'],
    structuralWeaknesses: ['تباطؤ عقاري وديموغرافي (شيخوخة السكان)', 'اعتماد على استيراد الطاقة والرقائق المتقدمة', 'توترات بحرية وتجارية مع الغرب']
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'Type 96 / Type 99 (أولى)',
      tankVisual: { camo: 'olive', hull: 'standard', turret: 'eastern', cannon: '125mm_auto', armor: 'era_bricks' },
      fighterName: 'J-10A / Su-27SK',
      airDefenseName: 'HQ-9 / Tor-M1',
      droneMissileName: 'DF-15 / DF-21',
      navalName: 'مدمرات Type 052B وغواصات Kilo',
      stats: { firepower: 70, protection: 68, mobility: 70, airSuperiority: 72, strategicDeterrence: 78, navalCapability: 72 }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'Type 99A',
      tankVisual: { camo: 'olive', hull: 'heavy', turret: 'eastern', cannon: '125mm_auto', armor: 'era_bricks' },
      fighterName: 'J-10B / J-11B',
      airDefenseName: 'HQ-9B / S-300PMU2',
      droneMissileName: 'DF-21D / Wing Loong',
      navalName: 'Type 052C + حاملة لياونينغ (تجهيز)',
      stats: { firepower: 79, protection: 77, mobility: 76, airSuperiority: 80, strategicDeterrence: 86, navalCapability: 80 }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'Type 99A (تحديث إلكترونيات)',
      tankVisual: { camo: 'urban', hull: 'heavy', turret: 'eastern', cannon: '125mm_auto', armor: 'slat_cage' },
      fighterName: 'J-20 Mighty Dragon / J-16',
      airDefenseName: 'HQ-9B / HQ-19',
      droneMissileName: 'DF-26 / GJ-11 / CJ-100',
      navalName: 'Type 055 Renhai + حاملتا طائرات',
      stats: { firepower: 88, protection: 86, mobility: 82, airSuperiority: 90, strategicDeterrence: 93, navalCapability: 90 }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'Type 99B / MBT-3000 Modernized',
      tankVisual: { camo: 'urban', hull: 'heavy', turret: 'stealth', cannon: '125mm_auto', armor: 'aps_radar' },
      fighterName: 'J-20A/S + J-35 + H-20 (برامج متقدمة)',
      airDefenseName: 'HQ-19 / شبكة دفاع طبقي متكاملة',
      droneMissileName: 'DF-17 Hypersonic / أسراب مسيّرات',
      navalName: 'حاملة فوجيان (منجانيق) + Type 055',
      stats: { firepower: 94, protection: 92, mobility: 87, airSuperiority: 95, strategicDeterrence: 97, navalCapability: 96 }
    }
  ],
  decisionTree: [
    {
      id: 'chn_h_01',
      name: 'قرار صيني 1',
      description: 'مسار استراتيجي 1 للتصنيع والمبادرات والردع البحري.',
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
      id: 'chn_i_01',
      name: 'قرار صيني 2',
      description: 'مسار استراتيجي 2 للتصنيع والمبادرات والردع البحري.',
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
      id: 'chn_m_01',
      name: 'قرار صيني 3',
      description: 'مسار استراتيجي 3 للتصنيع والمبادرات والردع البحري.',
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
      id: 'chn_h_02',
      name: 'قرار صيني 4',
      description: 'مسار استراتيجي 4 للتصنيع والمبادرات والردع البحري.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 800,
      costPoliticalPower: 65,
      prerequisites: ['chn_h_01'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'chn_m_02',
      name: 'قرار صيني 5',
      description: 'مسار استراتيجي 5 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 950,
      costPoliticalPower: 75,
      prerequisites: ['chn_m_01'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'chn_h_03',
      name: 'قرار صيني 6',
      description: 'مسار استراتيجي 6 للتصنيع والمبادرات والردع البحري.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 1100,
      costPoliticalPower: 85,
      prerequisites: ['chn_h_02'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'chn_i_02',
      name: 'قرار صيني 7',
      description: 'مسار استراتيجي 7 للتصنيع والمبادرات والردع البحري.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1250,
      costPoliticalPower: 35,
      prerequisites: ['chn_i_01'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 70 يوماً.'
    },
    {
      id: 'chn_i_03',
      name: 'قرار صيني 8',
      description: 'مسار استراتيجي 8 للتصنيع والمبادرات والردع البحري.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 45,
      prerequisites: ['chn_i_02'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'chn_m_03',
      name: 'قرار صيني 9',
      description: 'مسار استراتيجي 9 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1550,
      costPoliticalPower: 55,
      prerequisites: ['chn_m_02'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'chn_h_04',
      name: 'قرار صيني 10',
      description: 'مسار استراتيجي 10 للتصنيع والمبادرات والردع البحري.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 1700,
      costPoliticalPower: 65,
      prerequisites: ['chn_h_03'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'chn_m_04',
      name: 'قرار صيني 11',
      description: 'مسار استراتيجي 11 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1850,
      costPoliticalPower: 75,
      prerequisites: ['chn_m_03'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'chn_h_05',
      name: 'قرار صيني 12',
      description: 'مسار استراتيجي 12 للتصنيع والمبادرات والردع البحري.',
      path: 'historical',
      era: 3,
      costDays: 90,
      costMoney: 2000,
      costPoliticalPower: 85,
      prerequisites: ['chn_h_04'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'chn_i_04',
      name: 'قرار صيني 13',
      description: 'مسار استراتيجي 13 للتصنيع والمبادرات والردع البحري.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2150,
      costPoliticalPower: 35,
      prerequisites: ['chn_i_03'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'chn_i_05',
      name: 'قرار صيني 14',
      description: 'مسار استراتيجي 14 للتصنيع والمبادرات والردع البحري.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2300,
      costPoliticalPower: 45,
      prerequisites: ['chn_i_04'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'chn_m_05',
      name: 'قرار صيني 15',
      description: 'مسار استراتيجي 15 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 2450,
      costPoliticalPower: 55,
      prerequisites: ['chn_m_04'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'chn_m_06',
      name: 'قرار صيني 16',
      description: 'مسار استراتيجي 16 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 2600,
      costPoliticalPower: 65,
      prerequisites: ['chn_m_05'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'chn_h_06',
      name: 'قرار صيني 17',
      description: 'مسار استراتيجي 17 للتصنيع والمبادرات والردع البحري.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 2750,
      costPoliticalPower: 75,
      prerequisites: ['chn_h_05'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'chn_h_07',
      name: 'قرار صيني 18',
      description: 'مسار استراتيجي 18 للتصنيع والمبادرات والردع البحري.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['chn_h_06'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'chn_i_06',
      name: 'قرار صيني 19',
      description: 'مسار استراتيجي 19 للتصنيع والمبادرات والردع البحري.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3050,
      costPoliticalPower: 35,
      prerequisites: ['chn_i_05'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'chn_i_07',
      name: 'قرار صيني 20',
      description: 'مسار استراتيجي 20 للتصنيع والمبادرات والردع البحري.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3200,
      costPoliticalPower: 45,
      prerequisites: ['chn_i_06'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'chn_m_07',
      name: 'قرار صيني 21',
      description: 'مسار استراتيجي 21 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 3350,
      costPoliticalPower: 55,
      prerequisites: ['chn_m_06'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'chn_m_08',
      name: 'قرار صيني 22',
      description: 'مسار استراتيجي 22 للتصنيع والمبادرات والردع البحري.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 3500,
      costPoliticalPower: 65,
      prerequisites: ['chn_m_07'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'chn_ev_01',
      title: 'الانضمام لمنظمة التجارة العالمية (2001)',
      approxDate: '2001-12-11',
      headline: 'الصين تدخل الأسواق العالمية بقوة',
      newspaperText: 'طفرة صادرات واستثمارات تغيّر الميزان الصناعي.',
      options: [
        { text: 'توسيع المناطق الصناعية', description: 'نمو سريع.', effects: { treasuryChange: 1500, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'حماية القطاعات الاستراتيجية', description: 'توازن داخلي.', effects: { treasuryChange: 900, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'chn_ev_02',
      title: 'مبادرة الحزام والطريق (2013)',
      approxDate: '2013-09-07',
      headline: 'شبكة موانئ وسكك عبر أوراسيا وأفريقيا',
      newspaperText: 'توسيع النفوذ اللوجستي والتمويلي.',
      options: [
        { text: 'تمويل ممرات كبرى', description: 'نفوذ طويل.', effects: { treasuryChange: -1400, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'شراكات انتقائية منخفضة المخاطر', description: 'حماية الديون.', effects: { treasuryChange: -800, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'chn_ev_03',
      title: 'صنع في الصين 2025 وتوطين التقنية',
      approxDate: '2015-05-19',
      headline: 'الانتقال من التجميع إلى الابتكار',
      newspaperText: 'استثمار ضخم في الطاقة النظيفة والروبوتات.',
      options: [
        { text: 'دعم سيادي للرقائق والذكاء', description: 'استقلال تقني.', effects: { treasuryChange: -1200, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'انفتاح بحثي مشترك', description: 'تسريع التطبيق.', effects: { treasuryChange: -700, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'chn_ev_04',
      title: 'رعاية اتفاق بكين (2023)',
      approxDate: '2023-03-10',
      headline: 'دور دبلوماسي صيني في الشرق الأوسط',
      newspaperText: 'تعزيز الحضور السياسي في ملفات الطاقة.',
      options: [
        { text: 'توسيع التسويات الإقليمية', description: 'نفوذ دبلوماسي.', effects: { treasuryChange: 300, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'التركيز على التجارة والنفط', description: 'أمن الإمداد.', effects: { treasuryChange: 500, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'chn_ev_05',
      title: 'التوازنات في بحر الصين والمحيط الهادئ',
      approxDate: '2024-06-01',
      headline: 'مناورات وردع بحري متصاعد',
      newspaperText: 'اختبار سلاسل الإمداد والممرات الحيوية.',
      options: [
        { text: 'تعزيز الأسطول والردع', description: 'حماية الممرات.', effects: { treasuryChange: -900, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'قنوات أزمة وضبط إيقاع', description: 'تهدئة الأسواق.', effects: { treasuryChange: -400, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'chn_ev_06',
      title: 'إدارة الديون المحلية والتحول الاستهلاكي',
      approxDate: '2025-03-05',
      headline: 'إعادة هيكلة النمو الاقتصادي',
      newspaperText: 'موازنة التصدير مع الطلب الداخلي.',
      options: [
        { text: 'تحفيز التكنولوجيا والخدمات', description: 'جودة النمو.', effects: { treasuryChange: -800, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'دعم الصناعات الثقيلة', description: 'تثبيت التوظيف.', effects: { treasuryChange: -500, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    }
  ]
};
