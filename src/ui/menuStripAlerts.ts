import type { CountryDetailView, NewspaperEvent } from '../sim-core';

export interface MenuStripAlertState {
  noFocus: boolean;
  idleFactories: boolean;
  idleDivisionIds: number[];
  lowSupplyCount: number;
  lowSupply: boolean;
  unreadNewsCount: number;
}

/** Computes the 5 non-pausing alerts displayed beside the menu strip. */
export function menuStripAlerts(
  detail: CountryDetailView | null,
  newsInbox: NewspaperEvent[],
): MenuStripAlertState {
  if (!detail) {
    return {
      noFocus: false,
      idleFactories: false,
      idleDivisionIds: [],
      lowSupplyCount: 0,
      lowSupply: false,
      unreadNewsCount: newsInbox.length,
    };
  }
  const idleDivisionIds = detail.divisions
    .filter((d) => d.generalId === null && !d.targetZoneId)
    .map((d) => d.id);
  const lowSupplyCount = detail.divisions.filter((d) => d.supplyStatus < 60).length;
  const supplyPct = detail.supplyThroughput <= 1.5 ? detail.supplyThroughput * 100 : detail.supplyThroughput;
  return {
    noFocus: !detail.activeFocus,
    idleFactories:
      detail.buildQueue.length === 0 && detail.buildingSlotsUsed < detail.buildingSlotsMax,
    idleDivisionIds,
    lowSupplyCount,
    lowSupply: lowSupplyCount > 0 || supplyPct < 60,
    unreadNewsCount: newsInbox.length,
  };
}
