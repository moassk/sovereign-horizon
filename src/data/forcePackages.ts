import type { ForcePackageDef, ForcePackageId } from './types';

/**
 * The 6 fixed Force Packages (L1 Modern War = Ammo Economy, not granular division designers).
 * Order matches UI display: مشاة آلية، مدرعات ثقيلة، دفاع جوي، سلاح جو ومسيّرات، قوات خاصة، بحرية.
 */
export const FORCE_PACKAGES: readonly ForcePackageDef[] = [
  {
    id: 'mech',
    nameAr: 'مشاة آلية',
    shortAr: 'مشاة',
    groundAttack: 1.05,
    groundDefense: 1.55,
    interceptBonus: 0,
    projection: 0.2,
    recruitCostB: 0.65,
    upkeep: 0.22,
    doctrineMix: { c: 0.32, m: 0.16, b: 0.25, a: 0.34 },
  },
  {
    id: 'armor',
    nameAr: 'مدرعات ثقيلة',
    shortAr: 'مدرعات',
    groundAttack: 1.65,
    groundDefense: 1.1,
    interceptBonus: 0,
    projection: 0.2,
    recruitCostB: 1.05,
    upkeep: 0.35,
    doctrineMix: { c: 0.28, m: 0.1, b: 0.2, a: 0.08 },
  },
  {
    id: 'ad',
    nameAr: 'دفاع جوي',
    shortAr: 'دفاع جوي',
    groundAttack: 0.12,
    groundDefense: 0.7,
    interceptBonus: 1.0,
    projection: 0.1,
    recruitCostB: 1.15,
    upkeep: 0.38,
    doctrineMix: { c: 0.14, m: 0.12, b: 0.14, a: 0.08 },
  },
  {
    id: 'air',
    nameAr: 'سلاح جو ومسيّرات',
    shortAr: 'سلاح جو',
    groundAttack: 1.85,
    groundDefense: 0.85,
    interceptBonus: 0.18,
    projection: 1.05,
    recruitCostB: 1.6,
    upkeep: 0.58,
    doctrineMix: { c: 0.15, m: 0.25, b: 0.2, a: 0.08 },
  },
  {
    id: 'sof',
    nameAr: 'قوات خاصة',
    shortAr: 'قوات خاصة',
    groundAttack: 1.25,
    groundDefense: 0.95,
    interceptBonus: 0,
    projection: 0.6,
    recruitCostB: 0.55,
    upkeep: 0.18,
    doctrineMix: { c: 0.06, m: 0.08, b: 0.09, a: 0.37 },
  },
  {
    id: 'naval',
    nameAr: 'بحرية',
    shortAr: 'بحرية',
    groundAttack: 0.65,
    groundDefense: 0.55,
    interceptBonus: 0.12,
    projection: 1.6,
    recruitCostB: 1.85,
    upkeep: 0.68,
    doctrineMix: { c: 0.05, m: 0.29, b: 0.12, a: 0.05 },
  },
];

export const FORCE_PACKAGE_COUNT = FORCE_PACKAGES.length;

export const FP_INDEX: Record<ForcePackageId, number> = Object.fromEntries(
  FORCE_PACKAGES.map((p, i) => [p.id, i]),
) as Record<ForcePackageId, number>;
