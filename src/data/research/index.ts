/**
 * The research table. The .json files in this folder are the only copy: edit them by hand and the
 * game follows (docs/RESEARCH_GUIDE.md). Each item needs the one before it in its line.
 */
import type { PlantKind } from '../powerPlants';
import type { BuildingType, EquipmentType, ResearchBranch, ResearchCategory, SupportCompanyType } from '../../sim-core/types';

export const RESEARCH_EFFECT_KEYS = [
  'antiTank', 'firstStrike', 'artilleryAttack', 'entrenchBreak', 'antiAir', 'antiHeli', 'antiDrone',
  'oldTanks', 'tankAttack', 'tankDefense', 'tankProtection', 'secondTank',
  'airCombat', 'stealth', 'groundStrike', 'strikeLosses', 'multiroleShare', 'antiShipMissiles', 'airlift', 'airRange', 'airdropArmor',
  'heliLift', 'heliSafety', 'heliArtillery', 'heliSupport', 'heliAntiTank', 'heliSurvival',
  'shipAttack', 'convoyLosses', 'shipAirDefense', 'antiSub', 'landing',
  'factories', 'menSaved', 'stability', 'manpower', 'power', 'gridDamage', 'oilUse',
  // One step of a generation each: they multiply, they do not add up.
  'smallArms', 'vehicles', 'tankPower', 'artilleryPower', 'supportPower',
  'extraction', 'powerUse', 'buildSpeed',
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
  /** Buildings and support companies that cannot be ordered before it. */
  unlocks?: (BuildingType | SupportCompanyType | PlantKind)[];
  category: ResearchCategory;
  /** The part of the table it belongs to; several can share a category. */
  branch: ResearchBranch;
  /** One step of a line that goes from 1985 to 2025. */
  generation?: number;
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
  branch?: ResearchBranch;
  generations?: boolean;
  weapon?: EquipmentType;
  nation?: string;
  items: Omit<ResearchItem, 'category' | 'branch' | 'generation' | 'lineAr' | 'weapon' | 'after'>[];
}
interface StartFile {
  /** Every nation knows the items up to this year. */
  everyone: number;
  /** The nations of the first class know everything up to 1995. */
  upTo1995: string[];
  /** These know every weapon of the year 2000 too. */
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
    (files[`./${category}.json`] as Line[]).flatMap(({ lineAr, branch, generations, weapon, nation, items }) =>
      items.map((item, i) => ({ ...item, category, branch: branch ?? (category as ResearchBranch), ...(generations ? { generation: i } : {}), lineAr, weapon, after: items[i - 1]?.id, ...(nation ? { nation } : {}) })),
    ),
  ),
);

export const RESEARCH_BY_ID: ReadonlyMap<string, ResearchItem> = new Map(RESEARCH_ITEMS.map((i) => [i.id, i]));

const start = files['./start.json'] as StartFile;

/** The item that opens a building or a support company, when it needs one. */
export const UNLOCKED_BY: ReadonlyMap<string, ResearchItem> = new Map(RESEARCH_ITEMS.flatMap((i) => (i.unlocks ?? []).map((u) => [u, i] as const)));

/** What a nation already knows on 1 January 2000. */
export function startingResearch(countryId: string): string[] {
  const full = start.allMilitary2000.includes(countryId);
  const first = start.upTo1995.includes(countryId);
  const own = new Set(start.nations[countryId]);
  return RESEARCH_ITEMS.filter(
    (i) => i.year <= start.everyone || own.has(i.id) || (first && i.year <= 1995) || (full && i.category !== 'industry' && i.year === 2000),
  ).map((i) => i.id);
}
