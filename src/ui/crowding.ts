import { getStrategicZoneById, type CountryDetailView, type DivisionUnit } from '../sim-core';

export interface ZoneCrowd {
  zoneId: string;
  nameAr: string;
  divisions: number;
  capacity: number;
  crowded: boolean;
}

/** How full the zones are: those of the given divisions, or every zone where the player has some. */
export function zoneCrowds(detail: CountryDetailView | null, divisions?: readonly DivisionUnit[]): ZoneCrowd[] {
  const all = detail?.zoneCrowding ?? {};
  const ids = divisions ? [...new Set(divisions.map((d) => d.zoneId))] : Object.keys(all);
  return ids.flatMap((zoneId) => {
    const c = all[zoneId];
    if (!c) return [];
    const nameAr = getStrategicZoneById(zoneId)?.nameAr.split('(')[0].trim() ?? zoneId;
    return [{ zoneId, nameAr, ...c, crowded: c.divisions > c.capacity }];
  });
}
