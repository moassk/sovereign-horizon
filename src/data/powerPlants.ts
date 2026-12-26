/** The four kinds of power plants (N2.3). Edit the numbers here; docs/data/POWER_PLANTS.md compares them. */
export const PLANT_KINDS = ['regular', 'gas', 'solar', 'wind'] as const;
export type PlantKind = (typeof PLANT_KINDS)[number];

export interface PlantDef {
  nameAr: string;
  descAr: string;
  /** Units of electricity in a place that suits it. */
  output: number;
  /** Days with one factory on it. */
  days: number;
  /** Against the price of a civilian factory. */
  priceShare: number;
  /** Upkeep of a year, against the price of a civilian factory. */
  upkeepShare: number;
  /** Units of oil a month. */
  fuel: number;
}

export const PLANT_DEFS: Readonly<Record<PlantKind, PlantDef>> = {
  regular: { nameAr: 'محطة عادية', descAr: 'بلا وقود ولا بحث، وصيانتها الأعلى', output: 6, days: 300, priceShare: 1, upkeepShare: 0.09, fuel: 0 },
  gas: { nameAr: 'محطة بنزين', descAr: 'الأسرع والأقوى، وتحرق من مخزون الوقود', output: 11, days: 150, priceShare: 0.5, upkeepShare: 0.06, fuel: 1.6 },
  solar: { nameAr: 'محطة شمسية', descAr: 'صيانتها الأقل، وتناسب البلاد المشمسة', output: 4, days: 180, priceShare: 0.7, upkeepShare: 0.01, fuel: 0 },
  wind: { nameAr: 'محطة هواء', descAr: 'رخيصة وسريعة، وتناسب الشمال والسواحل الباردة', output: 3, days: 120, priceShare: 0.5, upkeepShare: 0.02, fuel: 0 },
};

/** Gas plants stop below this share of the oil stock unless the player says otherwise. */
export const GAS_STOP_PCT = 30;

/** 0.5..1: what the sun of a latitude gives. */
export const sunAt = (latitude: number): number => Math.max(0.5, Math.min(1, 1 - (Math.abs(latitude) - 35) * 0.025));
/** 0.6..1: the wind is strong and steady away from the tropics. */
export const windAt = (latitude: number): number => Math.max(0.6, Math.min(1, 0.6 + (Math.abs(latitude) - 25) * 0.02));
