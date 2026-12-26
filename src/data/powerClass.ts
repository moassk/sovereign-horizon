/**
 * The three classes of nations on 1 January 2000, by what they could make themselves (decided by the
 * user on 2026-12-26; the reasons are in docs/data/CLASSES_2000.md). The class sets the research a
 * nation starts with (research/start.json) and, with the size of the nation, its factories.
 */
export type PowerClass = 1 | 2 | 3;

/** Full arms and industrial base of their own. */
const FIRST = ['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'DEU', 'ESP'];
/** They make part of what they need, some of it at a high level. */
const SECOND = [
  'ISR', 'JPN', 'IND', 'BRA', 'ITA', 'KOR', 'TUR', 'SWE', 'CAN', 'NLD', 'BEL', 'CHE', 'AUS', 'AUT', 'NOR', 'FIN', 'DNK',
  'POL', 'CZE', 'UKR', 'ZAF', 'TWN', 'PAK', 'EGY', 'IRN', 'PRK', 'ARG',
];

export function powerClassOf(countryId: string): PowerClass {
  return FIRST.includes(countryId) ? 1 : SECOND.includes(countryId) ? 2 : 3;
}

/** Civilian and military factories of the nations that were set one by one. */
export const FACTORIES_2000: Readonly<Record<string, readonly [civilian: number, military: number]>> = {
  USA: [54, 22], RUS: [22, 16], CHN: [28, 16], GBR: [24, 10], FRA: [23, 11], DEU: [27, 10], ESP: [16, 6],
  ISR: [11, 9], JPN: [35, 8], IND: [18, 11], BRA: [16, 7], ITA: [19, 8], KOR: [15, 9],
  TUR: [12, 7], EGY: [9, 6], IRN: [10, 7], PAK: [7, 6], PRK: [5, 7], UKR: [9, 8],
  // Saudi Arabia, Israel and their neighbours.
  SAU: [12, 5], ARE: [8, 2], KWT: [5, 1], QAT: [4, 1], BHR: [3, 1], OMN: [4, 1], IRQ: [7, 4], SYR: [5, 3], JOR: [3, 2], LBN: [3, 1], YEM: [3, 1],
};

const CLASS_OUTPUT: Record<PowerClass, number> = { 1: 0.71, 2: 0.62, 3: 0.56 };

/** Factories on the first day: they follow the class, the economy and the population. */
export function factories2000(countryId: string, gdpB: number, populationM: number, milSpendPct: number): readonly [civilian: number, military: number] {
  const set = FACTORIES_2000[countryId];
  if (set) return set;
  const cls = powerClassOf(countryId);
  const size = cls === 3 ? 0 : Math.min(6, Math.sqrt(populationM) / 6);
  const civilian = Math.max(2, Math.round(1.5 + CLASS_OUTPUT[cls] * Math.pow(gdpB, 0.46) + size));
  return [civilian, cls === 3 ? (milSpendPct > 4 ? 2 : 1) : Math.round(1 + civilian * 0.3)];
}
