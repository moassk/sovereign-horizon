/**
 * The research table. The .json files in this folder are the only copy: edit them by hand and the
 * game follows (docs/RESEARCH_GUIDE.md). Each item needs the one before it in its line.
 */
import type { EquipmentType, ResearchCategory } from '../../sim-core/types';

export const RESEARCH_EFFECT_KEYS = [
  'antiTank', 'firstStrike', 'artilleryAttack', 'entrenchBreak', 'antiAir', 'antiHeli', 'antiDrone',
  'oldTanks', 'tankAttack', 'tankDefense', 'tankProtection', 'secondTank',
  'airCombat', 'stealth', 'groundStrike', 'strikeLosses', 'multiroleShare', 'antiShipMissiles', 'airlift', 'airRange', 'airdropArmor',
  'heliLift', 'heliSafety', 'heliArtillery', 'heliSupport', 'heliAntiTank', 'heliSurvival',
  'shipAttack', 'convoyLosses', 'shipAirDefense', 'antiSub', 'landing',
  'factories', 'menSaved', 'stability', 'manpower', 'power', 'gridDamage', 'oilUse',
  // The gauges of Palestine (E14).
  'resilience', 'institutions',
] as const;
export type ResearchEffectKey = (typeof RESEARCH_EFFECT_KEYS)[number];

export interface ResearchItem {
  id: string;
  nameAr: string;
  /** The year its days are counted for. */
  year: number;
  days: number;
  effectAr: string;
  /** What the effect changes when the game has no such system. */
  noteAr?: string;
  effects: Partial<Record<ResearchEffectKey, number>>;
  category: ResearchCategory;
  lineAr: string;
  /** A licence to build it speeds up the line. */
  weapon?: EquipmentType;
  /** The item before it in the line. */
  after?: string;
  /** Only this nation can take it up. */
  nation?: string;
}

interface Line {
  lineAr: string;
  weapon?: EquipmentType;
  nation?: string;
  items: Omit<ResearchItem, 'category' | 'lineAr' | 'weapon' | 'after'>[];
}
interface StartFile {
  allMilitary2000: string[];
  nations: Record<string, string[]>;
}

function loadFiles(): Record<string, unknown> {
  try {
    return import.meta.glob('./*.json', { eager: true, import: 'default' });
  } catch {
    // Node scripts run through tsx have no bundler, so they read the folder themselves.
    const fs = process.getBuiltinModule('node:fs');
    const dir = new URL('.', import.meta.url);
    return Object.fromEntries(
      fs
        .readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => [`./${f}`, JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')) as unknown]),
    );
  }
}

export const RESEARCH_CATEGORIES: readonly ResearchCategory[] = ['artillery', 'tanks', 'air', 'helicopters', 'navy', 'industry'];

const files = loadFiles();

export const RESEARCH_ITEMS: readonly ResearchItem[] = Object.freeze(
  RESEARCH_CATEGORIES.flatMap((category) =>
    (files[`./${category}.json`] as Line[]).flatMap(({ lineAr, weapon, nation, items }) =>
      items.map((item, i) => ({ ...item, category, lineAr, weapon, after: items[i - 1]?.id, ...(nation ? { nation } : {}) })),
    ),
  ),
);

export const RESEARCH_BY_ID: ReadonlyMap<string, ResearchItem> = new Map(RESEARCH_ITEMS.map((i) => [i.id, i]));

const start = files['./start.json'] as StartFile;

/** What a nation already knows on 1 January 2000. */
export function startingResearch(countryId: string): string[] {
  if (start.allMilitary2000.includes(countryId)) {
    return RESEARCH_ITEMS.filter((i) => i.category !== 'industry' && i.year === 2000).map((i) => i.id);
  }
  return [...(start.nations[countryId] ?? [])];
}
