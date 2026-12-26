import { ADJACENCY } from '../data/adjacency';
import { STARTING_FUEL } from './fuel';
import { startingResearch } from '../data/research';
import { calibrateUpkeep } from './upkeep';
import { initialFactoryLines } from './production';
import { ARMY_XP_START } from './terrainPrep';
import { COUNTRIES } from '../data/countries';
import { getCountryProfile } from '../data/profiles';
import { RESOURCES } from '../data/resources';
import { BLOC_RELATIONS, SAME_BLOC_RELATION, SCENARIO_2000 } from '../data/scenario2000';
import type { CountryMetadata, ScenarioDef } from '../data/types';
import { BASELINE_OIL_PRICE_2000, createInitialBlocs } from './blocs';
import { createInitialNemesisState, evaluateNemesis } from './ai/nemesis';
import { createInitialCompanies } from './companies';
import { initializeBuildingsForWorld } from './construction';
import {
  initialDoctrineForCountry,
  initialStrategicMunitionsForCountry,
} from './deterrence';
import { initializeDivisionsForWorld } from './divisions';
import {
  computeBudget,
  corruptionInfraCostMul,
  corruptionTaxSkimRate,
  initialCorruptionForCountry,
  initializeTreasuryAndPoliticalPower,
  interestCost,
} from './economy';
import { addEquipment, getEquipmentCount, initializeEquipmentForWorld } from './equipment';
import { initialPalestine, setUpPalestine } from './palestineState';
import { initializeCommandHierarchyForWorld } from './generals';
import { calculateTankStats } from './industry';
import { initializeManpowerForWorld } from './manpower';
import { initializeNavalForWorld } from './naval';
import { assignInitialDivisionZones } from './theater';
import { computeGdpRanks } from './pulse';
import { createRng, nextFloat } from './rng';
import {
  CORE_RESOURCE_BASELINES_2000,
  initializeStrategicResourceBaselines,
  recomputeStrategicResources,
} from './strategicResources';
import { createInitialActiveLeaderIds } from './succession';
import { computeVictoryStatus, createEmptyVictoryStatus, recordVictoryStart } from './victory';
import {
  BLOCS,
  CAUSE_SLOT_COUNT,
  DOCTRINES,
  FLAG,
  GOV,
  BUILDING_INDEX,
  BUILDING_TYPE_COUNT,
  STRATEGIC_RESOURCE_COUNT,
  STRATEGIC_RESOURCE_INDEX,
  type CampaignMode,
  type MarketState,
  type WorldState,
} from './types';
import { clamp } from './util';

const f64 = (n: number) => new Float64Array(n);

function pppFactor(def: CountryMetadata): number {
  const perCapK = def.gdpBillions / Math.max(0.1, def.populationM);
  return clamp(Math.pow(35 / Math.max(perCapK, 0.4), 0.38), 1, 3.4);
}

function blocBaseline(a: CountryMetadata, b: CountryMetadata): number {
  if (a.bloc === b.bloc && a.bloc !== 'none') return SAME_BLOC_RELATION;
  for (const [x, y, v] of BLOC_RELATIONS) {
    if ((x === a.bloc && y === b.bloc) || (x === b.bloc && y === a.bloc)) return v;
  }
  return 0;
}

function createMarket(defs: readonly CountryMetadata[], index: Record<string, number>): MarketState {
  const n = defs.length;
  const R = RESOURCES.length;
  const prodShare = f64(R * n);
  const consShare = f64(R * n);
  let gdpW = 0;
  let popW = 0;
  for (const d of defs) {
    gdpW += Math.pow(d.gdpBillions, 0.9);
    popW += d.populationM;
  }
  RESOURCES.forEach((r, ri) => {
    for (const [cid, share] of Object.entries(r.producers)) {
      const ci = index[cid];
      if (ci !== undefined) prodShare[ri * n + ci] = share;
    }
    defs.forEach((d, ci) => {
      consShare[ri * n + ci] =
        r.consumptionBasis === 'gdp' ? Math.pow(d.gdpBillions, 0.9) / gdpW : d.populationM / popW;
    });
  });
  return {
    price: Float64Array.from(RESOURCES.map((r) => r.basePrice)),
    basePrice: Float64Array.from(RESOURCES.map((r) => r.basePrice)),
    supplyShock: f64(R),
    prodShare,
    consShare,
    worldGdp0: defs.reduce((s, d) => s + d.gdpBillions, 0),
    shockFlag: new Uint8Array(R),
    lastEvent: new Int32Array(R).fill(-1),
  };
}

