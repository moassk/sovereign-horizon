/**
 * Milestone M1 typed data contracts (Year 2000 era).
 * Hierarchical IDs from Day 1: countryId -> regionId -> provinceId.
 */
export type CountryId = string;
export type RegionId = `${string}.${string}`;
export type ProvinceId = `${string}.${string}.${string}`;

export type AiTier = 1 | 2 | 3;

export type GeoRegion = 'mena' | 'europe' | 'asia' | 'americas' | 'africa' | 'oceania';

export type GovType = 'dem' | 'hybrid' | 'auth';

/** Strategic alignment bloc in Year 2000. */
export type BlocId = 'west' | 'gcc' | 'arab' | 'cis' | 'china' | 'nonaligned' | 'iran' | 'none';

/** Military doctrine: c=continental, m=maritime/air, b=balanced, a=asymmetric. */
export type DoctrineId = 'c' | 'm' | 'b' | 'a';

export type ForcePackageId = 'mech' | 'armor' | 'ad' | 'air' | 'sof' | 'naval';

export interface CountryMetadata {
  countryId: CountryId;
  regionId: RegionId;
  provinceId: ProvinceId;
  /** ISO-3166 numeric code as used by world-atlas (or `name:<name>` for un-ID'd features). */
  isoNumeric: string;
  nameAr: string;
  geoRegion: GeoRegion;
  aiTier: AiTier;
  /** Nominal GDP in billions USD (Year 2000 baseline). */
  gdpBillions: number;
  /** Public debt as % of GDP (0..300). */
  debtToGdp: number;
  /** Annual consumer price inflation % (-2..120). */
  inflation: number;
  /** Domestic political/social stability (0..100). */
  stability: number;
  /** Net energy trade balance (-100 heavy importer .. +100 major exporter). */
  energyBalance: number;
  /** Population in millions (Year 2000 baseline). */
  populationM: number;
  /** Baseline military spending (% of GDP). */
  milSpendPct: number;
  gov: GovType;
  bloc: BlocId;
  doctrine: DoctrineId;
  /** Tasteful HOI4-inspired geopolitical map tint (hex). */
  mapColor: string;
}

export interface ProvinceDef {
  id: ProvinceId;
  nameAr: string;
}

export interface RegionDef {
  id: RegionId;
  countryId: CountryId;
  nameAr: string;
  disputed?: boolean;
  provinces: ProvinceDef[];
}

export interface MapFeatureLink {
  featureKey: string;
  regionId: RegionId | null;
}

export interface ForcePackageDef {
  id: ForcePackageId;
  nameAr: string;
  shortAr: string;
  groundAttack: number;
  groundDefense: number;
  interceptBonus: number;
  projection: number;
  /** Fiscal recruitment cost (% of GDP equivalent scaled to force budget). */
  recruitCostB: number;
  upkeep: number;
  doctrineMix: Record<DoctrineId, number>;
}

export type ResourceId = 'oil' | 'gas' | 'grain' | 'metals' | 'chips';

export interface ResourceDef {
  id: ResourceId;
  nameAr: string;
  unitAr: string;
  basePrice: number;
  worldMarketB: number;
  cpiWeight: number;
  elasticity: number;
  consumptionBasis: 'gdp' | 'pop';
  producers: Record<CountryId, number>;
}

export interface ScenarioDef {
  id: string;
  nameAr: string;
  defaultPlayer: CountryId;
  relationOverrides: Array<[CountryId, CountryId, number]>;
  initialAlliances: Array<[CountryId, CountryId]>;
  initialSanctions: Array<[CountryId, CountryId]>;
}
