/** Who may belong to each bloc. The same rule holds for the player and for AI nations. */
import { COUNTRIES } from '../data/countries';
import { GCC_IDS } from './production';
import { STRATEGIC_RESOURCE_COUNT, type BlocId, type WorldState } from './types';

/** The 19 members of NATO on 1 January 2000. */
export const NATO_2000 = [
  'USA', 'CAN', 'GBR', 'FRA', 'DEU', 'ITA', 'ESP', 'PRT', 'NLD', 'BEL', 'LUX', 'DNK', 'NOR', 'ISL', 'GRC', 'TUR', 'POL', 'CZE', 'HUN',
] as const;
/** Gulf states of the cooperation council that are on the map (Bahrain is not yet). */
export const GCC_2000 = ['SAU', 'ARE', 'KWT', 'QAT', 'OMN'] as const;

const NATO_OUTSIDE_EUROPE: readonly string[] = ['USA', 'CAN', 'TUR'];
const NEVER_NATO: readonly string[] = ['RUS', 'BLR'];

/** Nations that really sold more oil abroad than they bought around 2000. */
const OIL_SELLERS: ReadonlySet<string> = new Set([
  'SAU', 'ARE', 'KWT', 'QAT', 'OMN', 'BHR', 'IRQ', 'IRN', 'SYR', 'YEM', 'EGY', 'DZA', 'LBY', 'TUN', 'NGA', 'AGO', 'GAB', 'COG', 'GNQ', 'CMR', 'SDN', 'SSD', 'TCD',
  'RUS', 'KAZ', 'AZE', 'TKM', 'NOR', 'GBR', 'DNK', 'MEX', 'CAN', 'VEN', 'COL', 'ECU', 'ARG', 'TTO', 'IDN', 'MYS', 'BRN', 'VNM', 'PNG',
]);

/** A known seller that also takes more oil out of its own ground today than it burns. */
export function exportsOil(w: WorldState, c: number): boolean {
  const oil = c * STRATEGIC_RESOURCE_COUNT;
  return OIL_SELLERS.has(w.ids[c]) && w.resourceProd[oil] > w.resourceCons[oil];
}

/** Why a nation can never join a bloc, or null when it fits. */
export function blocRuleProblem(w: WorldState, blocId: BlocId, c: number): string | null {
  const id = w.ids[c];
  const { nameAr, geoRegion } = COUNTRIES[c];
  switch (blocId) {
    case 'nato':
      return NATO_OUTSIDE_EUROPE.includes(id) || (geoRegion === 'europe' && !NEVER_NATO.includes(id))
        ? null
        : `الناتو يقبل الدول الأوروبية (عدا روسيا وبيلاروس) وأمريكا وكندا وتركيا فقط، و${nameAr} ليست منها.`;
    case 'gcc_shield':
      return GCC_IDS.has(id) ? null : `مجلس التعاون لدول الخليج العربية فقط، و${nameAr} ليست منها.`;
    case 'opec_plus':
      return exportsOil(w, c) ? null : `أوبك+ لمصدّري النفط فقط، و${nameAr} ليست منهم.`;
    default:
      return null;
  }
}
