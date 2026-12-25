/**
 * Renting foreign capacity, production licences and paid technology transfer (P5E2.3). Every one of
 * them depends on relations and sanctions.
 */
import { spendTreasuryOrDebt, creditBlockReason } from './economy';
import { canProduceLocally } from './production';
import { treeValue } from './systems/treeValues';
import type { EquipmentType, Lease, WorldState } from './types';
import { clamp, findWar, hasSanctions, rel } from './util';

export const LEASE_MONTHS = 24;
/** Monthly fee in billions for a rented factory or company. */
export const LEASE_FEE_B = 0.08;
export const LEASE_MIN_RELATIONS = 0;
export const LICENSE_COST_B = 3;
export const LICENSE_MIN_RELATIONS = 25;
export const TRANSFER_COST_B = 5;
export const TRANSFER_MIN_RELATIONS = 40;

/** Leases a nation may hold at once; the investment fund decision adds to it. */
export const BASE_RENT_SLOTS = 3;

export function rentSlots(w: WorldState, c: number): number {
  return BASE_RENT_SLOTS + treeValue(w, c, 'rentSlots');
}

type Result = { ok: true } | { ok: false; reasonAr: string };
const fail = (reasonAr: string): Result => ({ ok: false, reasonAr });

function dealProblem(w: WorldState, buyer: number, seller: number, minRelations: number): string | null {
  if (seller < 0 || seller >= w.n || seller === buyer) return 'شريك غير صالح';
  if (findWar(w, buyer, seller) || hasSanctions(w, seller, buyer) || hasSanctions(w, buyer, seller)) {
    return 'الحرب أو العقوبات تمنع التعاقد';
  }
  return rel(w, buyer, seller) < minRelations ? `العلاقات لا تكفي (المطلوب ${minRelations})` : null;
}

/** Pays from the treasury, borrowing if debt allows. */
function pay(w: WorldState, c: number, costB: number): boolean {
  const debtPct = clamp((costB / Math.max(10, w.gdpBillions[c])) * 100, 0.1, 8);
  if (w.treasury[c] < costB && w.debtToGdp[c] + debtPct > 285) return false;
  if (creditBlockReason(w, c, costB)) return false;
  spendTreasuryOrDebt(w, c, costB, debtPct);
  return true;
}

/** Net factories of a kind a nation has through leases it rents. */
export function leasedFactories(w: WorldState, c: number, type: 'civilianFactory' | 'militaryFactory'): number {
  return w.leases.filter((l) => l.tenant === c && l.asset === type).length;
}

export function leasedCompanyLevels(w: WorldState, c: number): number {
  return w.leases.filter((l) => l.tenant === c && l.asset === 'company').length;
}

export function rentCapacity(w: WorldState, tenant: number, lessor: number, asset: Lease['asset']): Result {
  const problem = dealProblem(w, tenant, lessor, LEASE_MIN_RELATIONS);
  if (problem) return fail(problem);
  if (w.treasury[tenant] < LEASE_FEE_B) return fail('الخزينة لا تغطي الإيجار الشهري');
  const slots = rentSlots(w, tenant);
  if (w.leases.filter((l) => l.tenant === tenant).length >= slots) return fail(`بلغت حد الاستئجار (${slots} عقود)`);
  w.leases.push({ tenant, lessor, asset, monthsLeft: LEASE_MONTHS });
  return { ok: true };
}

export function buyLicense(w: WorldState, c: number, seller: number, item: EquipmentType): Result {
  if (canProduceLocally(w, c, item)) return fail('دولتك تنتج هذا الصنف أصلًا');
  const problem = dealProblem(w, c, seller, LICENSE_MIN_RELATIONS);
  if (problem) return fail(problem);
  if (!canProduceLocally(w, seller, item)) return fail('البائع لا يملك حق إنتاجه');
  if (!pay(w, c, LICENSE_COST_B)) return fail(creditBlockReason(w, c, LICENSE_COST_B) ?? 'الخزينة لا تكفي');
  w.treasury[seller] += LICENSE_COST_B;
  w.licenses.push({ country: c, item });
  return { ok: true };
}

/** Paid technology transfer: halves the time left on an industry upgrade under way. */
export function buyTechTransfer(w: WorldState, c: number, seller: number): Result {
  const problem = dealProblem(w, c, seller, TRANSFER_MIN_RELATIONS);
  if (problem) return fail(problem);
  if (w.industryLevel[seller] <= w.industryLevel[c]) return fail('صناعة الشريك ليست أعلى من صناعتك');
  if (w.industryUpgradeDaysLeft[c] <= 0) return fail('ابدأ ترقية الصناعة أولًا');
  if (!pay(w, c, TRANSFER_COST_B)) return fail(creditBlockReason(w, c, TRANSFER_COST_B) ?? 'الخزينة لا تكفي');
  w.treasury[seller] += TRANSFER_COST_B;
  w.industryUpgradeDaysLeft[c] = Math.ceil(w.industryUpgradeDaysLeft[c] / 2);
  return { ok: true };
}

/** The monthly fee falls due; a lease ends with its term, a war, sanctions or a missed payment. */
export function monthlyLeaseTick(w: WorldState): void {
  w.leases = w.leases.filter((l) => {
    if (l.monthsLeft <= 0 || dealProblem(w, l.tenant, l.lessor, -100) || w.treasury[l.tenant] < LEASE_FEE_B) return false;
    w.treasury[l.tenant] -= LEASE_FEE_B;
    w.treasury[l.lessor] += LEASE_FEE_B;
    return --l.monthsLeft > 0;
  });
}
