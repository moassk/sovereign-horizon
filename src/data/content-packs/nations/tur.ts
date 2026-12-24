import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const turkeyContentPack: NationContentPack = {
  id: 'tur',
  name: 'الجمهورية التركية',
  code: 'TUR',
  leaders: [
    {
      id: 'tur_bulent_ecevit',
      name: 'بولنت أجاويد',
      title: 'رئيس وزراء الجمهورية التركية',
      startYear: 2000,
      endYear: 2002,
      portraitId: 'tur_bulent_ecevit',
      traits: [
        {
          name: 'حكومة الائتلاف وإدارة أزمة 2001',
          description: 'قيادة ائتلاف ثلاثي متباين وسط أزمة مصرفية حادة وبرنامج إصلاح طارئ مع صندوق النقد.',
          modifiers: { stability: -0.05, bureaucraticEfficiency: -0.04, diplomaticInfluence: 0.06 }
        }
      ]
    },
    {
      id: 'tur_abdullah_gul',
      name: 'عبدالله غول',
      title: 'رئيس الوزراء',
      startYear: 2002,
      endYear: 2003,
      portraitId: 'tur_abdullah_gul',
      traits: [
        {
          name: 'دبلوماسية الانفتاح الأوروبي والهادئ',
          description: 'إدارة مفاوضات الانضمام للاتحاد الأوروبي وتخفيف الاستقطاب بين المؤسسات.',
          modifiers: { diplomaticInfluence: 0.13, internationalStanding: 0.11, stability: 0.08 }
        }
      ]
    },
    {
      id: 'tur_erdogan',
      name: 'رجب طيب أردوغان',
      title: 'رئيس الوزراء ثم رئيس الجمهورية التركية',
      startYear: 2003,
      endYear: null,
      portraitId: 'tur_erdogan',
      traits: [
        {
          name: 'مهندس النهضة الصناعية والدفاعية (قرن تركيا)',
          description: 'توسيع البنية التحتية العملاقة، ورفع توطين الصناعات الدفاعية من 20% إلى أكثر من 80%.',
          modifiers: { industrialCapacity: 0.16, techLocalization: 0.18, investmentRate: 0.11, defenseProcurementCost: -0.14 }
        },
        {
          name: 'الاستقلالية الاستراتيجية والنفوذ متعدد المحاور',
          description: 'تحويل تركيا إلى لاعب إقليمي مستقل في المتوسط والبلقان والقوقاز وأفريقيا.',
          modifiers: { diplomaticInfluence: 0.12, strategicDeterrence: 0.11, politicalPowerChange: 0.12 }
        }
      ]
    }
  ],
  ministers: [
    {
      id: 'tur_abdullah_gul_later',
      name: 'عبدالله غول',
      role: 'وزير الخارجية ثم رئيس الجمهورية',
      startYear: 2003,
      endYear: 2014,
      portraitId: 'tur_abdullah_gul',
      traits: [
        {
          name: 'دبلوماسية الانفتاح الأوروبي والهادئ',
          description: 'إدارة مفاوضات الانضمام للاتحاد الأوروبي وتخفيف الاستقطاب بين المؤسسات.',
          modifiers: { diplomaticInfluence: 0.13, internationalStanding: 0.11, stability: 0.08 }
        }
      ]
    },
    {
      id: 'tur_ahmet_davutoglu',
      name: 'أحمد داود أوغلو',
      role: 'وزير الخارجية ثم رئيس الوزراء',
      startYear: 2014,
      endYear: 2016,
      portraitId: 'tur_ahmet_davutoglu',
      traits: [
        {
          name: 'العمق الاستراتيجي وتحديات الإقليم',
          description: 'رؤية طموحة للتأثير الإقليمي اصطدمت بتعقيدات الأزمة السورية وتصاعد التوترات الحدودية.',
          modifiers: { diplomaticInfluence: 0.08, internationalOpinionChange: -0.04, politicalPowerChange: 0.05 }
        }
      ]
    },
    {
      id: 'tur_ali_babacan',
      name: 'علي باباجان',
      role: 'وزير الاقتصاد والخارجية ونائب رئيس الوزراء (2002 - 2015)',
      startYear: 2002,
      endYear: 2015,
      portraitId: 'tur_ali_babacan',
      traits: [
        {
          name: 'مهندس المعجزة الاقتصادية الأولى',
          description: 'كبح التضخم المزمن، سداد ديون صندوق النقد بالكامل، وجذب استثمارات أوروبية قياسية.',
          modifiers: { investmentRate: 0.15, taxRevenue: 0.10, stability: 0.07 }
        }
      ]
    },
    {
      id: 'tur_mevlut_cavusoglu',
      name: 'مولود تشاووش أوغلو',
      role: 'وزير الخارجية (2014 - 2023)',
      startYear: 2014,
      endYear: 2023,
      portraitId: 'tur_mevlut_cavusoglu',
      traits: [
        {
          name: 'دبلوماسية الميدان والوساطة النشطة',
          description: 'إدارة ملفات شرق المتوسط، اتفاقية الحبوب الأوكرانية، وإعادة التطبيع الإقليمي.',
          modifiers: { diplomaticInfluence: 0.12, internationalStanding: 0.08 }
        }
      ]
    },
    {
      id: 'tur_hakan_fidan',
      name: 'هاكان فيدان',
      role: 'رئيس الاستخبارات (MİT) ثم وزير الخارجية (2010 - حالياً)',
      startYear: 2010,
      endYear: null,
      portraitId: 'tur_hakan_fidan',
      traits: [
        {
          name: 'العقل الاستخباري والدبلوماسية الواقعية',
          description: 'تحديث قدرات جهاز MİT، قيادة عمليات الاستخبارات العابرة للحدود، وهندسة التقارب الإقليمي.',
          modifiers: { intelligenceEfficiency: 0.16, diplomaticInfluence: 0.11, internalSecurity: 0.09 }
        }
      ]
    },
    {
      id: 'tur_mehmet_simsek',
      name: 'محمد شيمشك',
      role: 'وزير الخزانة والمالية (2009 - 2015، 2023 - حالياً)',
      startYear: 2023,
      endYear: null,
      portraitId: 'tur_mehmet_simsek',
      traits: [
        {
          name: 'العقلانية النقدية واستعادة ثقة الأسواق',
          description: 'إعادة ضبط السياسة النقدية لمحاربة التضخم ورفع الاحتياطي الأجنبي والتصنيف الائتماني.',
          modifiers: { investmentRate: 0.13, taxRevenue: 0.09, stability: 0.06 }
        }
      ]
    }
  ],
  commanders: [
    {
      id: 'tur_gen_hilmi_ozkok',
      name: 'الفريق أول حلمي أوزكوك',
      rank: 'رئيس هيئة الأركان العامة (2002 - 2006)',
      specialty: 'joint_operations',
      portraitId: 'tur_gen_hilmi_ozkok',
      traits: [
        {
          name: 'المؤسسية العسكرية والانضباط الدستوري',
          description: 'تحديث معايير الناتو داخل القوات المسلحة وتجنب الصدام الداخلي مع الحكومة المنتخبة.',
          modifiers: { militaryTraining: 0.09, stability: 0.07, commandEfficiency: 0.06 }
        }
      ]
    },
    {
      id: 'tur_gen_ilker_basbug',
      name: 'الفريق أول إيلكر باشبوغ',
      rank: 'رئيس هيئة الأركان العامة (2008 - 2010)',
      specialty: 'armor',
      portraitId: 'tur_gen_ilker_basbug',
      traits: [
        {
          name: 'عقيدة الحرب غير المتماثلة وتحديث البرية',
          description: 'تطوير تكتيكات مكافحة التمرد في الجنوب الشرقي وتحديث كتائب الدبابات.',
          modifiers: { groundCombat: 0.09, militaryTraining: 0.08 }
        }
      ]
    },
    {
      id: 'tur_gen_hulusi_akar',
      name: 'الفريق أول خلوصي أكار',
      rank: 'رئيس الأركان ثم وزير الدفاع الوطني (2015 - 2023)',
      specialty: 'joint_operations',
      portraitId: 'tur_gen_hulusi_akar',
      traits: [
        {
          name: 'مهندس العمليات العابرة للحدود والوطن الأزرق',
          description: 'إعادة هيكلة الجيش بعد 2016 وقيادة عمليات درع الفرات وغصن الزيتون ودمج المسيّرات.',
          modifiers: { commandEfficiency: 0.14, groundCombat: 0.10, airSuperiority: 0.08, navalPower: 0.07 }
        }
      ]
    },
    {
      id: 'tur_gen_yasar_guler',
      name: 'الفريق أول يشار غولر',
      rank: 'رئيس الأركان ثم وزير الدفاع الوطني (2018 - حالياً)',
      specialty: 'air_defense',
      portraitId: 'tur_gen_yasar_guler',
      traits: [
        {
          name: 'تكامل القبة الفولاذية والردع المشترك',
          description: 'الإشراف على دمج منظومات الدفاع الجوي الوطنية والمقاتلة الشبحية KAAN في العقيدة القتالية.',
          modifiers: { airDefense: 0.13, strategicDeterrence: 0.12, militaryTraining: 0.08 }
        }
      ]
    },
    {
      id: 'tur_gen_metin_gurak',
      name: 'الفريق أول متين غوراك',
      rank: 'رئيس هيئة الأركان العامة (2023 - حالياً)',
      specialty: 'special_forces',
      portraitId: 'tur_gen_metin_gurak',
      traits: [
        {
          name: 'العمليات الخاصة والتكامل الاستخباري-المسيّر',
          description: 'تنسيق الضربات الدقيقة بالمسيّرات القتالية مع وحدات الكوماندوز والقوات البرية.',
          modifiers: { groundCombat: 0.11, intelligenceEfficiency: 0.09, commandEfficiency: 0.08 }
        }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['GRC', 'PKK_YPG', 'SYR', 'ISR'],
    alliances: ['AZE', 'QAT', 'PAK', 'USA', 'NATO', 'GBR', 'SOM'],
    nationalStrengths: [
      'ثاني أكبر جيش في حلف الناتو مع صناعة دفاعية وطنية متقدمة تتجاوز 80% توطيناً (مسيّرات بيرقدار، سفن ميلغيم، مقاتلة قآن)',
      'سيطرة استراتيجية على مضيقي البوسفور والدردنيل وجسر بري وطاقي يربط آسيا بأوروبا',
      'قاعدة صناعية وتصديرية ضخمة ومتنوعة في السيارات والإلكترونيات والإنشاءات والسياحة',
      'انتشار عسكري ودبلوماسي نشط في القوقاز وشرق المتوسط وأفريقيا وآسيا الوسطى'
    ],
    structuralWeaknesses: [
      'موجات التضخم المرتفعة وتقلب سعر الليرة التركية والاعتماد على استيراد الطاقة',
      'توترات مزمنة مع اليونان في بحر إيجه وشرق المتوسط وحساسية العلاقات مع الناتو والاتحاد الأوروبي',
      'أعباء أمنية ومالية ممتدة على الحدود الجنوبية (سوريا والعراق) وملف اللاجئين',
      'تحدي الحصول على محركات الطائرات والدبابات المتقدمة من الخارج قبل اكتمال البدائل المحلية'
    ]
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'M60A3 TTS / Leopard 1A3T1',
      tankVisual: {
        camo: 'olive',
        hull: 'standard',
        turret: 'western',
        cannon: '105mm',
        armor: 'none'
      },
      fighterName: 'F-16C/D Block 40/50 (تصنيع محلي TAI) / F-4E Terminator 2020',
      airDefenseName: 'MIM-23 Hawk / Rapier / Stinger',
      droneMissileName: 'صواريخ J-600T Yıldırım الباليستية القصيرة',
      navalName: 'فرقاطات Barbaros-class (MEKO 200) وغواصات Type 209',
      stats: {
        firepower: 62,
        protection: 56,
        mobility: 60,
        airSuperiority: 72,
        strategicDeterrence: 58,
        navalCapability: 66
      }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'Leopard 2A4 / M60T Sabra (التحديث المدرع)',
      tankVisual: {
        camo: 'natoGrey',
        hull: 'standard',
        turret: 'western',
        cannon: '120mm',
        armor: 'era_bricks'
      },
      fighterName: 'F-16C/D Block 50+ (برنامج التحديث Özgür المبكر)',
      airDefenseName: 'Atılgan / Zıpkın / رادارات Kalkan الوطنية',
      droneMissileName: 'مسيّرات Anka-A الأولى وصواريخ كروز SOM الوطنية',
      navalName: 'كورفيتات Ada-class (مشروع MILGEM الوطني الأول)',
      stats: {
        firepower: 74,
        protection: 71,
        mobility: 68,
        airSuperiority: 79,
        strategicDeterrence: 70,
        navalCapability: 74
      }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'M60TM (مزودة بحماية نشطة Pulat) / Leopard 2A4-T1',
      tankVisual: {
        camo: 'olive',
        hull: 'heavy',
        turret: 'western',
        cannon: '120mm',
        armor: 'slat_cage'
      },
      fighterName: 'F-16 Özgür (رادار AESA وطني) / مروحيات T129 ATAK',
      airDefenseName: 'HISAR-A+ / HISAR-O+ / منظومة S-400 (شراء استراتيجي)',
      droneMissileName: 'Bayraktar TB2 (بيرقدار) / صواريخ Bora الباليستية',
      navalName: 'حاملة المسيّرات TCG Anadolu (بدايات البناء) وفرقاطات Istanbul-class',
      stats: {
        firepower: 83,
        protection: 82,
        mobility: 75,
        airSuperiority: 84,
        strategicDeterrence: 83,
        navalCapability: 82
      }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'Altay T1/T2 (الدبابة الوطنية التركية بحماية Akkor APS)',
      tankVisual: {
        camo: 'natoGrey',
        hull: 'heavy',
        turret: 'stealth',
        cannon: '120mm',
        armor: 'aps_radar'
      },
      fighterName: 'TAI KAAN (مقاتلة الجيل الخامس الوطنية) + F-16V / Hürjet',
      airDefenseName: 'القبة الفولاذية (Çelik Kubbe: SİPER Block 2 + HISAR + KORKUT)',
      droneMissileName: 'Bayraktar Kızılelma (مسيّرة شبحية نفاثة) / Akıncı / صواريخ Tayfun',
      navalName: 'حاملة المسيّرات TCG Anadolu + مدمرات TF-2000 + غواصات Reis-class AIP',
      stats: {
        firepower: 93,
        protection: 92,
        mobility: 85,
        airSuperiority: 92,
        strategicDeterrence: 93,
        navalCapability: 90
      }
    }
  ],
  decisionTree: [
    {
      id: 'tur_h_01',
      name: 'إصلاحات كمال درويش وإنقاذ القطاع المصرفي (2001)',
      description: 'استقلال البنك المركزي، إعادة هيكلة البنوك المتعثرة، ووضع أساس متين للنمو الاقتصادي المستدام.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 350,
      costPoliticalPower: 45,
      prerequisites: [],
      effects: { stability: 0.08, investmentRate: 0.09, taxRevenue: 0.05 },
      tradeOff: 'إيجابية: إنهاء الأزمة المصرفية وكبح التضخم المفرط. سلبية: تقشف مؤقت وبطالة مرتفعة في السنة الأولى.'
    },
    {
      id: 'tur_i_01',
      name: 'قرار اللجنة التنفيذية لتوطين الصناعات الدفاعية (2004 - المستوى 1)',
      description: 'إلغاء صفقات الشراء المباشر من الخارج وإلزام الشركات الوطنية (أسيلسان، توساش، روكيتسان) بالتصميم المحلي.',
      path: 'industrial',
      era: 1,
      costDays: 50,
      costMoney: 700,
      costPoliticalPower: 40,
      prerequisites: [],
      effects: { techLocalization: 0.10, researchSpeed: 0.08, industrialCapacity: 0.06 },
      tradeOff: 'إيجابية: انطلاق الثورة الدفاعية التركية من المستوى 0 إلى المستوى 1. سلبية: تأخر تسليم المعدات لسنوات وتكلفة بحث أولية.'
    },
    {
      id: 'tur_m_01',
      name: 'تحديث دبابات M60T وشراء Leopard 2A4',
      description: 'رفع القدرة النارية والتدريع للقوات البرية لمواكبة معايير الناتو الحديثة.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 800,
      costPoliticalPower: 35,
      prerequisites: [],
      effects: { groundCombat: 0.08, militaryTraining: 0.05 },
      tradeOff: 'إيجابية: تعزيز فوري للدرع البري التركي. سلبية: استمرار الاعتماد على التكنولوجيا الأجنبية للصيانة.'
    },
    {
      id: 'tur_h_02',
      name: 'فتح مفاوضات الانضمام للاتحاد الأوروبي (2005)',
      description: 'تنفيذ حزم الإصلاح التشريعي والاقتصادي لجذب الاستثمارات الأوروبية وتعزيز المكانة الدولية.',
      path: 'historical',
      era: 1,
      costDays: 70,
      costMoney: 300,
      costPoliticalPower: 55,
      prerequisites: ['tur_h_01'],
      effects: { investmentRate: 0.12, diplomaticInfluence: 0.10, internationalStanding: 0.09 },
      tradeOff: 'إيجابية: طفرة غير مسبوقة في الاستثمار الأجنبي والنمو. سلبية: شروط سياسية أوروبية متشددة تثير الجدل الداخلي.'
    },
    {
      id: 'tur_m_02',
      name: 'إطلاق مشروع السفن الوطنية MILGEM (طراز أدا)',
      description: 'تصميم وبناء أول كورفيت حربي شبحي بأيدٍ ومهندسين أتراك في ترسانة إسطنبول.',
      path: 'military',
      era: 1,
      costDays: 70,
      costMoney: 950,
      costPoliticalPower: 45,
      prerequisites: ['tur_m_01'],
      effects: { navalPower: 0.10, techLocalization: 0.07 },
      tradeOff: 'إيجابية: تأسيس قاعدة بحرية مستقلة في المتوسط والبحر الأسود. سلبية: كلفة تطوير أولية عالية.'
    },
    {
      id: 'tur_h_03',
      name: 'توسيع البنية التحتية العملاقة ومشروعات النقل',
      description: 'شق آلاف الكيلومترات من الطرق السريعة، القطارات السريعة، ونفق مرمراي تحت البوسفور.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 1300,
      costPoliticalPower: 55,
      prerequisites: ['tur_h_02'],
      effects: { industrialCapacity: 0.09, stability: 0.08, nationalCohesion: 0.07 },
      tradeOff: 'إيجابية: ربط اقتصادي قوي ورفع شعبية الحكومة. سلبية: تضخم قطاع المقاولات وارتفاع الاقتراض الخارجي.'
    },
    {
      id: 'tur_i_02',
      name: 'برنامج المسيّرات الوطنية (بيرقدار TB2 وعنقاء - المستوى 2)',
      description: 'دعم الشركات الخاصة والحكومية لتطوير طائرات مسيّرة مسلحة وذخائر ذكية (MAM-L) محلية الصنع.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 900,
      costPoliticalPower: 50,
      prerequisites: ['tur_i_01'],
      effects: { techLocalization: 0.14, airSuperiority: 0.09, researchSpeed: 0.10, defenseProcurementCost: -0.08 },
      tradeOff: 'إيجابية: سلاح ثوري منخفض الكلفة يغيّر موازين الحروب الحديثة. سلبية: حظر غربي لاحق على بعض المكونات البصرية.'
    },
    {
      id: 'tur_i_03',
      name: 'تطوير مروحية T129 ATAK وصواريخ كروز SOM',
      description: 'بناء منظومة إلكترونيات طيران وذخائر دقيقة بعيدة المدى لكسر احتكار التوريد الغربي.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1200,
      costPoliticalPower: 55,
      prerequisites: ['tur_i_02'],
      effects: { industrialCapacity: 0.09, strategicDeterrence: 0.08, techLocalization: 0.09 },
      tradeOff: 'إيجابية: قدرة ضرب دقيقة وفتح أسواق تصدير عالمية. سلبية: قيود تراخيص المحركات الأجنبية.'
    },
    {
      id: 'tur_m_03',
      name: 'إعادة هيكلة الاستخبارات (MİT) وتفعيل العمليات الاستباقية',
      description: 'تزويد الاستخبارات الوطنية بقدرات تنصت وأقمار صناعية (Göktürk) وعمليات خاصة عابرة للحدود.',
      path: 'military',
      era: 2,
      costDays: 50,
      costMoney: 750,
      costPoliticalPower: 60,
      prerequisites: ['tur_m_02'],
      effects: { intelligenceEfficiency: 0.14, internalSecurity: 0.09 },
      tradeOff: 'إيجابية: إحباط التهديدات قبل وصولها للداخل. سلبية: توترات دبلوماسية مع دول الجوار.'
    },
    {
      id: 'tur_h_04',
      name: 'سداد آخر قسط لصندوق النقد الدولي (2013)',
      description: 'إعلان الاستقلال المالي الكامل عن صندوق النقد وتجاوز الناتج المحلي حاجز 800 مليار دولار.',
      path: 'historical',
      era: 2,
      costDays: 35,
      costMoney: 600,
      costPoliticalPower: 65,
      prerequisites: ['tur_h_03'],
      effects: { investmentRate: 0.10, nationalCohesion: 0.09, diplomaticInfluence: 0.07 },
      tradeOff: 'إيجابية: ثقة دولية عالية وحرية كاملة في السياسة المالية. سلبية: بداية التوسع الائتماني الذي سيزيد مخاطر التضخم لاحقاً.'
    },
    {
      id: 'tur_m_04',
      name: 'برنامج تحديث F-16 Özgür وبناء الدفاع الجوي HISAR',
      description: 'تطوير حاسوب المهام ورادار AESA محلي لمقاتلات F-16 والبدء في منظومات الدفاع الجوي الوطنية.',
      path: 'military',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 55,
      prerequisites: ['tur_m_03'],
      effects: { airSuperiority: 0.10, airDefense: 0.10, techLocalization: 0.08 },
      tradeOff: 'إيجابية: إطالة عمر الأسطول الجوي بقدرات مستقلة تماماً. سلبية: استنزاف مالي وبشري هندسي طويل.'
    },
    {
      id: 'tur_h_05',
      name: 'الانتقال إلى النظام الرئاسي التنفيذي (2017 - 2018)',
      description: 'تعديل الدستور لتوحيد السلطة التنفيذية وتسريع اتخاذ القرارات الاقتصادية والأمنية الكبرى.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 400,
      costPoliticalPower: 80,
      prerequisites: ['tur_h_04'],
      effects: { politicalPowerChange: 0.14, bureaucraticEfficiency: 0.08, unrestRate: 0.04 },
      tradeOff: 'إيجابية: سرعة حسم استثنائية في الملفات الاستراتيجية. سلبية: استقطاب سياسي داخلي وانتقادات أوروبية.'
    },
    {
      id: 'tur_m_05',
      name: 'عقيدة العمليات العابرة للحدود (درع الفرات وغصن الزيتون)',
      description: 'إنشاء مناطق عازلة شمال سوريا والعراق لمنع قيام ممر مسلح على الحدود الجنوبية.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 1300,
      costPoliticalPower: 70,
      prerequisites: ['tur_m_04'],
      effects: { groundCombat: 0.11, internalSecurity: 0.10, strategicDeterrence: 0.08 },
      tradeOff: 'إيجابية: تأمين العمق الحدودي واختبار المسيّرات والمدرعات في قتال حقيقي. سلبية: عقوبات تسليح جزئية وتوتر مع واشنطن وموسكو.'
    },
    {
      id: 'tur_m_06',
      name: 'عقيدة «الوطن الأزرق» (Mavi Vatan) والاتفاق البحري الليبي',
      description: 'توسيع النفوذ البحري التركي في شرق المتوسط وإرسال سفن التنقيب المحمية بالأسطول الحربي.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 1100,
      costPoliticalPower: 75,
      prerequisites: ['tur_m_05'],
      effects: { navalPower: 0.13, diplomaticInfluence: 0.08, strategicDeterrence: 0.09 },
      tradeOff: 'إيجابية: تثبيت حقوق الطاقة البحرية ومنع عزل تركيا متوسطياً. سلبية: تصاعد حاد في التوتر مع اليونان وفرنسا.'
    },
    {
      id: 'tur_i_04',
      name: 'مطار إسطنبول العملاق واكتشاف غاز البحر الأسود (صقاريا)',
      description: 'تحويل إسطنبول لأكبر مركز طيران عالمي وتطوير حقل صقاريا الضخم لتقليص فاتورة استيراد الغاز.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2200,
      costPoliticalPower: 65,
      prerequisites: ['tur_i_03'],
      effects: { oilProduction: 0.12, investmentRate: 0.11, industrialCapacity: 0.10 },
      tradeOff: 'إيجابية: تقليص العجز الطاقي وتعزيز الإيرادات اللوجستية. سلبية: كلفة استثمارية عالية بتمويل دولي ومحلي.'
    },
    {
      id: 'tur_i_05',
      name: 'توطين المحركات والأنظمة البصرية (كسر الحظر الغربي)',
      description: 'استثمار مكثف في شركة TEI لتطوير محركات المسيّرات والمروحيات والكاميرات الحرارية ASELFLIR محلياً.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 1600,
      costPoliticalPower: 65,
      prerequisites: ['tur_i_04'],
      effects: { techLocalization: 0.16, researchSpeed: 0.12, defenseProcurementCost: -0.10 },
      tradeOff: 'إيجابية: تحييد سلاح العقوبات الغربية وإطلاق طفرة صادرات دفاعية. سلبية: ضغط تقني ومالي شديد خلال مرحلة التطوير.'
    },
    {
      id: 'tur_h_06',
      name: 'دبلوماسية توازن القوى (موسكو - واشنطن - القوقاز)',
      description: 'دعم حاسم لأذربيجان في قره باغ وإدارة التوازن الدقيق بين الناتو وروسيا لتعظيم المكاسب.',
      path: 'historical',
      era: 3,
      costDays: 50,
      costMoney: 500,
      costPoliticalPower: 70,
      prerequisites: ['tur_h_05'],
      effects: { diplomaticInfluence: 0.14, strategicDeterrence: 0.08, internationalStanding: 0.06 },
      tradeOff: 'إيجابية: ترسيخ تركيا كقوة إقليمية لا يمكن تجاوزها. سلبية: حذر متزايد من الحلفاء التقليديين.'
    },
    {
      id: 'tur_h_07',
      name: 'تطبيع الإقليم والعودة للعقلانية الاقتصادية (2023 - 2025)',
      description: 'إعادة العلاقات الكاملة مع السعودية والإمارات ومصر مع تطبيق برنامج نقدي صارم لكبح التضخم.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 400,
      costPoliticalPower: 80,
      prerequisites: ['tur_h_06'],
      effects: { investmentRate: 0.16, diplomaticInfluence: 0.14, stability: 0.10 },
      tradeOff: 'إيجابية: تدفق استثمارات خليجية ودولية ضخمة واستقرار الليرة. سلبية: تباطؤ مؤقت في النمو الاستهلاكي بسبب الفائدة المرتفعة.'
    },
    {
      id: 'tur_i_06',
      name: 'إنتاج مقاتلة الجيل الخامس KAAN والسيارة الكهربائية TOGG (المستوى 3)',
      description: 'تحليق المقاتلة الوطنية الشبحية قآن ودخول الصناعة التركية نادي التكنولوجيا العميقة والسيارات الكهربائية.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3400,
      costPoliticalPower: 85,
      prerequisites: ['tur_i_05'],
      effects: { techLocalization: 0.22, industrialCapacity: 0.15, researchSpeed: 0.14, airSuperiority: 0.10 },
      tradeOff: 'إيجابية: وصول الصناعة التركية للمستوى 3 الكامل وقيادة تكنولوجية إقليمية. سلبية: استثمار مالي ضخم يستمر 120 يوماً.'
    },
    {
      id: 'tur_i_07',
      name: 'دخول الدبابة الوطنية Altay T1/T2 خطوط الإنتاج المتسلسل',
      description: 'تسليم أولى كتائب الدبابة ألتاي المزودة بدرع تفاعلي ونظام حماية نشطة Akkor ومحرك وطني BATU.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 2600,
      costPoliticalPower: 75,
      prerequisites: ['tur_i_06'],
      effects: { groundCombat: 0.15, techLocalization: 0.14, defenseProcurementCost: -0.12 },
      tradeOff: 'إيجابية: إنهاء الاعتماد الخارجي في سلاح المدرعات وفتح باب التصدير. سلبية: كلفة وحدة مرتفعة في الدفعات الأولى.'
    },
    {
      id: 'tur_m_07',
      name: 'تفعيل «القبة الفولاذية» (Çelik Kubbe) متعددة الطبقات',
      description: 'دمج منظومات SİPER بعيدة المدى وHISAR وKORKUT في شبكة دفاع جوي وطنية مدعومة بالذكاء الاصطناعي.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 2800,
      costPoliticalPower: 80,
      prerequisites: ['tur_m_06'],
      effects: { airDefense: 0.20, strategicDeterrence: 0.16, stability: 0.06 },
      tradeOff: 'إيجابية: حصانة جوية كاملة دون أي قيود خارجية. سلبية: موازنة تسليح ثقيلة لتغطية كامل الجغرافيا التركية.'
    },
    {
      id: 'tur_m_08',
      name: 'أسطول حاملات المسيّرات (TCG Anadolu + Kızılelma + TB3)',
      description: 'تشكيل أول قوة ضاربة بحرية في العالم تعتمد على مسيّرات نفاثة شبحية تقلع وتهبط من حاملة طائرات.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['tur_m_07'],
      effects: { navalPower: 0.18, airSuperiority: 0.14, strategicDeterrence: 0.15 },
      tradeOff: 'إيجابية: قدرة إسقاط قوة بحرية وجوية بعيدة المدى بكلفة أقل بكثير من الحاملات التقليدية. سلبية: تصاعد سباق التسلح البحري في المتوسط.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'tur_event_01',
      title: 'الأزمة المالية 2001 وصعود حزب العدالة والتنمية (2002)',
      approxDate: '2002-11-03',
      headline: 'زلزال انتخابي في أنقرة.. فوز ساحق لحزب العدالة والتنمية وإنهاء حقبة الائتلافات الهشة',
      newspaperText: 'بعد أزمة مصرفية عاصفة هزت الليرة والبنوك، يمنح الناخبون الأتراك أغلبية برلمانية مريحة لحكومة الحزب الواحد لأول مرة منذ عقود، وسط ترقب أوروبي وداخلي.',
      options: [
        {
          text: 'الالتزام ببرنامج الإصلاح المالي وتسريع مسار المفاوضات الأوروبية',
          description: 'تثبيت استقلالية البنك المركزي وجذب الاستثمارات الأوروبية لتحقيق طفرة نمو.',
          effects: {
            treasuryChange: 400,
            politicalPowerChange: 35,
            stabilityChange: 0.10,
            internationalOpinionChange: 0.12,
            modifiers: { investmentRate: 0.12, stability: 0.07 }
          }
        },
        {
          text: 'التركيز الفوري على الإنفاق الاجتماعي والمشاريع المحلية',
          description: 'تخفيف آثار الأزمة على الشارع بسرعة مع إبطاء وتيرة الإصلاحات الهيكلية.',
          effects: {
            treasuryChange: -450,
            politicalPowerChange: 45,
            stabilityChange: 0.07,
            modifiers: { nationalCohesion: 0.09, taxRevenue: -0.03 }
          }
        }
      ]
    },
    {
      id: 'tur_event_02',
      title: 'مذكرة 1 مارس 2003 ورفض عبور القوات الأمريكية للعراق',
      approxDate: '2003-03-01',
      headline: 'البرلمان التركي يصوّت بـ«لا».. أنقرة ترفض فتح أراضيها للجبهة الشمالية ضد العراق',
      newspaperText: 'في لحظة تاريخية مفصلية، يرفض البرلمان التركي السماح للقوات الأمريكية باستخدام الأراضي التركية لغزو العراق، ما يهز التحالف التقليدي مع واشنطن ويعزز استقلالية القرار التركي.',
      options: [
        {
          text: 'التمسك بالقرار البرلماني وتأكيد استقلالية السياسة الخارجية التركية',
          description: 'كسب احترام شعبي وإقليمي واسع مقابل فتور مؤقت مع واشنطن.',
          effects: {
            treasuryChange: -200,
            politicalPowerChange: 40,
            stabilityChange: 0.08,
            internationalOpinionChange: -0.05,
            modifiers: { nationalCohesion: 0.09, diplomaticInfluence: 0.07 }
          }
        },
        {
          text: 'تقديم تسهيلات لوجستية وجوية محدودة لاحتواء الغضب الأمريكي',
          description: 'حفظ الشراكة الدفاعية داخل الناتو مع تجنب الانخراط البري المباشر.',
          effects: {
            treasuryChange: 300,
            politicalPowerChange: 15,
            stabilityChange: 0.03,
            internationalOpinionChange: 0.08,
            modifiers: { defenseProcurementCost: -0.05, diplomaticInfluence: 0.05 }
          }
        }
      ]
    },
    {
      id: 'tur_event_03',
      title: 'أزمة إسقاط القاذفة الروسية والتصعيد السوري (2015)',
      approxDate: '2015-11-24',
      headline: 'مقاتلات F-16 التركية تسقط سوخوي-24 روسية على الحدود السورية.. أزمة كبرى مع موسكو',
      newspaperText: 'تتصاعد التوترات إلى ذروتها بعد اختراق جوي روسي، فتفرض موسكو عقوبات اقتصادية وسياحية قاسية على أنقرة، بينما تبحث تركيا عن توازن يحمي حدودها واقتصادها.',
      options: [
        {
          text: 'إدارة الأزمة بحزم عسكري مع فتح قنوات تهدئة دبلوماسية سريعة مع موسكو',
          description: 'حماية السيادة الجوية ثم إعادة بناء تفاهم أستانا لحماية التجارة والسياحة.',
          effects: {
            treasuryChange: -500,
            politicalPowerChange: 30,
            stabilityChange: 0.04,
            militaryPreparednessChange: 0.08,
            modifiers: { diplomaticInfluence: 0.08, strategicDeterrence: 0.07 }
          }
        },
        {
          text: 'الاحتماء الكامل بحلف الناتو وتصعيد المواجهة مع النفوذ الروسي',
          description: 'تعزيز الوجود الأطلسي على الأراضي التركية مقابل خسارة السوق الروسية.',
          effects: {
            treasuryChange: -800,
            politicalPowerChange: 20,
            stabilityChange: -0.02,
            internationalOpinionChange: 0.10,
            modifiers: { airDefense: 0.06, investmentRate: -0.04 }
          }
        }
      ]
    },
    {
      id: 'tur_event_04',
      title: 'إحباط محاولة الانقلاب الفاشلة في 15 يوليو (2016)',
      approxDate: '2016-07-15',
      headline: 'ليلة حاسمة في أنقرة وإسطنبول.. الشعب والأجهزة الأمنية يحبطون محاولة انقلابية دامية',
      newspaperText: 'في ساعات عصيبة، تتدفق الجماهير للشوارع وتنجح القيادة السياسية والوحدات الموالية في إفشال محاولة انقلاب، ما يفتح الباب لإعادة هيكلة جذرية للجيش ومؤسسات الدولة.',
      options: [
        {
          text: 'إعادة هيكلة شاملة للجيش والاستخبارات وتسريع توطين الصناعة الدفاعية',
          description: 'إخضاع قيادات القوات لوزارة الدفاع وبناء جيش مهني متكامل مع الصناعة الوطنية.',
          effects: {
            treasuryChange: -600,
            politicalPowerChange: 60,
            stabilityChange: 0.09,
            militaryPreparednessChange: 0.07,
            modifiers: { internalSecurity: 0.14, commandEfficiency: 0.09 }
          }
        },
        {
          text: 'تطهير محدود وسريع للتركيز على استعادة ثقة المستثمرين الأجانب',
          description: 'احتواء التداعيات الاقتصادية والسياحية بأسرع وقت ممكن.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: 30,
            stabilityChange: 0.05,
            internationalOpinionChange: 0.06,
            modifiers: { investmentRate: 0.06, internalSecurity: 0.07 }
          }
        }
      ]
    },
    {
      id: 'tur_event_05',
      title: 'صفقة S-400 وأزمة الخروج من برنامج F-35 (2019)',
      approxDate: '2019-07-12',
      headline: 'وصول أولى بطاريات S-400 إلى أنقرة.. وواشنطن تعلّق مشاركة تركيا في مقاتلات F-35',
      newspaperText: 'تصر أنقرة على امتلاك دفاع جوي بعيد المدى مستقل، فترد واشنطن بعقوبات CAATSA وإبعاد تركيا عن برنامج F-35، ما يدفع الصناعة التركية لسباق محموم لبناء مقاتلتها الوطنية.',
      options: [
        {
          text: 'تحويل الأزمة إلى فرصة: ضخ التمويل الكامل لمقاتلة KAAN والقبة الفولاذية',
          description: 'تسريع البرامج الوطنية لتحقيق استقلال جوي كامل خلال عقد واحد.',
          effects: {
            treasuryChange: -1200,
            politicalPowerChange: 45,
            stabilityChange: 0.05,
            militaryPreparednessChange: 0.10,
            modifiers: { techLocalization: 0.15, researchSpeed: 0.10, airDefense: 0.08 }
          }
        },
        {
          text: 'تجميد تفعيل المنظومة مؤقتاً للتفاوض على حزمة F-16V وتخفيف العقوبات',
          description: 'مناورة دبلوماسية تضمن تحديث الأسطول الجوي القائم وتهدئة التوتر مع الناتو.',
          effects: {
            treasuryChange: -500,
            politicalPowerChange: 25,
            stabilityChange: 0.06,
            internationalOpinionChange: 0.09,
            modifiers: { airSuperiority: 0.07, diplomaticInfluence: 0.08 }
          }
        }
      ]
    },
    {
      id: 'tur_event_06',
      title: 'حرب قره باغ وصعود أسطورة المسيّرات التركية (2020)',
      approxDate: '2020-11-10',
      headline: 'انتصار حاسم في القوقاز.. مسيّرات «بيرقدار TB2» تغيّر عقيدة الحروب الحديثة عالمياً',
      newspaperText: 'يقلب الدعم العسكري والتقني التركي لأذربيجان موازين القوى في القوقاز خلال 44 يوماً، وتتحول المسيّرات التركية إلى أيقونة عالمية تتسابق عشرات الدول لشرائها.',
      options: [
        {
          text: 'توسيع خطوط التصدير الدفاعي وتوقيع تحالفات استراتيجية مع دول العالم التركي',
          description: 'تحويل النجاح الميداني إلى عوائد تصدير بمليارات الدولارات ونفوذ ممتد لآسيا الوسطى.',
          effects: {
            treasuryChange: 1000,
            politicalPowerChange: 45,
            stabilityChange: 0.09,
            modifiers: { industrialCapacity: 0.10, diplomaticInfluence: 0.12, investmentRate: 0.08 }
          }
        },
        {
          text: 'إعادة استثمار العوائد بالكامل في الجيل الجديد من المسيّرات الشبحية (Kızılelma)',
          description: 'الحفاظ على التفوق التقني عبر القفز مبكراً إلى المسيّرات النفاثة المقاتلة.',
          effects: {
            treasuryChange: -400,
            politicalPowerChange: 35,
            stabilityChange: 0.06,
            militaryPreparednessChange: 0.12,
            modifiers: { researchSpeed: 0.12, airSuperiority: 0.10 }
          }
        }
      ]
    },
    {
      id: 'tur_event_07',
      title: 'زلزال كهرمان مرعش الكبير والتعافي الاقتصادي (2023 - 2024)',
      approxDate: '2023-02-06',
      headline: 'كارثة القرن في جنوب تركيا.. استنفار وطني ودولي لإعمار 11 ولاية منكوبة',
      newspaperText: 'يضرب زلزالان مدمران جنوب البلاد مخلفين خسائر بشرية ومادية فادحة تتجاوز 100 مليار دولار، ما يفرض تعبئة وطنية شاملة لإعادة الإعمار بالتوازي مع إصلاح اقتصادي عميق.',
      options: [
        {
          text: 'إطلاق حملة إعمار وطنية قياسية مع تبني سياسة نقدية تقليدية لجذب الاستثمار',
          description: 'بناء مئات الآلاف من المساكن المقاومة للزلازل وإعادة ثقة المستثمرين العالميين.',
          effects: {
            treasuryChange: -1500,
            politicalPowerChange: 40,
            stabilityChange: 0.10,
            internationalOpinionChange: 0.12,
            modifiers: { nationalCohesion: 0.12, investmentRate: 0.10, stability: 0.08 }
          }
        },
        {
          text: 'توجيه فوائض التصدير والصناعة الدفاعية لتمويل الإعمار المرحلي دون ضغط نقدي',
          description: 'موازنة وتيرة الإعمار مع الحفاظ على الاحتياطي النقدي وتمويل المشاريع الدفاعية.',
          effects: {
            treasuryChange: -900,
            politicalPowerChange: 25,
            stabilityChange: 0.06,
            modifiers: { industrialCapacity: 0.08, stability: 0.05 }
          }
        }
      ]
    }
  ]
};
