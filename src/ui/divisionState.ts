import type { CountryDetailView, DivisionUnit } from '../sim-core';
import { PANELS_AR } from '../i18n/panelsAr';
import { divisionStatusLabelAr } from '../map/frontPlanDraw';

/** Days after a retreat in which a division recovers slowly. */
export const SLOW_RECOVERY_DAYS = 20;

type Live = NonNullable<CountryDetailView['divisionStatus']>[number];

/** The one word that matters most about a division now: a pocket first, then a recent retreat. */
export function divisionState(
  d: Pick<DivisionUnit, 'encircledDays' | 'retreatedDay' | 'targetZoneId'>,
  live: Live | undefined,
  day: number,
): { text: string; tone: string } {
  if ((d.encircledDays ?? 0) > 0) return { text: PANELS_AR.army.encircled(d.encircledDays!), tone: 'text-rose-300' };
  const text = divisionStatusLabelAr(live?.status ?? (d.targetZoneId ? 'moving' : 'ready'), live?.daysToFull);
  const fighting = live?.status === 'fighting' || live?.status === 'retreating';
  if (!fighting && d.retreatedDay !== undefined && day - d.retreatedDay < SLOW_RECOVERY_DAYS) {
    return { text: PANELS_AR.army.retreated, tone: 'text-amber-300' };
  }
  return { text, tone: 'text-sky-200' };
}
