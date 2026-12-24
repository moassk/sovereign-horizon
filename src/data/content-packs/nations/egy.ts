import { SATELLITE_DECISIONS } from '../satellites';
import { NationContentPack } from '../types';

export const egyptContentPack: NationContentPack = {
  id: 'egy',
  name: 'جمهورية مصر العربية',
  code: 'EGY',
  leaders: [
    {
      id: 'egy_hosni_mubarak',
      name: 'محمد حسني مبارك',
      title: 'رئيس جمهورية مصر العربية',
      startYear: 2000,
      endYear: 2011,
      portraitId: 'egy_hosni_mubarak',
      traits: [
        {
          name: 'حارس الاستقرار الإقليمي التقليدي',
          description: 'حفاظ طويل الأمد على معاهدة السلام والوساطة العربية مع توازن حذر مع واشنطن.',
          modifiers: { diplomaticInfluence: 0.12, stability: 0.08, defenseProcurementCost: -0.08 }
        },
        {
          name: 'بيروقراطية الدولة المتقادمة',
          description: 'نمو اقتصادي ظاهري يقابله تضخم إداري وتآكل بطيء في الرضا الشعبي.',
          modifiers: { bureaucraticEfficiency: -0.06, unrestRate: 0.05, internalSecurity: 0.09 }
        }
      ]
    },
    {
      id: 'egy_mohamed_tantawi',
      name: 'المشير محمد حسين طنطاوي',
      title: 'رئيس المجلس الأعلى للقوات المسلحة',
      startYear: 2011,
      endYear: 2012,
      portraitId: 'egy_mohamed_tantawi',
      traits: [
        {
          name: 'إدارة المرحلة الانتقالية الحرجة',
          description: 'حماية تماسك الدولة ومؤسساتها العسكرية خلال ذروة الاضطرابات السياسية.',
          modifiers: { stability: 0.09, militaryTraining: 0.07, commandEfficiency: 0.08, investmentRate: -0.05 }
        }
      ]
    },
    {
      id: 'egy_mohamed_morsi',
      name: 'محمد مرسي العياط',
      title: 'رئيس جمهورية مصر العربية',
      startYear: 2012,
      endYear: 2013,
      portraitId: 'egy_mohamed_morsi',
      traits: [
        {
          name: 'استقطاب سياسي حاد وتغيير التوجهات',
          description: 'أول رئيس مدني منتخب بعد 2011 مع صدام متصاعد بين مؤسسات الدولة والشارع.',
          modifiers: { politicalPowerChange: 0.06, nationalCohesion: -0.10, unrestRate: 0.09, diplomaticInfluence: -0.05 }
        }
      ]
    },
    {
      id: 'egy_adly_mansour',
      name: 'المستشار عدلي منصور',
      title: 'رئيس الجمهورية المؤقت',
      startYear: 2013,
      endYear: 2014,
      portraitId: 'egy_adly_mansour',
      traits: [
        {
          name: 'خارطة الطريق الدستورية',
          description: 'إقرار دستور 2014 وتنظيم الانتقال السياسي وسط دعم خليجي اقتصادي عاجل.',
          modifiers: { stability: 0.07, bureaucraticEfficiency: 0.06, diplomaticInfluence: 0.05 }
        }
      ]
    },
    {
      id: 'egy_abdel_fattah_el_sisi',
      name: 'عبدالفتاح السيسي',
      title: 'رئيس جمهورية مصر العربية',
      startYear: 2014,
      endYear: null,
      portraitId: 'egy_abdel_fattah_el_sisi',
      traits: [
        {
          name: 'الدولة القوية والمشروعات القومية الكبرى',
          description: 'بناء بنية تحتية شاملة، شبكة طرق ومحطات كهرباء، والعاصمة الإدارية وتوسعة قناة السويس.',
          modifiers: { industrialCapacity: 0.14, internalSecurity: 0.12, stability: 0.09, defenseBudgetCost: 0.06 }
        },
        {
          name: 'عقيدة تنويع مصادر السلاح والردع البحري',
          description: 'صفقات نوعية مع فرنسا وألمانيا وروسيا لبناء أسطولي الشمال والجنوب وتعزيز السيادة.',
          modifiers: { navalPower: 0.14, airSuperiority: 0.11, strategicDeterrence: 0.10 }
        }
      ]
    }
  ],
  ministers: [
    {
      id: 'egy_omar_suleiman',
      name: 'اللواء عمر سليمان',
      role: 'رئيس جهاز المخابرات العامة ونائب الرئيس (1993 - 2011)',
      startYear: 2000,
      endYear: 2011,
      portraitId: 'egy_omar_suleiman',
      traits: [
        {
          name: 'العقل الاستخباري ووسيط الملفات الساخنة',
          description: 'إدارة ملفات غزة والسودان ومكافحة الإرهاب بكفاءة استخبارية عالية.',
          modifiers: { intelligenceEfficiency: 0.15, diplomaticInfluence: 0.09, internalSecurity: 0.08 }
        }
      ]
    },
    {
      id: 'egy_ahmed_aboul_gheit',
      name: 'أحمد أبو الغيط',
      role: 'وزير الخارجية (2004 - 2011)',
      startYear: 2004,
      endYear: 2011,
      portraitId: 'egy_ahmed_aboul_gheit',
      traits: [
        {
          name: 'المدرسة الدبلوماسية المصرية العريقة',
          description: 'حفظ التوازن العربي والأفريقي وإدارة الأزمات الإقليمية بلغة مؤسسية رصينة.',
          modifiers: { diplomaticInfluence: 0.12, internationalStanding: 0.10 }
        }
      ]
    },
    {
      id: 'egy_sameh_shoukry',
      name: 'سامح شكري',
      role: 'وزير الخارجية (2014 - 2024)',
      startYear: 2014,
      endYear: 2024,
      portraitId: 'egy_sameh_shoukry',
      traits: [
        {
          name: 'هندسة منتدى غاز شرق المتوسط ومعركة المياه',
          description: 'بناء تحالفات الطاقة مع اليونان وقبرص وأوروبا وحشد الدعم الدولي في ملف سد النهضة.',
          modifiers: { diplomaticInfluence: 0.13, internationalOpinionChange: 0.08, investmentRate: 0.05 }
        }
      ]
    },
    {
      id: 'egy_mostafa_madbouly',
      name: 'مصطفى مدبولي',
      role: 'رئيس مجلس الوزراء (2018 - حالياً)',
      startYear: 2018,
      endYear: null,
      portraitId: 'egy_mostafa_madbouly',
      traits: [
        {
          name: 'إدارة الاقتصاد العمراني وصفقات السيولة الكبرى',
          description: 'تنفيذ المدن الجديدة وجذب استثمارات ضخمة مثل رأس الحكمة لتثبيت التوازن النقدي.',
          modifiers: { investmentRate: 0.12, bureaucraticEfficiency: 0.08, taxRevenue: 0.06 }
        }
      ]
    }
  ],
  commanders: [
    {
      id: 'egy_gen_sami_anan',
      name: 'الفريق سامي عنان',
      rank: 'رئيس أركان حرب القوات المسلحة (2005 - 2012)',
      specialty: 'air_defense',
      portraitId: 'egy_gen_sami_anan',
      traits: [
        {
          name: 'منظومة الدفاع الجوي الطبقي',
          description: 'تحديث حائط الصواريخ المصري ودمج شبكات الرادار والقيادة والسيطرة.',
          modifiers: { airDefense: 0.13, militaryTraining: 0.07, commandEfficiency: 0.06 }
        }
      ]
    },
    {
      id: 'egy_gen_sedki_sobhy',
      name: 'الفريق أول صدقي صبحي',
      rank: 'وزير الدفاع والإنتاج الحربي (2014 - 2018)',
      specialty: 'joint_operations',
      portraitId: 'egy_gen_sedki_sobhy',
      traits: [
        {
          name: 'مخطط حرب سيناء وإعادة التموضع الاستراتيجي',
          description: 'إنشاء القيادة الموحدة لمنطقة شرق القناة وتحديث قدرات الانتشار السريع.',
          modifiers: { groundCombat: 0.10, commandEfficiency: 0.11, internalSecurity: 0.07 }
        }
      ]
    },
    {
      id: 'egy_gen_mohamed_zaki',
      name: 'الفريق أول محمد زكي',
      rank: 'وزير الدفاع والإنتاج الحربي (2018 - 2024)',
      specialty: 'special_forces',
      portraitId: 'egy_gen_mohamed_zaki',
      traits: [
        {
          name: 'عقيدة القواعد الكبرى والجاهزية القتالية',
          description: 'تأسيس قاعدتي محمد نجيب وبرنيس وتنفيذ مناورات «قادر» للردع الشامل.',
          modifiers: { militaryTraining: 0.12, groundCombat: 0.09, strategicDeterrence: 0.08 }
        }
      ]
    },
    {
      id: 'egy_gen_osama_askar',
      name: 'الفريق أسامة عسكر',
      rank: 'رئيس أركان حرب القوات المسلحة (2021 - 2024)',
      specialty: 'armor',
      portraitId: 'egy_gen_osama_askar',
      traits: [
        {
          name: 'تكتيكات التطهير والسيطرة المدرعة في سيناء',
          description: 'إحكام السيطرة الميدانية على شمال سيناء وتطوير خطوط الإنتاج في مصنع 200 الحربي.',
          modifiers: { groundCombat: 0.12, techLocalization: 0.07, intelligenceEfficiency: 0.06 }
        }
      ]
    },
    {
      id: 'egy_gen_abdel_mageed_saqr',
      name: 'الفريق أول عبدالمجيد صقر',
      rank: 'وزير الدفاع والإنتاج الحربي (2024 - حالياً)',
      specialty: 'joint_operations',
      portraitId: 'egy_gen_abdel_mageed_saqr',
      traits: [
        {
          name: 'التنسيق الاستراتيجي والردع المتعدد الجبهات',
          description: 'موازنة الجاهزية القتالية على المحاور الشرقية والغربية والجنوبية في آن واحد.',
          modifiers: { commandEfficiency: 0.11, strategicDeterrence: 0.09, airDefense: 0.07 }
        }
      ]
    }
  ],
  geopolitics: {
    rivalries: ['ETH', 'ISR', 'ISIS_SINAI', 'TUR'],
    alliances: ['SAU', 'ARE', 'JOR', 'USA', 'FRA', 'GRC', 'CYP', 'IRQ'],
    nationalStrengths: [
      'قناة السويس كأهم شريان ملاحي يربط البحرين الأحمر والمتوسط والتجارة العالمية',
      'أكبر قاعدة ديموغرافية وعسكرية عربية بكتلة مدرعة وبحرية ضاربة في شرق المتوسط والبحر الأحمر',
      'اكتشافات الغاز الطبيعي العملاقة (حقل ظهر) وموقع محوري لتسييل وتصدير الطاقة لأوروبا',
      'عمق حضاري وثقافي ودبلوماسي يجمع بين الدوائر العربية والأفريقية والمتوسطية'
    ],
    structuralWeaknesses: [
      'تحدي الأمن المائي الوجودي في حوض النيل وأزمة ملء وتشغيل سد النهضة الإثيوبي',
      'ضغوط الدين الخارجي والتضخم وتذبذب العملة المحلية مع فاتورة استيراد غذائي مرتفعة',
      'نمو سكاني متسارع يتطلب توسعاً مستمراً في الكهرباء والإسكان وفرص العمل',
      'تعدد جبهات التوتر المحيطة (ليبيا، السودان، غزة، وأمن البحر الأحمر)'
    ]
  },
  weapons: [
    {
      genYear: 2000,
      generation: 1,
      tankName: 'M1A1 Abrams (التجميع المحلي - مصنع 200 الحربي)',
      tankVisual: {
        camo: 'desert',
        hull: 'standard',
        turret: 'western',
        cannon: '120mm',
        armor: 'none'
      },
      fighterName: 'F-16C/D Block 40 / Mirage 2000EM',
      airDefenseName: 'MIM-23 Hawk / Pechora-2M / Crotale',
      droneMissileName: 'راجمات صقر-36 ومسيّرات استطلاع R4E SkyEye',
      navalName: 'فرقاطات Oliver Hazard Perry (طراز مبارك) وغواصات Romeo المطوّرة',
      stats: {
        firepower: 64,
        protection: 60,
        mobility: 60,
        airSuperiority: 66,
        strategicDeterrence: 56,
        navalCapability: 55
      }
    },
    {
      genYear: 2008,
      generation: 2,
      tankName: 'M1A1 Abrams المطوّرة (برنامج التحديث البصري والدروع)',
      tankVisual: {
        camo: 'darkSand',
        hull: 'standard',
        turret: 'western',
        cannon: '120mm',
        armor: 'slat_cage'
      },
      fighterName: 'F-16C/D Block 52 / Alpha Jet MS2',
      airDefenseName: 'Buk-M1-2 / Tor-M1 / Skyguard Amoun',
      droneMissileName: 'مسيّرات ASN-209 بالتجميع المحلي وراجمات صقر-45',
      navalName: 'زوارق الصواريخ الشبحية Ambassador MK III (طراز سليمان عزت)',
      stats: {
        firepower: 72,
        protection: 70,
        mobility: 66,
        airSuperiority: 73,
        strategicDeterrence: 65,
        navalCapability: 64
      }
    },
    {
      genYear: 2016,
      generation: 3,
      tankName: 'M1A1 Abrams Heavy / مدرعات التمساح وST-100 الوطنية',
      tankVisual: {
        camo: 'darkSand',
        hull: 'heavy',
        turret: 'western',
        cannon: '120mm',
        armor: 'era_bricks'
      },
      fighterName: 'Dassault Rafale EM/DM + MiG-29M/M2',
      airDefenseName: 'S-300VM (Antey-2500) + Buk-M2E + IRIS-T SLM',
      droneMissileName: 'مسيّرات Wing Loong المسلحة + صواريخ SCALP EG الكروز',
      navalName: 'حاملتا المروحيات Mistral (ناصر والسادات) + FREMM تحيا مصر + Type 209/1400',
      stats: {
        firepower: 82,
        protection: 80,
        mobility: 73,
        airSuperiority: 85,
        strategicDeterrence: 81,
        navalCapability: 84
      }
    },
    {
      genYear: 2026,
      generation: 4,
      tankName: 'M1A1-EG المطوّرة محلياً + مركبات القتال المدرعة سينا 200 (مصنع 200 الحربي)',
      tankVisual: {
        camo: 'urban',
        hull: 'heavy',
        turret: 'stealth',
        cannon: '120mm',
        armor: 'aps_radar'
      },
      fighterName: 'Dassault Rafale F3R/F4 (أسطول موسّع) + مقاتلات جيل 4.5 متقدمة',
      airDefenseName: 'حائط الصواريخ الرقمي الطبقي (S-300VM + IRIS-T SLX + رادارات ESR-32B الوطنية)',
      droneMissileName: 'مسيّرات نوت و6 أكتوبر وجبار المحلية + راجمات رعد-200 الوطنية',
      navalName: 'فرقاطات MEKO A-200 (بالتصنيع المشترك في ترسانة الإسكندرية) + FREMM Bergamini',
      stats: {
        firepower: 90,
        protection: 88,
        mobility: 80,
        airSuperiority: 90,
        strategicDeterrence: 89,
        navalCapability: 91
      }
    }
  ],
  decisionTree: [
    // === ERA 1 (2000 - 2010) ===
    {
      id: 'egy_h_01',
      name: 'حزمة الإصلاح المصرفي والجمارك (2004)',
      description: 'تحديث البنوك العامة، خفض الضرائب والرسوم الجمركية، وجذب الاستثمار الأجنبي لرفع معدل النمو.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 350,
      costPoliticalPower: 40,
      prerequisites: [],
      effects: { investmentRate: 0.08, taxRevenue: 0.05, unrestRate: 0.02 },
      tradeOff: 'إيجابية: تسريع نمو الناتج المحلي وتدفق الاستثمارات. سلبية: اتساع الفجوة الاجتماعية وارتفاع أسعار السلع الأساسية.'
    },
    {
      id: 'egy_i_01',
      name: 'توسيع خطوط الإنتاج في مصنع 200 الحربي (المستوى 1)',
      description: 'رفع نسبة المكون المحلي في تجميع دبابات M1A1 وإنتاج الذخائر وقطع الغيار المدرعة داخل مصر.',
      path: 'industrial',
      era: 1,
      costDays: 50,
      costMoney: 650,
      costPoliticalPower: 35,
      prerequisites: [],
      effects: { techLocalization: 0.08, industrialCapacity: 0.06, defenseProcurementCost: -0.05 },
      tradeOff: 'إيجابية: قاعدة تصنيع بري قوية وتقليل فاتورة الاستيراد. سلبية: استثمار أولي مرتفع وارتباط جزئي بالتراخيص الأمريكية.'
    },
    {
      id: 'egy_m_01',
      name: 'تحديث حائط الصواريخ والإنذار المبكر',
      description: 'رقمنة غرف عمليات الدفاع الجوي وإدخال منظومات Buk-M1 وTor-M1 لحماية الدلتا والقناة.',
      path: 'military',
      era: 1,
      costDays: 50,
      costMoney: 700,
      costPoliticalPower: 45,
      prerequisites: [],
      effects: { airDefense: 0.10, strategicDeterrence: 0.06 },
      tradeOff: 'إيجابية: سد الثغرات المنخفضة والمتوسطة أمام الهجمات الجوية. سلبية: زيادة أعباء الصيانة والتدريب الفني.'
    },
    {
      id: 'egy_h_02',
      name: 'تفعيل الدور المصري في المصالحة والوساطة الإقليمية',
      description: 'إدارة ملفات التهدئة في غزة والسودان وترسيخ القاهرة كعاصمة للعمل العربي المشترك.',
      path: 'historical',
      era: 1,
      costDays: 35,
      costMoney: 200,
      costPoliticalPower: 50,
      prerequisites: ['egy_h_01'],
      effects: { diplomaticInfluence: 0.10, internationalStanding: 0.07 },
      tradeOff: 'إيجابية: تعزيز الوزن الإقليمي والدولي لمصر. سلبية: استنزاف الجهد السياسي في أزمات حدودية مزمنة.'
    },
    {
      id: 'egy_m_02',
      name: 'تطوير أسطول F-16C/D ورفع كفاءة الطيران التكتيكي',
      description: 'إدخال الدفعات الحديثة من F-16 وتوسيع قواعد الصيانة والتدريب الجوي المشترك (النجم الساطع).',
      path: 'military',
      era: 1,
      costDays: 70,
      costMoney: 950,
      costPoliticalPower: 45,
      prerequisites: ['egy_m_01'],
      effects: { airSuperiority: 0.09, militaryTraining: 0.07 },
      tradeOff: 'إيجابية: قوة جوية ضاربة وجاهزية عالية للطيارين. سلبية: غياب بعض صواريخ القتال الجوي بعيدة المدى بسبب قيود المورّد.'
    },

    // === ERA 2 (2011 - 2015) ===
    {
      id: 'egy_h_03',
      name: 'استعادة الاستقرار الدستوري وخارطة الطريق',
      description: 'إقرار الدستور الجديد وإعادة ضبط المؤسسات التنفيذية والبرلمانية لوقف النزيف الاقتصادي والسياسي.',
      path: 'historical',
      era: 2,
      costDays: 50,
      costMoney: 400,
      costPoliticalPower: 65,
      prerequisites: ['egy_h_02'],
      effects: { stability: 0.11, internalSecurity: 0.08, unrestRate: -0.07 },
      tradeOff: 'إيجابية: تثبيت أركان الدولة وعودة الاستثمار التدريجي. سلبية: توترات دبلوماسية مؤقتة مع بعض العواصم الغربية.'
    },
    {
      id: 'egy_i_02',
      name: 'المشروع القومي للكهرباء (محطات سيمنز العملاقة)',
      description: 'إنهاء أزمة الانقطاعات المزمنة عبر بناء ثلاث محطات توليد كبرى خلال عامين وتحويل مصر لمركز ربط كهربائي.',
      path: 'industrial',
      era: 2,
      costDays: 70,
      costMoney: 1400,
      costPoliticalPower: 55,
      prerequisites: ['egy_i_01'],
      effects: { industrialCapacity: 0.12, stability: 0.08, unrestRate: -0.06 },
      tradeOff: 'إيجابية: فائض كهربائي يفتح الباب للتصنيع الثقيل (المستوى 2). سلبية: زيادة في التزامات الاقتراض الخارجي.'
    },
    {
      id: 'egy_i_03',
      name: 'قناة السويس الجديدة والمنطقة الاقتصادية (SCZONE)',
      description: 'حفر التفريعة الموازية في عام واحد لتقليص زمن العبور وتأسيس مناطق لوجستية وصناعية حول المجرى الملاحي.',
      path: 'industrial',
      era: 2,
      costDays: 90,
      costMoney: 1600,
      costPoliticalPower: 65,
      prerequisites: ['egy_i_02'],
      effects: { taxRevenue: 0.10, investmentRate: 0.10, navalPower: 0.06, nationalCohesion: 0.07 },
      tradeOff: 'إيجابية: مضاعفة الطاقة الاستيعابية للقناة وتعبئة روح وطنية عالية. سلبية: استنزاف سيولة محلية عالية بعائد متوسط الأجل.'
    },
    {
      id: 'egy_m_03',
      name: 'صفقة الرافال والميسترال: كسر الاحتكار التسليحي',
      description: 'التعاقد السريع مع فرنسا على مقاتلات رافال وحاملتي مروحيات ميسترال وفرقاطة فريم لتعزيز الردع المستقل.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 2100,
      costPoliticalPower: 60,
      prerequisites: ['egy_m_02'],
      effects: { airSuperiority: 0.14, navalPower: 0.14, strategicDeterrence: 0.10 },
      tradeOff: 'إيجابية: قفزة نوعية في القدرة الهجومية والبحرية خارج القيود الأحادية. سلبية: كلفة تمويل ضخمة على الميزانية العامة.'
    },
    {
      id: 'egy_m_04',
      name: 'عملية سيناء الشاملة وتطهير البؤر المسلحة',
      description: 'إنشاء القيادة الموحدة لشرق القناة وتكثيف العمليات الاستخبارية والبرية والجوية لاجتثاث الإرهاب.',
      path: 'military',
      era: 2,
      costDays: 70,
      costMoney: 900,
      costPoliticalPower: 55,
      prerequisites: ['egy_m_03'],
      effects: { groundCombat: 0.09, intelligenceEfficiency: 0.11, internalSecurity: 0.10 },
      tradeOff: 'إيجابية: استعادة الأمن الكامل في سيناء وحماية السياحة والقناة. سلبية: استنزاف عسكري ومادي طويل الأمد.'
    },
    {
      id: 'egy_h_04',
      name: 'تطوير حقل ظهر للغاز الطبيعي (الاكتفاء الذاتي)',
      description: 'تسريع استخراج الغاز من المياه العميقة بالبحر المتوسط وإعادة تشغيل محطات الإسالة للتصدير.',
      path: 'historical',
      era: 2,
      costDays: 90,
      costMoney: 1100,
      costPoliticalPower: 50,
      prerequisites: ['egy_h_03'],
      effects: { oilProduction: 0.14, oilRevenueMultiplier: 0.09, investmentRate: 0.06 },
      tradeOff: 'إيجابية: تحول مصر من مستورد إلى مُصدّر للغاز المسال. سلبية: تقاسم الإنتاج مع الشركاء الأجانب وحساسية صيانة الآبار.'
    },

    // === ERA 3 (2016 - 2020) ===
    {
      id: 'egy_h_05',
      name: 'برنامج الإصلاح النقدي وترشيد الدعم (2016)',
      description: 'تحرير سعر الصرف وإعادة هيكلة دعم الطاقة والموازنة بالتعاون مع المؤسسات الدولية لإعادة التوازن المالي.',
      path: 'historical',
      era: 3,
      costDays: 50,
      costMoney: 300,
      costPoliticalPower: 75,
      prerequisites: ['egy_h_04'],
      effects: { taxRevenue: 0.10, investmentRate: 0.11, unrestRate: 0.06 },
      tradeOff: 'إيجابية: استعادة الاحتياطي النقدي الأجنبي وجذب التدفقات المالية. سلبية: موجة تضخم قوية تضغط على الطبقة المتوسطة.'
    },
    {
      id: 'egy_i_04',
      name: 'العاصمة الإدارية الجديدة وشبكة الطرق القومية',
      description: 'تشييد مركز حكم ومال ذكي شرق القاهرة وربط المحافظات والموانئ بشبكة محاور وكباري ومونوريل.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 2200,
      costPoliticalPower: 70,
      prerequisites: ['egy_i_03'],
      effects: { bureaucraticEfficiency: 0.11, industrialCapacity: 0.09, investmentRate: 0.08 },
      tradeOff: 'إيجابية: تحديث الجهاز الإداري وخلق ملايين فرص العمل الإنشائية. سلبية: ضغط حاد على السيولة والدين العام.'
    },
    {
      id: 'egy_i_05',
      name: 'تطوير ترسانة الإسكندرية والهيئة العربية للتصنيع (المستوى 2)',
      description: 'نقل تكنولوجيا بناء الكورفيتات الفرنسية Gowind والمدرعات الوطنية التمساح وST-100 داخل مصر.',
      path: 'industrial',
      era: 3,
      costDays: 90,
      costMoney: 1500,
      costPoliticalPower: 65,
      prerequisites: ['egy_i_04'],
      effects: { techLocalization: 0.13, navalPower: 0.09, defenseProcurementCost: -0.09 },
      tradeOff: 'إيجابية: امتلاك قدرة بناء السفن الحربية والمدرعات محلياً. سلبية: فترة تأسيس طويلة وتكلفة نقل تقنية مرتفعة.'
    },
    {
      id: 'egy_m_05',
      name: 'القواعد الاستراتيجية الكبرى (محمد نجيب وبرنيس)',
      description: 'إنشاء أضخم قواعد عسكرية متكاملة على البحرين المتوسط والأحمر لحماية العمقين الغربي والجنوبي.',
      path: 'military',
      era: 3,
      costDays: 90,
      costMoney: 1600,
      costPoliticalPower: 65,
      prerequisites: ['egy_m_04'],
      effects: { commandEfficiency: 0.11, navalPower: 0.10, strategicDeterrence: 0.10 },
      tradeOff: 'إيجابية: انتشار سريع وحماية كاملة لمصادر الغاز والملاحة. سلبية: كلفة تشغيلية ولوجستية دائمة.'
    },
    {
      id: 'egy_m_06',
      name: 'دمج منظومة S-300VM وIRIS-T في الشبكة القومية',
      description: 'توحيد الدفاعات الروسية والألمانية والغربية في نظام قيادة وسيطرة مصري مشفر متعدد الطبقات.',
      path: 'military',
      era: 3,
      costDays: 70,
      costMoney: 1700,
      costPoliticalPower: 60,
      prerequisites: ['egy_m_05'],
      effects: { airDefense: 0.15, strategicDeterrence: 0.11 },
      tradeOff: 'إيجابية: مظلة جوية منيعة ضد الصواريخ الباليستية والكروز. سلبية: تعقيد هندسي مرتفع وحساسية العقوبات الدولية.'
    },
    {
      id: 'egy_h_06',
      name: 'تأسيس منتدى غاز شرق المتوسط (EMGF)',
      description: 'جمع دول شرق المتوسط في القاهرة لترسيم الحدود البحرية وتحويل مصر إلى مركز إقليمي لتجارة الطاقة.',
      path: 'historical',
      era: 3,
      costDays: 70,
      costMoney: 450,
      costPoliticalPower: 70,
      prerequisites: ['egy_h_05'],
      effects: { diplomaticInfluence: 0.14, investmentRate: 0.09, oilRevenueMultiplier: 0.06 },
      tradeOff: 'إيجابية: حماية قانونية واقتصادية لثروات الغاز وتعميق الشراكة مع أوروبا. سلبية: تصاعد التوتر البحري المؤقت مع أنقرة.'
    },

    // === ERA 4 (2021 - 2026+) ===
    {
      id: 'egy_h_07',
      name: 'انضمام مصر لـ BRICS وتصفير الأزمات الإقليمية',
      description: 'التقارب الاستراتيجي مع تركيا والخليج ودخول تكتل بريكس لتنويع التبادل التجاري وتقليل الضغط على الدولار.',
      path: 'historical',
      era: 4,
      costDays: 90,
      costMoney: 400,
      costPoliticalPower: 80,
      prerequisites: ['egy_h_06'],
      effects: { diplomaticInfluence: 0.15, investmentRate: 0.10, stability: 0.08 },
      tradeOff: 'إيجابية: فتح أسواق تمويل وتجارة بديلة وتهدئة الجبهات الإقليمية. سلبية: موازنة دقيقة بين الشركاء الغربيين والشرقيين.'
    },
    {
      id: 'egy_i_06',
      name: 'ممر اللوجستيات الأخضر ومشروعات الهيدروجين والأمن الغذائي',
      description: 'استصلاح الدلتا الجديدة وتوشكى وتوقيع شراكات الهيدروجين الأخضر في المنطقة الاقتصادية لقناة السويس.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 2600,
      costPoliticalPower: 75,
      prerequisites: ['egy_i_05'],
      effects: { industrialCapacity: 0.13, investmentRate: 0.15, stability: 0.09, researchSpeed: 0.08 },
      tradeOff: 'إيجابية: تقليص فاتورة استيراد القمح وجذب تمويل الطاقة النظيفة. سلبية: ضغط كبير على الموارد المائية والرأسمالية.'
    },
    {
      id: 'egy_i_07',
      name: 'توطين التصنيع الدفاعي المتقدم (المستوى 3 - إيديكس)',
      description: 'إنتاج متسلسل للفرقاطة MEKO A-200 في الإسكندرية والمدرعة سينا 200 والرادارات والمسيّرات الوطنية.',
      path: 'industrial',
      era: 4,
      costDays: 120,
      costMoney: 2900,
      costPoliticalPower: 85,
      prerequisites: ['egy_i_06'],
      effects: { techLocalization: 0.20, industrialCapacity: 0.12, defenseProcurementCost: -0.14, researchSpeed: 0.10 },
      tradeOff: 'إيجابية: قفزة صناعية للمستوى 3 وقدرة تصدير دفاعي لأفريقيا والعرب. سلبية: استثمار ضخم يمتد 120 يوماً قبل جني العوائد.'
    },
    {
      id: 'egy_m_07',
      name: 'أسطول السيادة البحرية (MEKO A-200 وFREMM Bergamini)',
      description: 'اكتمال الأسطولين الشمالي والجنوبي لحماية حقول الغاز بالمتوسط وممرات باب المندب والبحر الأحمر.',
      path: 'military',
      era: 4,
      costDays: 90,
      costMoney: 2500,
      costPoliticalPower: 75,
      prerequisites: ['egy_m_06'],
      effects: { navalPower: 0.18, strategicDeterrence: 0.14 },
      tradeOff: 'إيجابية: تفوق بحري ساحق يضمن أمن قناة السويس وحقول الطاقة. سلبية: كلفة تشغيل وتسليح بحري عالية جداً.'
    },
    {
      id: 'egy_m_08',
      name: 'مظلة المسيّرات والراجمات الوطنية (رعد-200 ومسيّرات نوت/جبار)',
      description: 'تزويد التشكيلات البرية والدفاع الساحلي بذخائر ذكية ومسيّرات قتالية واستطلاعية محلية الصنع.',
      path: 'military',
      era: 4,
      costDays: 120,
      costMoney: 2100,
      costPoliticalPower: 80,
      prerequisites: ['egy_m_07'],
      effects: { groundCombat: 0.13, airSuperiority: 0.09, strategicDeterrence: 0.14, techLocalization: 0.12 },
      tradeOff: 'إيجابية: ردع منخفض الكلفة ومستقل تماماً عن قيود التوريد الأجنبي. سلبية: يتطلب بنية حرب إلكترونية متواصلة التحديث.'
    },
    ...SATELLITE_DECISIONS,
  ],
  events: [
    {
      id: 'egy_event_01',
      title: 'حكومة الإصلاح الاقتصادي وموجة النمو والغلاء (2004 - 2008)',
      approxDate: '2004-07-14',
      headline: 'القاهرة تفتح أبوابها للاستثمار العالمي.. قفزة في النمو وجدل حاد حول العدالة الاجتماعية',
      newspaperText: 'تطلق الحكومة حزمة جريئة من التخفيضات الضريبية والخصخصة لرفع النمو الاقتصادي فوق 7%، بينما تتصاعد الشكاوى الشعبية من ارتفاع أسعار الخبز والسلع الأساسية.',
      options: [
        {
          text: 'المضي في التحرير الاقتصادي مع توسيع مظلة دعم السلع التموينية',
          description: 'الحفاظ على زخم الاستثمار مع امتصاص الغضب الاجتماعي بزيادة الإنفاق الاجتماعي.',
          effects: {
            treasuryChange: -450,
            politicalPowerChange: 20,
            stabilityChange: 0.05,
            modifiers: { investmentRate: 0.09, unrestRate: -0.03 }
          }
        },
        {
          text: 'تسريع الخصخصة والانفتاح الكامل لزيادة الاحتياطي النقدي بأقصى سرعة',
          description: 'تعظيم العوائد الاستثمارية والضريبية على حساب مخاطر احتقان اجتماعي لاحق.',
          effects: {
            treasuryChange: 500,
            politicalPowerChange: 10,
            stabilityChange: -0.05,
            modifiers: { investmentRate: 0.13, unrestRate: 0.06 }
          }
        }
      ]
    },
    {
      id: 'egy_event_02',
      title: 'ثورة 25 يناير وتنحي الرئيس مبارك (2011)',
      approxDate: '2011-01-25',
      headline: 'ميدان التحرير يغيّر التاريخ.. تنحي مبارك والمجلس الأعلى للقوات المسلحة يدير البلاد',
      newspaperText: 'بعد 18 يوماً من الاحتجاجات المليونية غير المسبوقة، تنتهي ثلاثة عقود من الحكم، لتدخل مصر مرحلة انتقالية دقيقة بين تطلعات التغيير وتحديات الأمن والاقتصاد.',
      options: [
        {
          text: 'تأمين المؤسسات والمجرى الملاحي وإطلاق حوار وطني شامل',
          description: 'التركيز على حماية الاستقرار وتدرج الانتقال الدستوري لتقليل خسائر الاقتصاد والسياحة.',
          effects: {
            treasuryChange: -700,
            politicalPowerChange: 30,
            stabilityChange: 0.06,
            militaryPreparednessChange: 0.05,
            modifiers: { stability: 0.06, internalSecurity: 0.06 }
          }
        },
        {
          text: 'إجراء انتخابات سريعة وتسليم السلطة التنفيذية بأقصر جدول زمني',
          description: 'تلبية ضغط الشارع للتغيير الفوري مع مخاطر استقطاب حزبي حاد.',
          effects: {
            treasuryChange: -400,
            politicalPowerChange: 20,
            stabilityChange: -0.06,
            internationalOpinionChange: 0.08,
            modifiers: { diplomaticInfluence: 0.05, unrestRate: 0.05 }
          }
        }
      ]
    },
    {
      id: 'egy_event_03',
      title: 'تحول 30 يونيو وخارطة طريق استعادة الدولة (2013)',
      approxDate: '2013-07-03',
      headline: 'ملايين في الميادين وإعلان خارطة الطريق.. مصر تبدأ مرحلة إعادة بناء الدولة',
      newspaperText: 'عقب عام من الاستقطاب السياسي الحاد وأزمات الوقود والكهرباء، تتدخل المؤسسة العسكرية استجابة لحراك شعبي واسع لإعلان خارطة طريق دستورية وسط دعم خليجي عاجل.',
      options: [
        {
          text: 'قبول حزم الدعم الخليجي وتوجيهها فوراً للأمن والطاقة والسلع',
          description: 'تثبيت الاحتياطي النقدي وإنهاء أزمة الوقود وبدء المواجهة الأمنية في سيناء.',
          effects: {
            treasuryChange: 1200,
            politicalPowerChange: 40,
            stabilityChange: 0.09,
            militaryPreparednessChange: 0.08,
            modifiers: { stability: 0.08, internalSecurity: 0.09 }
          }
        },
        {
          text: 'إطلاق مصالحة سياسية واسعة قبل الشروع في التغييرات الاقتصادية',
          description: 'محاولة خفض التوتر الدولي والداخلي عبر مسار توافقي أطول.',
          effects: {
            treasuryChange: -300,
            politicalPowerChange: 15,
            stabilityChange: 0.03,
            internationalOpinionChange: 0.10,
            modifiers: { diplomaticInfluence: 0.08, nationalCohesion: 0.06 }
          }
        }
      ]
    },
    {
      id: 'egy_event_04',
      title: 'افتتاح قناة السويس الجديدة واكتشاف حقل ظهر (2015)',
      approxDate: '2015-08-06',
      headline: 'مصر تهدي العالم قناة السويس الجديدة.. واكتشاف أضخم حقل غاز في شرق المتوسط',
      newspaperText: 'في شهر واحد، تفتتح القاهرة التفريعة الجديدة لقناة السويس بتمويل شعبي خالص، وتعلن شركة إيني اكتشاف حقل «ظهر» العملاق باحتياطي 30 تريليون قدم مكعب من الغاز.',
      options: [
        {
          text: 'توجيه الزخم نحو استكمال المنطقة الاقتصادية للقناة وتسريع إنتاج الغاز',
          description: 'استثمار النجاح المزدوج لبناء مركز إقليمي للوجستيات وتصدير الطاقة.',
          effects: {
            treasuryChange: -600,
            politicalPowerChange: 45,
            stabilityChange: 0.10,
            modifiers: { investmentRate: 0.11, oilProduction: 0.10, nationalCohesion: 0.08 }
          }
        },
        {
          text: 'استخدام العوائد المتوقعة لتمويل صفقات تسليح وتحديث بحري فوري',
          description: 'تعزيز حماية حقول الغاز البحرية والقناة بفرقاطات ومقاتلات حديثة.',
          effects: {
            treasuryChange: -900,
            politicalPowerChange: 35,
            stabilityChange: 0.06,
            militaryPreparednessChange: 0.12,
            modifiers: { navalPower: 0.10, strategicDeterrence: 0.08 }
          }
        }
      ]
    },
    {
      id: 'egy_event_05',
      title: 'تحرير سعر الصرف وبرنامج الإصلاح الاقتصادي (2016)',
      approxDate: '2016-11-03',
      headline: 'البنك المركزي يعوّم الجنيه المصري.. قرار جريء لإنقاذ الاحتياطي النقدي',
      newspaperText: 'بعد أزمة خانقة في النقد الأجنبي، تتخذ القاهرة قراراً مصيرياً بتحرير سعر الصرف وإبرام اتفاق تمويل بقيمة 12 مليار دولار مع صندوق النقد الدولي.',
      options: [
        {
          text: 'تنفيذ الإصلاح النقدي بالكامل مع إطلاق برامج حماية اجتماعية (تكافل وكرامة)',
          description: 'تحمل صدمة التضخم الأولية مقابل استعادة ثقة المستثمرين ورفع الاحتياطي فوق 45 ملياراً.',
          effects: {
            treasuryChange: 900,
            politicalPowerChange: 25,
            stabilityChange: -0.02,
            modifiers: { investmentRate: 0.12, taxRevenue: 0.08, unrestRate: 0.03 }
          }
        },
        {
          text: 'تخفيض تدريجي مُدار للعملة مع قيود مشددة على الاستيراد غير الأساسي',
          description: 'تقليل الأثر التضخمي على المواطنين مع إبطاء تدفق الاستثمار الأجنبي.',
          effects: {
            treasuryChange: 300,
            politicalPowerChange: 15,
            stabilityChange: 0.04,
            modifiers: { stability: 0.04, investmentRate: 0.04 }
          }
        }
      ]
    },
    {
      id: 'egy_event_06',
      title: 'أزمة سد النهضة والخط الأحمر الاستراتيجي غرباً (2020)',
      approxDate: '2020-07-21',
      headline: 'القاهرة ترسم «خط سرت – الجفرة» الأحمر وتكثّف معركتها الدبلوماسية حول مياه النيل',
      newspaperText: 'تواجه مصر تحدياً مزدوجاً غير مسبوق: الملء الأحادي لسد النهضة جنوباً، وتمدد النزاع المسلح في ليبيا غرباً، ما يضع عقيدة الردع المصرية أمام اختبار حقيقي.',
      options: [
        {
          text: 'فرض الردع العسكري غرباً مع حملة دبلوماسية وقانونية ومشاريع تبطين وتحلية',
          description: 'تثبيت التهدئة في ليبيا بالقوة الرادعة ومضاعفة الاستثمار في إعادة تدوير المياه.',
          effects: {
            treasuryChange: -800,
            politicalPowerChange: 45,
            stabilityChange: 0.08,
            militaryPreparednessChange: 0.10,
            modifiers: { strategicDeterrence: 0.12, diplomaticInfluence: 0.08 }
          }
        },
        {
          text: 'التصعيد الدبلوماسي الدولي وتشكيل تحالف أمني مع دول حوض النيل',
          description: 'حشد مجلس الأمن والشركاء الأفارقة للضغط نحو اتفاق ملزم للملء والتشغيل.',
          effects: {
            treasuryChange: -350,
            politicalPowerChange: 35,
            stabilityChange: 0.05,
            internationalOpinionChange: 0.10,
            modifiers: { diplomaticInfluence: 0.13, internationalStanding: 0.08 }
          }
        }
      ]
    },
    {
      id: 'egy_event_07',
      title: 'صفقة رأس الحكمة الكبرى وتداعيات البحر الأحمر (2024)',
      approxDate: '2024-02-23',
      headline: 'اتفاقية تاريخية بـ 35 مليار دولار لتطوير «رأس الحكمة».. انفراجة كبرى في السيولة',
      newspaperText: 'في ذروة الضغوط الاقتصادية وتراجع إيرادات قناة السويس بسبب توترات البحر الأحمر، تبرم القاهرة أضخم صفقة استثمار مباشر في تاريخها مع الإمارات لتطوير مدينة عالمية على المتوسط.',
      options: [
        {
          text: 'توحيد سعر الصرف وسداد المتأخرات وتوجيه الفائض لدعم الصناعة المحلية',
          description: 'القضاء على السوق الموازية وإعادة تنشيط المصانع وسلاسل الإمداد الوطنية.',
          effects: {
            treasuryChange: 2500,
            politicalPowerChange: 50,
            stabilityChange: 0.12,
            internationalOpinionChange: 0.10,
            modifiers: { investmentRate: 0.15, industrialCapacity: 0.10, stability: 0.09 }
          }
        },
        {
          text: 'تعزيز الاحتياطي الاستراتيجي وتكثيف التأمين البحري لقناة السويس والبحر الأحمر',
          description: 'حماية الميزان المالي وتقوية الوجود البحري لتأمين عودة الملاحة العالمية.',
          effects: {
            treasuryChange: 1800,
            politicalPowerChange: 40,
            stabilityChange: 0.09,
            militaryPreparednessChange: 0.08,
            modifiers: { navalPower: 0.09, strategicDeterrence: 0.08, stability: 0.07 }
          }
        }
      ]
    }
  ]
};
