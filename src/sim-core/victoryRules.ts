/** Every number of the three victory paths (E10), in one place for balance. */
export const VICTORY = {
  /** No victory before this day; a hold may start earlier. */
  minDay: 5 * 365,
  /** The economic target: the 2000 share times this, or plus these points when that is less. */
  shareMultiple: 1.5,
  /**
   * For a nation that met any path in 2000. An idle China grows to 2.1 times its share in 20 years
   * by itself, so its leap has to go beyond that.
   */
  shareMultipleStrong: 2.5,
  sharePointsMore: 0.06,
  maxDebtPct: 60,
  minStability: 70,
  allianceSize: 5,
  /** Members on top of the alliance of 2000. */
  allianceMembersMore: 3,
  /** Naval supremacy over a sea zone that counts as holding it. */
  chokepointSupremacy: 0.6,
  armyRank: 3,
  /**
   * For a nation that met any path in 2000. An idle USA wins its second passage within a year by
   * itself, so its army has to grow beyond that too.
   */
  armyShareMultiple: 1.3,
  seaZonesMore: 1,
  holdDays: 365,
  /** For a nation that met any path in 2000. */
  holdDaysStrong: 730,
} as const;
