// types.ts - ملف تعريف الأنواع الموحد للعبة "ميزان القوى 2000" (Sovereign Horizon 2000)

export interface TankVisualConfig {
  camo: 'desert' | 'olive' | 'natoGrey' | 'urban' | 'darkSand';
  hull: 'light' | 'standard' | 'heavy';
  turret: 'eastern' | 'western' | 'stealth';
  cannon: '105mm' | '120mm' | '125mm_auto' | '130mm_rail';
  armor: 'none' | 'era_bricks' | 'slat_cage' | 'aps_radar';
}

export interface TraitModifiers {
  taxRevenue?: number;
  investmentRate?: number;
  stability?: number;
  researchSpeed?: number;
  diplomaticInfluence?: number;
  oilProduction?: number;
  defenseBudgetCost?: number;
  militaryTraining?: number;
  groundCombat?: number;
  airSuperiority?: number;
  navalPower?: number;
  industrialCapacity?: number;
  unrestRate?: number;
  techLocalization?: number;
  defenseProcurementCost?: number;
  nationalCohesion?: number;
  intelligenceEfficiency?: number;
  oilRevenueMultiplier?: number;
  strategicDeterrence?: number;
  politicalPowerChange?: number;
  bureaucraticEfficiency?: number;
  internalSecurity?: number;
  internationalStanding?: number;
  internationalOpinionChange?: number;
  airDefense?: number;
  commandEfficiency?: number;
}

export interface Trait {
  name: string;
  description: string;
  modifiers: TraitModifiers;
}

export interface Leader {
  id: string;
  name: string;
  title: string;
  startYear: number;
  endYear: number | null;
  portraitId: string;
  traits: Trait[];
}

export interface Minister {
  id: string;
  name: string;
  role: string;
  startYear: number;
  endYear: number | null;
  portraitId: string;
  traits: Trait[];
}

export interface MilitaryCommander {
  id: string;
  name: string;
  rank: string;
  specialty: 'armor' | 'air_force' | 'air_defense' | 'joint_operations' | 'special_forces' | 'naval';
  portraitId: string;
  traits: Trait[];
}

export interface GeopoliticalProfile {
  rivalries: string[];
  alliances: string[];
  nationalStrengths: string[];
  structuralWeaknesses: string[];
}

export interface WeaponGeneration {
  genYear: number;
  generation: 1 | 2 | 3 | 4;
  tankName: string;
  tankVisual: TankVisualConfig;
  fighterName: string;
  airDefenseName: string;
  droneMissileName: string;
  navalName: string;
  stats: {
    firepower: number;
    protection: number;
    mobility: number;
    airSuperiority: number;
    strategicDeterrence: number;
    navalCapability: number;
  };
}

export interface DecisionNode {
  id: string;
  name: string;
  description: string;
  path: 'historical' | 'industrial' | 'military';
  era: 1 | 2 | 3 | 4;
  costDays: number;
  costMoney: number;
  costPoliticalPower: number;
  prerequisites: string[];
  effects: TraitModifiers;
  tradeOff: string;
  unlockSatellite?: 'sigint' | 'comms' | 'early_warning';
}

export interface EventOption {
  text: string;
  description: string;
  effects: {
    treasuryChange?: number;
    politicalPowerChange?: number;
    stabilityChange?: number;
    militaryPreparednessChange?: number;
    internationalOpinionChange?: number;
    modifiers?: TraitModifiers;
  };
}

export interface HistoricalEvent {
  id: string;
  title: string;
  approxDate: string;
  headline: string;
  newspaperText: string;
  options: EventOption[];
}

export interface NationContentPack {
  id: string;
  name: string;
  code: string;
  leaders: Leader[];
  ministers: Minister[];
  commanders: MilitaryCommander[];
  geopolitics: GeopoliticalProfile;
  weapons: WeaponGeneration[];
  decisionTree: DecisionNode[];
  events: HistoricalEvent[];
}
