import type { Map as MapLibreMap } from 'maplibre-gl';
import { getSeaTiles } from '../data/tiles';
import {
  getStrategicZoneById,
  SEA_ZONE_DEFS,
  type CountryDetailView,
  type DivisionUnit,
  type NavalMissionType,
  type SeaZoneId,
} from '../sim-core';
import type { SceneMarker } from './markerScene';

export const NAVAL_MISSION_AR: Record<NavalMissionType, string> = {
  supremacy: 'سيادة بحرية',
  escortConvoys: 'مرافقة قوافل',
  raidConvoys: 'إغارة',
  amphibiousSupport: 'إنزال',
};

export interface MovementArrowItem {
  id: number;
  way: Array<[number, number]>;
  isPlayer: boolean;
  isSea: boolean;
  isAttack: boolean;
  progress: number;
  etaDays?: number;
}

export function resolveZoneCoords(zoneId: string): { lng: number; lat: number; nameAr: string } | null {
  const land = getStrategicZoneById(zoneId);
  if (land) return { lng: land.lng, lat: land.lat, nameAr: land.nameAr };
  const sea = SEA_ZONE_DEFS[zoneId as SeaZoneId];
  if (sea) return { lng: sea.lng, lat: sea.lat, nameAr: sea.nameAr };
  return null;
}

export function headingDeg(x1: number, y1: number, x2: number, y2: number): number {
  return (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
}

export function project(map: MapLibreMap | null, lng: number, lat: number): { x: number; y: number } | null {
  if (!map) return null;
  const pt = map.project([lng, lat]);
  return { x: pt.x, y: pt.y };
}

/** The player's divisions, those of enemies at war (always), then the inspected country's. */
export function visibleDivisionList(
  playerDetail: CountryDetailView | null,
  selectedDetail: CountryDetailView | null,
  selectedCountry: number | null,
  playerCountry: number,
): DivisionUnit[] {
  const list: DivisionUnit[] = [...(playerDetail?.divisions ?? [])];
  const enemies = playerDetail?.enemyForces ?? [];
  for (const force of enemies) list.push(...force.divisions);
  if (
    selectedDetail &&
    selectedCountry !== null &&
    selectedCountry !== playerCountry &&
    !enemies.some((f) => f.countryIndex === selectedCountry)
  ) {
    list.push(...(selectedDetail.divisions ?? []));
  }
  return list;
}

/** Men under arms in a stack: each division's manpower at its current strength. Mercenaries are not counted. */
export function stackSoldiers(divs: readonly DivisionUnit[]): number {
  return Math.round(
    divs.reduce((sum, d) => sum + (d.isMercenary ? 0 : (d.stats.manpowerCost * d.strength) / 100), 0),
  );
}

/** Own fleets are solid pills, allied ones soft green boxes; friendly foreign fleets are neutral slate, only hostile fleets are red. */
export function fleetBadgeShape(isPlayer: boolean, isAllied = false, isHostile = false): string {
  if (isPlayer) return 'rounded-full border-solid px-2 border-ocean hover:border-gold/70';
  if (isAllied) return 'rounded-md border-double px-1.5 border-air-green';
  return isHostile
    ? 'rounded-none border-dashed px-1.5 border-contested-red'
    : 'rounded-none border-dashed px-1.5 border-slate-400/80';
}

/** The sea tile under a click, when the click is not far from any. */
export function nearestSeaTile(lng: number, lat: number) {
  let best: ReturnType<typeof getSeaTiles>[number] | undefined;
  let bestD = 12 ** 2;
  for (const tile of getSeaTiles()) {
    const d = (tile.center[0] - lng) ** 2 + (tile.center[1] - lat) ** 2;
    if (d < bestD) [bestD, best] = [d, tile];
  }
  return best;
}

export function markerKey(d: SceneMarker['data']): string {
  switch (d.kind) {
    case 'battle':
      return `btl-${d.battle.id}`;
    case 'counter':
      // Near zoom splits a stack, so one zone can hold several counters of one nation.
      return `div-${d.stack.ownerIndex}-${d.stack.zone.id}-${d.stack.divs[0]?.id ?? 0}`;
    case 'name':
      return 'name';
    case 'target':
      return `dst-${d.target.zone.id}`;
    case 'eta':
      return `eta-${d.id}`;
    case 'air':
      return `air-${d.entry.zoneId}`;
    case 'fleet':
      return `flt-${d.fleet.id}`;
    case 'convoy':
      return `cnv-${d.route.id}`;
  }
}
