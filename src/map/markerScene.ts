/** Turns the game state and the current camera into placed map markers (see markerLayout). */
import { getSeaTile } from '../data/tiles';
import { SEA_ZONE_DEFS, type ActiveBattle, type ConvoyRoute, type DivisionUnit, type NavalFleet, type SeaZoneId, type StrategicZoneDef } from '../sim-core';
import { convoyTileId } from '../sim-core/naval';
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
  | { kind: 'fleet'; fleet: NavalFleet }
  | { kind: 'convoy'; route: ConvoyRoute };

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
}

/** Fleet badges stay hidden below this zoom, unless the navy lens is on. */
export const FLEET_BADGE_MIN_ZOOM = 3;
export const FLEET_BADGE_WIDTH = 110;

/** Counters share one width per content, so the layout knows their size without measuring the page. */
export function counterWidth(divisions: number, lowSupply: boolean): number {
  return 74 + (String(divisions).length - 1) * 7 + (lowSupply ? 12 : 0);
}

const centred = (x: number, y: number, w: number, h: number): Box => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];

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

  for (const battle of input.battles) {
    add(battle.lng, battle.lat, 60, { kind: 'battle', battle }, (x, y) => centred(x, y + 18, 40, 40));
  }

  const band = zoomBand(zoom);
  const near = band === 'near';
  if (band !== 'far') {
    const selected = new Set(input.selectedDivisionIds);
    const rank = (s: DivisionStack) =>
      s.ownerIndex !== input.playerCountry ? 2 : s.divs.some((d) => selected.has(d.id)) ? 0 : 1;
    const items = input.stacks.flatMap((stack) => {
      const p = project(stack.zone.lng, stack.zone.lat);
      return p ? [{ ...p, weight: stack.divs.length, group: stack.ownerIndex, stack }] : [];
    });
    clusterByDistance(items, near ? 44 : 64)
      .map((c) => ({
        x: c.x,
        y: c.y,
        zones: c.members.map((m) => m.stack.zone),
        stack: { zone: c.members[0]!.stack.zone, ownerIndex: c.group, divs: c.members.flatMap((m) => m.stack.divs) },
      }))
      .sort((a, b) => rank(a.stack) - rank(b.stack))
      .forEach(({ x, y, zones, stack }) => {
        const width = counterWidth(stack.divs.length, stack.divs.some((d) => d.supplyStatus < 50));
        const box: Box = near ? [x - width / 2, y - 78, x + width / 2, y] : centred(x, y, width, 38);
        markers.push({ x, y, box, maxShift: 110, data: { kind: 'counter', stack, zones, width } });
      });
  }

  const name = input.playerName;
  if (name) {
    const width = name.nameAr.length * 8 + 16;
    add(name.lon, name.lat, 140, { kind: 'name', nameAr: name.nameAr }, (x, y) => centred(x, y, width, 24));
  }

  if (band !== 'far') {
    for (const target of input.targets) {
      const width = Math.min(92, target.zone.nameAr.split('(')[0]!.trim().length * 7) + 36;
      add(target.zone.lng, target.zone.lat, 110, { kind: 'target', target }, (x, y) => centred(x, y, width, 24));
    }
    for (const eta of input.etas) {
      add(eta.lng, eta.lat, 80, { kind: 'eta', id: eta.id, text: eta.text }, (x, y) => centred(x, y - 12, eta.text.length * 6.5 + 6, 16), true);
    }
    for (const entry of input.air) {
      add(entry.coords.lng, entry.coords.lat, 110, { kind: 'air', entry }, (x, y) => centred(x + 22, y - 24, 56, 24));
    }
    if (input.navyLens || zoom >= FLEET_BADGE_MIN_ZOOM) {
      const own = (f: NavalFleet) => (f.countryIndex === input.playerCountry ? 0 : 1);
      for (const fleet of input.fleets.slice().sort((a, b) => own(a) - own(b))) {
        add(fleet.lng, fleet.lat, 120, { kind: 'fleet', fleet }, (x, y) => centred(x, y, FLEET_BADGE_WIDTH, 36), own(fleet) === 1);
      }
    }
    for (const route of input.convoys) {
      const [lng, lat] = getSeaTile(convoyTileId(route, input.day))?.center ?? [route.lng, route.lat];
      add(lng, lat, 90, { kind: 'convoy', route }, (x, y) => centred(x, y, 52, 24), true);
    }
  }
  return layoutMarkers(markers);
}

/** Name of the sea a fleet is in. */
export function fleetSeaNameAr(fleet: NavalFleet): string {
  return SEA_ZONE_DEFS[fleet.seaZoneId]?.nameAr ?? '';
}
