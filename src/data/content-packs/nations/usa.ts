import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const usaContentPack: NationContentPack = {
  id: 'usa',
  name: 'الولايات المتحدة الأمريكية',
  code: 'USA',
  leaders: [
    {
      id: 'usa_clinton',
      name: 'بيل كلينتون',
      title: 'رئيس الولايات المتحدة',
      startYear: 2000,
      endYear: 2001,
      portraitId: 'usa_clinton',
      traits: [
        { name: 'عولمة الأسواق', description: 'ذروة التفوق أحادي القطب.', modifiers: { investmentRate: 0.10, diplomaticInfluence: 0.10 } }
      ]
    },
    {
      id: 'usa_bush',
      name: 'جورج دبليو بوش',
      title: 'رئيس الولايات المتحدة',
      startYear: 2001,
      endYear: 2009,
      portraitId: 'usa_bush',
      traits: [
        { name: 'الحرب على الإرهاب', description: 'تدخلات عسكرية واسعة في أفغانستان والعراق.', modifiers: { groundCombat: 0.12, defenseBudgetCost: 0.12 } }
      ]
    },
    {
      id: 'usa_obama',
      name: 'باراك أوباما',
      title: 'رئيس الولايات المتحدة',
      startYear: 2009,
      endYear: 2017,
      portraitId: 'usa_obama',
      traits: [
        { name: 'الارتكاز الآسيوي والاحتواء', description: 'إعادة ضبط التحالفات والتركيز على التكنولوجيا.', modifiers: { diplomaticInfluence: 0.11, researchSpeed: 0.08 } }
      ]
    },
    {
      id: 'usa_trump',
      name: 'دونالد ترامب',
      title: 'رئيس الولايات المتحدة',
      startYear: 2017,
      endYear: 2021,
      portraitId: 'usa_trump',
      traits: [
        { name: 'أمريكا أولاً والحماية التجارية', description: 'رسوم جمركية وضغط على الحلفاء.', modifiers: { taxRevenue: 0.08, defenseProcurementCost: -0.06, diplomaticInfluence: -0.06 } }
      ]
    },
    {
      id: 'usa_biden',
      name: 'جو بايدن',
      title: 'رئيس الولايات المتحدة',
      startYear: 2021,
      endYear: 2025,
      portraitId: 'usa_biden',
      traits: [
        { name: 'إعادة ترميم التحالفات', description: 'دعم سلاسل أشباه الموصلات وحلف الناتو.', modifiers: { diplomaticInfluence: 0.10, researchSpeed: 0.09 } }
      ]
    }
  ],
  ministers: [
    {
      id: 'usa_powell',
      name: 'كولن باول',
      role: 'وزير الخارجية (2001 - 2005)',
      startYear: 2001,
      endYear: 2005,
      portraitId: 'usa_powell',
      traits: [
        { name: 'عقيدة الحشد المتدرج', description: 'بناء ائتلافات دولية.', modifiers: { diplomaticInfluence: 0.09, militaryTraining: 0.05 } }
      ]
    },
    {
      id: 'usa_gates',
      name: 'روبرت غيتس',
      role: 'وزير الدفاع (2006 - 2011)',
      startYear: 2006,
      endYear: 2011,
      portraitId: 'usa_gates',
      traits: [
        { name: 'إصلاح المشتريات الدفاعية', description: 'موازنة حربي العراق وأفغانستان.', modifiers: { commandEfficiency: 0.10, defenseBudgetCost: -0.04 } }
      ]
    },
    {
      id: 'usa_blinken',
      name: 'أنتوني بلينكن',
      role: 'وزير الخارجية (2021 - 2025)',
      startYear: 2021,
      endYear: 2025,
      portraitId: 'usa_blinken',
      traits: [
        { name: 'الدبلوماسية التحالفية', description: 'تنسيق العقوبات والردع الإقليمي.', modifiers: { diplomaticInfluence: 0.08, internationalStanding: 0.07 } }
      ]
    }
  ],
  commanders: [
    {
      id: 'usa_petraeus',
      name: 'الجنرال ديفيد بتريوس',
      rank: 'قائد القيادة المركزية',
      specialty: 'joint_operations',
      portraitId: 'usa_petraeus',
      traits: [
        { name: 'مكافحة التمرد والاستقرار', description: 'إدارة العمليات في العراق وأفغانستان.', modifiers: { groundCombat: 0.10, intelligenceEfficiency: 0.09 } }
      ]
    },
    {
      id: 'usa_mattis',
      name: 'الجنرال جيمس ماتيس',
      rank: 'وزير الدفاع الأسبق',
      specialty: 'armor',
      portraitId: 'usa_mattis',
      traits: [
        { name: 'القتال المشترك والانضباط', description: 'رفع الجاهزية القتالية.', modifiers: { militaryTraining: 0.12, groundCombat: 0.09 } }
      ]
    },
    {
      id: 'usa_brown',
      name: 'الجنرال تشارلز براون',
      rank: 'رئيس هيئة الأركان المشتركة',
      specialty: 'air_force',
      portraitId: 'usa_brown',
      traits: [
        { name: 'الردع الجوي والفضائي', description: 'تحديث القيادة والسيطرة.', modifiers: { airSuperiority: 0.12, strategicDeterrence: 0.10 } }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['CHN', 'RUS', 'IRN'],
    alliances: ['NATO', 'SAU', 'ARE', 'JPN', 'KOR', 'ISR'],
    nationalStrengths: ['أكبر اقتصاد ومجمع تقني ودفاعي عالمي', 'شبكة قواعد وتحالفات عابرة للقارات', 'هيمنة الدولار والأسواق المالية'],
    structuralWeaknesses: ['ارتفاع الدين العام والاستقطاب السياسي الداخلي', 'إرهاق الحروب الخارجية الطويلة', 'منافسة صناعية حادة في سلاسل التوريد']
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'M1A2 SEP v1 Abrams',
      tankVisual: { camo: 'desert', hull: 'heavy', turret: 'western', cannon: '120mm', armor: 'none' },
      fighterName: 'F-15E / F/A-18E/F',
      airDefenseName: 'Patriot PAC-3 / Aegis',
      droneMissileName: 'Predator MQ-1 / Tomahawk',
      navalName: 'مجموعات حاملات Nimitz',
      stats: { firepower: 82, protection: 80, mobility: 76, airSuperiority: 90, strategicDeterrence: 92, navalCapability: 95 }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'M1A2 SEP v2 (TUSK)',
      tankVisual: { camo: 'urban', hull: 'heavy', turret: 'western', cannon: '120mm', armor: 'era_bricks' },
      fighterName: 'F-22 Raptor / F/A-18E/F',
      airDefenseName: 'THAAD / Aegis BMD',
      droneMissileName: 'Reaper MQ-9 / Tomahawk Block IV',
      navalName: 'Nimitz + مدمرات Arleigh Burke',
      stats: { firepower: 88, protection: 86, mobility: 80, airSuperiority: 95, strategicDeterrence: 95, navalCapability: 96 }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'M1A2 SEP v3',
      tankVisual: { camo: 'natoGrey', hull: 'heavy', turret: 'western', cannon: '120mm', armor: 'slat_cage' },
      fighterName: 'F-35A/B/C + F-22',
      airDefenseName: 'THAAD + Patriot MSE',
      droneMissileName: 'MQ-9 / ذخائر دقيقة متقدمة',
      navalName: 'Gerald R. Ford (أولى) + Burke Flight III',
      stats: { firepower: 93, protection: 91, mobility: 84, airSuperiority: 97, strategicDeterrence: 97, navalCapability: 98 }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'M1A2 SEP v4 / AbramsX Concept',
      tankVisual: { camo: 'natoGrey', hull: 'heavy', turret: 'stealth', cannon: '130mm_rail', armor: 'aps_radar' },
      fighterName: 'F-35 + NGAD / B-21 Raider',
      airDefenseName: 'IBCS المتكامل + Directed Energy',
      droneMissileName: 'CCA Loyal Wingman + Hypersonic',
      navalName: 'Ford-class + Columbia SSBN',
      stats: { firepower: 98, protection: 96, mobility: 89, airSuperiority: 99, strategicDeterrence: 99, navalCapability: 99 }
    }
  ],
  decisionTree: [
    {
      id: 'usa_h_01',
      name: 'قرار أمريكي 1',
      description: 'مسار استراتيجي 1 للتحالفات والردع والتقنية.',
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
      id: 'usa_i_01',
      name: 'قرار أمريكي 2',
      description: 'مسار استراتيجي 2 للتحالفات والردع والتقنية.',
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
      id: 'usa_m_01',
      name: 'قرار أمريكي 3',
      description: 'مسار استراتيجي 3 للتحالفات والردع والتقنية.',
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
      id: 'usa_h_02',
      name: 'قرار أمريكي 4',
      description: 'مسار استراتيجي 4 للتحالفات والردع والتقنية.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 800,
      costPoliticalPower: 65,
      prerequisites: ['usa_h_01'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'usa_m_02',
      name: 'قرار أمريكي 5',
      description: 'مسار استراتيجي 5 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 950,
      costPoliticalPower: 75,
      prerequisites: ['usa_m_01'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'usa_h_03',
      name: 'قرار أمريكي 6',
      description: 'مسار استراتيجي 6 للتحالفات والردع والتقنية.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 1100,
      costPoliticalPower: 85,
      prerequisites: ['usa_h_02'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'usa_i_02',
      name: 'قرار أمريكي 7',
      description: 'مسار استراتيجي 7 للتحالفات والردع والتقنية.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1250,
      costPoliticalPower: 35,
      prerequisites: ['usa_i_01'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 70 يوماً.'
    },
    {
      id: 'usa_i_03',
      name: 'قرار أمريكي 8',
      description: 'مسار استراتيجي 8 للتحالفات والردع والتقنية.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 45,
      prerequisites: ['usa_i_02'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.12, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 2. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'usa_m_03',
      name: 'قرار أمريكي 9',
      description: 'مسار استراتيجي 9 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1550,
      costPoliticalPower: 55,
      prerequisites: ['usa_m_02'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'usa_h_04',
      name: 'قرار أمريكي 10',
      description: 'مسار استراتيجي 10 للتحالفات والردع والتقنية.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 1700,
      costPoliticalPower: 65,
      prerequisites: ['usa_h_03'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'usa_m_04',
      name: 'قرار أمريكي 11',
      description: 'مسار استراتيجي 11 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1850,
      costPoliticalPower: 75,
      prerequisites: ['usa_m_03'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'usa_h_05',
      name: 'قرار أمريكي 12',
      description: 'مسار استراتيجي 12 للتحالفات والردع والتقنية.',
      path: 'historical',
      era: 3,
      costDays: 90,
      costMoney: 2000,
      costPoliticalPower: 85,
      prerequisites: ['usa_h_04'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'usa_i_04',
      name: 'قرار أمريكي 13',
      description: 'مسار استراتيجي 13 للتحالفات والردع والتقنية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2150,
      costPoliticalPower: 35,
      prerequisites: ['usa_i_03'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'usa_i_05',
      name: 'قرار أمريكي 14',
      description: 'مسار استراتيجي 14 للتحالفات والردع والتقنية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2300,
      costPoliticalPower: 45,
      prerequisites: ['usa_i_04'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.16, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 90 يوماً.'
    },
    {
      id: 'usa_m_05',
      name: 'قرار أمريكي 15',
      description: 'مسار استراتيجي 15 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 2450,
      costPoliticalPower: 55,
      prerequisites: ['usa_m_04'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'usa_m_06',
      name: 'قرار أمريكي 16',
      description: 'مسار استراتيجي 16 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 2600,
      costPoliticalPower: 65,
      prerequisites: ['usa_m_05'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'usa_h_06',
      name: 'قرار أمريكي 17',
      description: 'مسار استراتيجي 17 للتحالفات والردع والتقنية.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 2750,
      costPoliticalPower: 75,
      prerequisites: ['usa_h_05'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'usa_h_07',
      name: 'قرار أمريكي 18',
      description: 'مسار استراتيجي 18 للتحالفات والردع والتقنية.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['usa_h_06'],
      effects: { diplomaticInfluence: 0.08, stability: 0.06, investmentRate: 0.05 },
      tradeOff: 'إيجابية: رفع النفوذ المؤسسي والاستقرار. سلبية: كلفة سياسية وتوازنات خارجية دقيقة.'
    },
    {
      id: 'usa_i_06',
      name: 'قرار أمريكي 19',
      description: 'مسار استراتيجي 19 للتحالفات والردع والتقنية.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3050,
      costPoliticalPower: 35,
      prerequisites: ['usa_i_05'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'usa_i_07',
      name: 'قرار أمريكي 20',
      description: 'مسار استراتيجي 20 للتحالفات والردع والتقنية.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3200,
      costPoliticalPower: 45,
      prerequisites: ['usa_i_06'],
      effects: { industrialCapacity: 0.10, techLocalization: 0.22, researchSpeed: 0.07 },
      tradeOff: 'إيجابية: دفع التصنيع والتوطين نحو المستوى 3. سلبية: استنزاف سيولة الخزينة لـ 120 يوماً.'
    },
    {
      id: 'usa_m_07',
      name: 'قرار أمريكي 21',
      description: 'مسار استراتيجي 21 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 3350,
      costPoliticalPower: 55,
      prerequisites: ['usa_m_06'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    {
      id: 'usa_m_08',
      name: 'قرار أمريكي 22',
      description: 'مسار استراتيجي 22 للتحالفات والردع والتقنية.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 3500,
      costPoliticalPower: 65,
      prerequisites: ['usa_m_07'],
      effects: { groundCombat: 0.08, strategicDeterrence: 0.09, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: رفع الجاهزية والردع الميداني. سلبية: ارتفاع كلفة الصيانة والتوتر الإقليمي.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'usa_ev_01',
      title: 'أحداث 11 سبتمبر والغزو الإقليمي (2001 - 2003)',
      approxDate: '2001-09-11',
      headline: 'تحول جذري في العقيدة الأمنية الأمريكية',
      newspaperText: 'إطلاق حملات عسكرية واسعة وتوسيع صلاحيات الأمن القومي.',
      options: [
        { text: 'حملات مركزة وتحالفات إقليمية', description: 'تخفيف الاستنزاف.', effects: { treasuryChange: -900, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تعبئة شاملة طويلة الأمد', description: 'رفع الجاهزية القصوى.', effects: { treasuryChange: -1600, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'usa_ev_02',
      title: 'الأزمة المالية العالمية (2008)',
      approxDate: '2008-09-15',
      headline: 'انهيار بنوك كبرى وإنقاذ مالي تاريخي',
      newspaperText: 'تدخل الفيدرالي والخزانة لمنع كساد عالمي شامل.',
      options: [
        { text: 'حزم إنقاذ وإصلاح رقابي', description: 'استقرار الأسواق.', effects: { treasuryChange: -1400, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تقشف مبكر وضغط على الإنفاق', description: 'كبح العجز.', effects: { treasuryChange: -700, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'usa_ev_03',
      title: 'الاتفاق النووي والانسحاب اللاحق',
      approxDate: '2018-05-08',
      headline: 'إعادة فرض العقوبات القصوى',
      newspaperText: 'تباين حاد بين واشنطن وحلفائها الأوروبيين.',
      options: [
        { text: 'ضغط اقتصادي ومالي مكثف', description: 'عزل الخصوم.', effects: { treasuryChange: -300, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تنسيق عقوبات متعددة الأطراف', description: 'تقاسم الكلفة.', effects: { treasuryChange: -200, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'usa_ev_04',
      title: 'منافسة الرقائق والذكاء الاصطناعي',
      approxDate: '2022-10-07',
      headline: 'قيود تصدير التقنيات المتقدمة',
      newspaperText: 'سباق جيوسياسي على سلاسل التوريد الآسيوية.',
      options: [
        { text: 'دعم التصنيع المحلي CHIPS', description: 'توطين الإنتاج.', effects: { treasuryChange: -1100, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'تحالفات سلاسل إمداد صديقة', description: 'تنويع المصادر.', effects: { treasuryChange: -800, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'usa_ev_05',
      title: 'دعم أوكرانيا وإعادة تسليح الناتو',
      approxDate: '2022-02-24',
      headline: 'عودة الحروب التقليدية إلى أوروبا',
      newspaperText: 'توسيع مخزونات الذخائر والدفاع الجوي.',
      options: [
        { text: 'رفع الطاقة الإنتاجية الدفاعية', description: 'تعزيز المخزون.', effects: { treasuryChange: -900, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'توازن مع الارتكاز الآسيوي', description: 'حفظ الموارد.', effects: { treasuryChange: -600, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    },
    {
      id: 'usa_ev_06',
      title: 'إعادة ضبط الشرق الأوسط (2024 - 2026)',
      approxDate: '2024-11-05',
      headline: 'توازنات الردع والممرات البحرية',
      newspaperText: 'إدارة التوترات الإقليمية وتأمين التجارة.',
      options: [
        { text: 'ردع بحري وجوي منسق', description: 'حماية الملاحة.', effects: { treasuryChange: -700, politicalPowerChange: 30, stabilityChange: 0.06, modifiers: { diplomaticInfluence: 0.08 } } },
        { text: 'دفع مسارات التهدئة الإقليمية', description: 'خفض الكلفة.', effects: { treasuryChange: -400, politicalPowerChange: 20, stabilityChange: 0.04, modifiers: { strategicDeterrence: 0.08 } } }
      ]
    }
  ]
};
