/**
 * Paying for resources with capacity (the fourth source): a factory or a company works for the
 * supplier until the contract ends, and the resource arrives each month without cash.
 */
import type { Pledge, StrategicResourceId, WorldState } from './types';
import { findWar, hasSanctions, rel } from './util';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, COMPANY_SECTOR_COUNT, COMPANY_SECTOR_INDEX } from './types';

export const PLEDGE_MONTHS = 12;
/** Units a month bought by one pledged factory or company level. */
export const PLEDGE_AMOUNT = 10;
export type PledgeAsset = Pledge['asset'];

const COMPANY_PLEDGE_SECTOR = 'constructionLogistics';

/** Net factories a nation gains (or loses) through running pledges. */
export function pledgedFactories(w: WorldState, c: number, type: 'civilianFactory' | 'militaryFactory'): number {
  let net = 0;
  for (const p of w.pledges) {
    if (p.asset !== type) continue;
    if (p.owner === c) net--;
    if (p.partner === c) net++;
  }
  return net;
}

export function pledgedCompanyLevels(w: WorldState, c: number, sector: string): number {
  if (sector !== COMPANY_PLEDGE_SECTOR) return 0;
  let net = 0;
  for (const p of w.pledges) {
    if (p.asset !== 'company') continue;
    if (p.owner === c) net--;
    if (p.partner === c) net++;
  }
  return net;
}

export function createPledge(
  w: WorldState,
  owner: number,
  partner: number,
  resource: StrategicResourceId,
  asset: PledgeAsset,
): { ok: true } | { ok: false; reasonAr: string } {
  const fail = (reasonAr: string) => ({ ok: false as const, reasonAr });
  if (partner < 0 || partner >= w.n || partner === owner) return fail('شريك غير صالح');
  if (findWar(w, owner, partner) || hasSanctions(w, partner, owner) || hasSanctions(w, owner, partner)) {
    return fail('الحرب أو العقوبات تمنع العقد');
  }
  if (rel(w, owner, partner) < 0) return fail('العلاقات لا تسمح بعقد كهذا');
  if (asset === 'company') {
    const level = w.companies[owner * COMPANY_SECTOR_COUNT + COMPANY_SECTOR_INDEX[COMPANY_PLEDGE_SECTOR]];
    if (level + pledgedCompanyLevels(w, owner, COMPANY_PLEDGE_SECTOR) < 2) return fail('لا توجد شركة يمكن رهنها');
  } else {
    const own = w.buildings[owner * BUILDING_TYPE_COUNT + BUILDING_INDEX[asset]];
    if (own + pledgedFactories(w, owner, asset) < 1) return fail('لا يوجد مصنع متاح للرهن');
  }
  w.pledges.push({ owner, partner, resource, asset, amount: PLEDGE_AMOUNT, monthsLeft: PLEDGE_MONTHS });
  return { ok: true };
}

/** Contracts run out month by month; war ends them at once. */
export function monthlyPledgeTick(w: WorldState): void {
  for (const p of w.pledges) p.monthsLeft--;
  w.pledges = w.pledges.filter((p) => p.monthsLeft > 0 && !findWar(w, p.owner, p.partner));
}
