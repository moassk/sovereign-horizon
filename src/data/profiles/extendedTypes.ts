import type { CountryId, ForcePackageId } from '../types';

export type DefenseIndustryLevel = 0 | 1 | 2 | 3;

export type TankCamo = 'desert' | 'olive' | 'natoGrey' | 'urban' | 'darkSand';
export type TankHull = 'light' | 'standard' | 'heavy';
export type TankTurret = 'eastern' | 'western' | 'stealth';
export type TankCannon = '105mm' | '120mm' | '125mm_auto' | '130mm_rail';
export type TankArmor = 'none' | 'era_bricks' | 'slat_cage' | 'aps_radar';

export interface TankDesignConfig {
  nameAr: string;
  camo: TankCamo;
  hull: TankHull;
  turret: TankTurret;
  cannon: TankCannon;
  armor: TankArmor;
}

export interface TankCalculatedStats {
  firepower: number;
  protection: number;
  cost: number;
  reliability: number;
  sanctionPenaltyApplied: boolean;
  restrictedParts: string[];
}

export type PortraitFallbackStyle =
  | 'gulf_bisht'
  | 'military_uniform'
  | 'turban_cloak'
  | 'western_suit';

/**
 * Unified trait modifiers wired directly inside `src/sim-core/`.
 * Positive values improve the stat (except tensionDelta where negative reduces tension,
 * and upkeepDiscount / armsCostDiscount where positive reduces cost).
 */
export interface TraitModifiers {
  /** Monthly stability drift (points/month, e.g. +0.2). */
  stabilityMonthly?: number;
  /** Annualized real GDP growth modifier (% pts, e.g. +0.4). */
  gdpGrowthPct?: number;
  /** Investment & capital attraction multiplier (+0.05 = +5% investment boost). */
  investmentBonus?: number;
  /** Tax revenue efficiency multiplier (+0.05 = +5% tax income). */
  taxIncomeBonus?: number;
  /** Energy revenue & output multiplier (+0.08 = +8% energy income). */
  energyIncomeBonus?: number;
  /** Structural energy balance bonus (flat points). */
  energyBonus?: number;
  /** Trade & transit revenue bonus (e.g. Suez/ports, +0.05 = +5%). */
  tradeIncomeBonus?: number;
  /** Administrative / economic efficiency (+0.05 reduces spending/inflation drag). */
  adminEfficiency?: number;
  /** Research & tech transfer speed (+0.08 = +8%). */
  researchBonus?: number;
  /** Domestic defense industry efficiency (+0.10 = +10% cheaper/faster domestic production). */
  domesticIndustryBonus?: number;
  /** Diplomatic relation improvement multiplier (+0.15 = +15%, can be negative e.g. -0.15). */
  diplomacyBonus?: number;
  /** Global/regional tension modifier (-0.10 = -10% tension pressure). */
  tensionReduction?: number;
  /** Arms procurement & defense spending discount (+0.10 = -10% arms cost). */
  defenseEfficiency?: number;
  /** Military upkeep reduction (+0.05 = -5% upkeep). */
  armyUpkeepDiscount?: number;
  /** Mobilization & force regeneration speed (+0.10 = +10%). */
  mobilizationBonus?: number;
  /** Intelligence / internal security bonus (+0.10 = +10%). */
  intelBonus?: number;
  /** Air power combat bonus (+0.14 = +14%). */
  airPowerBonus?: number;
  /** Technology transfer bonus for defense industry upgrades (+0.10 = +10%). */
  techTransferBonus?: number;
}

export type WeaponCategory = 'tank' | 'air' | 'ad' | 'naval' | 'missile';

export interface HistoricalWeaponSystem {
  id: string;
  nameAr: string;
  category: WeaponCategory;
  /** Origin supplier countryId (e.g. 'USA', 'RUS', 'FRA', 'DEU', 'GBR', 'CHN', 'IRN', 'IRQ'). */
  originCountryId: CountryId;
  /** Relative share weight in the nation's active arsenal (used for Arms Supplier Leverage). */
  arsenalShare: number;
  /** Optional TankSvg preset for ground armor systems. */
  tankPreset?: TankDesignConfig;
}

export interface ExtendedNationMeta {
  initialIndustryLevel: DefenseIndustryLevel;
  sanctionedAtStart?: boolean;
  defaultTankVisual: TankDesignConfig;
  arsenal: HistoricalWeaponSystem[];
}

export interface ExtendedFocusEffects {
  /** Upgrades the nation's Defense Industry level by +1 (capped at L3) when completed. */
  industryLevelUp?: boolean;
  /** Target minimum defense industry level unlocked by this focus. */
  unlockIndustryLevel?: DefenseIndustryLevel;
  /** Adds force packages. */
  forceAdds?: Partial<Record<ForcePackageId, number>>;
}
