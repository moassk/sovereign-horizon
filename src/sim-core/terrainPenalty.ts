/**
 * The terrain rule of docs/ROADMAP_RULES.md. Nothing is ever blocked: mountains, deserts and river
 * crossings only weaken the attacker, and capabilities take points back off the penalty.
 */
export type TerrainObstacle = 'mountain' | 'desert' | 'river';

export type TerrainCapability =
  | 'mountaineers'
  | 'marines'
  | 'paratroopers'
  | 'engineer'
  | 'airSuperiority'
  | 'attackHelicopters'
  | 'desertTraining'
  | 'mountainTraining'
  | 'riverTraining'
  | 'desertKit'
  | 'mountainKit'
  | 'amphibiousKit'
  | 'bridge'
  | 'militaryRoad';

/** Penalty in percent: [infantry, heavy equipment]. */
const BASE: Record<TerrainObstacle, readonly [number, number]> = {
  mountain: [30, 50],
  river: [30, 50],
  desert: [20, 30],
};
const FLOOR: readonly [number, number] = [0, 10];

/** What each obstacle accepts. Entries of one group count once (marines and paratroopers are one). */
const REDUCTIONS: Record<TerrainObstacle, readonly { group: string; points: number; any: TerrainCapability[] }[]> = {
  mountain: [
    { group: 'specialized', points: 15, any: ['mountaineers', 'mountainTraining'] },
    { group: 'equipment', points: 20, any: ['mountainKit'] },
    { group: 'works', points: 20, any: ['militaryRoad'] },
    { group: 'engineer', points: 10, any: ['engineer'] },
    { group: 'air', points: 10, any: ['airSuperiority', 'attackHelicopters'] },
  ],
  river: [
    { group: 'specialized', points: 15, any: ['marines', 'paratroopers', 'riverTraining'] },
    { group: 'equipment', points: 20, any: ['amphibiousKit'] },
    { group: 'works', points: 20, any: ['bridge'] },
    { group: 'engineer', points: 10, any: ['engineer'] },
  ],
  desert: [
    { group: 'specialized', points: 15, any: ['desertTraining'] },
    { group: 'equipment', points: 20, any: ['desertKit'] },
    { group: 'engineer', points: 10, any: ['engineer'] },
  ],
};

export const TERRAIN_CAPABILITY_AR: Record<TerrainCapability, string> = {
  mountaineers: 'كتيبة جبلية',
  marines: 'مشاة بحرية',
  paratroopers: 'مظليون',
  engineer: 'سرية هندسة',
  airSuperiority: 'تفوق جوي',
  attackHelicopters: 'مروحيات هجومية',
  desertTraining: 'تدريب صحراوي',
  mountainTraining: 'تدريب جبلي',
  riverTraining: 'تدريب عبور الأنهار',
  desertKit: 'معدات صحراوية',
  mountainKit: 'معدات جبلية',
  amphibiousKit: 'معدات برمائية',
  bridge: 'جسر',
  militaryRoad: 'طريق عسكري',
};

export const TERRAIN_OBSTACLE_AR: Record<TerrainObstacle, string> = {
  mountain: 'الجبال',
  river: 'عبور النهر',
  desert: 'الصحراء',
};

export interface TerrainPenalty {
  obstacle: TerrainObstacle;
  /** Percent taken off the attack. */
  penaltyPct: number;
  /** Capabilities that would still lower it, with the points each is worth. */
  wouldLower: { capability: TerrainCapability; labelAr: string; points: number }[];
}

/** `heavyShare` is the share of heavy battalions: a mixed division takes the average. */
export function terrainPenalty(
  obstacle: TerrainObstacle,
  heavyShare: number,
  capabilities: readonly TerrainCapability[],
): TerrainPenalty {
  const have = new Set(capabilities);
  const off = REDUCTIONS[obstacle].reduce((sum, r) => sum + (r.any.some((c) => have.has(c)) ? r.points : 0), 0);
  const [infantry, heavy] = BASE[obstacle].map((base, i) => Math.max(FLOOR[i], base - off));
  const heavier = Math.min(1, Math.max(0, heavyShare));
  return {
    obstacle,
    penaltyPct: Math.round((infantry * (1 - heavier) + heavy * heavier) * 10) / 10,
    wouldLower: REDUCTIONS[obstacle]
      .filter((r) => !r.any.some((c) => have.has(c)))
      .map((r) => ({ capability: r.any[0], labelAr: TERRAIN_CAPABILITY_AR[r.any[0]], points: r.points })),
  };
}
