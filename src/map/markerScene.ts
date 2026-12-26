/** Turns the game state and the current camera into placed map markers (see markerLayout). */
import { getSeaTile } from '../data/tiles';
import type { UnitLens } from '../i18n/ar';
import { SEA_ZONE_DEFS, type ActiveBattle, type ConvoyRoute, type DivisionUnit, type NavalFleet, type SeaZoneId, type StrategicZoneDef } from '../sim-core';
import { convoyTileId, fleetTileId } from '../sim-core/naval';
import { clusterByDistance, zoomBand } from './MapLabelsCanvas';
import { layoutMarkers, type Box, type Marker, type PlacedMarker } from './markerLayout';

export interface DivisionStack {
  zone: StrategicZoneDef;
  ownerIndex: number;
  divs: DivisionUnit[];
}

export interface AirGroup {
  zoneId: string;
  coords: { lng: number; lat: number; nameAr: string };
  fighters: number;
  cas: number;
  playerHas: boolean;
}

export interface MoveTarget {
  zone: StrategicZoneDef;
  isSea: boolean;
  seaZoneId?: SeaZoneId;
}

export type MarkerData =
  | { kind: 'battle'; battle: ActiveBattle }
  | { kind: 'counter'; stack: DivisionStack; zones: StrategicZoneDef[]; width: number }
  | { kind: 'name'; nameAr: string }
  | { kind: 'target'; target: MoveTarget }
  | { kind: 'eta'; id: string; text: string }
  | { kind: 'air'; entry: AirGroup }
  | { kind: 'fleet'; fleet: NavalFleet; mergedCount: number; compact: boolean }
  | { kind: 'convoy'; route: ConvoyRoute; totalCount: number };

export type SceneMarker = PlacedMarker<MarkerData>;

export interface SceneInput {
  playerCountry: number;
  battles: readonly ActiveBattle[];
  stacks: readonly DivisionStack[];
  selectedDivisionIds: readonly number[];
  playerName: { lon: number; lat: number; nameAr: string } | null;
  targets: readonly MoveTarget[];
  etas: ReadonlyArray<{ id: string; lng: number; lat: number; text: string }>;
  air: readonly AirGroup[];
  fleets: readonly NavalFleet[];
  convoys: readonly ConvoyRoute[];
  day: number;
  navyLens: boolean;
  /** Optional strict U3 unit lens: F1=army, F2=navy, F3=air, F4=supply. */
  unitLens?: UnitLens;
}

/** Fleet badges stay hidden below this zoom, unless the navy lens is on. */
export const FLEET_BADGE_MIN_ZOOM = 3;
export const FLEET_BADGE_WIDTH = 110;
export const FLEET_COMPACT_WIDTH = 54;

/** Counters share one width per content, so the layout knows their size without measuring the page. */
export function counterWidth(divisions: number, lowSupply: boolean): number {
  return 74 + (String(divisions).length - 1) * 7 + (lowSupply ? 12 : 0);
}

const centred = (x: number, y: number, w: number, h: number): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];

/** Merges fleets belonging to the same country inside the same sea area into one water-anchored badge. */
export function mergeFleetsBySeaZone(
  fleets: readonly NavalFleet[],
): Array<{ fleet: NavalFleet; mergedCount: number; lng: number; lat: number }> {
  const byKey = new Map<string, { fleet: NavalFleet; mergedCount: number; lng: number; lat: number }>();
  for (const f of fleets) {
    const key = `${f.countryIndex}:${f.seaZoneId}`;
    const existing = byKey.get(key);
    if (existing) {
      existing.fleet = {
        ...existing.fleet,
        warships: existing.fleet.warships + f.warships,
        transportShips: existing.fleet.transportShips + f.transportShips,
      };
      existing.mergedCount += 1;
    } else {
      const seaTile = getSeaTile(fleetTileId(f));
      const sz = SEA_ZONE_DEFS[f.seaZoneId];
      const lng = seaTile ? seaTile.center[0] : (sz?.lng ?? f.lng);
      const lat = seaTile ? seaTile.center[1] : (sz?.lat ?? f.lat);
      byKey.set(key, { fleet: { ...f }, mergedCount: 1, lng, lat });
    }
  }
  return Array.from(byKey.values());
}

