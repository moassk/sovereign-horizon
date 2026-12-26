import generated from './generated/adjacency.json';
import type { CountryId } from './types';

/**
 * Neighbours across a strait or a narrow sea. They count as neighbours in politics, but their land
 * never touches: divisions cross only by ship. A pair with a real land border (Britain and Ireland,
 * Sweden and Finland) does not belong here.
 */
export const SEA_LINKS: ReadonlyArray<readonly [CountryId, CountryId, string]> = [
  ['UKR', 'TUR', 'black_sea'], ['RUS', 'TUR', 'black_sea'],
  ['ROU', 'TUR', 'black_sea'],
  ['EGY', 'SAU', 'red_sea'], ['EGY', 'JOR', 'red_sea'], ['SAU', 'ERI', 'red_sea'],
  ['SAU', 'SDN', 'red_sea'],
  ['YEM', 'ERI', 'bab_el_mandeb'], ['YEM', 'DJI', 'bab_el_mandeb'], ['YEM', 'SOM', 'bab_el_mandeb'],
  ['IRN', 'SAU', 'arabian_gulf'], ['IRN', 'QAT', 'arabian_gulf'], ['IRN', 'KWT', 'arabian_gulf'],
  ['IRN', 'BHR', 'arabian_gulf'], ['QAT', 'BHR', 'arabian_gulf'],
  ['IRN', 'ARE', 'strait_of_hormuz'], ['IRN', 'OMN', 'strait_of_hormuz'],
  ['TUR', 'CYP', 'mediterranean'], ['GRC', 'CYP', 'mediterranean'],
  ['ISR', 'CYP', 'mediterranean'], ['LBN', 'CYP', 'mediterranean'], ['ITA', 'TUN', 'mediterranean'],
  ['ITA', 'LBY', 'mediterranean'], ['ESP', 'MAR', 'mediterranean'],
  ['GBR', 'FRA', 'atlantic'],
  ['SWE', 'DNK', 'atlantic'], ['EST', 'FIN', 'atlantic'],
  ['USA', 'CUB', 'atlantic'], ['ISL', 'GBR', 'atlantic'], ['ISL', 'NOR', 'atlantic'],
  ['BHS', 'USA', 'atlantic'], ['HTI', 'CUB', 'atlantic'], ['JAM', 'CUB', 'atlantic'],
  ['TTO', 'VEN', 'atlantic'],
  ['CHN', 'JPN', 'pacific'], ['JPN', 'KOR', 'pacific'], ['JPN', 'RUS', 'pacific'],
  ['KOR', 'CHN', 'pacific'], ['TWN', 'JPN', 'pacific'], ['USA', 'RUS', 'pacific'],
  ['AUS', 'IDN', 'pacific'], ['AUS', 'PNG', 'pacific'], ['NZL', 'AUS', 'pacific'],
  ['CHN', 'TWN', 'south_china_sea'], ['CHN', 'PHL', 'south_china_sea'], ['TWN', 'PHL', 'south_china_sea'],
  ['IND', 'LKA', 'indian_ocean'], ['MDG', 'MOZ', 'indian_ocean'],
];

/** Nations whose land really touches. */
export const LAND_ADJACENCY: Readonly<Record<CountryId, CountryId[]>> = withBorders(generated as Record<string, string[]>, [
  // The 110m map leaves out Gaza, and with it the border at Rafah.
  ['EGY', 'PSE'],
  // An island, but the King Fahd Causeway (1986) carries an army across.
  ['BHR', 'SAU'],
]);

function withBorders(map: Record<string, string[]>, extra: ReadonlyArray<readonly [string, string]>): Record<string, string[]> {
  const out = { ...map };
  for (const [a, b] of extra) {
    out[a] = [...new Set([...(out[a] ?? []), b])].sort();
    out[b] = [...new Set([...(out[b] ?? []), a])].sort();
  }
  return out;
}

function build(): Record<CountryId, CountryId[]> {
  const sets: Record<string, Set<string>> = {};
  const gen = LAND_ADJACENCY;
  for (const [a, list] of Object.entries(gen)) {
    for (const b of list) (sets[a] ??= new Set()).add(b);
  }
  for (const [a, b] of SEA_LINKS) {
    (sets[a] ??= new Set()).add(b);
    (sets[b] ??= new Set()).add(a);
  }
  const out: Record<CountryId, CountryId[]> = {};
  for (const k of Object.keys(sets)) out[k] = [...sets[k]].sort();
  return out;
}

/** Neighbours by land and across narrow seas. */
export const ADJACENCY: Readonly<Record<CountryId, CountryId[]>> = build();
