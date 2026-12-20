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

export const SATELLITE_FOCUS_NODES: readonly FocusNode[] = [
  {
    id: 'sat_sigint',
    branch: 'deterrence',
    branchAr: 'مسار الردع والتسليح',
    tier: 4,
    nameAr: 'قمر الاستطلاع والاتصالات (SIGINT)',
    descriptionAr:
      'إطلاق قمر استطلاع إشاري وتصوير فضائي لتعزيز وضوح الاستخبارات، تقليص ضباب الإسناد، ومنح تفوق استطلاعي في الميدان.',
    durationDays: 120,
    prerequisites: [],
    effects: {
      debtDelta: 2.2,
      unlockSatellite: 'sigint',
    },
    effectSummaryAr: ['قمر SIGINT فضائي', '+24 وضوح الإسناد السيبراني', '+8% تفوق استطلاعي قتالي'],
  },
  {
    id: 'sat_comms',
    branch: 'industrial',
    branchAr: 'مسار الاقتصاد والصناعة',
    tier: 4,
    nameAr: 'قمر القيادة والربط (Comms Relay)',
    descriptionAr:
      'شبكة ربط قيادي مشفّرة عبر المدار ترفع وتيرة العمليات العسكرية وتنسيق التكتلات والتحالفات الدولية.',
    durationDays: 140,
    prerequisites: [],
    effects: {
      debtDelta: 2.4,
      unlockSatellite: 'comms',
    },
    effectSummaryAr: ['قمر قيادة وربط مداري', '+7% وتيرة هجوم ودفاع', '+12% استجابة التكتلات'],
  },
  {
    id: 'sat_early_warning',
    branch: 'deterrence',
    branchAr: 'مسار الردع والتسليح',
    tier: 5,
    nameAr: 'قمر الإنذار المبكر (Early Warning)',
    descriptionAr:
      'منظومة رصد حراري مداري لرصد إطلاق الصواريخ الباليستية فورياً ورفع جاهزية الدفاع الجوي وتقليل أثر المفاجأة.',
    durationDays: 150,
    prerequisites: [],
    effects: {
      debtDelta: 2.8,
      interceptorsAdd: 25,
      unlockSatellite: 'early_warning',
    },
    effectSummaryAr: ['قمر إنذار مبكر فضائي', '+22% قوة اعتراض جوي', '-35% عقوبة التصعيد والمفاجأة'],
  },
];

const enrichedProfileCache = new Map<CountryId, CountryProfile>();

function withSatelliteNodes(profile: CountryProfile): CountryProfile {
  const existingIds = new Set(profile.focusTree.map((n) => n.id));
  const missing = SATELLITE_FOCUS_NODES.filter((n) => !existingIds.has(n.id));
  if (missing.length === 0) return profile;
  return {
    ...profile,
    focusTree: [...profile.focusTree, ...missing],
  };
}

export function hasHandAuthoredProfile(countryId: CountryId): boolean {
  return countryId in HAND_AUTHORED_PROFILES;
}

export function getCountryProfile(countryId: CountryId): CountryProfile {
  const cached = enrichedProfileCache.get(countryId);
  if (cached) return cached;
  const base = HAND_AUTHORED_PROFILES[countryId] ?? buildFallbackProfile(countryId);
  const enriched = withSatelliteNodes(base);
  enrichedProfileCache.set(countryId, enriched);
  return enriched;
}

export function getFocusNode(countryId: CountryId, focusId: string): FocusNode | undefined {
  return getCountryProfile(countryId).focusTree.find((f) => f.id === focusId);
}

export function getCommander(countryId: CountryId, commanderId: string | null): MilitaryCommander | undefined {
  const profile = getCountryProfile(countryId);
  if (!commanderId) return profile.militaryCommanders[0];
  return profile.militaryCommanders.find((cmd) => cmd.id === commanderId) ?? profile.militaryCommanders[0];
}
