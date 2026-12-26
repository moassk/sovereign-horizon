/**
 * Old hostilities of the year 2000. They are never shown as a number: they sleep in a quiet world
 * and wake up as world tension rises (src/sim-core/rivalry.ts). Every nation of `a` against every
 * nation of `b`. `depth` 0..1: how easily the old quarrel turns into a war.
 */
export interface Rivalry {
  a: readonly string[];
  b: readonly string[];
  depth: number;
  noteAr: string;
}

/** The powers of Europe and the members of NATO that face Russia; the others come in as their allies. */
const EUROPE = ['GBR', 'FRA', 'DEU', 'POL', 'NOR'];
const GULF = ['SAU', 'ARE', 'KWT', 'QAT', 'OMN', 'BHR'];

export const RIVALRIES: readonly Rivalry[] = [
  { a: ['USA', ...EUROPE], b: ['RUS'], depth: 0.6, noteAr: 'الغرب وروسيا' },
  { a: ['SYR', 'LBN', 'IRQ'], b: ['ISR'], depth: 1, noteAr: 'العرب وإسرائيل' },
  { a: ['SAU', 'YEM', 'LBY'], b: ['ISR'], depth: 0.5, noteAr: 'العرب وإسرائيل' },
  { a: ['ARE', 'KWT', 'QAT', 'OMN', 'BHR', 'DZA', 'SDN', 'TUN', 'MAR'], b: ['ISR'], depth: 0.25, noteAr: 'العرب البعيدون وإسرائيل' },
  { a: ['EGY', 'JOR'], b: ['ISR'], depth: 0.35, noteAr: 'العرب وإسرائيل بعد معاهدتي السلام' },
  { a: ['IRQ'], b: ['IRN'], depth: 0.9, noteAr: 'العراق وإيران بعد حرب الثمانينيات' },
  { a: [...GULF, 'EGY', 'JOR', 'YEM'], b: ['IRN'], depth: 0.6, noteAr: 'العرب وإيران' },
  { a: ['KWT', 'SAU'], b: ['IRQ'], depth: 0.6, noteAr: 'الخليج والعراق بعد غزو الكويت' },
  { a: ['USA', 'ISR'], b: ['IRN'], depth: 0.6, noteAr: 'أمريكا وإسرائيل وإيران' },
  { a: ['IND'], b: ['PAK'], depth: 1, noteAr: 'الهند وباكستان على كشمير' },
  { a: ['KOR', 'USA', 'JPN'], b: ['PRK'], depth: 0.8, noteAr: 'الكوريتان وحلفاء الجنوب' },
  { a: ['CHN'], b: ['TWN'], depth: 0.9, noteAr: 'الصين وتايوان' },
  { a: ['CHN'], b: ['IND', 'VNM', 'JPN'], depth: 0.45, noteAr: 'الصين وجيرانها' },
  { a: ['USA'], b: ['CHN'], depth: 0.35, noteAr: 'أمريكا والصين' },
  { a: ['GRC'], b: ['TUR'], depth: 0.6, noteAr: 'اليونان وتركيا' },
  { a: ['TUR'], b: ['CYP', 'SYR', 'ARM'], depth: 0.5, noteAr: 'تركيا وجيرانها' },
  { a: ['ARM'], b: ['AZE'], depth: 1, noteAr: 'أرمينيا وأذربيجان على قره باغ' },
  { a: ['RUS'], b: ['GEO'], depth: 0.7, noteAr: 'روسيا وجورجيا' },
  { a: ['RUS'], b: ['UKR', 'EST', 'LVA', 'LTU'], depth: 0.45, noteAr: 'روسيا ودول الاتحاد السوفيتي السابق' },
  { a: ['SRB'], b: ['HRV', 'BIH', 'ALB', 'XKX'], depth: 0.7, noteAr: 'حروب البلقان' },
  { a: ['ETH'], b: ['ERI'], depth: 1, noteAr: 'إثيوبيا وإريتريا' },
  { a: ['ETH'], b: ['SOM'], depth: 0.6, noteAr: 'إثيوبيا والصومال على أوغادين' },
  { a: ['RWA', 'UGA', 'BDI'], b: ['COD'], depth: 0.9, noteAr: 'حرب الكونغو' },
  { a: ['SDN'], b: ['TCD', 'UGA'], depth: 0.5, noteAr: 'السودان وجيرانه' },
  { a: ['LBY'], b: ['TCD'], depth: 0.4, noteAr: 'ليبيا وتشاد على أوزو' },
  { a: ['DZA'], b: ['MAR'], depth: 0.6, noteAr: 'الجزائر والمغرب على الصحراء' },
  { a: ['IRN', 'TJK', 'UZB'], b: ['AFG'], depth: 0.5, noteAr: 'أفغانستان وجيرانها' },
  { a: ['PER'], b: ['ECU', 'CHL'], depth: 0.4, noteAr: 'البيرو وجيرانها' },
  { a: ['COL'], b: ['VEN'], depth: 0.4, noteAr: 'كولومبيا وفنزويلا' },
  { a: ['GBR'], b: ['ARG'], depth: 0.35, noteAr: 'بريطانيا والأرجنتين على فوكلاند' },
  { a: ['THA'], b: ['KHM', 'MMR'], depth: 0.4, noteAr: 'تايلاند وجيرانها' },
];
