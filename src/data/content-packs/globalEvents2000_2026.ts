// globalEvents2000_2026.ts - الأحداث العالمية الكبرى والتحولات الجيوسياسية (2000 - 2026+)

export type GlobalEraId = '2000-2005' | '2006-2012' | '2013-2019' | '2020-2026';

export interface GlobalEventOption {
  id: string;
  label: string;
  summary: string;
  affectedNations: string[];
  effects: {
    globalOilPriceDelta?: number;
    globalTradeDelta?: number;
    stabilityDelta?: number;
    escalationDelta?: number;
  };
}

export interface GlobalEvent {
  id: string;
  era: GlobalEraId;
  approxDate: string;
  title: string;
  headline: string;
  triggers: string[];
  causesEvents: string[];
  options: GlobalEventOption[];
}

export const globalEvents2000_2026: GlobalEvent[] = [
  // 2000-2005
  {
    id: 'glb_01_dotcom_wto',
    era: '2000-2005',
    approxDate: '2001-12-11',
    title: 'انضمام الصين لمنظمة التجارة العالمية',
    headline: 'إعادة تشكيل سلاسل التوريد والتصنيع العالمية',
    triggers: ['chn_ev_01'],
    causesEvents: ['glb_04_gfc_2008', 'glb_08_chip_war'],
    options: [
      { id: 'opt_a', label: 'تعميق العولمة الصناعية', summary: 'تسريع نمو التجارة وخفض التكاليف.', affectedNations: ['CHN', 'USA', 'SAU', 'ARE'], effects: { globalTradeDelta: 0.14, globalOilPriceDelta: 0.06 } },
      { id: 'opt_b', label: 'حماية صناعية مشروطة', summary: 'إبطاء وتيرة نقل المصانع.', affectedNations: ['USA', 'TUR', 'EGY'], effects: { globalTradeDelta: 0.04, escalationDelta: 0.04 } }
    ]
  },
  {
    id: 'glb_02_sept11_iraq',
    era: '2000-2005',
    approxDate: '2003-03-20',
    title: 'تحولات ما بعد 2001 وغزو العراق',
    headline: 'إعادة رسم خرائط الأمن والطاقة في الشرق الأوسط',
    triggers: ['usa_ev_01', 'irq_event_01'],
    causesEvents: ['glb_03_oil_supercycle', 'glb_05_arab_spring'],
    options: [
      { id: 'opt_a', label: 'احتواء إقليمي وتأمين الإمدادات', summary: 'رفع الجاهزية الدفاعية في الخليج.', affectedNations: ['SAU', 'ARE', 'IRQ', 'USA'], effects: { globalOilPriceDelta: 0.15, escalationDelta: 0.12 } },
      { id: 'opt_b', label: 'تسوية متعددة الأطراف مبكرة', summary: 'تقليص أمد التدخل العسكري.', affectedNations: ['IRQ', 'TUR', 'EGY'], effects: { stabilityDelta: 0.06, escalationDelta: -0.05 } }
    ]
  },
  {
    id: 'glb_03_oil_supercycle',
    era: '2000-2005',
    approxDate: '2005-06-01',
    title: 'بداية دورة النفط الفائقة',
    headline: 'الطلب الآسيوي يدفع أسعار الطاقة نحو قمم تاريخية',
    triggers: ['glb_01_dotcom_wto', 'glb_02_sept11_iraq'],
    causesEvents: ['glb_04_gfc_2008'],
    options: [
      { id: 'opt_a', label: 'توسيع الطاقة الإنتاجية والاحتياطي', summary: 'تعزيز فوائض المنتجين.', affectedNations: ['SAU', 'ARE', 'IRQ', 'RUS'], effects: { globalOilPriceDelta: 0.18, globalTradeDelta: 0.07 } },
      { id: 'opt_b', label: 'تنويع مبكر للطاقة والبدائل', summary: 'تخفيف حساسية المستوردين.', affectedNations: ['USA', 'CHN', 'TUR'], effects: { globalOilPriceDelta: -0.04 } }
    ]
  },
  // 2006-2012
  {
    id: 'glb_04_gfc_2008',
    era: '2006-2012',
    approxDate: '2008-09-15',
    title: 'الأزمة المالية العالمية 2008',
    headline: 'صدمة ائتمانية عالمية وهبوط حاد في النفط',
    triggers: ['usa_ev_02', 'glb_03_oil_supercycle'],
    causesEvents: ['glb_05_arab_spring', 'glb_06_oil_shock_2014'],
    options: [
      { id: 'opt_a', label: 'تحفيز مالي واسع وحماية السيولة', summary: 'منع الانهيار المصرفي.', affectedNations: ['USA', 'CHN', 'SAU', 'ARE'], effects: { stabilityDelta: 0.07, globalTradeDelta: 0.05 } },
      { id: 'opt_b', label: 'تقشف صارم وإعادة هيكلة', summary: 'إبطاء النمو وتعميق الركود.', affectedNations: ['EGY', 'TUR', 'IRQ'], effects: { stabilityDelta: -0.06, globalTradeDelta: -0.06 } }
    ]
  },
  {
    id: 'glb_05_arab_spring',
    era: '2006-2012',
    approxDate: '2011-01-25',
    title: 'موجة الاضطرابات الإقليمية (2011)',
    headline: 'تحولات سياسية وأمنية عميقة في العالم العربي',
    triggers: ['egy_event_02', 'glb_04_gfc_2008'],
    causesEvents: ['glb_07_multipolar_proxy'],
    options: [
      { id: 'opt_a', label: 'دعم الاستقرار المؤسسي والإغاثة', summary: 'احتواء تداعيات النزوح.', affectedNations: ['SAU', 'ARE', 'EGY', 'TUR'], effects: { stabilityDelta: 0.05, escalationDelta: -0.03 } },
      { id: 'opt_b', label: 'استقطاب إقليمي مفتوح', summary: 'تصاعد الجبهات الحدودية.', affectedNations: ['IRQ', 'IRN', 'TUR', 'EGY'], effects: { escalationDelta: 0.14, stabilityDelta: -0.08 } }
    ]
  },
  {
    id: 'glb_06_oil_shock_2014',
    era: '2006-2012',
    approxDate: '2012-11-01',
    title: 'ثورة النفط الصخري وإعادة تسعير الطاقة',
    headline: 'تغير موازين العرض والطلب قبل عقد التحول',
    triggers: ['glb_04_gfc_2008'],
    causesEvents: ['glb_09_energy_transition'],
    options: [
      { id: 'opt_a', label: 'إدارة المعروض عبر التنسيق', summary: 'تقليل التقلبات الحادة.', affectedNations: ['SAU', 'RUS', 'ARE', 'IRQ'], effects: { globalOilPriceDelta: 0.05 } },
      { id: 'opt_b', label: 'منافسة حصص سوقية مفتوحة', summary: 'ضغط على موازنات المنتجين.', affectedNations: ['USA', 'SAU', 'IRN'], effects: { globalOilPriceDelta: -0.15 } }
    ]
  },
  // 2013-2019
  {
    id: 'glb_07_multipolar_proxy',
    era: '2013-2019',
    approxDate: '2015-09-30',
    title: 'تدويل الصراعات الإقليمية وصعود المسيّرات',
    headline: 'تقاطع النفوذ الدولي في الشرق الأوسط والقوقاز',
    triggers: ['glb_05_arab_spring', 'irq_event_04', 'rus_ev_04'],
    causesEvents: ['glb_10_ukraine_sanctions'],
    options: [
      { id: 'opt_a', label: 'مسارات خفض التصعيد والوساطة', summary: 'حماية الممرات الحيوية.', affectedNations: ['SAU', 'TUR', 'EGY', 'IRQ'], effects: { escalationDelta: -0.06, stabilityDelta: 0.05 } },
      { id: 'opt_b', label: 'سباق تسليح إقليمي مكثف', summary: 'توسيع الدفاع الجوي والمسيّرات.', affectedNations: ['IRN', 'TUR', 'ARE', 'SAU'], effects: { escalationDelta: 0.12, globalOilPriceDelta: 0.08 } }
    ]
  },
  {
    id: 'glb_08_chip_war',
    era: '2013-2019',
    approxDate: '2018-07-06',
    title: 'الحرب التجارية وتقارب سلاسل التقنية',
    headline: 'الرسوم الجمركية وقيود التصدير تقسّم الأسواق',
    triggers: ['glb_01_dotcom_wto', 'chn_ev_03'],
    causesEvents: ['glb_09_energy_transition', 'glb_11_red_sea_corridors'],
    options: [
      { id: 'opt_a', label: 'تعددية سلاسل الإمداد والتمويل', summary: 'تخفيف صدمات الحظر.', affectedNations: ['USA', 'CHN', 'ARE', 'SAU'], effects: { globalTradeDelta: -0.05, escalationDelta: 0.06 } },
      { id: 'opt_b', label: 'إعادة توطين إقليمي للصناعة', summary: 'تعزيز التصنيع المحلي.', affectedNations: ['TUR', 'SAU', 'EGY'], effects: { globalTradeDelta: 0.04 } }
    ]
  },
  {
    id: 'glb_09_energy_transition',
    era: '2013-2019',
    approxDate: '2019-09-14',
    title: 'أمن المنشآت النفطية والتحول الطاقي',
    headline: 'هجمات البنية التحتية ترفع قيمة الردع والدفاع',
    triggers: ['sau_event_06', 'glb_06_oil_shock_2014'],
    causesEvents: ['glb_11_red_sea_corridors'],
    options: [
      { id: 'opt_a', label: 'مظلة دفاع صاروخي وتنويع طاقي', summary: 'حماية الإمدادات والهيدروجين.', affectedNations: ['SAU', 'ARE', 'EGY'], effects: { stabilityDelta: 0.07, globalOilPriceDelta: 0.07 } },
      { id: 'opt_b', label: 'تهدئة دبلوماسية وضمانات عبور', summary: 'خفض علاوة المخاطر.', affectedNations: ['IRN', 'IRQ', 'CHN'], effects: { globalOilPriceDelta: -0.04, escalationDelta: -0.04 } }
    ]
  },
  // 2020-2026
  {
    id: 'glb_10_ukraine_sanctions',
    era: '2020-2026',
    approxDate: '2022-02-24',
    title: 'أزمة الطاقة والعقوبات الأوروبية الروسية',
    headline: 'إعادة توجيه النفط والغاز والغذاء نحو آسيا والجنوب',
    triggers: ['rus_ev_05', 'glb_07_multipolar_proxy'],
    causesEvents: ['glb_11_red_sea_corridors', 'glb_12_beijing_detente'],
    options: [
      { id: 'opt_a', label: 'موازنة الأسواق وتأمين الإمدادات', summary: 'استفادة المنتجين والممرات.', affectedNations: ['SAU', 'ARE', 'RUS', 'CHN', 'TUR'], effects: { globalOilPriceDelta: 0.14, globalTradeDelta: -0.04 } },
      { id: 'opt_b', label: 'تسريع البدائل والربط الإقليمي', summary: 'تقليل الاعتماد الأحادي.', affectedNations: ['EGY', 'TUR', 'USA'], effects: { stabilityDelta: 0.04 } }
    ]
  },
  {
    id: 'glb_11_red_sea_corridors',
    era: '2020-2026',
    approxDate: '2023-11-19',
    title: 'اضطراب ممرات البحر الأحمر وسلاسل الشحن',
    headline: 'ارتفاع تكاليف التأمين والعبور يختبر القنوات والموانئ',
    triggers: ['egy_event_07', 'glb_09_energy_transition'],
    causesEvents: ['glb_12_beijing_detente'],
    options: [
      { id: 'opt_a', label: 'تأمين بحري مشترك ومسارات بديلة', summary: 'حماية التجارة العابرة.', affectedNations: ['EGY', 'SAU', 'ARE', 'USA'], effects: { globalTradeDelta: 0.06, escalationDelta: -0.04 } },
      { id: 'opt_b', label: 'إطالة المسارات والتمسك بالردع', summary: 'ضغط على إيرادات العبور.', affectedNations: ['EGY', 'CHN', 'IRQ'], effects: { globalTradeDelta: -0.07, escalationDelta: 0.08 } }
    ]
  },
  {
    id: 'glb_12_beijing_detente',
    era: '2020-2026',
    approxDate: '2023-03-10',
    title: 'موجة التهدئة الإقليمية وممرات الربط (2023 - 2026)',
    headline: 'تسويات دبلوماسية ومشاريع ربط بري وبحري كبرى',
    triggers: ['sau_event_07', 'irq_event_07', 'glb_10_ukraine_sanctions'],
    causesEvents: [],
    options: [
      { id: 'opt_a', label: 'ترسيخ التهدئة والاستثمار العابر للحدود', summary: 'دعم الاستقرار والنمو.', affectedNations: ['SAU', 'IRN', 'IRQ', 'EGY', 'TUR', 'ARE'], effects: { stabilityDelta: 0.14, globalTradeDelta: 0.12, escalationDelta: -0.10 } },
      { id: 'opt_b', label: 'تهدئة حذرة مع استمرار التسلح الوطني', summary: 'توازن ردع وتجارة.', affectedNations: ['USA', 'RUS', 'CHN'], effects: { stabilityDelta: 0.06, escalationDelta: 0.02 } }
    ]
  }
];
