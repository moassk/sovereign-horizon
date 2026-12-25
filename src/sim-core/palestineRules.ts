/** Every number of the Palestine system (E14), in one place for balance. Design: docs/PALESTINE_DESIGN.md. */
export const GAUGES = ['unity', 'recognition', 'institutions', 'resilience', 'pressure', 'force'] as const;
export type Gauge = (typeof GAUGES)[number];

export const GAUGE_AR: Record<Gauge, string> = {
  unity: 'الوحدة',
  recognition: 'الاعتراف',
  institutions: 'الدولة',
  resilience: 'الصمود',
  pressure: 'الضغط الإسرائيلي',
  force: 'القوة',
};

export type LiberationWay = 'political' | 'steadfast' | 'military';
export const WAYS: readonly LiberationWay[] = ['political', 'steadfast', 'military'];
export const WAY_AR: Record<LiberationWay, string> = {
  political: 'الطريق السياسي',
  steadfast: 'طريق الصمود وبناء الدولة',
  military: 'الطريق العسكري',
};

export const PALESTINE = {
  start: { unity: 45, recognition: 32, institutions: 25, resilience: 45, pressure: 45, force: 15 } as Record<Gauge, number>,
  /** Percent of the West Bank and Gaza under full Palestinian control (area A) in January 2000. */
  startControl: 17,
  startClosure: 30,
  /** No liberation before 8 years, whatever the way. */
  minDays: 8 * 365 + 2,
  needs: {
    political: { recognition: 80, institutions: 70, unity: 50 },
    steadfast: { resilience: 80, institutions: 75, unity: 60, recognition: 50 },
    military: { unity: 70, force: 70 },
  } as Record<LiberationWay, Partial<Record<Gauge, number>>>,
  militaryAllies: 2,
  /** Israel counts as busy or weak: at war with someone else, or less stable than this. */
  israelWeakStability: 45,
  /** The last steps are the hardest: a lasting gain counts for less once a gauge rests above this. */
  steepAbove: 60,
  steepShare: 0.7,
  /** Share of the way a gauge goes to its resting point in a month. */
  pull: 0.05,
  /** Talks on the final agreement: points of 100 a month while the conditions hold, and lost while they do not. */
  talksPerMonth: 4,
  talksLost: 2,
  /** Area handed over a month, in percent of the land. */
  controlPerMonth: 2.5,
  controlLost: 0.5,
  /** Above this the Israeli government drags its feet: both go at half speed. */
  highPressure: 60,
  closurePull: 0.12,
  /** Points of growth lost for each point of closure above the usual one. */
  usualClosure: 30,
  closureGrowth: 0.06,
  /** Income left while Israel holds back the tax money, without and with the reserve of decision 29. */
  heldIncome: 0.5,
  heldIncomeReserve: 0.75,
  /** The Oslo agreements allow a police of 30,000, not an army: about two divisions. */
  divisionsAllowed: 2,
  forcePerDivision: 4,
  forceFromDivisions: 16,
  /** The reserves Israel calls up for the war of independence, and sends home after it. */
  reserves: { armoured: 2, infantry: 4 },
  /** Percent added to the defence of Israeli land in that war: fortified lines and American supplies. */
  israeliDefense: 200,
  /** Percent added to the defence of Palestinian land in it, for each point of force: streets, tunnels and hills. */
  ownDefensePerForce: 5,
  free: { stability: 12, growth: 1.2, arab: 15, pressure: 10 },
  lostWar: { unity: -15, resilience: -20, recognition: -10, force: -30, pressure: 25 } as Partial<Record<Gauge, number>>,
} as const;
