import type { CountryId } from '../types';
import { ARE_PROFILE } from './are';
import { CHN_PROFILE } from './chn';
import { EGY_PROFILE } from './egy';
import { buildFallbackProfile } from './fallback';
import { IRN_PROFILE } from './irn';
import { IRQ_PROFILE } from './irq';
import { RUS_PROFILE } from './rus';
import { SAU_PROFILE } from './sau';
import { TUR_PROFILE } from './tur';
import type { CountryProfile, FocusNode, MilitaryCommander } from './types';
import { USA_PROFILE } from './usa';

export * from './extendedTypes';
export * from './types';

/**
 * Hand-authored historical Year-2000 profiles for all 9 key nations.
 */
export const HISTORICAL_PROFILE_IDS = [
  'SAU',
  'IRQ',
  'EGY',
  'TUR',
  'IRN',
  'ARE',
  'USA',
  'RUS',
  'CHN',
] as const;

const HAND_AUTHORED_PROFILES: Record<CountryId, CountryProfile> = {
  SAU: SAU_PROFILE,
  IRQ: IRQ_PROFILE,
  EGY: EGY_PROFILE,
  TUR: TUR_PROFILE,
  IRN: IRN_PROFILE,
  ARE: ARE_PROFILE,
  USA: USA_PROFILE,
  RUS: RUS_PROFILE,
  CHN: CHN_PROFILE,
};

export function hasHandAuthoredProfile(countryId: CountryId): boolean {
  return countryId in HAND_AUTHORED_PROFILES;
}

export function getCountryProfile(countryId: CountryId): CountryProfile {
  return HAND_AUTHORED_PROFILES[countryId] ?? buildFallbackProfile(countryId);
}

export function getFocusNode(countryId: CountryId, focusId: string): FocusNode | undefined {
  return getCountryProfile(countryId).focusTree.find((f) => f.id === focusId);
}

export function getCommander(countryId: CountryId, commanderId: string | null): MilitaryCommander | undefined {
  const profile = getCountryProfile(countryId);
  if (!commanderId) return profile.militaryCommanders[0];
  return profile.militaryCommanders.find((cmd) => cmd.id === commanderId) ?? profile.militaryCommanders[0];
}
