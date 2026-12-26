import { getNationContentPack, resolveMinistersForYear, type ActiveMinisterSummary } from '../sim-core';
import { getCountryProfile } from '../data';

type ShownMinister = Pick<ActiveMinisterSummary, 'id' | 'nameAr' | 'roleAr' | 'portraitId'>;

/**
 * The ministers to show for a year. The engine falls back to its first ministers when nobody was in
 * office yet, which showed Colin Powell in 2000: those who start later are replaced by the ministers
 * of the nation's year-2000 profile.
 */
export function ministersInOffice(countryId: string, year: number, fromEngine: readonly ShownMinister[]): ShownMinister[] {
  const pack = getNationContentPack(countryId);
  const starts = new Map([...(pack?.ministers ?? []), ...resolveMinistersForYear(countryId, year)].map((m) => [m.id, m.startYear]));
  const serving = fromEngine.filter((m) => (starts.get(m.id) ?? year) <= year);
  if (serving.length > 0 || fromEngine.length === 0) return serving.slice(0, 2);
  return getCountryProfile(countryId)
    .politicalLeaders.slice(1, 3)
    .map((l) => ({ id: l.id, nameAr: l.nameAr, roleAr: l.roleAr, portraitId: l.portraitId ?? l.id }));
}
