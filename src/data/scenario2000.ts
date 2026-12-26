import type { BlocId, ScenarioDef } from './types';

export const SAME_BLOC_RELATION = 42;

export const BLOC_RELATIONS: Array<[BlocId, BlocId, number]> = [
  ['west', 'gcc', 28],
  ['west', 'arab', 12],
  ['west', 'cis', -18],
  ['west', 'china', -14],
  ['west', 'iran', -58],
  ['gcc', 'arab', 32],
  ['gcc', 'iran', -34],
  ['gcc', 'china', 10],
  ['cis', 'china', 22],
  ['cis', 'iran', 16],
  ['china', 'iran', 14],
];

/**
 * Year-2000 geopolitical baseline (2000-01-01).
 * No active major wars on Day 0 so the player can choose diplomacy, buildup, or intervention cleanly.
 */
export const SCENARIO_2000: ScenarioDef = {
  id: 'year-2000',
  nameAr: 'ميزان القوى — مطلع الألفية 2000',
  defaultPlayer: 'SAU',
  relationOverrides: [
    // GCC & Middle East (Year 2000)
    ['SAU', 'ARE', 74],
    ['SAU', 'KWT', 72],
    ['SAU', 'OMN', 66],
    ['SAU', 'QAT', 55],
    ['SAU', 'BHR', 80],
    ['BHR', 'KWT', 70],
    ['BHR', 'ARE', 68],
    // The Hawar islands stay disputed until the ruling of March 2001.
    ['BHR', 'QAT', 22],
    ['BHR', 'USA', 58],
    ['BHR', 'IRN', -32],
    ['BHR', 'IRQ', -40],
    ['SAU', 'EGY', 58],
    ['SAU', 'JOR', 52],
    ['SAU', 'USA', 54],
    ['SAU', 'GBR', 48],
    ['SAU', 'PAK', 56],
    ['SAU', 'IRQ', -55],
    ['SAU', 'IRN', -28],
    ['SAU', 'ISR', -45],
    ['SAU', 'YEM', 18],
    // Iraq in 2000 (under UN sanctions, tense with US/UK/Kuwait/Iran)
    ['USA', 'IRQ', -78],
    ['GBR', 'IRQ', -72],
    ['KWT', 'IRQ', -74],
    ['IRQ', 'IRN', -52],
    ['IRQ', 'SYR', -12],
    // Iran & Levant
    ['USA', 'IRN', -76],
    ['ISR', 'IRN', -82],
    ['ISR', 'SYR', -72],
    ['ISR', 'LBN', -70],
    ['ISR', 'PSE', -76],
    ['ISR', 'USA', 84],
    ['ISR', 'EGY', 12],
    ['ISR', 'JOR', 18],
    ['IRN', 'SYR', 54],
    // Turkey
    ['TUR', 'USA', 56],
    ['TUR', 'DEU', 48],
    ['TUR', 'GRC', -18],
    ['TUR', 'SYR', -16],
    ['TUR', 'IRN', -10],
    ['TUR', 'AZE', 72],
    // Major Powers (Year 2000)
    ['USA', 'GBR', 85],
    ['USA', 'CAN', 88],
    ['USA', 'JPN', 80],
    ['USA', 'KOR', 76],
    ['USA', 'DEU', 74],
    ['USA', 'FRA', 68],
    ['USA', 'RUS', -18],
    ['USA', 'CHN', -22],
    ['RUS', 'CHN', 34],
    ['RUS', 'IND', 46],
    ['RUS', 'BLR', 68],
    ['CHN', 'TWN', -68],
    ['CHN', 'IND', -26],
    ['CHN', 'PAK', 62],
    ['IND', 'PAK', -72],
    ['KOR', 'PRK', -70],
    ['USA', 'PRK', -82],
    ['USA', 'CUB', -74],
  ],
  initialAlliances: [
    ['SAU', 'ARE'],
    ['SAU', 'KWT'],
    ['SAU', 'OMN'],
    ['USA', 'GBR'],
    ['USA', 'CAN'],
    ['USA', 'JPN'],
    ['USA', 'DEU'],
    ['USA', 'FRA'],
    ['USA', 'KOR'],
    ['USA', 'TUR'],
    ['RUS', 'BLR'],
  ],
  initialSanctions: [
    ['USA', 'IRQ'],
    ['USA', 'IRN'],
    ['USA', 'PRK'],
    ['USA', 'CUB'],
  ],
};
