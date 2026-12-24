import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const saudiArabiaContentPack: NationContentPack = {
  id: 'sau',
  name: 'المملكة العربية السعودية',
  code: 'SAU',
  leaders: [
    {
      id: 'sau_king_fahd',
      name: 'الملك فهد بن عبدالعزيز آل سعود',
      title: 'خادم الحرمين الشريفين',
      startYear: 2000,
      endYear: 2005,
      portraitId: 'sau_king_fahd',
      traits: [
        {
          name: 'باني النظام الأساسي للحكم',
          description: 'موازنة حذرة بين التوازنات القبلية والدينية، واستقرار مؤسسي صلب.',
          modifiers: { stability: 0.12, diplomaticInfluence: 0.08, unrestRate: -0.06 }
        },
        {
          name: 'التحالف الاستراتيجي التقليدي',
          description: 'شراكة أمنية متجذرة مع الغرب لتأمين ممرات الطاقة والردع الإقليمي.',
          modifiers: { defenseProcurementCost: -0.10, oilRevenueMultiplier: 0.05, militaryTraining: 0.04 }
        }
      ]
    },
    {
      id: 'sau_king_abdullah',
      name: 'الملك عبدالله بن عبدالعزيز آل سعود',
      title: 'خادم الحرمين الشريفين',
      startYear: 2005,
      endYear: 2015,
      portraitId: 'sau_king_abdullah',
      traits: [
        {
          name: 'الإصلاح التنموي الهادئ',
          description: 'إطلاق المدن الاقتصادية، وابتعاث مئات الآلاف، والانضمام لمنظمة التجارة العالمية.',
          modifiers: { investmentRate: 0.14, researchSpeed: 0.12, stability: 0.08, nationalCohesion: 0.10 }
        },
        {
          name: 'دبلوماسية التوازن العربي',
          description: 'دعم الاستقرار الإقليمي ومكافحة الإرهاب بحزم.',
          modifiers: { diplomaticInfluence: 0.15, intelligenceEfficiency: 0.10, unrestRate: -0.05 }
        }
      ]
    },
    {
      id: 'sau_king_salman',
      name: 'الملك سلمان بن عبدالعزيز آل سعود',
      title: 'خادم الحرمين الشريفين',
      startYear: 2015,
      endYear: null,
      portraitId: 'sau_king_salman',
      traits: [
        {
          name: 'الحزم والشرعية التاريخية',
          description: 'إعادة صياغة الهيكل الأمني للدولة، وتفعيل المواقف العسكرية المباشرة.',
          modifiers: { stability: 0.15, politicalPowerChange: 0.12, nationalCohesion: 0.08, groundCombat: 0.05 }
        },
        {
          name: 'التحول القيادي الجيلي',
          description: 'تمكين الشباب وتوحيد دوائر اتخاذ القرار العليا.',
          modifiers: { bureaucraticEfficiency: 0.10, internalSecurity: 0.08, stability: 0.07 }
        }
      ]
    }
  ],
  ministers: [
    {
      id: 'sau_mbs',
      name: 'الأمير محمد بن سلمان آل سعود',
      role: 'ولي العهد رئيس مجلس الوزراء',
      startYear: 2017,
      endYear: null,
      portraitId: 'sau_mbs',
      traits: [
        {
          name: 'مهندس رؤية 2030',
          description: 'تنويع جذري للاقتصاد، فك الارتهان للنفط، وتطوير صندوق الاستثمارات العامة.',
          modifiers: { investmentRate: 0.18, industrialCapacity: 0.15, taxRevenue: 0.12, researchSpeed: 0.10 }
        },
        {
          name: 'توطين الصناعات العسكرية (SAMI)',
          description: 'رفع نسبة التصنيع الدفاعي المحلي، وتحديث القوات عبر نقل التكنولوجيا.',
          modifiers: { techLocalization: 0.18, defenseProcurementCost: -0.15, militaryTraining: 0.08 }
        },
        {
          name: 'دبلوماسية القوة المتعددة الأقطاب',
          description: 'بناء شراكات متوازنة مع الغرب والشرق (الصين وروسيا).',
          modifiers: { diplomaticInfluence: 0.12, oilProduction: 0.06, strategicDeterrence: 0.08 }
        }
      ]
    },
    {
      id: 'sau_saud_al_faisal',
      name: 'الأمير سعود الفيصل',
      role: 'وزير الخارجية (1975 - 2015)',
      startYear: 2000,
      endYear: 2015,
      portraitId: 'sau_saud_al_faisal',
      traits: [
        {
          name: 'عميد الدبلوماسية العالمية',
          description: 'شبكة علاقات دولية أسطورية وقدرة فائقة على احتواء الأزمات.',
          modifiers: { diplomaticInfluence: 0.16, stability: 0.06, internationalStanding: 0.12 }
        }
      ]
    },
    {
      id: 'sau_prince_sultan',
      name: 'الأمير سلطان بن عبدالعزيز آل سعود',
      role: 'وزير الدفاع والطيران (1963 - 2011)',
      startYear: 2000,
      endYear: 2011,
      portraitId: 'sau_prince_sultan',
      traits: [
        {
          name: 'مؤسس القوات المسلحة الحديثة',
          description: 'بناء القواعد العسكرية الكبرى وأسطول المقاتلات الحديثة.',
          modifiers: { defenseBudgetCost: 0.05, militaryTraining: 0.10, airSuperiority: 0.08, groundCombat: 0.06 }
        }
      ]
    },
    {
      id: 'sau_adel_jubeir',
      name: 'عادل الجبير',
      role: 'وزير الخارجية ومبعوث المناخ (2015 - حالياً)',
      startYear: 2015,
      endYear: null,
      portraitId: 'sau_adel_jubeir',
      traits: [
        {
          name: 'الدبلوماسية الحازمة والمحاججة الدولية',
          description: 'دفاع إعلامي ودبلوماسي صلب في المحافل الغربية.',
          modifiers: { diplomaticInfluence: 0.08, internationalOpinionChange: 0.06 }
        }
      ]
    },
    {
      id: 'sau_khalid_falih',
      name: 'خالد الفالح',
      role: 'وزير الطاقة والاستثمار (2016 - حالياً)',
      startYear: 2016,
      endYear: null,
      portraitId: 'sau_khalid_falih',
      traits: [
        {
          name: 'عرّاب الصفقات والاستثمار السيادي',
          description: 'إدارة توازن سوق النفط العالمي وجذب الاستثمارات المباشرة.',
          modifiers: { investmentRate: 0.12, oilProduction: 0.08, industrialCapacity: 0.08 }
        }
      ]
    }
  ],
  commanders: [
    {
      id: 'sau_gen_al_muhaya',
      name: 'الفريق أول صالح بن علي المحيا',
      rank: 'رئيس هيئة الأركان العامة (1996 - 2011)',
      specialty: 'joint_operations',
      portraitId: 'sau_gen_al_muhaya',
      traits: [
        {
          name: 'المخطط الدفاعي التقليدي',
          description: 'إعادة تنظيم القطاعات العسكرية وتعزيز التعاون مع قوات درع الجزيرة والولايات المتحدة.',
          modifiers: { militaryTraining: 0.07, groundCombat: 0.06, defenseBudgetCost: -0.03 }
        }
      ]
    },
    {
      id: 'sau_gen_al_banyan',
      name: 'الفريق أول عبدالرحمن بن صالح البنيان',
      rank: 'رئيس هيئة الأركان العامة (2014 - 2018)',
      specialty: 'joint_operations',
      portraitId: 'sau_gen_al_banyan',
      traits: [
        {
          name: 'هندسة العمليات المشتركة',
          description: 'تنسيق قيادة التحالف وإعادة هيكلة وزارة الدفاع في فترة حساسة.',
          modifiers: { groundCombat: 0.08, airSuperiority: 0.06, militaryTraining: 0.07 }
        }
      ]
    },
    {
      id: 'sau_gen_al_ruwaili',
      name: 'الفريق أول فياض بن حامد الرويلي',
      rank: 'رئيس هيئة الأركان العامة (2018 - حالياً)',
      specialty: 'air_force',
      portraitId: 'sau_gen_al_ruwaili',
      traits: [
        {
          name: 'عقيدة السيطرة الجوية والدفاع الصاروخي المتكامل',
          description: 'خبير في دمج أنظمة الدفاع الجوي باتريوت وثاد وربط الرادارات والقيادة والسيطرة.',
          modifiers: { airSuperiority: 0.12, strategicDeterrence: 0.14, militaryTraining: 0.06 }
        }
      ]
    },
    {
      id: 'sau_gen_al_azima',
      name: 'الفريق أول مطلق بن سالم الأزيمع',
      rank: 'قائد القوات المشتركة (2020 - حالياً)',
      specialty: 'armor',
      portraitId: 'sau_gen_al_azima',
      traits: [
        {
          name: 'تكتيكات الحرب المدرعة والعمليات الحدودية',
          description: 'إدارة المعارك التكتيكية المعقدة وحماية الحدود الجنوبية بكفاءة نارية عالية.',
          modifiers: { groundCombat: 0.12, militaryTraining: 0.08, stability: 0.04 }
        }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['IRN', 'YEM_HOUTHI', 'ISR'],
    alliances: ['USA', 'ARE', 'BHR', 'KWT', 'OMN', 'QAT', 'EGY', 'JOR', 'PAK'],
    nationalStrengths: [
      'عاصمة الطاقة العالمية وأكبر احتياطيات النفط المؤكدة',
      'الثقل الروحي والإسلامي (قبلة المسلمين والحرمين الشريفين)',
      'صندوق الاستثمارات العامة (PIF) كقوة اقتصادية سيادية كبرى',
      'عمق جغرافي استراتيجي يربط القارات الثلاث'
    ],
    structuralWeaknesses: [
      'الاعتماد العالي التاريخي على إيرادات النفط الخام',
      'جبهة أمنية ممتدة على الحدود الجنوبية (اليمن)',
      'تحديات توطين التقنية الدفاعية ونقص الصناعة البرية الثقيلة محلياً',
      'كلفة باهظة للإنفاق العسكري الخارجي مقابل حماية المنشآت الحيوية'
    ]
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'M1A2 Abrams (النسخة السعودية الأساسية)',
      tankVisual: {
        camo: 'desert',
        hull: 'standard',
        turret: 'western',
        cannon: '120mm',
        armor: 'none'
      },
      fighterName: 'F-15S Strike Eagle',
      airDefenseName: 'MIM-104C Patriot PAC-2',
      droneMissileName: 'DF-3A Ballistic Missile',
      navalName: 'Al Madinah-class Frigate (F2000S)',
      stats: {
        firepower: 65,
        protection: 62,
        mobility: 58,
        airSuperiority: 72,
        strategicDeterrence: 55,
        navalCapability: 50
      }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'M1A2S Abrams (تحديث الدروع السعودي الأول)',
      tankVisual: {
        camo: 'desert',
        hull: 'standard',
        turret: 'western',
        cannon: '120mm',
        armor: 'slat_cage'
      },
      fighterName: 'Eurofighter Typhoon Tranche 2 / F-15S',
      airDefenseName: 'MIM-104D Patriot PAC-3',
      droneMissileName: 'DF-21 Ballistic Missile / Selex UAV',
      navalName: 'Al Riyadh Upgrade / Badr-class Modernized Corvette',
      stats: {
        firepower: 74,
        protection: 72,
        mobility: 64,
        airSuperiority: 82,
        strategicDeterrence: 68,
        navalCapability: 58
      }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'M1A2S Heavy Modernized / مدرعة المصمك الوطنية',
      tankVisual: {
        camo: 'darkSand',
        hull: 'heavy',
        turret: 'western',
        cannon: '120mm',
        armor: 'era_bricks'
      },
      fighterName: 'F-15SA Advanced Eagle (Saudi Variant)',
      airDefenseName: 'Patriot PAC-3 MSE / بدايات منظومة THAAD',
      droneMissileName: 'Wing Loong II / CH-4B / صواريخ رياح الشرق المطورة',
      navalName: 'Multi-Mission Surface Combatant (MMSC) - طراز طويق',
      stats: {
        firepower: 84,
        protection: 81,
        mobility: 72,
        airSuperiority: 89,
        strategicDeterrence: 80,
        navalCapability: 68
      }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'M1A2S-24 Al-Fursan / الدبابة الهجينة بالتطوير الوطني SAMI',
      tankVisual: {
        camo: 'darkSand',
        hull: 'heavy',
        turret: 'stealth',
        cannon: '120mm',
        armor: 'aps_radar'
      },
      fighterName: 'F-15SA / Typhoon Tranche 4 / بحوث الجيل السادس',
      airDefenseName: 'THAAD Integrated Shield / SAMI SkyGuard National System',
      droneMissileName: 'SAMI Barq / Karayel-SU المسلحة / صواريخ كروز وطنية',
      navalName: 'Al-Jubail Class Avante 2200 / Tuwaiq MMSC Heavy Frigate',
      stats: {
        firepower: 92,
        protection: 90,
        mobility: 81,
        airSuperiority: 93,
        strategicDeterrence: 91,
        navalCapability: 78
      }
    }
  ],
  decisionTree: [
    {
      id: 'sau_h_01',
      name: 'تأسيس المجلس الاقتصادي الأعلى',
      description: 'تنظيم الإنفاق العام، إعادة هيكلة الديون الداخلية، وإقرار أولى خطوات الإصلاح المالي لمواجهة تقلبات أسعار النفط.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 400,
      costPoliticalPower: 40,
      prerequisites: [],
      effects: { stability: 0.04, taxRevenue: 0.03, oilRevenueMultiplier: 0.02 },
      tradeOff: 'إيجابية: ضبط الميزانية وزيادة الاستقرار المالي. سلبية: خفض مؤقت للدعم الحكومي وارتفاع طفيف في كلفة المعيشة.'
    },
    {
      id: 'sau_i_01',
      name: 'توسيع مجمعات سابك البتروكيماوية',
      description: 'ضخ استثمارات ضخمة في الجبيل وينبع لتحويل الغاز الطبيعي إلى منتجات بتروكيماوية عالية القيمة.',
      path: 'industrial',
      era: 1,
      costDays: 50,
      costMoney: 1200,
      costPoliticalPower: 30,
      prerequisites: [],
      effects: { industrialCapacity: 0.06, investmentRate: 0.05, taxRevenue: 0.02 },
      tradeOff: 'إيجابية: زيادة الصادرات غير النفطية وبناء عمود فقري صناعي. سلبية: استنزاف رأس مال الخزينة لـ 50 يوماً.'
    },
    {
      id: 'sau_m_01',
      name: 'برنامج تحديث المدرعات (M1A2S)',
      description: 'رفع كفاءة الأسطول البري عبر استيراد وتحديث دبابات أبرامز إلى المعيار السعودي المتطور.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 900,
      costPoliticalPower: 45,
      prerequisites: [],
      effects: { groundCombat: 0.07, militaryTraining: 0.04 },
      tradeOff: 'إيجابية: تفوق بري حاسم وقدرة نارية معززة. سلبية: ارتهان تام لقطع الغيار والصيانة الخارجية.'
    },
    {
      id: 'sau_h_02',
      name: 'مبادرة السلام العربية (قمة بيروت 2002)',
      description: 'تقديم مبادرة سلام تاريخية باسم العرب في بيروت لإنهاء الصراع العربي الإسرائيلي بشروط عادلة.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 200,
      costPoliticalPower: 60,
      prerequisites: ['sau_h_01'],
      effects: { diplomaticInfluence: 0.10, internationalOpinionChange: 0.08 },
      tradeOff: 'إيجابية: قيادة الدبلوماسية العربية وتعزيز الموقف الدولي. سلبية: غضب التيارات الراديكالية ومخاطر استهداف داخلي.'
    },
    {
      id: 'sau_m_02',
      name: 'إنشاء قوات التدخل السريع ومكافحة الإرهاب',
      description: 'تأسيس وتجهيز وحدات خاصة في الأمن العام وقوات الطوارئ والجيش لمواجهة شبكات القاعدة.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 600,
      costPoliticalPower: 50,
      prerequisites: ['sau_m_01'],
      effects: { intelligenceEfficiency: 0.12, stability: 0.06, unrestRate: -0.05 },
      tradeOff: 'إيجابية: سحق الخلايا الإرهابية وتأمين المنشآت الحيوية. سلبية: زيادة الأعباء الأمنية وتركيز الميزانية على الجبهة الداخلية.'
    },
    {
      id: 'sau_h_03',
      name: 'الانضمام لمنظمة التجارة العالمية (WTO 2005)',
      description: 'تعديل الأنظمة التجارية، فتح القطاعات للاستثمار الأجنبي، وخفض التعريفات الجمركية.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 500,
      costPoliticalPower: 55,
      prerequisites: ['sau_h_02'],
      effects: { investmentRate: 0.09, diplomaticInfluence: 0.06, taxRevenue: 0.04 },
      tradeOff: 'إيجابية: تدفق غير مسبوق للاستثمار الأجنبي المباشر. سلبية: منافسة شديدة للشركات الوطنية الصغيرة.'
    },
    {
      id: 'sau_i_02',
      name: 'جامعة كاوست (KAUST) للعلوم والتقنية',
      description: 'إنشاء جامعة بحثية عالمية متطورة على البحر الأحمر لإنتاج براءات اختراع وجذب العلماء.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1500,
      costPoliticalPower: 50,
      prerequisites: ['sau_i_01'],
      effects: { researchSpeed: 0.12, techLocalization: 0.05, industrialCapacity: 0.04 },
      tradeOff: 'إيجابية: تسريع البحث العلمي والابتكار. سلبية: كلفة مالية ضخمة جداً ونقاش اجتماعي حول النمط التعليمي.'
    },
    {
      id: 'sau_i_03',
      name: 'تطوير المدن الاقتصادية الكبرى',
      description: 'إطلاق مدينة الملك عبدالله الاقتصادية (KAEC) ومدن حائل وجازان لدعم الصناعة والنقل البحري.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 2000,
      costPoliticalPower: 50,
      prerequisites: ['sau_i_02'],
      effects: { industrialCapacity: 0.08, investmentRate: 0.08, navalPower: 0.03 },
      tradeOff: 'إيجابية: تنويع منافذ التجارة والبنية التحتية. سلبية: بطء العوائد التشغيلية في المراحل الأولى وتجميد سيولة الخزانة.'
    },
    {
      id: 'sau_m_03',
      name: 'صفقة اليمامة والتايفون لتحديث سلاح الجو',
      description: 'التعاقد على طائرات يوروفايتر تايفون وتحديث أسطول F-15 لضمان السيادة الجوية المطلقة.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 2500,
      costPoliticalPower: 60,
      prerequisites: ['sau_m_02'],
      effects: { airSuperiority: 0.15, strategicDeterrence: 0.06, militaryTraining: 0.05 },
      tradeOff: 'إيجابية: تفوق جوي ساحق على أي منافس إقليمي. سلبية: استنزاف هائل للموازنة المالية.'
    },
    {
      id: 'sau_h_04',
      name: 'برنامج خادم الحرمين للابتعاث الخارجي',
      description: 'إرسال أكثر من 200 ألف شاب وشابة للدراسة في أفضل جامعات العالم لبناء رأس المال البشري.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 1200,
      costPoliticalPower: 45,
      prerequisites: ['sau_h_03'],
      effects: { nationalCohesion: 0.08, researchSpeed: 0.07, stability: 0.05 },
      tradeOff: 'إيجابية: بناء جيل تكنوقراطي مؤهل لقيادة التحول. سلبية: كلفة تشغيلية مستمرة وتسرب للكفاءات لسنوات.'
    },
    {
      id: 'sau_m_04',
      name: 'تطوير شبكة الدفاع الجوي الصاروخي',
      description: 'تحديث بطاريات الباتريوت PAC-3 ونشر شبكة رادارات متكاملة للإنذار المبكر على طول الخليج.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1600,
      costPoliticalPower: 50,
      prerequisites: ['sau_m_03'],
      effects: { airDefense: 0.14, strategicDeterrence: 0.08, stability: 0.04 },
      tradeOff: 'إيجابية: درع منيع لحماية منشآت النفط والمدن. سلبية: كلفة ذخائر الصواريخ الباهظة.'
    },
    {
      id: 'sau_h_05',
      name: 'إطلاق رؤية المملكة 2030',
      description: 'التحول الشامل نحو مجتمع حيوي، اقتصاد مزدهر، ووطن طموح. تغيير جذري في فلسفة الحكم.',
      path: 'historical',
      era: 3,
      costDays: 90,
      costMoney: 1500,
      costPoliticalPower: 80,
      prerequisites: ['sau_h_04'],
      effects: { stability: 0.10, investmentRate: 0.15, taxRevenue: 0.08, nationalCohesion: 0.06 },
      tradeOff: 'إيجابية: رؤية وطنية موحدة ونهوض اقتصادي واعد. سلبية: ضغط كبير على الهياكل البيروقراطية التقليدية.'
    },
    {
      id: 'sau_i_04',
      name: 'إعادة هيكلة صندوق الاستثمارات العامة (PIF)',
      description: 'تحويل PIF إلى محرك استثماري عالمي بأصول تريليونية والاستحواذ على حصص في التقنيات المستقبلية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 3000,
      costPoliticalPower: 70,
      prerequisites: ['sau_i_03'],
      effects: { investmentRate: 0.18, industrialCapacity: 0.08, diplomaticInfluence: 0.06 },
      tradeOff: 'إيجابية: عوائد استثمارية ضخمة ونفوذ مالي دولي. سلبية: مخاطر تقلبات الأسواق العالمية وتعرض الأصول للمخاطرة.'
    },
    {
      id: 'sau_i_05',
      name: 'تأسيس الشركة السعودية للصناعات العسكرية (SAMI)',
      description: 'تجميع الجهود الوطنية لتوطين 50% من الإنفاق العسكري ونقل تكنولوجيا الأنظمة الدفاعية والبرية والجوية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2200,
      costPoliticalPower: 75,
      prerequisites: ['sau_i_04'],
      effects: { techLocalization: 0.12, industrialCapacity: 0.10, defenseProcurementCost: -0.08 },
      tradeOff: 'إيجابية: تقليل الاعتماد على الخارج وبناء صناعة دفاعية سيادية. سلبية: كلفة تأسيس أولية باهظة وزمن طويل للنضج.'
    },
    {
      id: 'sau_m_05',
      name: 'تأسيس قيادة القوات المشتركة وتفعيل الردع الإقليمي',
      description: 'تحديث عقيدة القتال لتصبح مشتركة بين القوات البرية والجوية والبحرية، وتولي قيادة التحالف الإقليمي.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 1800,
      costPoliticalPower: 85,
      prerequisites: ['sau_m_04'],
      effects: { groundCombat: 0.08, militaryTraining: 0.09, commandEfficiency: 0.07 },
      tradeOff: 'إيجابية: مرونة عملياتية وقدرة على نشر القوات بكفاءة. سلبية: زيادة التوتر الإقليمي وتحمل تبعات عسكرية مباشرة.'
    },
    {
      id: 'sau_m_06',
      name: 'منظومة القيادة والسيطرة والاتصالات المتكاملة (C4I)',
      description: 'ربط جميع أسلحة القوات المسلحة بشبكة اتصالات واستطلاع ورادارات رقمية موحدة.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 1400,
      costPoliticalPower: 60,
      prerequisites: ['sau_m_05'],
      effects: { strategicDeterrence: 0.10, airSuperiority: 0.07, groundCombat: 0.05 },
      tradeOff: 'إيجابية: وعي ظرفي فائق في ساحة المعركة واختزال زمن الاستجابة. سلبية: حساسية عالية للحروب السيبرانية.'
    },
    {
      id: 'sau_h_06',
      name: 'التحول الاجتماعي وتمكين المرأة في سوق العمل',
      description: 'السماح بقيادة المرأة، فتح قطاع الترفيه، وإصلاح سوق العمل لتقليص البطالة ورفع الإنتاجية.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 600,
      costPoliticalPower: 75,
      prerequisites: ['sau_h_05'],
      effects: { nationalCohesion: 0.12, investmentRate: 0.08, unrestRate: -0.04 },
      tradeOff: 'إيجابية: مضاعفة القوة العاملة، انفتاح سياحي واقتصادي كبير. سلبية: معارضة مكتومة من المحافظين تحتاج إدارة حذرة.'
    },
    {
      id: 'sau_h_07',
      name: 'اتفاقية بكين وتصفير الأزمات الإقليمية (2023)',
      description: 'استعادة العلاقات الدبلوماسية مع إيران برعاية صينية للتهدئة وخفض التوترات وحماية المنشآت الاقتصادية.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 300,
      costPoliticalPower: 85,
      prerequisites: ['sau_h_06'],
      effects: { diplomaticInfluence: 0.14, stability: 0.12, unrestRate: -0.06 },
      tradeOff: 'إيجابية: تهدئة الجبهات الإقليمية وتأمين تدفقات الطاقة والاستثمارات. سلبية: تحفظات من الشريك الأمريكي التقليدي.'
    },
    {
      id: 'sau_i_06',
      name: 'توطين 50% من الإنفاق الدفاعي (المستوى 3)',
      description: 'الوصول إلى تصنيع محلي كامل للذخائر، العربات المدرعة، المسيّرات، وأجزاء الصواريخ والرادارات بالتعاون مع SAMI.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3500,
      costPoliticalPower: 80,
      prerequisites: ['sau_i_05'],
      effects: { techLocalization: 0.20, defenseProcurementCost: -0.16, industrialCapacity: 0.12 },
      tradeOff: 'إيجابية: استقلال استراتيجي دفاعي ضخم وخلق آلاف الوظائف الفنية. سلبية: تضحية مالية كبرى تستقطع من ميزانيات أخرى لـ 120 يوماً.'
    },
    {
      id: 'sau_i_07',
      name: 'مدينة نيوم (NEOM) واقتصاد الهيدروجين الأخضر',
      description: 'بناء مشروع المستقبل العملاق، وتأسيس أكبر محطة للهيدروجين الأخضر في العالم وتوليد الطاقة المتجددة.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 4000,
      costPoliticalPower: 90,
      prerequisites: ['sau_i_06'],
      effects: { investmentRate: 0.22, researchSpeed: 0.14, industrialCapacity: 0.10 },
      tradeOff: 'إيجابية: ريادة عالمية في طاقة المستقبل ما بعد النفط. سلبية: ضغط مالي هائل يتطلب تمويلاً سيادياً مستمراً.'
    },
    {
      id: 'sau_m_07',
      name: 'البرنامج الوطني للمسيّرات والصواريخ الاستراتيجية',
      description: 'إنتاج محلي للمسيّرات المسلحة (برق، عاصف) وتطوير صواريخ باليستية دقيقة بالتعاون مع الشركاء التقنيين.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 2800,
      costPoliticalPower: 85,
      prerequisites: ['sau_m_06'],
      effects: { strategicDeterrence: 0.18, airSuperiority: 0.08, techLocalization: 0.12 },
      tradeOff: 'إيجابية: سلاح ردع فتاك واستقلالية قتالية تامة. سلبية: حساسية دبلوماسية مع القوى الغربية.'
    },
    {
      id: 'sau_m_08',
      name: 'شبكة الدفاع الصاروخي الإقليمي (دمج منظومتي THAAD و Aegis)',
      description: 'تشغيل منظومة ثاد (THAAD) بالكامل ودمجها مع الباتريوت ونظام الإنذار المبكر لحماية الأجواء من التهديدات الفرط صوتية والمسيرات.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 3200,
      costPoliticalPower: 75,
      prerequisites: ['sau_m_07'],
      effects: { strategicDeterrence: 0.22, stability: 0.08, airSuperiority: 0.06 },
      tradeOff: 'إيجابية: حماية شبه مطلقة للعمق الاستراتيجي والمنشآت النفطية. سلبية: كلفة باهظة جداً لشراء وصيانة الصواريخ الاعتراضية.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'sau_event_01',
      title: 'مواجهة خلايا القاعدة والتهديد الداخلي (2003 - 2004)',
      approxDate: '2003-05-12',
      headline: 'تفجيرات مجمعات الرياض السكنية.. المملكة تعلن حرباً بلا هوادة على الإرهاب',
      newspaperText: 'هجمات منسقة تستهدف مجمعات سكنية في العاصمة الرياض تسفر عن ضحايا مدنيين. التنظيم يسعى لزعزعة استقرار الدولة واستهداف البنية الأمنية والاقتصادية.',
      options: [
        {
          text: 'القبضة الحديدية الأمنية وإطلاق مركز الأمير محمد بن نايف للمناصحة',
          description: 'مزيج من السحق العسكري للخلايا، تشديد الرقابة المالية، وبرامج المناصحة الفكرية.',
          effects: {
            treasuryChange: -400,
            politicalPowerChange: 30,
            stabilityChange: 0.10,
            militaryPreparednessChange: 0.05,
            modifiers: { intelligenceEfficiency: 0.10, stability: 0.06 }
          }
        },
        {
          text: 'التعبئة الأمنية القصوى والاستعانة العاجلة بالدعم الاستخباري الغربي',
          description: 'تركيز أمني محض مع تبادل استخباري مكثف وسريع.',
          effects: {
            treasuryChange: -200,
            politicalPowerChange: 15,
            stabilityChange: 0.06,
            internationalOpinionChange: 0.08,
            modifiers: { intelligenceEfficiency: 0.12 }
          }
        }
      ]
    },
    {
      id: 'sau_event_02',
      title: 'الانضمام إلى منظمة التجارة العالمية WTO (2005)',
      approxDate: '2005-11-11',
      headline: 'رسمياً في جنيف: المملكة العضو رقم 149 في منظمة التجارة العالمية',
      newspaperText: 'بعد 12 عاماً من المفاوضات الشاقة، المملكة تفتح أسواقها وتدخل الاقتصاد العالمي من أوسع أبوابه، وسط تباين الآراء بين ترحيب مالي وقلق تجاري محلي.',
      options: [
        {
          text: 'التحرير الاقتصادي الكامل ودعم تنافسية القطاع الخاص',
          description: 'فتح الأسواق، خفض الحواجز الجمركية، وتوفير برامج تأهيل للشركات الوطنية.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: 20,
            stabilityChange: 0.04,
            modifiers: { investmentRate: 0.12, taxRevenue: 0.05 }
          }
        },
        {
          text: 'انضمام حذر مع حماية مكثفة للقطاعات الحيوية الوطنية',
          description: 'تطبيق الحد الأدنى من شروط الانفتاح مع إبقاء دعم الدولة للسلع الاستراتيجية.',
          effects: {
            treasuryChange: -100,
            politicalPowerChange: 10,
            stabilityChange: 0.06,
            modifiers: { investmentRate: 0.06, stability: 0.04 }
          }
        }
      ]
    },
    {
      id: 'sau_event_03',
      title: 'صدمة الأزمة المالية العالمية وانهيار أسعار النفط (2008)',
      approxDate: '2008-10-15',
      headline: 'النفط يهبط من 147 دولاراً إلى ما دون 40 دولاراً.. كيف ستواجه الرياض الصدمة؟',
      newspaperText: 'العالم يعيش ركوداً اقتصادياً عاتياً. عائدات النفط السعودية تنخفض بشكل حاد، والأسواق العالمية تترقب استراتيجية المملكة لحماية الاستقرار المالي.',
      options: [
        {
          text: 'استخدام الاحتياطيات النقدية الضخمة لمواصلة الإنفاق التنموي',
          description: 'السحب من الاحتياطي لتمويل مشاريع البنية التحتية والمدن الاقتصادية دون توقف.',
          effects: {
            treasuryChange: -1200,
            politicalPowerChange: 25,
            stabilityChange: 0.08,
            modifiers: { stability: 0.05, industrialCapacity: 0.04 }
          }
        },
        {
          text: 'التقشف الحذر وخفض الإنفاق العام غير الضروري',
          description: 'تأجيل بعض المشاريع الطموحة للحفاظ على الاحتياطي النقدي.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: -10,
            stabilityChange: -0.02,
            modifiers: { investmentRate: -0.04, stability: 0.02 }
          }
        }
      ]
    },
    {
      id: 'sau_event_04',
      title: 'إطلاق عاصفة الحزم في اليمن (2015)',
      approxDate: '2015-03-26',
      headline: 'انطلاق "عاصفة الحزم".. تحالف عربي بقيادة المملكة لحماية الشرعية في اليمن',
      newspaperText: 'عمليات جوية مفاجئة ضد تمدد الحوثيين المدعومين من إيران في اليمن بعد السيطرة على صنعاء وتهديد عدن ومضيق باب المندب.',
      options: [
        {
          text: 'قيادة تحالف عسكري واسع وحملة جوية لحسم الموقف',
          description: 'حملة جوية مكثفة ودعم القوات على الأرض وتأمين الحدود الجنوبية.',
          effects: {
            treasuryChange: -1500,
            politicalPowerChange: 40,
            stabilityChange: 0.02,
            militaryPreparednessChange: 0.12,
            internationalOpinionChange: -0.05,
            modifiers: { airSuperiority: 0.08, groundCombat: 0.05, defenseBudgetCost: 0.10 }
          }
        },
        {
          text: 'دفاع حدودي صارم ودعم لوجستي للشرعية دون تدخل جوي مفتوح',
          description: 'حماية الحدود السعودية المباشرة وتجنب الانخراط العسكري الشامل.',
          effects: {
            treasuryChange: -600,
            politicalPowerChange: 15,
            stabilityChange: 0.05,
            militaryPreparednessChange: 0.06,
            internationalOpinionChange: 0.05,
            modifiers: { stability: 0.04, strategicDeterrence: 0.04 }
          }
        }
      ]
    },
    {
      id: 'sau_event_05',
      title: 'إعلان رؤية المملكة 2030 (2016)',
      approxDate: '2016-04-25',
      headline: 'ولي العهد يعلن "رؤية 2030": وداعاً لزمن الاعتماد المطلق على النفط',
      newspaperText: 'خطة تحول تاريخية تشمل طرح جزء من أرامكو، تفعيل صندوق الاستثمارات العامة، تمكين المرأة، تطوير السياحة، وتأسيس صناعات محلية.',
      options: [
        {
          text: 'تبني الرؤية بكافة مستهدفاتها وبأقصى سرعة',
          description: 'إصلاحات هيكلية جريئة، فرض ضريبة القيمة المضافة، ودعم الترفيه والاستثمار.',
          effects: {
            treasuryChange: -1000,
            politicalPowerChange: 50,
            stabilityChange: 0.06,
            modifiers: { investmentRate: 0.15, industrialCapacity: 0.10, taxRevenue: 0.08, nationalCohesion: 0.06 }
          }
        },
        {
          text: 'التطبيق التدريجي المتدرج لمراعاة الأبعاد الاجتماعية',
          description: 'إبطاء وتيرة الإصلاحات الضريبية والاجتماعية لضمان الإجماع العام.',
          effects: {
            treasuryChange: -500,
            politicalPowerChange: 25,
            stabilityChange: 0.08,
            modifiers: { stability: 0.08, investmentRate: 0.07 }
          }
        }
      ]
    },
    {
      id: 'sau_event_06',
      title: 'هجوم بقيق وخريص واختبار الصمود النفطي (2019)',
      approxDate: '2019-09-14',
      headline: 'استهداف بقيق وخريص بالمسيرات والصواريخ.. توقف 50% من إنتاج النفط السعودي',
      newspaperText: 'هجوم واسع النطاق يعطل مؤقتاً نصف إنتاج النفط السعودي ويثير صدمة في أسواق الطاقة العالمية. الرياض تنجح في استعادة الإنتاج في وقت قياسي يذهل المراقبين.',
      options: [
        {
          text: 'الاستجابة الفورية وترميم المنشآت مع تعزيز الدفاع الصاروخي',
          description: 'استعادة الإنتاج خلال أيام، وسحب طوارئ من المخزونات، وشراء فوري لأنظمة دفاع جوي.',
          effects: {
            treasuryChange: -800,
            politicalPowerChange: 35,
            stabilityChange: 0.04,
            militaryPreparednessChange: 0.10,
            modifiers: { strategicDeterrence: 0.12, stability: 0.06 }
          }
        },
        {
          text: 'رد دبلوماسي دولي حازم ومطالبة بتحالف دولي لحماية الطاقة',
          description: 'عرض الأدلة الجنائية في الأمم المتحدة وتحميل طهران المسؤولية والضغط لفرض عقوبات.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: 20,
            stabilityChange: 0.02,
            internationalOpinionChange: 0.12,
            modifiers: { diplomaticInfluence: 0.10 }
          }
        }
      ]
    },
    {
      id: 'sau_event_07',
      title: 'اتفاق بكين لاستعادة العلاقات مع إيران (2023)',
      approxDate: '2023-03-10',
      headline: 'مفاجأة بكين الكبرى: السعودية وإيران تتفقان على استعادة العلاقات الدبلوماسية',
      newspaperText: 'برعاية صينية، الرياض وطهران تعلنان إنهاء القطيعة التي استمرت سبع سنوات، والاتفاق على احترام السيادة وعدم التدخل في الشؤون الداخلية.',
      options: [
        {
          text: 'المضي قدماً في التهدئة وتصفير النزاعات الإقليمية',
          description: 'فتح السفارات، تفعيل الاتفاقية الأمنية لعام 2001، وتهيئة المناخ لإنهاء حرب اليمن.',
          effects: {
            treasuryChange: 200,
            politicalPowerChange: 45,
            stabilityChange: 0.12,
            internationalOpinionChange: 0.10,
            modifiers: { diplomaticInfluence: 0.12, stability: 0.10, unrestRate: -0.05 }
          }
        },
        {
          text: 'تطبيع دبلوماسي حذر مع إبقاء الجاهزية الدفاعية القصوى',
          description: 'تبادل دبلوماسي محدود مع استمرار تقوية خطوط الدفاع والتحالفات.',
          effects: {
            treasuryChange: -100,
            politicalPowerChange: 30,
            stabilityChange: 0.08,
            militaryPreparednessChange: 0.05,
            modifiers: { strategicDeterrence: 0.06, stability: 0.06 }
          }
        }
      ]
    }
  ]
};
