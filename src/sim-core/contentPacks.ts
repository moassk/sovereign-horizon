/**
 * Unified, pure, deterministic registry for all 2000–2026 nation content packs
 * and global historical events. Contains no I/O, no DOM, no Date.now, and no Math.random.
 */
import type {
  Leader,
  MilitaryCommander,
  Minister,
  NationContentPack,
} from '../data/content-packs/types';
import {
  globalEvents2000_2026,
  type GlobalEraId,
  type GlobalEvent,
} from '../data/content-packs/globalEvents2000_2026';
import { uaeContentPack } from '../data/content-packs/nations/are';
import { chinaContentPack } from '../data/content-packs/nations/chn';
import { egyptContentPack } from '../data/content-packs/nations/egy';
import { iranContentPack } from '../data/content-packs/nations/irn';
import { iraqContentPack } from '../data/content-packs/nations/irq';
import { palestineContentPack } from '../data/content-packs/nations/pse';
import { russiaContentPack } from '../data/content-packs/nations/rus';
import { saudiArabiaContentPack } from '../data/content-packs/nations/sau';
import { turkeyContentPack } from '../data/content-packs/nations/tur';
import { usaContentPack } from '../data/content-packs/nations/usa';

export type {
  DecisionNode,
  EventOption,
  GeopoliticalProfile,
  HistoricalEvent,
  Leader,
  MilitaryCommander,
  Minister,
  NationContentPack,
  TankVisualConfig,
  Trait,
  TraitModifiers,
  WeaponGeneration,
} from '../data/content-packs/types';
export type { GlobalEraId, GlobalEvent, GlobalEventOption } from '../data/content-packs/globalEvents2000_2026';

export type ContentPackNationId =
  | 'sau'
  | 'irq'
  | 'egy'
  | 'tur'
  | 'irn'
  | 'are'
  | 'usa'
  | 'rus'
  | 'chn';

export const CONTENT_PACK_NATIONS: readonly NationContentPack[] = Object.freeze([
  saudiArabiaContentPack,
  iraqContentPack,
  egyptContentPack,
  turkeyContentPack,
  iranContentPack,
  uaeContentPack,
  usaContentPack,
  russiaContentPack,
  chinaContentPack,
]);

export const CONTENT_PACK_BY_ID: Readonly<Record<string, NationContentPack>> = Object.freeze(
  Object.fromEntries(CONTENT_PACK_NATIONS.map((pack) => [pack.id, pack])),
);

export const GLOBAL_EVENTS_2000_2026: readonly GlobalEvent[] = Object.freeze(
  globalEvents2000_2026,
);

/** Look up a nation's content pack by its canonical lowercase id (e.g. 'sau'). */
export function getNationContentPack(nationId: string): NationContentPack | undefined {
  const id = nationId.toLowerCase();
  // Not one of the nine full packs: it holds only the leaders.
  return id === palestineContentPack.id ? palestineContentPack : CONTENT_PACK_BY_ID[id];
}

/** Return the active leader for a nation in a given calendar year (deterministic). */
export function getContentPackLeaderForYear(nationId: string, year: number): Leader | undefined {
  const pack = getNationContentPack(nationId);
  if (!pack) return undefined;
  return pack.leaders.find(
    (leader) => year >= leader.startYear && (leader.endYear === null || year <= leader.endYear),
  );
}

/** Return all active ministers for a nation in a given calendar year (deterministic). */
export function getContentPackMinistersForYear(
  nationId: string,
  year: number,
): readonly Minister[] {
  const pack = getNationContentPack(nationId);
  if (!pack) return [];
  return pack.ministers.filter(
    (minister) =>
      year >= minister.startYear && (minister.endYear === null || year <= minister.endYear),
  );
}

/** Return all military commanders defined in a nation's content pack. */
export function getContentPackCommanders(nationId: string): readonly MilitaryCommander[] {
  return getNationContentPack(nationId)?.commanders ?? [];
}

/** Return global historical events matching a specific era. */
export function getGlobalEventsForEra(era: GlobalEraId): readonly GlobalEvent[] {
  return GLOBAL_EVENTS_2000_2026.filter((event) => event.era === era);
}

/** Return a sorted, deduplicated list of all portraitIds declared across all 9 nation packs. */
export function getAllContentPackPortraitIds(): readonly string[] {
  const ids = new Set<string>();
  for (const pack of CONTENT_PACK_NATIONS) {
    for (const leader of pack.leaders) ids.add(leader.portraitId);
    for (const minister of pack.ministers) ids.add(minister.portraitId);
    for (const commander of pack.commanders) ids.add(commander.portraitId);
  }
  return Array.from(ids).sort();
}
