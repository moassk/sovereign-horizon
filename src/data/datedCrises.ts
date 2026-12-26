/**
 * Real crises with their real dates, in which a government decides between war and calm (N3.4). The
 * date is history, the outcome is not: an AI weighs the war by the same rules as any other
 * (ai/warRisk.ts), and what is at stake only wakes up the old hostility between the two.
 */
export interface DatedCrisis {
  id: string;
  date: string;
  /** Who would start the war, and against whom. */
  attacker: string;
  target: string;
  nameAr: string;
  newsAr: string;
  reasonAr: string;
  /** Days in which the decision can still turn to war. */
  days: number;
  /** 0..1: how far the old hostility is awake. A tense world adds to it, chance moves it a little. */
  awake: number;
  /** Relations fall at least this low on the first day. */
  relations: number;
  /** The war has a limited aim: it stops by itself after this many days, and nobody is conquered. */
  warDays: number;
  calmAr: string;
}

export const DATED_CRISES: readonly DatedCrisis[] = [
  {
    id: 'eth_eri_2000', date: '2000-05-12', attacker: 'ETH', target: 'ERI', nameAr: 'أزمة بادمي بين إثيوبيا وإريتريا',
    newsAr: 'فشلت محادثات الجزائر، والجيشان في الخنادق حول بلدة بادمي منذ سنتين. تحشد إثيوبيا قواتها على الجبهة الغربية.',
    reasonAr: 'نزاع بادمي الحدودي', days: 60, awake: 0.55, relations: -80, warDays: 45,
    calmAr: 'قبل الطرفان خطة السلام الأفريقية وابتعد الجيشان عن خط الحدود.',
  },
  {
    id: 'ind_pak_2001', date: '2001-12-13', attacker: 'IND', target: 'PAK', nameAr: 'مواجهة الهند وباكستان',
    newsAr: 'هاجم مسلحون البرلمان الهندي في نيودلهي. تتهم الهند جماعات مقرها باكستان، ويقف نحو مليون جندي على جانبي الحدود.',
    reasonAr: 'الهجوم على البرلمان ونزاع كشمير', days: 300, awake: 0.4, relations: -85, warDays: 75,
    calmAr: 'سحبت الهند وباكستان معظم قواتهما من الحدود بعد وساطة دولية.',
  },
  {
    id: 'isr_lbn_2006', date: '2006-07-12', attacker: 'ISR', target: 'LBN', nameAr: 'أزمة الحدود اللبنانية',
    newsAr: 'عبرت مجموعة من حزب الله الحدود وأسرت جنديين إسرائيليين وقتلت آخرين. تهدد إسرائيل بعملية واسعة في لبنان.',
    reasonAr: 'أسر الجنديين على الحدود', days: 40, awake: 0.45, relations: -85, warDays: 34,
    calmAr: 'بدأت مفاوضات غير مباشرة على تبادل الأسرى، وهدأت الحدود.',
  },
  {
    id: 'rus_geo_2008', date: '2008-08-08', attacker: 'RUS', target: 'GEO', nameAr: 'أزمة أوسيتيا الجنوبية',
    newsAr: 'دخل الجيش الجورجي تسخينفالي، وقُتل جنود روس من قوات حفظ السلام. تقف القوات الروسية عند نفق روكي.',
    reasonAr: 'أوسيتيا الجنوبية', days: 30, awake: 0.6, relations: -75, warDays: 12,
    calmAr: 'وافق الطرفان على العودة إلى مواقعهما قبل القتال بوساطة أوروبية.',
  },
];
