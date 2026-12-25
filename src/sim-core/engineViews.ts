/**
 * Read-only views the UI draws from (docs/ENGINE_API.md): zone progress, annexed land, division
 * status and loan quotes. Nothing here changes the world.
 */
import { getTile, getZoneTiles } from '../data/tiles';
import { ORG_RECOVERY_PER_DAY, REINFORCE_STRENGTH_PER_DAY } from './divisions';
import { getEquipmentCount } from './equipment';
import { INTERNAL_COLLAPSE_DAYS } from './victory';
import { divisionTileId, getZoneOwner } from './theater';
import type {
  AnnexedZone,
  DivisionStatusView,
  DivisionUnit,
  LoanQuoteView,
  StabilityWarningView,
  SubjectStateView,
  WorldState,
  ZoneProgressView,
} from './types';

/** The reason given for a command whose system is not built yet. */
export const COMING_SOON_AR = 'قريبًا';

/** Every foreign holding inside a zone, in zone and country order. */
export function buildZoneProgress(w: WorldState): ZoneProgressView[] {
  const held = new Map<string, ZoneProgressView>();
  for (const [tileId, countryIndex] of Object.entries(w.tileControl)) {
    const zoneId = getTile(tileId)?.zoneId;
    if (!zoneId || countryIndex === getZoneOwner(w, zoneId)) continue;
    const key = `${zoneId}:${countryIndex}`;
    const view = held.get(key) ?? {
      zoneId,
      countryIndex,
      heldTiles: 0,
      totalTiles: getZoneTiles(zoneId).length,
      cityHeld: false,
    };
    view.heldTiles++;
    if (tileId === zoneId) view.cityHeld = true;
    held.set(key, view);
  }
  return [...held.values()].sort((a, b) =>
    a.zoneId === b.zoneId ? a.countryIndex - b.countryIndex : a.zoneId < b.zoneId ? -1 : 1,
  );
}

/** Annexed zones still in the hands of their new owner; one that is occupied since is not listed. */
export function buildAnnexedZones(w: WorldState): Record<string, AnnexedZone> {
  return Object.fromEntries(
    Object.entries(w.annexedZones)
      .filter(([zoneId, a]) => getZoneOwner(w, zoneId) === a.owner)
      .map(([zoneId, a]) => [zoneId, { ...a }]),
  );
}

const GEAR = ['infantryGear', 'armor', 'artillery', 'supportGear'] as const;

/** Days until the division is whole again, or null when its nation has not the men or gear for it. */
function daysToFull(w: WorldState, div: DivisionUnit): number | null {
  const c = div.countryIndex;
  const missing = (100 - div.strength) / 100;
  if (missing > 0) {
    if (div.isMercenary || w.manpowerPool[c] < Math.round(div.stats.manpowerCost * missing)) return null;
    if (GEAR.some((g) => getEquipmentCount(w, c, g) < Math.round(div.stats.equipmentCost[g] * missing))) return null;
  }
  const shock = div.noRecoveryUntilDay === undefined ? 0 : Math.max(0, div.noRecoveryUntilDay - w.day + 1);
  const orgGap = Math.max(0, div.stats.organization - div.organization);
  const orgDays = orgGap > 0 ? shock + Math.ceil(orgGap / ORG_RECOVERY_PER_DAY) : 0;
  return Math.max(orgDays, Math.ceil((missing * 100) / REINFORCE_STRENGTH_PER_DAY));
}

export function buildDivisionStatus(w: WorldState, c: number): DivisionStatusView[] {
  return (w.divisions[c] ?? []).map((div) => {
    const tileId = divisionTileId(div);
    const fighting = w.activeBattles.some(
      (b) =>
        (b.attackerIndex === c && b.attackerDivisionIds.includes(div.id)) ||
        (b.defenderIndex === c && (b.tileId ?? b.zoneId) === tileId),
    );
    const days = daysToFull(w, div);
    const status = fighting
      ? 'fighting'
      : div.noRecoveryUntilDay !== undefined && w.day <= div.noRecoveryUntilDay
        ? 'retreating'
        : div.targetZoneId
          ? 'moving'
          : days === 0
            ? 'ready'
            : 'recovering';
    return { divisionId: div.id, status, daysToFull: days };
  });
}

/** Loan sizes offered, as a share of yearly GDP. */
const LOAN_GDP_SHARES = [0.02, 0.05, 0.1] as const;

/** What each loan would cost today. The commands themselves arrive with the loan system. */
export function buildLoanQuotes(w: WorldState, c: number): LoanQuoteView[] {
  const gdp = Math.max(0.1, w.gdpBillions[c]);
  return LOAN_GDP_SHARES.map((share) => ({
    amountB: Math.round(gdp * share * 10) / 10,
    interestPct: Math.round((3 + w.debtToGdp[c] * 0.04) * 10) / 10,
    newDebtPct: Math.round((w.debtToGdp[c] + share * 100) * 10) / 10,
    available: false,
    reasonAr: COMING_SOON_AR,
  }));
}

export const STABILITY_WARNING_AT = 20;

export function buildStabilityWarning(w: WorldState, c: number): StabilityWarningView {
  const daysUnder10 = w.lowStabilityDays[c];
  return {
    active: w.stability[c] <= STABILITY_WARNING_AT,
    daysUnder10,
    daysLeft: w.stability[c] < 10 ? Math.max(0, INTERNAL_COLLAPSE_DAYS - daysUnder10) : null,
  };
}

/** Today a subject is only an ally by treaty: the terms and the ways out arrive with E2B. */
export function buildSubjectStates(w: WorldState): SubjectStateView[] {
  return w.puppets
    .filter((p) => p.active)
    .map((p) => ({
      subjectIndex: p.puppetIndex,
      overlordIndex: p.overlordIndex,
      startedDay: p.startedDay,
      autonomy: 20,
      terms: { incomeSharePct: 0, maxMilSpendPct: 100, textAr: [] },
      factors: [],
      freedomPaths: (['peaceful', 'war', 'overlordFall'] as const).map((id) => ({
        id,
        available: false,
        reasonAr: COMING_SOON_AR,
      })),
    }));
}
