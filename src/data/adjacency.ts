import generated from './generated/adjacency.json';
import type { CountryId } from './types';

/**
 * Hand-authored maritime / narrow-strait links complementing the 110m land topology.
 */
const SEA_LINKS: Array<[CountryId, CountryId]> = [
  ['EGY', 'PSE'], ['EGY', 'SAU'], ['EGY', 'JOR'], ['GBR', 'FRA'], ['GBR', 'IRL'],
  ['IRN', 'ARE'], ['IRN', 'SAU'], ['IRN', 'QAT'], ['IRN', 'OMN'], ['IRN', 'KWT'],
  ['YEM', 'ERI'], ['YEM', 'DJI'], ['YEM', 'SOM'], ['SAU', 'ERI'], ['SAU', 'SDN'],
  ['CHN', 'TWN'], ['CHN', 'JPN'], ['CHN', 'PHL'], ['JPN', 'KOR'], ['JPN', 'RUS'],
  ['KOR', 'CHN'], ['TWN', 'PHL'], ['TWN', 'JPN'], ['IND', 'LKA'], ['MYS', 'IDN'],
  ['SWE', 'FIN'], ['SWE', 'DNK'], ['DNK', 'DEU'], ['EST', 'FIN'], ['TUR', 'CYP'],
  ['GRC', 'CYP'], ['ISR', 'CYP'], ['LBN', 'CYP'], ['ITA', 'TUN'], ['ITA', 'LBY'],
  ['ESP', 'MAR'], ['USA', 'CUB'], ['USA', 'RUS'], ['AUS', 'IDN'], ['AUS', 'PNG'],
  ['NZL', 'AUS'], ['ISL', 'GBR'], ['ISL', 'NOR'], ['BHS', 'USA'], ['HTI', 'CUB'],
  ['JAM', 'CUB'], ['TTO', 'VEN'], ['BRN', 'MYS'], ['MDG', 'MOZ'],
  ['UKR', 'TUR'], ['RUS', 'TUR'], ['GEO', 'TUR'], ['ROU', 'TUR'],
];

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
