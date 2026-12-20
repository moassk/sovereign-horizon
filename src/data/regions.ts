import { COUNTRIES } from './countries';
import type { CountryId, MapFeatureLink, ProvinceId, RegionDef, RegionId } from './types';

/**
 * Hierarchical regions & provinces mapped to world-atlas feature keys.
 * Expanding from ~168 countries to ~950 provinces later is purely a data change here.
 */
interface TerritoryDef {
  featureKey: string;
  regionId: RegionId;
  nameAr: string;
  disputed?: boolean;
}

const TERRITORIES: TerritoryDef[] = [
  { featureKey: '304', regionId: 'DNK.GRL', nameAr: 'غرينلاند' },
  { featureKey: '238', regionId: 'GBR.FLK', nameAr: 'جزر فوكلاند', disputed: true },
  { featureKey: '260', regionId: 'FRA.ATF', nameAr: 'الأراضي الفرنسية الجنوبية' },
  { featureKey: '540', regionId: 'FRA.NCL', nameAr: 'كاليدونيا الجديدة' },
  { featureKey: '630', regionId: 'USA.PRI', nameAr: 'بورتوريكو' },
  { featureKey: '732', regionId: 'MAR.ESH', nameAr: 'الصحراء الغربية', disputed: true },
  { featureKey: 'name:Somaliland', regionId: 'SOM.SML', nameAr: 'أرض الصومال', disputed: true },
  { featureKey: 'name:N. Cyprus', regionId: 'CYP.NCY', nameAr: 'شمال قبرص', disputed: true },
];

const UNOWNED_FEATURES = ['010' /* Antarctica */];

export function regionCountry(regionId: string): CountryId {
  return regionId.split('.')[0];
}

function buildRegions(): RegionDef[] {
  const regions: RegionDef[] = COUNTRIES.map((c) => ({
    id: c.regionId,
    countryId: c.countryId,
    nameAr: c.nameAr,
    provinces: [{ id: c.provinceId, nameAr: c.nameAr }],
  }));
  for (const t of TERRITORIES) {
    regions.push({
      id: t.regionId,
      countryId: regionCountry(t.regionId),
      nameAr: t.nameAr,
      disputed: t.disputed,
      provinces: [{ id: `${t.regionId}.P1` as ProvinceId, nameAr: t.nameAr }],
    });
  }
  return regions;
}

function buildFeatureLinks(): MapFeatureLink[] {
  const links: MapFeatureLink[] = COUNTRIES.map((c) => ({
    featureKey: c.isoNumeric,
    regionId: c.regionId,
  }));
  for (const t of TERRITORIES) links.push({ featureKey: t.featureKey, regionId: t.regionId });
  for (const k of UNOWNED_FEATURES) links.push({ featureKey: k, regionId: null });
  return links;
}

export const REGIONS: readonly RegionDef[] = buildRegions();
export const MAP_FEATURE_LINKS: readonly MapFeatureLink[] = buildFeatureLinks();
