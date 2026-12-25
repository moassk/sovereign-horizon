/**
 * Arms import contracts: paid now at a premium, taken from a major power's stock and delivered
 * later. Sanctioned buyers are refused and suppliers must be on terms with them.
 */
import { treeImportPriceMul } from './systems/treeValues';
import { decisionModifiers } from './decisionModifiers';
import { spendTreasuryOrDebt, creditBlockReason } from './economy';
import { isCoastalCountry } from './construction';
import { addEquipment, EQUIPMENT_DEFS, getEquipmentCount, getPurchaseCostB } from './equipment';
import { forbiddenWeapon } from './palestineState';
import { NAVAL_ITEMS } from './production';
import type { EquipmentType, WorldState } from './types';
import { hasActiveUnscMeasure, isUnderAnySanctions } from './unsc';
import { clamp, findWar, hasSanctions, rel } from './util';

export const SUPPLIER_IDS = ['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'DEU'] as const;
export const IMPORT_PREMIUM = 1.3;
export const MIN_SUPPLIER_RELATIONS = -10;

export function deliveryDays(item: EquipmentType): number {
  if (NAVAL_ITEMS.has(item)) return 180;
  return item === 'fighters' || item === 'casBombers' || item === 'transportPlanes' ? 120 : 60;
}

export interface ImportQuote {
  ok: boolean;
  reasonAr?: string;
  supplier: number;
  amount: number;
  costB: number;
  days: number;
}

export function getImportQuote(w: WorldState, c: number, item: EquipmentType, amount: number): ImportQuote {
  const def = EQUIPMENT_DEFS[item];
  const clean = def ? Math.round(clamp(amount, 1, def.maxOrderBatch)) : 0;
  const quote: ImportQuote = { ok: false, supplier: -1, amount: clean, costB: 0, days: 0 };
  if (!def || c < 0 || c >= w.n) return { ...quote, reasonAr: 'طلب غير صالح' };
  if (def.isNaval && !isCoastalCountry(w.ids[c])) return { ...quote, reasonAr: 'دولة غير ساحلية' };
  if (forbiddenWeapon(w, c, item)) return { ...quote, reasonAr: 'الاحتلال يسيطر على المعابر، ولا يمر هذا السلاح' };
  const priceMul = decisionModifiers(w.ids[c], w.completedFocuses[c]).procurementMul * IMPORT_PREMIUM;
  quote.costB = getPurchaseCostB(item, clean, priceMul);
  quote.days = deliveryDays(item);
  if (isUnderAnySanctions(w, c) || hasActiveUnscMeasure(w, c, 'ARMS_EMBARGO_SANCTIONS')) {
    return { ...quote, reasonAr: 'العقوبات تمنع بيع السلاح لدولتك' };
  }
  // The friendliest major power that will sell and has the stock.
  let best = -Infinity;
  for (const id of SUPPLIER_IDS) {
    const s = w.ids.indexOf(id);
    if (s < 0 || s === c || findWar(w, c, s) || hasSanctions(w, s, c) || hasSanctions(w, c, s)) continue;
    const relations = rel(w, c, s);
    if (relations < MIN_SUPPLIER_RELATIONS || relations <= best || getEquipmentCount(w, s, item) < clean) continue;
    best = relations;
    quote.supplier = s;
  }
  if (quote.supplier < 0) return { ...quote, reasonAr: 'لا توجد دولة كبرى تقبل البيع أو لديها المخزون' };
  quote.costB = Math.round(quote.costB * treeImportPriceMul(w, c, w.ids[quote.supplier], item) * 100) / 100;
  const blocked = creditBlockReason(w, c, quote.costB);
  if (blocked) return { ...quote, reasonAr: blocked };
  return { ...quote, ok: true };
}

/** Signs a contract: the supplier sets the goods aside and is paid; they arrive in `days`. */
export function orderImport(w: WorldState, c: number, item: EquipmentType, amount: number): boolean {
  const quote = getImportQuote(w, c, item, amount);
  if (!quote.ok || quote.costB <= 0) return false;
  const debtPct = clamp((quote.costB / Math.max(10, w.gdpBillions[c])) * 100, 0.1, 8);
  if (w.treasury[c] < quote.costB && w.debtToGdp[c] + debtPct > 285) return false;
  spendTreasuryOrDebt(w, c, quote.costB, debtPct);
  w.treasury[quote.supplier] = Math.round((w.treasury[quote.supplier] + quote.costB) * 100) / 100;
  addEquipment(w, quote.supplier, item, -quote.amount);
  w.importContracts.push({ buyer: c, supplier: quote.supplier, item, amount: quote.amount, daysLeft: quote.days });
  return true;
}

/** Deliveries stop while buyer and supplier are at war or an embargo stands. */
export function dailyImportTick(w: WorldState): void {
  for (const k of w.importContracts) {
    if (findWar(w, k.buyer, k.supplier) || hasActiveUnscMeasure(w, k.buyer, 'ARMS_EMBARGO_SANCTIONS')) continue;
    if (--k.daysLeft <= 0) addEquipment(w, k.buyer, k.item, k.amount);
  }
  w.importContracts = w.importContracts.filter((k) => k.daysLeft > 0);
}
