import type { CountryId, ForcePackageId } from '../types';
import type {
  DefenseIndustryLevel,
  HistoricalWeaponSystem,
  PortraitFallbackStyle,
  TankDesignConfig,
  TraitModifiers,
} from './extendedTypes';

export type LeaderBonuses = TraitModifiers;

export interface PoliticalLeader {
  id: string;
  portraitId?: string;
  fallbackStyle?: PortraitFallbackStyle;
  nameAr: string;
  roleAr: string;
  isHeadOfState?: boolean;
  traitAr: string;
  traitBadgesAr?: string[];
  bonuses: TraitModifiers;
}

export interface MilitaryCommander {
  id: string;
  portraitId?: string;
  fallbackStyle?: PortraitFallbackStyle;
  nameAr: string;
  rankAr: string;
  specialtyAr: string;
  /** Multiplicative ground/air combat bonus (e.g. 0.14 = +14%). */
  combatBonus: number;
  /** Supply & munitions efficiency bonus (reduces ammo burn & attrition, e.g. 0.12 = +12%). */
  supplyBonus: number;
  /** Optional air/missile defense bonus (e.g. 0.15 = +15%). */
  airDefenseBonus?: number;
  /** Optional air power offensive bonus (e.g. 0.14 = +14%). */
  airPowerBonus?: number;
  /** Optional defense tech-transfer / industry upgrade discount (e.g. 0.10 = +10%). */
  techTransferBonus?: number;
}

export type FocusBranchId = 'historical' | 'industrial' | 'deterrence';

export interface FocusEffects {
  /** Permanent shift to structural base GDP growth (%). */
  baseGrowthDelta?: number;
  /** One-time immediate GDP multiplier boost (e.g. 0.04 = +4% GDP). */
  gdpPctBoost?: number;
  /** Immediate debt-to-GDP change (percentage points, negative = debt reduction). */
  debtDelta?: number;
  /** Immediate inflation change (percentage points). */
  inflationDelta?: number;
  /** Immediate stability change (-100..+100). */
  stabilityDelta?: number;
  /** Permanent energy balance shift. */
  energyDelta?: number;
  /** Military spending shift (% of GDP). */
  milSpendDelta?: number;
  /** Diplomatic relations delta with specific countries or 'allies' / 'neighbors' / 'west'. */
  relationsScope?: 'gcc' | 'west' | 'neighbors' | 'major';
  relationsDelta?: number;
  /** Immediate Force Package additions. */
  forceAdds?: Partial<Record<ForcePackageId, number>>;
  /** Immediate munitions additions. */
  missilesAdd?: number;
  dronesAdd?: number;
  interceptorsAdd?: number;
  /** Upgrades Defense Industry level by +1 (up to L3). */
  industryLevelUp?: boolean;
  /** Guarantees at least this Defense Industry level upon completion. */
  unlockIndustryLevel?: DefenseIndustryLevel;
  /** Unlocks a strategic orbital satellite directly from the Tech/Focus tree (M3-A). */
  unlockSatellite?: 'sigint' | 'comms' | 'early_warning';
}

export interface FocusNode {
  id: string;
  branch: FocusBranchId;
  branchAr: string;
  tier: 1 | 2 | 3 | 4 | 5;
  nameAr: string;
  descriptionAr: string;
  durationDays: number;
  prerequisites: string[];
  mutuallyExclusive?: string[];
  effects: FocusEffects;
  effectSummaryAr: string[];
}

export interface CountryProfile {
  countryId: CountryId;
  eraTitleAr: string;
  summaryAr: string;
  initialIndustryLevel: DefenseIndustryLevel;
  sanctionedAtStart?: boolean;
  defaultTankVisual: TankDesignConfig;
  arsenal: HistoricalWeaponSystem[];
  politicalLeaders: PoliticalLeader[];
  militaryCommanders: MilitaryCommander[];
  focusTree: FocusNode[];
}
