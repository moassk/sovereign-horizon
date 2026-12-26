import { PANELS_AR } from '../../i18n/panelsAr';
import type { CountryDetailView, DivisionStats } from '../../sim-core';
import { EQUIPMENT_DEFS } from '../../sim-core/equipment';
import { fmtNum } from './tooltips';

export const NEED_TYPES = ['infantryGear', 'armor', 'artillery', 'supportGear'] as const;

/** «120 دبابات، 300 جندي»: what the nation lacks to train a division, or null when it has everything. */
export function missingForTraining(stats: DivisionStats, detail: CountryDetailView | null): string | null {
  if (!detail) return null;
  const lacks: string[] = [];
  const men = stats.manpowerCost - detail.manpowerPool;
  if (men > 0) lacks.push(`${fmtNum(Math.ceil(men))} ${PANELS_AR.designer.men}`);
  for (const type of NEED_TYPES) {
    const short = stats.equipmentCost[type] - (detail.equipmentStockpile[type] ?? 0);
    if (short > 0) lacks.push(`${fmtNum(Math.ceil(short))} ${EQUIPMENT_DEFS[type].nameAr}`);
  }
  return lacks.length > 0 ? lacks.join('، ') : null;
}

/** How many divisions of this kind the stockpile and the manpower can still fill. */
export function trainableNow(stats: DivisionStats, detail: CountryDetailView | null): number {
  if (!detail) return 0;
  const limits = NEED_TYPES.filter((t) => stats.equipmentCost[t] > 0).map(
    (t) => (detail.equipmentStockpile[t] ?? 0) / stats.equipmentCost[t],
  );
  if (stats.manpowerCost > 0) limits.push(detail.manpowerPool / stats.manpowerCost);
  return limits.length > 0 ? Math.max(0, Math.floor(Math.min(...limits))) : 0;
}
