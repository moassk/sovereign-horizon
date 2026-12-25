/**
 * The repeatable government decisions. The .json files in this folder are the only copy: edit them
 * by hand and the game follows (docs/GOV_DECISIONS_GUIDE.md).
 */
import type { GovDecisionCategory } from '../../sim-core/types';
import type { TreeEffects } from '../trees';

export interface GovDecision {
  id: string;
  nameAr: string;
  category: GovDecisionCategory;
  /** Political power. */
  cost: number;
  days: number;
  /** Counted from the day it is taken. */
  cooldownDays: number;
  /** Only these nations have it. */
  nations?: string[];
  /** Offered only while it would help. */
  needs?: Partial<Record<GovNeed, number>>;
  /** Applied on the last day. A negative treasuryPctGdp is paid on the first. */
  once?: TreeEffects;
  /** Lasts for `days` after the decision is done. */
  lasting?: { days: number; effects: TreeEffects };
}

export type GovNeed = 'corruptionAbove' | 'warWearinessAbove' | 'inflationAbove' | 'debtAbove' | 'stabilityAbove';

function loadFiles(): unknown[] {
  try {
    return Object.values(import.meta.glob('./*.json', { eager: true, import: 'default' }));
  } catch {
    // Node scripts run through tsx have no bundler, so they read the folder themselves.
    const fs = process.getBuiltinModule('node:fs');
    const dir = new URL('.', import.meta.url);
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')) as unknown);
  }
}

const ORDER = ['internal', 'economy', 'army', 'diplomacy', 'gcc'];

export const GOV_DECISIONS: readonly GovDecision[] = Object.freeze(
  (loadFiles() as GovDecision[][]).flat().sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category)),
);
