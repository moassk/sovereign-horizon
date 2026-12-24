import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const iraqContentPack: NationContentPack = {
  id: 'irq',
  name: 'جمهورية العراق',
  code: 'IRQ',
  leaders: [
    {
      id: 'irq_saddam_hussein',
      name: 'صدام حسين التكريتي',
      title: 'رئيس جمهورية العراق',
      startYear: 2000,
      endYear: 2003,
      portraitId: 'irq_saddam_hussein',
      traits: [
        {
          name: 'قبضة الدولة المركزية الحديدية',
          description: 'سيطرة أمنية مطلقة على مفاصل الدولة والجيش رغم سنوات الحصار الدولي.',
          modifiers: { internalSecurity: 0.14, stability: 0.06, diplomaticInfluence: -0.10 }
        },
        {
          name: 'اقتصاد الحصار وبرنامج النفط مقابل الغذاء',
          description: 'إدارة الموارد المحدودة وتوجيه الصناعة العسكرية المحلية تحت العقوبات.',
          modifiers: { industrialCapacity: -0.06, techLocalization: 0.08, groundCombat: 0.05 }
        }
      ]
    },
    {
      id: 'irq_iyad_allawi',
      name: 'إياد علاوي',
      title: 'رئيس الحكومة العراقية المؤقتة',
      startYear: 2004,
      endYear: 2005,
      portraitId: 'irq_iyad_allawi',
      traits: [
        {
          name: 'استعادة السيادة المؤقتة',
          description: 'إعادة بناء نواة الأجهزة الأمنية والتنسيق المباشر مع العواصم العربية والغربية.',
          modifiers: { diplomaticInfluence: 0.09, intelligenceEfficiency: 0.08, unrestRate: 0.04 }
        }
      ]
    },
    {
      id: 'irq_nouri_al_maliki',
      name: 'نوري كامل المالكي',
      title: 'رئيس مجلس الوزراء العراقي',
      startYear: 2006,
      endYear: 2014,
      portraitId: 'irq_nouri_al_maliki',
      traits: [
        {
          name: 'صولة الفرسان ومركزية القرار',
          description: 'توسيع صلاحيات مكتب القائد العام وزيادة إنتاج النفط عبر جولات التراخيص.',
          modifiers: { oilProduction: 0.14, politicalPowerChange: 0.10, nationalCohesion: -0.08 }
        },
        {
          name: 'إعادة تسليح الجيش الحديث',
          description: 'إبرام صفقات دبابات أبرامز ومقاتلات F-16 ومروحيات هجومية.',
          modifiers: { defenseProcurementCost: -0.06, militaryTraining: -0.04, oilRevenueMultiplier: 0.08 }
        }
      ]
    },
    {
      id: 'irq_haider_al_abadi',
      name: 'حيدر جواد العبادي',
      title: 'رئيس مجلس الوزراء العراقي',
      startYear: 2014,
      endYear: 2018,
      portraitId: 'irq_haider_al_abadi',
      traits: [
        {
          name: 'قائد معركة التحرير والنصر',
          description: 'توحيد الجبهة الداخلية والتحالف الدولي لهزيمة داعش واستعادة المدن المحررة.',
          modifiers: { groundCombat: 0.12, nationalCohesion: 0.10, diplomaticInfluence: 0.11 }
        },
        {
          name: 'دبلوماسية التوازن الإقليمي',
          description: 'إعادة الانفتاح على المحيط العربي مع إدارة الضغوط المالية الناتجة عن هبوط النفط.',
          modifiers: { internationalStanding: 0.10, stability: 0.07, defenseBudgetCost: 0.05 }
        }
      ]
    },
    {
      id: 'irq_mustafa_al_kadhimi',
      name: 'مصطفى الكاظمي',
      title: 'رئيس مجلس الوزراء العراقي',
      startYear: 2020,
      endYear: 2022,
      portraitId: 'irq_mustafa_al_kadhimi',
      traits: [
        {
          name: 'الوساطة الإقليمية والورقة البيضاء',
          description: 'استضافة حوارات التهدئة الإقليمية في بغداد وإطلاق خطط إصلاح اقتصادي واستخباري.',
          modifiers: { diplomaticInfluence: 0.12, intelligenceEfficiency: 0.11, stability: 0.05 }
        }
      ]
    },
    {
      id: 'irq_mohammed_shia_al_sudani',
      name: 'محمد شياع السوداني',
      title: 'رئيس مجلس الوزراء العراقي',
      startYear: 2022,
      endYear: null,
      portraitId: 'irq_mohammed_shia_al_sudani',
      traits: [
        {
          name: 'حكومة الخدمات وممر التنمية',
          description: 'التركيز على البنية التحتية، استثمار الغاز المصاحب، ومشروع طريق التنمية وميناء الفاو.',
          modifiers: { investmentRate: 0.13, industrialCapacity: 0.11, stability: 0.09, bureaucraticEfficiency: 0.07 }
        },
        {
          name: 'التهدئة والشراكات المتعددة',
          description: 'توازن دقيق بين التحالف الدولي وإيران والانفتاح الاستثماري على دول الخليج وتركيا.',
          modifiers: { diplomaticInfluence: 0.10, oilProduction: 0.07, unrestRate: -0.06 }
        }
      ]
    }
  ],
  ministers: [
    {
      id: 'irq_tariq_aziz',
      name: 'طارق عزيز',
      role: 'نائب رئيس الوزراء والوجه الدبلوماسي (2000 - 2003)',
      startYear: 2000,
      endYear: 2003,
      portraitId: 'irq_tariq_aziz',
      traits: [
        {
          name: 'المفاوض المخضرم تحت الحصار',
          description: 'خبرة طويلة في المناورة الدبلوماسية بالأمم المتحدة وكسب مواقف دولية رافضة للحرب.',
          modifiers: { diplomaticInfluence: 0.11, internationalOpinionChange: 0.06 }
        }
      ]
    },
    {
      id: 'irq_hoshyar_zebari',
      name: 'هوشيار زيباري',
      role: 'وزير الخارجية ثم المالية (2003 - 2016)',
      startYear: 2003,
      endYear: 2016,
      portraitId: 'irq_hoshyar_zebari',
      traits: [
        {
          name: 'مهندس إخراج العراق من الفصل السابع',
          description: 'إعادة فتح السفارات، تسوية الديون السيادية في نادي باريس، وإعادة دمج العراق دولياً.',
          modifiers: { diplomaticInfluence: 0.14, internationalStanding: 0.12, investmentRate: 0.05 }
        }
      ]
    },
    {
      id: 'irq_hussain_al_shahristani',
      name: 'حسين الشهرستاني',
      role: 'وزير النفط ونائب رئيس الوزراء للطاقة (2006 - 2014)',
      startYear: 2006,
      endYear: 2014,
      portraitId: 'irq_hussain_al_shahristani',
      traits: [
        {
          name: 'عرّاب جولات التراخيص النفطية',
          description: 'استقطاب شركات الطاقة العالمية لرفع الإنتاج العراقي من 2 مليون إلى أكثر من 4 ملايين برميل يومياً.',
          modifiers: { oilProduction: 0.15, oilRevenueMultiplier: 0.10, taxRevenue: 0.04 }
        }
      ]
    },
    {
      id: 'irq_fuad_hussein',
      name: 'فؤاد حسين',
      role: 'وزير الخارجية ونائب رئيس الوزراء (2020 - حالياً)',
      startYear: 2020,
      endYear: null,
      portraitId: 'irq_fuad_hussein',
      traits: [
        {
          name: 'دبلوماسية تصفير التوتر الإقليمي',
          description: 'إدارة الحوار الاستراتيجي مع واشنطن والتنسيق الأمني والاقتصادي مع دول الجوار.',
          modifiers: { diplomaticInfluence: 0.10, stability: 0.05, investmentRate: 0.06 }
        }
      ]
    }
  ],
  commanders: [
    {
      id: 'irq_gen_sultan_hashim',
      name: 'الفريق أول ركن سلطان هاشم أحمد',
      rank: 'وزير الدفاع الأسبق (1995 - 2003)',
      specialty: 'armor',
      portraitId: 'irq_gen_sultan_hashim',
      traits: [
        {
          name: 'المهنية العسكرية الكلاسيكية',
          description: 'خبرة قتالية واسعة في قيادة الفيالق المدرعة والخطط الدفاعية التقليدية.',
          modifiers: { groundCombat: 0.10, militaryTraining: 0.08, commandEfficiency: 0.06 }
        }
      ]
    },
    {
      id: 'irq_gen_babaker_zebari',
      name: 'الفريق أول ركن بابكر زيباري',
      rank: 'رئيس أركان الجيش العراقي (2003 - 2015)',
      specialty: 'joint_operations',
      portraitId: 'irq_gen_babaker_zebari',
      traits: [
        {
          name: 'إعادة تأسيس المؤسسة العسكرية',
          description: 'قيادة عملية بناء الفرق الجديدة والتنسيق بين الجيش الاتحادي والبيشمركة.',
          modifiers: { militaryTraining: 0.07, nationalCohesion: 0.05, defenseBudgetCost: -0.04 }
        }
      ]
    },
    {
      id: 'irq_gen_talib_shaghati',
      name: 'الفريق أول ركن طالب شغاتي الكناني',
      rank: 'قائد العمليات المشتركة ورئيس جهاز مكافحة الإرهاب (2007 - 2020)',
      specialty: 'joint_operations',
      portraitId: 'irq_gen_talib_shaghati',
      traits: [
        {
          name: 'مهندس العمليات المشتركة',
          description: 'تنسيق النيران الجوية والبرية بين مختلف صنوف القوات في معارك تحرير المدن.',
          modifiers: { commandEfficiency: 0.12, airSuperiority: 0.06, groundCombat: 0.08 }
        }
      ]
    },
    {
      id: 'irq_gen_abdul_wahab_al_saadi',
      name: 'الفريق أول ركن عبد الوهاب الساعدي',
      rank: 'قائد جهاز مكافحة الإرهاب (الفرقة الذهبية)',
      specialty: 'special_forces',
      portraitId: 'irq_gen_abdul_wahab_al_saadi',
      traits: [
        {
          name: 'أسطورة حرب المدن والتحرير',
          description: 'قيادة ميدانية حاسمة في بيجي والفلوجة والموصل برصيد معنوي وجماهيري استثنائي.',
          modifiers: { groundCombat: 0.15, intelligenceEfficiency: 0.10, nationalCohesion: 0.08 }
        }
      ]
    },
    {
      id: 'irq_gen_abdul_amir_yarallah',
      name: 'الفريق أول ركن عبد الأمير رشيد يار الله',
      rank: 'رئيس أركان الجيش العراقي (2020 - حالياً)',
      specialty: 'armor',
      portraitId: 'irq_gen_abdul_amir_yarallah',
      traits: [
        {
          name: 'تحديث العقيدة والجاهزية الميدانية',
          description: 'تطوير قدرات الفرقة المدرعة التاسعة ودمج الدفاع الجوي والمسيرات في العقيدة الجديدة.',
          modifiers: { militaryTraining: 0.11, groundCombat: 0.09, airDefense: 0.08 }
        }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['ISR', 'ISIS', 'TUR'],
    alliances: ['IRN', 'JOR', 'EGY', 'SAU', 'USA', 'SYR'],
    nationalStrengths: [
      'خامس أكبر احتياطي نفطي مؤكد في العالم مع كلفة استخراج منخفضة جداً',
      'موقع جيوسياسي محوري يربط الخليج العربي بتركيا وأوروبا عبر ممر التنمية',
      'قوات نخبة متمرسة عالمياً في حروب المدن ومكافحة الإرهاب (الفرقة الذهبية)',
      'قاعدة سكانية شابة وعمق زراعي ومائي تاريخي قابل للإحياء'
    ],
    structuralWeaknesses: [
      'اعتماد الموازنة العامة بأكثر من 90% على صادرات النفط الخام',
      'هشاشة التوازنات السياسية ونظام المحاصصة وضعف البنية التحتية للكهرباء',
      'تعدد مراكز القوى المسلحة وتجاذب النفوذ الإقليمي والدولي على أراضيه',
      'أزمة شح المياه المتصاعدة في نهري دجلة والفرات وتقلص المساحات الزراعية'
    ]
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'T-72M1 أسد بابل (Lion of Babylon)',
      tankVisual: {
        camo: 'desert',
        hull: 'standard',
        turret: 'eastern',
        cannon: '125mm_auto',
        armor: 'none'
      },
      fighterName: 'MiG-29 / Mirage F1EQ (أسطول منهك بالحصار)',
      airDefenseName: 'S-125 Pechora / Roland-2',
      droneMissileName: 'صواريخ الصمود وأبابيل-100 التكتيكية',
      navalName: 'زوارق دورية ساحلية خفيفة (قاعدة أم قصر)',
      stats: {
        firepower: 52,
        protection: 48,
        mobility: 54,
        airSuperiority: 35,
        strategicDeterrence: 45,
        navalCapability: 28
      }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'T-72M1 المحدّثة / الدفعة الأولى M1A1M Abrams',
      tankVisual: {
        camo: 'olive',
        hull: 'standard',
        turret: 'western',
        cannon: '120mm',
        armor: 'slat_cage'
      },
      fighterName: 'مروحيات Mi-171Sh / طائرات تدريب وهجوم خفيف T-6A',
      airDefenseName: 'منظومات دفاع جوي قصيرة المدى وتغطية رادارية محدودة',
      droneMissileName: 'مسيّرات استطلاع تكتيكية ScanEagle وراجمات غراد',
      navalName: 'سفن دورية بحرية طراز الفتح (Diciotti-class) لحماية المنصات',
      stats: {
        firepower: 62,
        protection: 60,
        mobility: 60,
        airSuperiority: 44,
        strategicDeterrence: 42,
        navalCapability: 40
      }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'M1A1M Abrams / T-90S (الفرقة المدرعة التاسعة)',
      tankVisual: {
        camo: 'darkSand',
        hull: 'heavy',
        turret: 'eastern',
        cannon: '125mm_auto',
        armor: 'era_bricks'
      },
      fighterName: 'F-16IQ Fighting Falcon / Su-25 / T-50IQ Golden Eagle',
      airDefenseName: 'Pantsir-S1 (بانتسير-إس1) / AN/TWQ-1 Avenger',
      droneMissileName: 'مسيّرات CH-4B المسلحة / راجمات TOS-1A',
      navalName: 'سفن دعم بحري طراز الفاو وزوارق دورية مسلحة سريعة',
      stats: {
        firepower: 78,
        protection: 76,
        mobility: 70,
        airSuperiority: 68,
        strategicDeterrence: 64,
        navalCapability: 52
      }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'T-90SK / M1A1M-IQ المطوّرة بحماية نشطة (هيئة التصنيع الحربي)',
      tankVisual: {
        camo: 'urban',
        hull: 'heavy',
        turret: 'stealth',
        cannon: '125mm_auto',
        armor: 'aps_radar'
      },
      fighterName: 'F-16IQ مطوّرة + سرب سيادة جوية حديث (Rafale-IQ / JF-17 Block III)',
      airDefenseName: 'KM-SAM II (تشيونغونغ-2) + رادارات GM403 الفرنسية + Pantsir-S1M',
      droneMissileName: 'مسيّرات صقر-1 الوطنية ومنظومات استطلاع قتالية بعيدة المدى',
      navalName: 'كورفيتات حماية ميناء الفاو الكبير والمياه الإقليمية',
      stats: {
        firepower: 86,
        protection: 85,
        mobility: 78,
        airSuperiority: 80,
        strategicDeterrence: 79,
        navalCapability: 65
      }
    }
  ],
  decisionTree: [
    // === ERA 1 (2000 - 2005) ===
    {
      id: 'irq_h_01',
      name: 'المناورة الدبلوماسية لكسر الحصار',
      description: 'تفعيل اتفاقيات التجارة الحدودية وإعادة فتح القنوات مع دول الجوار لتخفيف وطأة العقوبات الدولية.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 250,
      costPoliticalPower: 45,
      prerequisites: [],
      effects: { diplomaticInfluence: 0.06, oilRevenueMultiplier: 0.05, stability: 0.03 },
      tradeOff: 'إيجابية: إنعاش خزينة الدولة وتحسن الإمدادات. سلبية: تصاعد الشكوك الغربية وتشديد الرقابة الدولية.'
    },
    {
      id: 'irq_i_01',
      name: 'ورش الصيانة العكسية وإحياء المصانع',
      description: 'توجيه المهندسين لإعادة تأهيل محطات الكهرباء والمصافي وخطوط الإنتاج المحلية بقطع بديلة.',
      path: 'industrial',
      era: 1,
      costDays: 50,
      costMoney: 450,
      costPoliticalPower: 35,
      prerequisites: [],
      effects: { industrialCapacity: 0.06, techLocalization: 0.06 },
      tradeOff: 'إيجابية: رفع الاكتفاء الصناعي من المستوى 0 إلى المستوى 1 مبكراً. سلبية: إرهاق البنية المتهالكة وكلفة تشغيل مرتفعة.'
    },
    {
      id: 'irq_m_01',
      name: 'إعادة تموضع الفيالق المدرعة والدفاع المتدرج',
      description: 'توزيع خطوط الدفاع حول المدن الكبرى وتحصين مراكز القيادة ضد الضربات الجوية الدقيقة.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 500,
      costPoliticalPower: 40,
      prerequisites: [],
      effects: { groundCombat: 0.07, airDefense: 0.05 },
      tradeOff: 'إيجابية: تقليل خسائر القصف الأولي ورفع صمود البرية. سلبية: استنزاف الوقود والذخائر الاحتياطية.'
    },
    {
      id: 'irq_h_02',
      name: 'إقرار الدستور الدائم وإعادة بناء المؤسسات',
      description: 'تأسيس الإطار الدستوري للنظام الاتحادي الجديد وإجراء الانتخابات لتشكيل حكومة منتخبة.',
      path: 'historical',
      era: 1,
      costDays: 70,
      costMoney: 400,
      costPoliticalPower: 65,
      prerequisites: ['irq_h_01'],
      effects: { internationalStanding: 0.09, diplomaticInfluence: 0.08, stability: 0.05 },
      tradeOff: 'إيجابية: شرعية دولية وإلغاء تدريجي للعقوبات القديمة. سلبية: ترسيخ المحاصصة السياسية وبطء اتخاذ القرار.'
    },
    {
      id: 'irq_m_02',
      name: 'تأسيس جهاز مكافحة الإرهاب (الفرقة الذهبية)',
      description: 'إنشاء قوة نخبة مهنية مستقلة بتدريب وتسليح متقدم لمطاردة التنظيمات المسلحة.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 650,
      costPoliticalPower: 50,
      prerequisites: ['irq_m_01'],
      effects: { intelligenceEfficiency: 0.11, groundCombat: 0.08, unrestRate: -0.05 },
      tradeOff: 'إيجابية: ذراع ضاربة حاسمة في حرب المدن والعمليات الخاصة. سلبية: كلفة تدريب وتجهيز عالية على الموازنة.'
    },

    // === ERA 2 (2006 - 2013) ===
    {
      id: 'irq_h_03',
      name: 'تسوية الديون السيادية والخروج من الفصل السابع',
      description: 'التفاوض مع نادي باريس ومجلس الأمن لشطب أغلب الديون وإعادة السيادة المالية والمصرفية.',
      path: 'historical',
      era: 2,
      costDays: 70,
      costMoney: 500,
      costPoliticalPower: 60,
      prerequisites: ['irq_h_02'],
      effects: { investmentRate: 0.09, diplomaticInfluence: 0.09, taxRevenue: 0.04 },
      tradeOff: 'إيجابية: فتح الأبواب أمام التمويل والشركات العالمية. سلبية: التزامات تعويضات مالية مستقطعة من عائدات النفط.'
    },
    {
      id: 'irq_i_02',
      name: 'جولات التراخيص النفطية الكبرى (الرميلة وغرب القرنة)',
      description: 'توقيع عقود تطوير الحقول العملاقة في البصرة وميسان لمضاعفة الإنتاج والتصدير البحري.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1100,
      costPoliticalPower: 55,
      prerequisites: ['irq_i_01'],
      effects: { oilProduction: 0.16, oilRevenueMultiplier: 0.10, investmentRate: 0.07 },
      tradeOff: 'إيجابية: تدفقات مالية قياسية تنعش الموازنة. سلبية: تعميق الاقتصاد الريعي وتزايد التلوث في الجنوب.'
    },
    {
      id: 'irq_i_03',
      name: 'المشروع الوطني لإنهاء أزمة الكهرباء والمصافي',
      description: 'بناء محطات توليد غازية وتوسيع مصفاة كربلاء وبيجي لوقف استيراد المشتقات والطاقة.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1400,
      costPoliticalPower: 50,
      prerequisites: ['irq_i_02'],
      effects: { industrialCapacity: 0.10, stability: 0.08, unrestRate: -0.06 },
      tradeOff: 'إيجابية: تهدئة الشارع ودفع القطاع الصناعي للمستوى 2. سلبية: ضغط كبير على السيولة وتعقيدات تعاقدية.'
    },
    {
      id: 'irq_m_03',
      name: 'تحديث الفرقة المدرعة التاسعة بـ M1A1M Abrams',
      description: 'استيراد دبابات أبرامز وإنشاء مدارس تدريب وصيانة مدرعة لتعزيز الضربة البرية.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 1200,
      costPoliticalPower: 55,
      prerequisites: ['irq_m_02'],
      effects: { groundCombat: 0.11, militaryTraining: 0.06 },
      tradeOff: 'إيجابية: تفوق ناري واضح في المعارك المفتوحة. سلبية: قيود استخدام وشروط صيانة صارمة من المورّد.'
    },
    {
      id: 'irq_h_04',
      name: 'تنظيم العلاقة الاتحادية وإدارة الموارد المشتركة',
      description: 'صياغة تفاهمات إدارية ومالية مستقرة بين بغداد والمحافظات وإقليم كردستان.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 350,
      costPoliticalPower: 65,
      prerequisites: ['irq_h_03'],
      effects: { nationalCohesion: 0.09, stability: 0.07, bureaucraticEfficiency: 0.05 },
      tradeOff: 'إيجابية: استقرار سياسي وتدفق منتظم لصادرات الشمال. سلبية: تنازلات حزبية تقلل من سرعة القرار المركزي.'
    },
    {
      id: 'irq_m_04',
      name: 'إعادة إحياء القوة الجوية (سرب F-16IQ)',
      description: 'بناء قاعدة بلد الجوية وتدريب الطيارين العراقيين على المقاتلات متعددة المهام.',
      path: 'military',
      era: 2,
      costDays: 90,
      costMoney: 1800,
      costPoliticalPower: 60,
      prerequisites: ['irq_m_03'],
      effects: { airSuperiority: 0.14, strategicDeterrence: 0.07 },
      tradeOff: 'إيجابية: استعادة السيادة الجوية والقدرة على الإسناد القريب. سلبية: كلفة تشغيلية عالية وبطء في تسليم الذخائر.'
    },

    // === ERA 3 (2014 - 2020) ===
    {
      id: 'irq_h_05',
      name: 'التعبئة الوطنية الكبرى وغرفة العمليات المشتركة',
      description: 'توحيد الجيش والشرطة الاتحادية ومكافحة الإرهاب والحشد الشعبي والبيشمركة في حملة التحرير.',
      path: 'historical',
      era: 3,
      costDays: 35,
      costMoney: 700,
      costPoliticalPower: 70,
      prerequisites: ['irq_h_04'],
      effects: { nationalCohesion: 0.12, groundCombat: 0.10, stability: 0.05 },
      tradeOff: 'إيجابية: حشد بشري ومعنوي هائل يوقف الانهيار سريعاً. سلبية: تضخم الأعباء المالية وتعدد الأجنحة المسلحة لاحقاً.'
    },
    {
      id: 'irq_m_05',
      name: 'تنويع مصادر السلاح (T-90S وPantsir-S1)',
      description: 'التعاقد مع روسيا والصين وكوريا لتعويض نقص الدبابات والمدفعية والمسيّرات دون قيود أحادية.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 1500,
      costPoliticalPower: 60,
      prerequisites: ['irq_m_04'],
      effects: { groundCombat: 0.09, airDefense: 0.10, defenseProcurementCost: -0.08 },
      tradeOff: 'إيجابية: استقلالية تسليحية وسرعة تعويض الخسائر. سلبية: تعقيد سلاسل الإمداد والصيانة لتعدد المنشأ.'
    },
    {
      id: 'irq_i_04',
      name: 'صندوق إعمار المدن المحررة وتوطين الصناعات الخفيفة',
      description: 'إعادة تأهيل البنية التحتية في نينوى والأنبار وصلاح الدين وتشجيع المعامل الوطنية.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 1600,
      costPoliticalPower: 60,
      prerequisites: ['irq_i_03'],
      effects: { stability: 0.10, nationalCohesion: 0.08, industrialCapacity: 0.07 },
      tradeOff: 'إيجابية: عودة النازحين وتقليص بيئة التطرف. سلبية: ضغط مالي ثقيل في فترة تذبذب أسعار النفط.'
    },
    {
      id: 'irq_m_06',
      name: 'عقيدة حرب المدن والاستطلاع بالمسيّرات',
      description: 'توثيق دروس معركة الموصل ودمج المسيّرات المسلحة مع مدفعية الميدان والقوات الخاصة.',
      path: 'military',
      era: 3,
      costDays: 50,
      costMoney: 800,
      costPoliticalPower: 55,
      prerequisites: ['irq_m_05'],
      effects: { commandEfficiency: 0.10, groundCombat: 0.09, intelligenceEfficiency: 0.08 },
      tradeOff: 'إيجابية: تفوق نوعي في العمليات غير النظامية وتقليل الخسائر البشرية. سلبية: كلفة تدريب مستمر وتقادم سريع للإلكترونيات.'
    },
    {
      id: 'irq_h_06',
      name: 'الإصلاح الإداري والورقة البيضاء الاقتصادية',
      description: 'إصلاح القطاع المصرفي، أتمتة الجمارك والضرائب، والحد من الهدر في الوظيفة العامة.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 450,
      costPoliticalPower: 75,
      prerequisites: ['irq_h_05'],
      effects: { taxRevenue: 0.10, bureaucraticEfficiency: 0.09, investmentRate: 0.07 },
      tradeOff: 'إيجابية: تحسين التصنيف المالي وكبح الفساد الإداري. سلبية: مقاومة شبكات المصالح وغضب مؤقت من تعديل سعر الصرف.'
    },
    {
      id: 'irq_i_05',
      name: 'إحياء هيئة التصنيع الحربي العراقية',
      description: 'تأسيس خطوط إنتاج وطنية للذخائر والمدرعات الخفيفة وأنظمة البصريات والاتصالات.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 1300,
      costPoliticalPower: 65,
      prerequisites: ['irq_i_04'],
      effects: { techLocalization: 0.12, industrialCapacity: 0.08, defenseProcurementCost: -0.07 },
      tradeOff: 'إيجابية: تقليص فاتورة الاستيراد الدفاعي وبناء قاعدة تقنية. سلبية: يحتاج سنوات من التمويل المستمر لضمان الجودة.'
    },

    // === ERA 4 (2021 - 2026+) ===
    {
      id: 'irq_h_07',
      name: 'دبلوماسية بغداد ومؤتمر التعاون والشراكة',
      description: 'تحويل العراق من ساحة صراع إلى جسر للحوار الإقليمي بين السعودية وإيران ومصر والأردن وتركيا.',
      path: 'historical',
      era: 4,
      costDays: 70,
      costMoney: 350,
      costPoliticalPower: 80,
      prerequisites: ['irq_h_06'],
      effects: { diplomaticInfluence: 0.15, stability: 0.10, investmentRate: 0.08 },
      tradeOff: 'إيجابية: تهدئة إقليمية وتدفق استثمارات عربية ودولية. سلبية: توازن دبلوماسي حساس يتطلب ضبط الإيقاع الداخلي.'
    },
    {
      id: 'irq_i_06',
      name: 'ميناء الفاو الكبير ومشروع طريق التنمية (17 مليار دولار)',
      description: 'ربط الخليج بتركيا وأوروبا عبر شبكة سكك حديد وطرق سريعة ومدن صناعية كبرى.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 3200,
      costPoliticalPower: 85,
      prerequisites: ['irq_i_05'],
      effects: { investmentRate: 0.18, industrialCapacity: 0.14, navalPower: 0.10, taxRevenue: 0.09 },
      tradeOff: 'إيجابية: مصدر دخل استراتيجي بديل للنفط ونفوذ تجاري دولي. سلبية: كلفة تمويل ضخمة ومنافسة ممرات إقليمية أخرى.'
    },
    {
      id: 'irq_i_07',
      name: 'استثمار الغاز المصاحب والمجمعات الصناعية (المستوى 3)',
      description: 'شراكات طاقة كبرى لوقف حرق الغاز وتحقيق الاكتفاء الذاتي في الطاقة والبتروكيماويات والتصنيع الثقيل.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 2600,
      costPoliticalPower: 75,
      prerequisites: ['irq_i_06'],
      effects: { techLocalization: 0.16, industrialCapacity: 0.15, oilRevenueMultiplier: 0.08, researchSpeed: 0.10 },
      tradeOff: 'إيجابية: إنهاء استيراد الغاز والكهرباء والانتقال لاقتصاد صناعي متقدم المستوى 3. سلبية: استنزاف مالي كبير خلال فترة التنفيذ.'
    },
    {
      id: 'irq_m_07',
      name: 'الدرع الجوي السيادي (رادارات GM403 وKM-SAM II)',
      description: 'نشر شبكة دفاع جوي متوسط وبعيد المدى ورادارات بعيدة المدى لفرض السيادة الكاملة على الأجواء العراقية.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 2400,
      costPoliticalPower: 75,
      prerequisites: ['irq_m_06'],
      effects: { airDefense: 0.18, strategicDeterrence: 0.15, stability: 0.06 },
      tradeOff: 'إيجابية: حماية المنشآت النفطية والعاصمة ومنع الخروقات الجوية. سلبية: فاتورة تسليح وصيانة عالية جداً.'
    },
    {
      id: 'irq_m_08',
      name: 'مشروع المدرعات والمسيّرات الوطنية وتوحيد العقيدة',
      description: 'تحديث الأسطول المدرع بأنظمة حماية نشطة وإنتاج مسيّرات استطلاع قتالية محلية تحت قيادة موحدة.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 2200,
      costPoliticalPower: 85,
      prerequisites: ['irq_m_07'],
      effects: { groundCombat: 0.14, techLocalization: 0.14, commandEfficiency: 0.10, strategicDeterrence: 0.10 },
      tradeOff: 'إيجابية: جيش احترافي مستقل بقدرة ردع وتصنيع محلي متقدم. سلبية: تحديات سياسية في دمج الهياكل وتكلفة تطوير عالية.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'irq_event_01',
      title: 'غزو العراق وسقوط بغداد (2003)',
      approxDate: '2003-04-09',
      headline: 'القوات الدولية تدخل قلب بغداد.. طي صفحة النظام السابق وبداية مخاض عسير',
      newspaperText: 'بعد أسابيع من القصف الجوي والتقدم البري، ينهار النظام المركزي وتدخل البلاد مرحلة انتقالية شديدة التعقيد وسط فراغ أمني وانهيار في الخدمات الأساسية.',
      options: [
        {
          text: 'الإسراع ببناء مؤسسات انتقالية وإعادة استيعاب الكفاءات الإدارية',
          description: 'الحفاظ على ما تبقى من الجهاز الإداري والعسكري المهني لتقليل الفوضى الأمنية.',
          effects: {
            treasuryChange: -500,
            politicalPowerChange: 25,
            stabilityChange: 0.06,
            militaryPreparednessChange: 0.04,
            modifiers: { bureaucraticEfficiency: 0.06, stability: 0.05 }
          }
        },
        {
          text: 'إعادة تشكيل كاملة للأجهزة الأمنية والسياسية بغطاء دولي واسع',
          description: 'تأسيس هياكل جديدة بالكامل والاعتماد المؤقت على التمويل والدعم الدولي.',
          effects: {
            treasuryChange: 400,
            politicalPowerChange: 15,
            stabilityChange: -0.06,
            internationalOpinionChange: 0.10,
            modifiers: { diplomaticInfluence: 0.07, unrestRate: 0.06 }
          }
        }
      ]
    },
    {
      id: 'irq_event_02',
      title: 'الاستفتاء على الدستور الدائم والانتخابات (2005)',
      approxDate: '2005-10-15',
      headline: 'العراقيون يتوجهون لصناديق الاقتراع لإقرار أول دستور اتحادي دائم',
      newspaperText: 'وسط إجراءات أمنية مشددة وجدل حاد حول صلاحيات الأقاليم والنفط، يُقر الدستور الجديد ليفتح باب الحكومات المنتخبة ويضع الأساس للعملية السياسية.',
      options: [
        {
          text: 'المضي بتوافق وطني واسع مع إشراك جميع المكونات',
          description: 'تخصيص لجان مراجعة دستورية لتطمين الأطراف المترددة وتعزيز التماسك.',
          effects: {
            treasuryChange: -200,
            politicalPowerChange: 35,
            stabilityChange: 0.08,
            modifiers: { nationalCohesion: 0.08, stability: 0.05 }
          }
        },
        {
          text: 'تثبيت النص بسرعة لتشكيل حكومة أغلبية تنفيذية قوية',
          description: 'تسريع تشكيل الحكومة والبدء الفوري بملفات الأمن والاقتصاد.',
          effects: {
            treasuryChange: -100,
            politicalPowerChange: 45,
            stabilityChange: -0.02,
            modifiers: { politicalPowerChange: 0.08, unrestRate: 0.03 }
          }
        }
      ]
    },
    {
      id: 'irq_event_03',
      title: 'اتفاقية الإطار الاستراتيجي والانسحاب الأمريكي (2011)',
      approxDate: '2011-12-18',
      headline: 'مغادرة آخر رتل عسكري أمريكي.. القوات العراقية تتسلم الملف الأمني بالكامل',
      newspaperText: 'بعد ثماني سنوات، تستعيد بغداد السيادة الكاملة على أراضيها وقواعدها، في اختبار تاريخي لقدرة المؤسسة العسكرية والسياسية على حماية الاستقرار منفردة.',
      options: [
        {
          text: 'التركيز على الشراكة الاقتصادية والتدريب الاستشاري المتوازن',
          description: 'الاستفادة من اتفاقية الإطار في التسليح والطاقة مع الحفاظ على استقلال القرار.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: 30,
            stabilityChange: 0.06,
            militaryPreparednessChange: 0.06,
            modifiers: { diplomaticInfluence: 0.07, militaryTraining: 0.06 }
          }
        },
        {
          text: 'تعزيز الاستقلالية الكاملة وتوسيع التحالفات الإقليمية والشرقية',
          description: 'تقليص الوجود الاستشاري الغربي والتوجه لصفقات تسليح وطاقة متعددة الأقطاب.',
          effects: {
            treasuryChange: -400,
            politicalPowerChange: 40,
            stabilityChange: 0.03,
            internationalOpinionChange: -0.04,
            modifiers: { defenseProcurementCost: -0.06, politicalPowerChange: 0.06 }
          }
        }
      ]
    },
    {
      id: 'irq_event_04',
      title: 'سقوط الموصل وفتوى التعبئة الوطنية (2014)',
      approxDate: '2014-06-10',
      headline: 'صدمة في نينوى.. داعش يسيطر على الموصل واستنفار وطني شامل لإنقاذ البلاد',
      newspaperText: 'انهيار مفاجئ للخطوط الدفاعية شمالاً يضع بغداد أمام أخطر تهديد وجودي منذ عقود، بينما يتدفق مئات الآلاف من المتطوعين لإعادة بناء خط الصد وإطلاق معركة التحرير.',
      options: [
        {
          text: 'إعلان التعبئة الشاملة وتشكيل قيادة عمليات مشتركة مع تحالف دولي',
          description: 'دمج الجهود الوطنية مع الإسناد الجوي والتدريب الدولي لاستعادة الأرض بسرعة.',
          effects: {
            treasuryChange: -1200,
            politicalPowerChange: 40,
            stabilityChange: -0.04,
            militaryPreparednessChange: 0.14,
            modifiers: { groundCombat: 0.10, airSuperiority: 0.08, defenseBudgetCost: 0.10 }
          }
        },
        {
          text: 'إعادة هيكلة قيادة الجيش أولاً وتحصين حزام بغداد والمنشآت النفطية',
          description: 'تأمين العاصمة ومصادر الدخل ثم التقدم التدريجي المنظم نحو الشمال.',
          effects: {
            treasuryChange: -700,
            politicalPowerChange: 25,
            stabilityChange: 0.04,
            militaryPreparednessChange: 0.08,
            modifiers: { commandEfficiency: 0.08, oilProduction: 0.05 }
          }
        }
      ]
    },
    {
      id: 'irq_event_05',
      title: 'إعلان النصر الكبير وتحرير الموصل (2017)',
      approxDate: '2017-07-10',
      headline: 'راية العراق ترفرف فوق الحدباء.. إعلان النصر التاريخي على الإرهاب',
      newspaperText: 'بعد معارك ضارية في شوارع الموصل القديمة، تنجح القوات العراقية والفرقة الذهبية في كسر التنظيم المتطرف، لتبدأ معركة أصعب: الإعمار وتثبيت السلام.',
      options: [
        {
          text: 'إطلاق خطة إعمار شاملة وعقد مؤتمر دولي للمانحين',
          description: 'حشد التمويل الدولي والعربي لإعادة بناء البنية التحتية وعودة النازحين.',
          effects: {
            treasuryChange: 600,
            politicalPowerChange: 45,
            stabilityChange: 0.12,
            internationalOpinionChange: 0.12,
            modifiers: { nationalCohesion: 0.10, investmentRate: 0.08 }
          }
        },
        {
          text: 'تحويل زخم النصر لإصلاح الجيش وتوطيد سلطة الدولة الاتحادية',
          description: 'تنظيم التشكيلات المسلحة تحت القيادة العامة وتأمين الحدود السورية بالكامل.',
          effects: {
            treasuryChange: -400,
            politicalPowerChange: 50,
            stabilityChange: 0.09,
            militaryPreparednessChange: 0.10,
            modifiers: { internalSecurity: 0.10, commandEfficiency: 0.08 }
          }
        }
      ]
    },
    {
      id: 'irq_event_06',
      title: 'احتجاجات تشرين الكبرى (2019)',
      approxDate: '2019-10-01',
      headline: 'مئات الآلاف في ساحة التحرير والمحافظات الجنوبية: «نريد وطناً» وخدمات وإصلاحاً',
      newspaperText: 'موجة احتجاجات شبابية غير مسبوقة تطالب بمحاربة الفساد وتوفير فرص العمل وإصلاح النظام الانتخابي، ما يضع المنظومة السياسية أمام اختبار مصيري.',
      options: [
        {
          text: 'الاستجابة بحزمة إصلاحات انتخابية وتوظيف عاجل وحوار شبابي',
          description: 'تعديل قانون الانتخابات وإقرار انتخابات مبكرة مع تهدئة ميدانية.',
          effects: {
            treasuryChange: -800,
            politicalPowerChange: 20,
            stabilityChange: 0.08,
            modifiers: { unrestRate: -0.09, bureaucraticEfficiency: 0.06 }
          }
        },
        {
          text: 'تشكيل حكومة طوارئ اقتصادية وتشديد ضبط الشارع',
          description: 'التركيز على إجراءات اقتصادية عاجلة وحماية المؤسسات الحيوية والموانئ.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: -15,
            stabilityChange: -0.04,
            modifiers: { internalSecurity: 0.05, unrestRate: 0.04 }
          }
        }
      ]
    },
    {
      id: 'irq_event_07',
      title: 'إطلاق مشروع «طريق التنمية» وميناء الفاو الكبير (2023)',
      approxDate: '2023-05-27',
      headline: 'بغداد تكشف عن «طريق التنمية»: قناة جافة بـ 17 مليار دولار تربط الخليج بأوروبا',
      newspaperText: 'بحضور وفود إقليمية من الخليج وتركيا والأردن، يطلق العراق أضخم مشروع لوجستي في تاريخه الحديث لتحويل البلاد إلى ممر تجاري وصناعي عالمي.',
      options: [
        {
          text: 'تمويل مشترك مع دول الخليج وتركيا وتسريع استكمال ميناء الفاو',
          description: 'بناء تحالف استثماري إقليمي يضمن التمويل والأمن للممر التجاري.',
          effects: {
            treasuryChange: -900,
            politicalPowerChange: 50,
            stabilityChange: 0.11,
            internationalOpinionChange: 0.12,
            modifiers: { investmentRate: 0.14, industrialCapacity: 0.10, diplomaticInfluence: 0.10 }
          }
        },
        {
          text: 'تنفيذ مرحلي بتمويل سيادي عراقي لحفظ الملكية الكاملة للممر',
          description: 'إنجاز الأرصفة والمرحلة الأولى من السكك بتمويل من فوائض النفط.',
          effects: {
            treasuryChange: -1400,
            politicalPowerChange: 35,
            stabilityChange: 0.07,
            modifiers: { industrialCapacity: 0.12, taxRevenue: 0.08 }
          }
        }
      ]
    }
  ]
};
