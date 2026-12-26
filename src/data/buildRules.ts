/** The numbers of construction (N2.1), in one place so that the balance can be changed by hand. */
import { COUNTRIES } from './countries';
import { factories2000, powerClassOf } from './powerClass';

export const BUILD_RULES = {
  /** Points a civilian factory gives in a day at full speed. */
  pointsPerFactory: 10,
  /** Days one factory alone needs for a civilian factory. */
  civilianFactoryDays: 365,
  /** What each factory after the first adds to the speed of a project. */
  extraFactory: 0.15,
  maxFactoriesPerProject: 10,
  /** Projects at the same time on the first day, by class; the large industrial nations get one more. */
  startingProjects: { 1: 4, 2: 3, 3: 2 },
  largeIndustry: 25,
  /** Places for buildings: each generation of construction after the first, each railway level, each point of infrastructure. */
  slotsPerGeneration: 40,
  slotsPerRailway: 6,
  slotsPerInfrastructure: 8,
} as const;

/** Speed of a project with this many factories, one factory = 1. */
export const crewSpeed = (factories: number): number => (factories <= 0 ? 0 : 1 + BUILD_RULES.extraFactory * (factories - 1));

/** Projects at the same time on the first day, by country id. */
export const STARTING_PROJECTS: ReadonlyMap<string, number> = new Map(
  COUNTRIES.map((d) => [
    d.countryId,
    BUILD_RULES.startingProjects[powerClassOf(d.countryId)] +
      (factories2000(d.countryId, d.gdpBillions, d.populationM, d.milSpendPct)[0] >= BUILD_RULES.largeIndustry ? 1 : 0),
  ]),
);

/** Price of a civilian factory in USD billions: it follows the economy, between a floor and a ceiling. */
export const civilianFactoryPriceB = (gdpB: number): number => Math.min(2.5, Math.max(0.45, 0.4 + gdpB * 0.004));
