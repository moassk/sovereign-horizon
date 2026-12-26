import type { CountryDetailView, EquipmentType } from '../sim-core';

/** Weeks in an average month: the engine produces by the week. */
const WEEKS_PER_MONTH = 365.25 / 12 / 7;

export interface StockLine {
  type: EquipmentType;
  stock: number;
  /** What the nation's divisions lack to be at full strength. */
  need: number;
  perMonth: number;
  /** Bought abroad and still on the way. */
  onTheWay: number;
  /** Need beyond the stock; 0 when the stock covers it. */
  missing: number;
  /** Months until production and deliveries fill the gap; null: never at this pace. */
  monthsToFill: number | null;
}

type Detail = Pick<CountryDetailView, 'divisions' | 'equipmentStockpile' | 'equipmentWeeklyProd' | 'importContracts'>;

/**
 * One line of the stockpile. The need follows the engine's reinforcement: a division takes from the
 * stock the share of its equipment that its lost strength stands for, and mercenaries take nothing.
 */
export function stockLine(detail: Detail, type: EquipmentType): StockLine {
  const need = detail.divisions
    .filter((d) => !d.isMercenary)
    .reduce((sum, d) => {
      const full = (d.stats.equipmentCost as Partial<Record<EquipmentType, number>>)[type] ?? 0;
      return sum + full - Math.round((full * d.strength) / 100);
    }, 0);
  const stock = Math.floor(detail.equipmentStockpile[type] ?? 0);
  const perMonth = (detail.equipmentWeeklyProd[type] ?? 0) * WEEKS_PER_MONTH;
  const onTheWay = (detail.importContracts ?? []).filter((k) => k.item === type).reduce((s, k) => s + k.amount, 0);
  const missing = Math.max(0, Math.round(need) - stock);
  const left = missing - onTheWay;
  return {
    type,
    stock,
    need: Math.round(need),
    perMonth,
    onTheWay,
    missing,
    monthsToFill: missing === 0 || left <= 0 ? 0 : perMonth > 0 ? Math.ceil(left / perMonth) : null,
  };
}
