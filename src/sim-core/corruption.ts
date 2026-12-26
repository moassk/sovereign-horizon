/** Corruption never disappears (N2.4): each nation has a floor, and every way to fight it stops there. */
import { COUNTRIES } from '../data/countries';
import type { CountryMetadata } from '../data/types';
import { initialCorruptionForCountry } from './economy';
import type { WorldState } from './types';

export const CORRUPTION_FLOOR = { least: 12, most: 18 } as const;
/** Share of the corruption above the floor that a campaign takes away. */
export const CAMPAIGN_SHARE = 0.1;

/** Between 12 and 18 by the kind of government and the wealth; a nation cleaner than that in 2000 keeps its own number. */
function floorFor(d: CountryMetadata): number {
  const government = d.gov === 'dem' ? 0 : d.gov === 'hybrid' ? 2 : 3;
  const perPersonK = d.gdpBillions / Math.max(0.1, d.populationM);
  const poverty = perPersonK > 15 ? 0 : perPersonK > 5 ? 1 : perPersonK > 1.5 ? 2 : 3;
  return Math.min(CORRUPTION_FLOOR.most, CORRUPTION_FLOOR.least + government + poverty, initialCorruptionForCountry(d));
}

const floors: number[] = [];
export function corruptionFloor(c: number): number {
  return (floors[c] ??= floorFor(COUNTRIES[c]));
}

/** Changes the corruption of a nation: up to 100, and never down past its floor. */
export function changeCorruption(w: WorldState, c: number, delta: number): void {
  const now = w.corruption[c];
  w.corruption[c] = delta >= 0 ? Math.min(100, now + delta) : Math.max(Math.min(now, corruptionFloor(c)), now + delta);
}

/** What a campaign would take away today. */
export const campaignCut = (w: WorldState, c: number): number => Math.round(Math.max(0, w.corruption[c] - corruptionFloor(c)) * CAMPAIGN_SHARE * 100) / 100;
