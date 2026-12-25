/** Every number of the subject-state system (E2B), in one place for balance. */
export const SUBJECT = {
  /** Share of the subject's monthly income paid to the overlord. */
  incomeShare: 0.1,
  /** Cap on the subject's military spending, percent of GDP. */
  maxMilSpendPct: 3,
  autonomyStart: 20,
  autonomyFree: 100,
  autonomyForWar: 50,
  autonomyAfterLostWar: 10,
  /** No peaceful freedom and no independence war before this. */
  minDaysBound: 2 * 365,
  /** An independence war holds its ground this long to win. */
  independenceWarDays: 365,
  /** Steps of autonomy the news reports. */
  newsSteps: [50, 75, 90],
  /** Points of autonomy a month. */
  monthly: {
    base: 0.35,
    stability: 0.5,
    gdp: 0.6,
    army: 0.6,
    supporter: 0.3,
    maxSupport: 0.9,
    unrest: -0.6,
    garrisonPerDivision: -0.15,
    maxGarrison: -0.6,
    hostility: -0.2,
  },
  unrestBelow: 35,
  request: { politicalPower: 25, cooldownDays: 180, autonomyGain: 6, refusalRelations: -4 },
  support: { politicalPower: 25, days: 365, overlordRelations: -15, subjectRelations: 10 },
  refuseOverlordCall: 30,
  releaseRelations: 35,
  /** An overlord this unstable at the end of a month has fallen. */
  overlordCollapseBelow: 10,
  ai: {
    /** The AI rises when the overlord fights elsewhere or it is at least this strong next to it. */
    minStrengthRatio: 0.5,
    warChance: 0.12,
    supportRelations: -40,
    supportChance: 0.1,
    releaseChance: 0.05,
    minJoinRatio: 0.9,
  },
} as const;
