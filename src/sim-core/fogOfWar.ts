/**
 * Fog of war, for the player and the AI alike. Visibility is derived from the world state (contact
 * on the map, air cover, fleets, radar and satellites), so nothing extra is saved. Figures about
 * others are known as ranges that narrow with intelligence.
 */
import { getSeaTiles, getTile } from '../data/tiles';
import { getBuildingCount } from './construction';
import { divisionTileId, getTileOwner } from './theater';
import { SAT_BIT, type DivisionUnit, type NavalFleet, type SeaZoneId, type WorldState } from './types';
import { isAllied, leaderBonuses } from './util';

/** Radar stations needed before a neighbour's whole army shows up. */
export const RADAR_FOR_GROUND = 4;
/** Half-width of the estimate at intelligence levels 0 to 3. */
export const INTEL_ERROR = [0.45, 0.3, 0.15, 0.05] as const;

export function isFriendly(w: WorldState, viewer: number, other: number): boolean {
  return (
    viewer === other ||
    isAllied(w, viewer, other) ||
    w.puppets.some((p) => p.active && p.overlordIndex === viewer && p.puppetIndex === other)
  );
}

function hasSigint(w: WorldState, c: number): boolean {
  return (w.satellites[c] & SAT_BIT.sigint) !== 0;
}

/** 0 (rumours) to 3 (as good as our own staff's figures). */
export function intelLevel(w: WorldState, viewer: number, target: number): number {
  if (isFriendly(w, viewer, target)) return 3;
  let level = 0;
  if (w.adjacency[viewer].includes(target)) level++;
  if (hasSigint(w, viewer)) level += 2;
  if (leaderBonuses(w, viewer).intelBonus >= 0.05 || getBuildingCount(w, viewer, 'radar') >= RADAR_FOR_GROUND) level++;
  return Math.min(3, level);
}

/** A fixed pseudo-random number in -1..1: the same question gets the same answer for a season. */
function wobble(w: WorldState, viewer: number, target: number): number {
  let h = (w.seed ^ Math.imul(viewer + 1, 374761393) ^ Math.imul(target + 1, 668265263)) >>> 0;
  h = Math.imul(h ^ Math.floor(w.day / 90), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 0x7fffffff - 1;
}

/** What `viewer` believes about a figure of `target`: a best guess inside a range holding the truth. */
export function estimate(
  w: WorldState,
  viewer: number,
  target: number,
  value: number,
): { guess: number; low: number; high: number } {
  const error = isFriendly(w, viewer, target) ? 0 : INTEL_ERROR[intelLevel(w, viewer, target)];
  const guess = value * (1 + error * wobble(w, viewer, target) * 0.8);
  return { guess, low: Math.min(value, guess * (1 - error)), high: Math.max(value, guess * (1 + error)) };
}

/** Land tiles a nation can watch: its own and its divisions', and everything touching them. */
export function watchedTiles(w: WorldState, viewer: number): Set<string> {
  const out = new Set<string>();
  const add = (tileId: string) => {
    out.add(tileId);
    for (const n of getTile(tileId)?.neighbors ?? []) out.add(n);
  };
  for (const d of w.divisions[viewer] ?? []) add(divisionTileId(d));
  for (const [tileId, holder] of Object.entries(w.tileControl)) if (holder === viewer) add(tileId);
  return out;
}

/** The player's own view: the developer mode can lift its fog. Orders and the AI never read these. */
export const playerEstimate = (w: WorldState, target: number, value: number) =>
  w.devReveal ? { guess: value, low: value, high: value } : estimate(w, w.player, target, value);

export const playerIntelLevel = (w: WorldState, target: number): number =>
  w.devReveal ? 3 : intelLevel(w, w.player, target);

export const playerViewer = (w: WorldState): Pick<ReturnType<typeof createViewer>, 'seesDivision' | 'seesFleet'> =>
  w.devReveal ? { seesDivision: () => true, seesFleet: () => true } : createViewer(w, w.player);

/** A test of visibility for many units at once: build it once per viewer. */
export function createViewer(w: WorldState, viewer: number) {
  const sigint = hasSigint(w, viewer);
  const radar = getBuildingCount(w, viewer, 'radar');
  let watched: Set<string> | undefined;
  const flown = new Set(w.airAssignments.filter((a) => a.countryIndex === viewer).map((a) => a.targetZoneId));
  const seas = new Set<SeaZoneId>();
  for (const f of w.fleets) {
    if (f.countryIndex !== viewer) continue;
    for (const tile of getSeaTiles()) {
      if (tile.zoneId !== f.seaZoneId) continue;
      seas.add(tile.zoneId);
      for (const n of tile.neighbors) seas.add(n.split('.')[0] as SeaZoneId);
    }
  }

  return {
    seesDivision(d: DivisionUnit): boolean {
      if (sigint || isFriendly(w, viewer, d.countryIndex) || flown.has(d.zoneId)) return true;
      if (radar >= RADAR_FOR_GROUND && w.adjacency[viewer].includes(d.countryIndex)) return true;
      const tile = divisionTileId(d);
      watched ??= watchedTiles(w, viewer);
      // Own ground is always watched, border tiles through their neighbours.
      return (
        watched.has(tile) ||
        getTileOwner(w, tile) === viewer ||
        (getTile(tile)?.neighbors.some((n) => getTileOwner(w, n) === viewer) ?? false)
      );
    },
    seesFleet(f: NavalFleet): boolean {
      return sigint || isFriendly(w, viewer, f.countryIndex) || seas.has(f.seaZoneId) || flown.has(f.seaZoneId);
    },
  };
}
