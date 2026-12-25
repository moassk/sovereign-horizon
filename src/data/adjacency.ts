import generated from './generated/adjacency.json';
import type { SeaZoneId } from '../sim-core/types';
import type { CountryId } from './types';

/**
 * Short sea crossings between nations that share no land border. The two sides count as neighbours, but
 * only ships join them: their zones and tiles never touch (see the zone graph in sim-core/theater.ts).
 */
export const SEA_LINKS: ReadonlyArray<readonly [CountryId, CountryId, SeaZoneId]> = [
  ['EGY', 'PSE', 'mediterranean'], ['EGY', 'SAU', 'red_sea'], ['EGY', 'JOR', 'red_sea'],
  ['GBR', 'FRA', 'atlantic'], ['IRN', 'ARE', 'strait_of_hormuz'], ['IRN', 'SAU', 'arabian_gulf'],
  ['IRN', 'QAT', 'arabian_gulf'], ['IRN', 'OMN', 'strait_of_hormuz'], ['IRN', 'KWT', 'arabian_gulf'],
  ['YEM', 'ERI', 'red_sea'], ['YEM', 'DJI', 'bab_el_mandeb'], ['YEM', 'SOM', 'bab_el_mandeb'],
  ['SAU', 'ERI', 'red_sea'], ['SAU', 'SDN', 'red_sea'], ['CHN', 'TWN', 'south_china_sea'],
  ['CHN', 'JPN', 'pacific'], ['CHN', 'PHL', 'south_china_sea'], ['JPN', 'KOR', 'pacific'],
  ['JPN', 'RUS', 'pacific'], ['KOR', 'CHN', 'pacific'], ['TWN', 'PHL', 'south_china_sea'],
  ['TWN', 'JPN', 'pacific'], ['IND', 'LKA', 'indian_ocean'], ['SWE', 'DNK', 'atlantic'],
  ['EST', 'FIN', 'atlantic'], ['TUR', 'CYP', 'mediterranean'], ['GRC', 'CYP', 'mediterranean'],
  ['ISR', 'CYP', 'mediterranean'], ['LBN', 'CYP', 'mediterranean'], ['ITA', 'TUN', 'mediterranean'],
  ['ITA', 'LBY', 'mediterranean'], ['ESP', 'MAR', 'mediterranean'], ['USA', 'CUB', 'atlantic'],
  ['USA', 'RUS', 'pacific'], ['AUS', 'IDN', 'indian_ocean'], ['AUS', 'PNG', 'pacific'],
  ['NZL', 'AUS', 'pacific'], ['ISL', 'GBR', 'atlantic'], ['ISL', 'NOR', 'atlantic'],
  ['BHS', 'USA', 'atlantic'], ['HTI', 'CUB', 'atlantic'], ['JAM', 'CUB', 'atlantic'],
  ['TTO', 'VEN', 'atlantic'], ['MDG', 'MOZ', 'indian_ocean'], ['UKR', 'TUR', 'black_sea'],
  ['RUS', 'TUR', 'black_sea'], ['ROU', 'TUR', 'black_sea'],
];

/** Nations whose land touches. */
export const LAND_ADJACENCY: Readonly<Record<CountryId, readonly CountryId[]>> = generated;

function build(): Record<CountryId, CountryId[]> {
  const sets: Record<string, Set<string>> = {};
  const gen = generated as Record<string, string[]>;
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

export const ADJACENCY: Readonly<Record<CountryId, CountryId[]>> = build();