export function createWorld(
  seed: number,
  scenario: ScenarioDef = SCENARIO_2000,
  campaignMode: CampaignMode = 'historical',
): WorldState {
  const defs = COUNTRIES;
  const n = defs.length;
  const ids = defs.map((d) => d.countryId);
  const index: Record<string, number> = {};
  ids.forEach((id, i) => (index[id] = i));

  const profiles = defs.map((d) => getCountryProfile(d.countryId));

  const gdpBillions = Float64Array.from(defs.map((d) => d.gdpBillions));
  const initialGdp = Float64Array.from(gdpBillions);
  const debtToGdp = Float64Array.from(defs.map((d) => d.debtToGdp));
  const inflation = Float64Array.from(defs.map((d) => d.inflation));
  const stability = Float64Array.from(defs.map((d) => d.stability));
  const energyBalance = Float64Array.from(defs.map((d) => d.energyBalance));
  const baseEnergyBalance = Float64Array.from(energyBalance);
  const inflationAnchor = Float64Array.from(inflation);
  const baseGrowthPct = Float64Array.from(
    defs.map((d) => {
      const raw = clamp(4.6 - Math.log10(Math.max(5, d.gdpBillions)) * 0.62, 1.3, 5.2);
      if (d.countryId === 'CHN') return 7.4;
      if (d.countryId === 'IND') return 5.8;
      if (d.countryId === 'SAU' || d.countryId === 'ARE' || d.countryId === 'QAT') return 4.1;
      if (d.countryId === 'JPN') return 1.2;
      return raw;
    }),
  );

  const industryLevel = Uint8Array.from(
    profiles.map((p, i) => CORE_RESOURCE_BASELINES_2000[defs[i].countryId]?.startTier ?? p.initialIndustryLevel),
  );
  const { buildings, buildingSlotsMax } = initializeBuildingsForWorld(defs, industryLevel);
  const resourceBaseProd = initializeStrategicResourceBaselines(defs);
  const customTank = profiles.map((p, i) => (industryLevel[i] >= 2 ? { ...p.defaultTankVisual } : null));
  const customTankStats = profiles.map((p, i) =>
    industryLevel[i] >= 2 ? calculateTankStats(p.defaultTankVisual, Boolean(p.sanctionedAtStart)) : null,
  );
  const { conscriptionLaw, manpowerPool, manpowerUsed } = initializeManpowerForWorld(defs);
  const { equipmentStockpile, equipmentWeeklyProd } = initializeEquipmentForWorld(defs, industryLevel);
  const { divisionTemplates, divisions, divisionTrainingQueue, nextDivisionId } = initializeDivisionsForWorld(
    defs,
    industryLevel,
    customTankStats,
    manpowerPool,
    manpowerUsed,
  );
  const { fieldMarshals, generals, nextOfficerId } = initializeCommandHierarchyForWorld(defs, divisions);
  const { merchantConvoys, fleets, nextFleetId } = initializeNavalForWorld(defs, equipmentStockpile);
  const domesticEquipmentShare = Float32Array.from(
    profiles.map((p) => {
      let own = 0;
      let total = 0;
      for (const item of p.arsenal) {
        total += item.arsenalShare;
        if (item.originCountryId === p.countryId) own += item.arsenalShare;
      }
      return total > 0 ? clamp(own / total, 0, 0.98) : 0;
    }),
  );

  const w: WorldState = {
    seed,
    campaignMode,
    rng: createRng(seed),
    day: 0,
    n,
    ids,
    index,
    player: index[scenario.defaultPlayer] ?? 0,
    aiTier: Uint8Array.from(defs.map((d) => d.aiTier)),
    gov: Uint8Array.from(defs.map((d) => GOV[d.gov])),
    bloc: Uint8Array.from(defs.map((d) => BLOCS.indexOf(d.bloc))),
    doctrine: Uint8Array.from(defs.map((d) => DOCTRINES.indexOf(d.doctrine))),
    adjacency: ids.map((id) =>
      (ADJACENCY[id] ?? []).map((x) => index[x]).filter((x): x is number => x !== undefined),
    ),

    gdpBillions,
    initialGdp,
    debtToGdp,
    inflation,
    stability,
    energyBalance,
    budgetBalance: f64(n),

    treasury: f64(n),
    monthlyIncome: f64(n),
    monthlyExpenses: f64(n),
    monthlyNet: f64(n),
    politicalPower: f64(n),
    dailyPoliticalPowerGain: f64(n),

    resourceBaseProd,
    resourceProd: f64(n * STRATEGIC_RESOURCE_COUNT),
    resourceCons: f64(n * STRATEGIC_RESOURCE_COUNT),
    resourceNet: f64(n * STRATEGIC_RESOURCE_COUNT),
    resourceDeficit: f64(n * STRATEGIC_RESOURCE_COUNT),
    // Every army starts with some fuel in its tanks, whatever the country produces, and its stock is nearly half full.
    resourceStockpile: Float64Array.from(resourceBaseProd, (v, i) => {
      const c = Math.floor(i / STRATEGIC_RESOURCE_COUNT);
      const oil = i % STRATEGIC_RESOURCE_COUNT === STRATEGIC_RESOURCE_INDEX.oil;
      const least = oil ? Math.max(STARTING_FUEL, 0.45 * (100 + 40 * buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX.fuelMunitionsSilo])) : 5;
      return Math.round(clamp(v * 0.6, least, Math.max(80, least)) * 100) / 100;
    }),
    resourceTrades: [],
    nextTradeContractId: 1,

    buildings,
    buildingSlotsMax,
    buildQueue: Array.from({ length: n }, () => []),
    powerShortDays: Array.from({ length: n }, () => 0),
    plants: Array.from({ length: n }, () => ({})),
    gasStopPct: {},
    powerPriority: Array.from({ length: n }, () => []),
    builtSince2000: Array.from({ length: n }, () => []),
    nextBuildItemId: 1,

    companies: createInitialCompanies(n),

    taxLevel: f64(n),
    milSpendPct: Float64Array.from(defs.map((d) => d.milSpendPct)),
    infraInvestment: Float64Array.from(defs.map((d) => (d.aiTier === 1 ? 2.2 : 1.6))),
    debtRepayment: Float64Array.from(defs.map((d) => (d.debtToGdp > 80 ? 1.0 : 0.4))),

    corruption: Float64Array.from(defs.map(initialCorruptionForCountry)),
    eduBudget: new Float64Array(n).fill(1),
    secBudget: new Float64Array(n).fill(1),
    welfareBudget: new Float64Array(n).fill(1),

    baseEnergyBalance,
    baseGrowthPct,
    baseSpending: f64(n),
    inflationAnchor,
    populationM: Float64Array.from(defs.map((d) => d.populationM)),
    ppp: Float64Array.from(defs.map(pppFactor)),
    stimulus: f64(n),
    warDamage: f64(n),
    warExposure: f64(n),
    warWeariness: f64(n),
    gdpTrendPct: Float64Array.from(baseGrowthPct),
    debtTrend: f64(n),
    inflationTrend: f64(n),
    stabilityTrend: f64(n),
    energyTrend: f64(n),

    missiles: f64(n),
    drones: f64(n),
    interceptors: f64(n),

    conscriptionLaw,
    manpowerPool,
    manpowerUsed,
    equipmentStockpile,
    factoryLines: initialFactoryLines(n),
    importContracts: [],
    zoneWorks: [],
    pledges: [],
    treeState: { flags: [], fired: {}, mods: [] },
    palestine: initialPalestine(),
    truces: [],
    favors: [],
    militaryAccess: [],
    lastOfferDay: 0,
    declinedOffers: {},
    leases: [],
    licenses: [],
    antiShipMissiles: new Uint8Array(n),
    armyXp: f64(n).fill(ARMY_XP_START),
    terrainKits: f64(n * 3),
    equipmentWeeklyProd,
    divisionTemplates,
    divisions,
    divisionTrainingQueue,
    nextDivisionId,
    nextTrainingOrderId: 1,
    fieldMarshals,
    generals,
    nextOfficerId,

    zoneControl: {},
    annexedZones: {},
    actionCooldowns: {},
    govDecisions: [],
    govReadyDay: {},
    govUses: {},
    loans: {},
    aiPlans: defs.map(() => null),
    research: defs.map((d) => ({ done: startingResearch(d.countryId), finished: 0, active: [], speed: 0, scholarships: 0, classes: [] })),
    upkeepWage: [],
    cashAccrual: { country: -1, days: 0, netB: 0 },
    moneyWarned: 0,
    lastOilShockPrice: 0,
    stabilityWarned: false,
    tileControl: {},
    zoneLogisticsDamage: {},
    activeBattles: [],
    nextBattleId: 1,
    merchantConvoys,
    convoyRoutes: [],
    nextConvoyRouteId: 1,
    fleets,
    nextFleetId,
    airAssignments: [],
    nextAirAssignmentId: 1,
    lastCommandError: null,

    industryLevel,
    industryUpgradeDaysLeft: new Int16Array(n),
    domesticEquipmentShare,
    customTank,
    customTankStats,
    customTankDesigned: new Uint8Array(n),
    warsWon: new Uint16Array(n),
    lowStabilityDays: new Uint16Array(n),
    capitalLost: new Uint8Array(n),
    playerMilitaryDefeat: false,
    freeplayMode: false,
    prevGdpRank: new Int16Array(n),
    initialHighRelCount: new Uint8Array(n),

    relations: new Float32Array(n * n),
    baseRelations: new Float32Array(n * n),
    alliances: new Uint8Array(n * n),
    sanctions: new Uint8Array(n * n),
    wars: [],
    nextWarId: 1,

    worldTension: 6,
    scriptedTension: 6,
    worldWar: { active: false, startedDay: -1, endedDay: -1, tenseDays: 0, eventId: 0, blocs: [] },
    casusBellis: [],
    nextCasusBelliId: 1,
    defensiveGuarantees: [],
    nextGuaranteeId: 1,
    datedCrises: { open: [], done: [] },
    peaceConferences: [],
    warRuins: {},
    warSummaries: [],
    nextPeaceConferenceId: 1,
    puppets: [],
    warReparations: [],
    demilitarized: [],
    nextTreatyId: 1,
    zoneOccupation: {},
    mercenaryContracts: [],
    nextMercenaryContractId: 1,

    unscResolutions: [],
    unscActiveMeasures: [],
    nextResolutionId: 1,
    vetoProtection: Array.from({ length: n }, () => null),

    influence: new Float32Array(n * n),
    investmentIncomePct: f64(n),
    foreignInvestments: [],
    nextInvestmentId: 1,
    armsOriginWeights: Array.from({ length: n }, () => ({})),
    armsDeals: [],
    nextArmsDealId: 1,
    customTankListings: [],

    blocs: createInitialBlocs(index),
    blocVotes: [],
    nextBlocVoteId: 1,
    oilPrice: BASELINE_OIL_PRICE_2000,
    opecOilModifier: 0,
    lastOilNewsDay: -999,

    activeFocus: Array.from({ length: n }, () => null),
    completedFocuses: Array.from({ length: n }, () => []),

    satellites: new Uint8Array(n),
    shadowOps: [],
    nextShadowOpId: 1,
    shadowThreatBias: new Float32Array(n * n),

    strategicMunitions: Float64Array.from(
      defs.map((d, i) => initialStrategicMunitionsForCountry(d.countryId, d.aiTier, industryLevel[i])),
    ),
    deterrenceDoctrine: Uint8Array.from(defs.map((d) => initialDoctrineForCountry(d.countryId))),
    escalationLevel: new Uint8Array(n),
    lastDeterrenceNewsDay: -999,
    nemesis: createInitialNemesisState(),
    activeLeaderIds: createInitialActiveLeaderIds(ids),
    lastSuccessionYear: 2000,
    crises: { nextId: 1, running: [], ended: [], lastDay: {}, newRulerDay: {} },

    market: createMarket(defs, index),
    globalEnergyCycle: 0,
    lastGlobalEnergyEventId: -1,
    lastEconomicCycleEventId: -1,
    tension: 6,
    economicCycle: 'STABLE',
    economicCycleDaysInPhase: 0,
    economicCycleNextShiftDay: 540,
    activeNewspaper: null,
    newspaperQueue: [],
    newspaperHistory: [],
    triggeredNewspaperKeys: [],
    nextNewspaperId: 1,
    earlyDilemmaDay: 110,
    lastRecessionNewsDay: -999,

    flags: new Uint16Array(n),
    lastCause: new Int32Array(n * CAUSE_SLOT_COUNT),
    events: [],
    causalLinks: [],
    nextEventId: 1,
    victory: createEmptyVictoryStatus(),
    victoryStart: [],
    victoryEnabled: true,
    frontPlans: [],
    nextFrontPlanId: 1,
    tensionLog: [],
    tensionRoutine: 0,
    peaceOffers: [],
    devIgnoreTreeDates: false,
    devMode: false,
    devUsed: false,
    devReveal: false,
    devJob: null,
    devScenario: null,
    victoryHold: { days: { economic: 0, bloc: 0, military: 0 }, month: { fromDay: 0, samples: 0, sum: {} } },
    commands: [],
    stats: {
      warsStarted: 0,
      warsEnded: 0,
      alliancesFormed: 0,
      sanctionsImposed: 0,
      focusesCompleted: 0,
      industryUpgrades: 0,
      unscPassed: 0,
      unscVetoed: 0,
      foreignInvestments: 0,
      armsDeals: 0,
      tankExportsSold: 0,
      blocVotesPassed: 0,
      cyberOpsLaunched: 0,
      falseFlagsExposed: 0,
      satellitesUnlocked: 0,
      deterrenceAlerts: 0,
      nemesisCounterMoves: 0,
      leaderTransitions: 0,
      crisesResolved: 0,
      buildingsCompleted: 0,
      companyUpgrades: 0,
      resourceTradesCreated: 0,
      conscriptionChanges: 0,
      divisionsDeployed: 0,
      officerLevelUps: 0,
      battlesStarted: 0,
      battlesResolved: 0,
      convoysRaided: 0,
      airdropsExecuted: 0,
      casStrikes: 0,
      casusBellisJustified: 0,
      surpriseWarsDeclared: 0,
      peaceConferencesResolved: 0,
      zonesLooted: 0,
      scorchedEarthActions: 0,
      mercenariesHired: 0,
      mercenariesDisbanded: 0,
      subjectsMade: 0,
      subjectsFreed: 0,
    },
    dailyTicks: 0,
    weeklyTicks: 0,
    monthlyTicks: 0,
  };

  // Initialize deterministic pulse timers
  w.economicCycleNextShiftDay = 420 + Math.floor(nextFloat(w.rng) * 360);
  w.earlyDilemmaDay = 95 + Math.floor(nextFloat(w.rng) * 65);

  // Initialize fiscal baselines, hysteresis flags, and starting forces/ammo
  defs.forEach((d, i) => {
    const perCapK = d.gdpBillions / Math.max(0.1, d.populationM);
    w.taxLevel[i] = clamp(15 + 7.5 * Math.log10(perCapK + 1), 13, 32);
    const energyRev = Math.max(0, d.energyBalance / 100) * 3.5;
    const netTaxRev = w.taxLevel[i] * (1 - corruptionTaxSkimRate(w.corruption[i]));
    const effInfra = w.infraInvestment[i] * corruptionInfraCostMul(w.corruption[i]);
    w.baseSpending[i] = Math.max(
      4,
      netTaxRev + energyRev + 1.2 - w.milSpendPct[i] - effInfra - interestCost(w, i),
    );
    w.budgetBalance[i] = computeBudget(w, i);

    if (d.inflation >= 12) w.flags[i] |= FLAG.highInflation;
    if (d.debtToGdp >= 120) w.flags[i] |= FLAG.debtStress;
    if (d.stability <= 40) w.flags[i] |= FLAG.lowStability;
    if (w.corruption[i] >= 60) w.flags[i] |= FLAG.highCorruption;

    const effBudget = ((d.gdpBillions * d.milSpendPct) / 100) * w.ppp[i];
    const units = 3.2 * Math.pow(Math.max(effBudget, 0.05), 0.72);
    const asym = d.doctrine === 'a' ? 3.2 : 1;
    w.missiles[i] = Math.max(10, effBudget * 7 * asym);
    w.drones[i] = Math.max(15, effBudget * 14 * (d.doctrine === 'a' ? 2.5 : 1));
    w.interceptors[i] = Math.max(15, units * (d.doctrine === 'a' ? 7 : 5.5));
  });

  // Relations matrix: bloc baselines + Year 2000 overrides
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < n; b++) {
      const v = a === b ? 100 : blocBaseline(defs[a], defs[b]);
      w.relations[a * n + b] = v;
      w.baseRelations[a * n + b] = v;
    }
  }
  for (const [x, y, v] of scenario.relationOverrides) {
    const a = index[x];
    const b = index[y];
    if (a === undefined || b === undefined) continue;
    w.relations[a * n + b] = v;
    w.relations[b * n + a] = v;
    w.baseRelations[a * n + b] = v;
    w.baseRelations[b * n + a] = v;
  }

  // Needs the relations matrix: divisions go to hostile borders first.
  assignInitialDivisionZones(w.divisions, defs, w.relations);

  for (const [x, y] of scenario.initialAlliances) {
    const a = index[x];
    const b = index[y];
    if (a === undefined || b === undefined) continue;
    w.alliances[a * n + b] = 1;
    w.alliances[b * n + a] = 1;
  }

  for (const [x, y] of scenario.initialSanctions) {
    const a = index[x];
    const b = index[y];
    if (a === undefined || b === undefined) continue;
    w.sanctions[a * n + b] = 1;
  }

  // Year-2000 Historical UNSC Sanctions & No-Fly Zone on Iraq (UNSCR 661 / 687)
  const irqIdx = index['IRQ'];
  if (irqIdx !== undefined) {
    w.unscActiveMeasures.push(
      {
        resolutionId: 0,
        targetIndex: irqIdx,
        type: 'ARMS_EMBARGO_SANCTIONS',
        startedDay: 0,
        expiresDay: 1825,
      },
      {
        resolutionId: 0,
        targetIndex: irqIdx,
        type: 'NO_FLY_ZONE',
        startedDay: 0,
        expiresDay: 1460,
      },
    );
  }

  // Snapshot Day-0 GDP ranks (for World Ledger rank change arrows) & initial high-relation counts
  if (campaignMode === 'sandbox') {
    // Open Chaos / Sandbox mode: deterministic seeded diplomatic reshuffle & elevated baseline tension
    w.tension = 42;
    w.worldTension = 42;
    w.scriptedTension = 42;
    w.economicCycleNextShiftDay = 300 + Math.floor(nextFloat(w.rng) * 260);
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const shift = (nextFloat(w.rng) - 0.5) * 28;
        const nextVal = clamp(w.relations[a * n + b] + shift, -100, 100);
        w.relations[a * n + b] = nextVal;
        w.relations[b * n + a] = nextVal;
        w.baseRelations[a * n + b] = nextVal;
        w.baseRelations[b * n + a] = nextVal;
      }
    }
  }

  w.prevGdpRank.set(computeGdpRanks(w));
  for (let a = 0; a < n; a++) {
    let high = 0;
    const row = a * n;
    for (let b = 0; b < n; b++) {
      if (b !== a && w.aiTier[b] <= 2 && w.relations[row + b] >= 75) high++;
    }
    w.initialHighRelCount[a] = high;
  }

  setUpPalestine(w, (c, item) => addEquipment(w, c, item, -getEquipmentCount(w, c, item)));

  w.victoryStart = recordVictoryStart(w);
  w.victory = computeVictoryStatus(w);
  calibrateUpkeep(w);
  initializeTreasuryAndPoliticalPower(w, true, true);
  recomputeStrategicResources(w);
  if (w.player >= 0) {
    w.nemesis = evaluateNemesis(w);
  }
  return w;
}