/** Merges convoys in the same sea area into one clean icon instead of a grid of boxes. */
function mergeConvoysBySeaZone(
  convoys: readonly ConvoyRoute[],
  day: number,
): Array<{ route: ConvoyRoute; totalCount: number; lng: number; lat: number }> {
  const bySea = new Map<string, { route: ConvoyRoute; totalCount: number; lng: number; lat: number }>();
  for (const route of convoys) {
    const key = route.seaZoneId ?? String(route.id);
    const existing = bySea.get(key);
    if (existing) {
      existing.totalCount += route.count;
    } else {
      const [lng, lat] = getSeaTile(convoyTileId(route, day))?.center ?? [route.lng, route.lat];
      bySea.set(key, { route, totalCount: route.count, lng, lat });
    }
  }
  return Array.from(bySea.values());
}

export function buildScene(
  input: SceneInput,
  zoom: number,
  project: (lng: number, lat: number) => { x: number; y: number } | null,
): SceneMarker[] {
  const markers: Marker<MarkerData>[] = [];
  const add = (
    lng: number,
    lat: number,
    maxShift: number,
    data: MarkerData,
    box: (x: number, y: number) => Box,
    optional = false,
  ) => {
    const pt = project(lng, lat);
    if (pt) markers.push({ x: pt.x, y: pt.y, box: box(pt.x, pt.y), maxShift, data, optional });
  };

  const strictLens = input.unitLens;
  const showLand = strictLens ? strictLens === 'army' : true;
  const showNavy = strictLens ? strictLens === 'navy' : true;
  const showAir = strictLens ? strictLens === 'air' : true;

  if (showLand) {
    for (const battle of input.battles) {
      add(battle.lng, battle.lat, 40, { kind: 'battle', battle }, (x, y) => centred(x, y + 18, 40, 40));
    }
  }

  const band = zoomBand(zoom);
  const near = band === 'near';

  if (showLand && band !== 'far') {
    const selected = new Set(input.selectedDivisionIds);
    const rank = (s: DivisionStack) =>
      s.ownerIndex !== input.playerCountry ? 2 : s.divs.some((d) => selected.has(d.id)) ? 0 : 1;

    if (near) {
      // Near zoom: separate every single division into its own card so each shows its equipment.
      const singles: Array<{ x: number; y: number; zones: StrategicZoneDef[]; stack: DivisionStack }> = [];
      for (const stack of input.stacks) {
        const p = project(stack.zone.lng, stack.zone.lat);
        if (!p) continue;
        for (const div of stack.divs) {
          singles.push({
            x: p.x,
            y: p.y,
            zones: [stack.zone],
            stack: { zone: stack.zone, ownerIndex: stack.ownerIndex, divs: [div] },
          });
        }
      }
      singles
        .sort((a, b) => rank(a.stack) - rank(b.stack) || a.stack.divs[0]!.id - b.stack.divs[0]!.id)
        .forEach(({ x, y, zones, stack }) => {
          const width = counterWidth(1, stack.divs[0]!.supplyStatus < 50) + 18;
          const padW = width + 6;
          const box: Box = centred(x, y, padW, 56);
          markers.push({ x, y, box, maxShift: 150, data: { kind: 'counter', stack, zones, width } });
        });
    } else {
      // Middle zoom: merge nearby stacks into compact soldier counters.
      const items = input.stacks.flatMap((stack) => {
        const p = project(stack.zone.lng, stack.zone.lat);
        return p ? [{ ...p, weight: stack.divs.length, group: stack.ownerIndex, stack }] : [];
      });
      const mergeRadius = zoom < 3.2 ? 88 : 64;
      clusterByDistance(items, mergeRadius)
        .map((c) => {
          // Anchor at the largest member's zone so counters at rest never drift outside their country.
          const anchor = c.members.reduce((best, m) => (m.weight > best.weight ? m : best), c.members[0]!);
          return {
            x: anchor.x,
            y: anchor.y,
            zones: c.members.map((m) => m.stack.zone),
            stack: { zone: anchor.stack.zone, ownerIndex: c.group, divs: c.members.flatMap((m) => m.stack.divs) },
          };
        })
        .sort((a, b) => rank(a.stack) - rank(b.stack))
        .forEach(({ x, y, zones, stack }) => {
          const width = counterWidth(stack.divs.length, stack.divs.some((d) => d.supplyStatus < 50));
          const padW = width + 6;
          const box: Box = centred(x, y, padW, 42);
          markers.push({ x, y, box, maxShift: 96, data: { kind: 'counter', stack, zones, width } });
        });
    }
  }

  const name = input.playerName;
  if (name) {
    const width = name.nameAr.length * 8 + 16;
    add(name.lon, name.lat, 140, { kind: 'name', nameAr: name.nameAr }, (x, y) => centred(x, y, width, 24));
  }

  if (band !== 'far' || (showNavy && input.navyLens)) {
    if (showLand && band !== 'far') {
      for (const target of input.targets) {
        const width = Math.min(92, target.zone.nameAr.split('(')[0]!.trim().length * 7) + 36;
        add(target.zone.lng, target.zone.lat, 90, { kind: 'target', target }, (x, y) => centred(x, y, width, 24));
      }
      for (const eta of input.etas) {
        add(eta.lng, eta.lat, 80, { kind: 'eta', id: eta.id, text: eta.text }, (x, y) => centred(x, y - 12, eta.text.length * 6.5 + 6, 16), true);
      }
    }

    if (showAir && band !== 'far') {
      for (const entry of input.air) {
        add(entry.coords.lng, entry.coords.lat, 90, { kind: 'air', entry }, (x, y) => centred(x + 22, y - 24, 56, 24));
      }
    }

    if (showNavy && (input.navyLens || zoom >= FLEET_BADGE_MIN_ZOOM)) {
      const own = (f: NavalFleet) => (f.countryIndex === input.playerCountry ? 0 : 1);
      const compact = !input.navyLens && !near;
      const w = compact ? FLEET_COMPACT_WIDTH : FLEET_BADGE_WIDTH;
      const h = compact ? 24 : 36;
      // Preserve individual fleets when strictLens is unset (legacy scene test); merge by sea zone in strict UI mode.
      const entries = strictLens
        ? mergeFleetsBySeaZone(input.fleets)
        : input.fleets.map((f) => ({ fleet: f, mergedCount: 1, lng: f.lng, lat: f.lat }));
      entries.sort((a, b) => own(a.fleet) - own(b.fleet));
      for (const { fleet, mergedCount, lng, lat } of entries) {
        add(
          lng,
          lat,
          strictLens ? 24 : 120,
          { kind: 'fleet', fleet, mergedCount, compact },
          (x, y) => centred(x, y, w, h),
          own(fleet) === 1,
        );
      }
    }

    if (showNavy && band !== 'far') {
      for (const { route, totalCount, lng, lat } of mergeConvoysBySeaZone(input.convoys, input.day)) {
        add(lng, lat, 36, { kind: 'convoy', route, totalCount }, (x, y) => centred(x, y, 52, 24), true);
      }
    }
  }
  return layoutMarkers(markers);
}

/** Name of the sea a fleet is in. */
export function fleetSeaNameAr(fleet: NavalFleet): string {
  return SEA_ZONE_DEFS[fleet.seaZoneId]?.nameAr ?? '';
}
