/**
 * Pure Headless Naval System — Military Fleets & Commercial Convoys (Phase 3-B).
 * - Named sea zones with (lng, lat) anchors for UI top-down ship rendering.
 * - Strictly separates TWO ship classes:
 *     1) Commercial / Merchant Convoys (`merchantConvoys`, `convoyRoutes`) for overseas trade & supply.
 *     2) Military Fleets (`fleets`: `warships` + `transportShips`) with missions
 *        (`supremacy`, `escortConvoys`, `raidConvoys`, `amphibiousSupport`).
 * - Enforces Strict Sea-Crossing Rule (Zero Magic Crossings):
 *   requires available `transportShips` AND (>= 50% Naval Supremacy OR >= 50% Air Supremacy).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { researchMul, researchValue } from './researchValues';
import { ANTI_SHIP_POWER } from './weapons';
import { COUNTRIES } from '../data';
import { findSeaPath, getSeaTile } from '../data/tiles';
import type { CountryMetadata } from '../data/types';
import { getAirSuperiority } from './air';
import { emitEvent, getCause, setCause } from './causality';
import { getBuildingCount, isCoastalCountry } from './construction';
import { spendTreasuryOrDebt, creditBlockReason } from './economy';
import { getEquipmentCount } from './equipment';
import {
  CAUSE_SLOT,
  type ConvoyRoute,
  type NavalFleet,
  type NavalMissionType,
  type SeaZoneId,
  type WorldState,
  EQUIPMENT_TYPE_COUNT,
} from './types';
import { clamp, findWar } from './util';

export interface SeaZoneDef {
  id: SeaZoneId;
  nameAr: string;
  lng: number;
  lat: number;
  adjacentSeaZones: SeaZoneId[];
}

export const SEA_ZONE_DEFS: Readonly<Record<SeaZoneId, SeaZoneDef>> = {
  arabian_gulf: {
    id: 'arabian_gulf',
    nameAr: 'الخليج العربي',
    lng: 51.2,
    lat: 26.8,
    adjacentSeaZones: ['strait_of_hormuz'],
  },
  strait_of_hormuz: {
    id: 'strait_of_hormuz',
    nameAr: 'مضيق هرمز وبحر عُمان',
    lng: 56.6,
    lat: 25.8,
    adjacentSeaZones: ['arabian_gulf', 'indian_ocean', 'bab_el_mandeb'],
  },
  red_sea: {
    id: 'red_sea',
    nameAr: 'البحر الأحمر',
    lng: 38.2,
    lat: 21.4,
    adjacentSeaZones: ['bab_el_mandeb', 'mediterranean'],
  },
  bab_el_mandeb: {
    id: 'bab_el_mandeb',
    nameAr: 'مضيق باب المندب وخليج عدن',
    lng: 44.2,
    lat: 12.6,
    adjacentSeaZones: ['red_sea', 'indian_ocean', 'strait_of_hormuz'],
  },
  mediterranean: {
    id: 'mediterranean',
    nameAr: 'البحر الأبيض المتوسط',
    lng: 22.5,
    lat: 34.8,
    adjacentSeaZones: ['red_sea', 'black_sea', 'atlantic'],
  },
  black_sea: {
    id: 'black_sea',
    nameAr: 'البحر الأسود',
    lng: 34.5,
    lat: 43.1,
    adjacentSeaZones: ['mediterranean'],
  },
  south_china_sea: {
    id: 'south_china_sea',
    nameAr: 'بحر الصين الجنوبي',
    lng: 114.2,
    lat: 14.5,
    adjacentSeaZones: ['pacific', 'indian_ocean'],
  },
  atlantic: {
    id: 'atlantic',
    nameAr: 'المحيط الأطلسي',
    lng: -32.0,
    lat: 32.0,
    adjacentSeaZones: ['mediterranean', 'pacific'],
  },
  pacific: {
    id: 'pacific',
    nameAr: 'المحيط الهادئ',
    lng: 148.0,
    lat: 26.0,
    adjacentSeaZones: ['south_china_sea', 'indian_ocean', 'atlantic'],
  },
  indian_ocean: {
    id: 'indian_ocean',
    nameAr: 'المحيط الهندي',
    lng: 68.0,
    lat: 12.0,
    adjacentSeaZones: ['strait_of_hormuz', 'bab_el_mandeb', 'south_china_sea', 'pacific'],
  },
};

export const CONVOY_UNIT_COST_B = 0.08;
export const TRANSPORT_SHIPS_PER_DIVISION = 4;

/** Maps a country to its primary home sea zone (deterministic). */
export function primarySeaZoneForCountry(countryId: string, geoRegion: string): SeaZoneId {
  switch (countryId) {
    case 'SAU':
    case 'ARE':
    case 'QAT':
    case 'BHR':
    case 'KWT':
    case 'IRQ':
      return 'arabian_gulf';
    case 'IRN':
    case 'OMN':
      return 'strait_of_hormuz';
    case 'EGY':
    case 'JOR':
    case 'SDN':
      return 'red_sea';
    case 'YEM':
      return 'bab_el_mandeb';
    case 'TUR':
    case 'PSE':
    case 'ISR':
    case 'SYR':
    case 'LBY':
    case 'DZA':
    case 'ITA':
    case 'GRC':
    case 'ESP':
    case 'FRA':
      return 'mediterranean';
    case 'RUS':
    case 'UKR':
    case 'ROU':
      return 'black_sea';
    case 'CHN':
    case 'VNM':
    case 'PHL':
    case 'MYS':
    case 'TWN':
    case 'IDN':
    case 'THA':
      return 'south_china_sea';
    case 'USA':
    case 'GBR':
    case 'DEU':
    case 'CAN':
    case 'BRA':
    case 'MEX':
    case 'ARG':
    case 'COL':
    case 'VEN':
    case 'MAR':
    case 'NGA':
    case 'NLD':
    case 'NOR':
    case 'SWE':
      return 'atlantic';
    case 'JPN':
    case 'KOR':
    case 'PRK':
    case 'AUS':
    case 'CHL':
      return 'pacific';
    case 'IND':
    case 'PAK':
    case 'BGD':
    case 'ZAF':
      return 'indian_ocean';
    default:
      if (geoRegion === 'mena') return 'red_sea';
      if (geoRegion === 'europe') return 'mediterranean';
      if (geoRegion === 'asia') return 'south_china_sea';
      if (geoRegion === 'americas') return 'atlantic';
      if (geoRegion === 'oceania') return 'pacific';
      return 'indian_ocean';
  }
}

/** Where the big navies stood in 2000, and the share of their ships there. The home fleet comes first. */
const FLEET_SEAS: Readonly<Record<string, ReadonlyArray<readonly [SeaZoneId, number]>>> = {
  USA: [['atlantic', 0.35], ['pacific', 0.3], ['arabian_gulf', 0.2], ['mediterranean', 0.15]],
  GBR: [['atlantic', 0.75], ['arabian_gulf', 0.25]],
  FRA: [['mediterranean', 0.6], ['atlantic', 0.4]],
  RUS: [['black_sea', 0.4], ['pacific', 0.3], ['atlantic', 0.3]],
  CHN: [['south_china_sea', 0.6], ['pacific', 0.4]],
};

/** Initializes commercial merchant convoy pools and initial standing military fleets for major coastal nations. */
export function initializeNavalForWorld(
  defs: readonly CountryMetadata[],
  equipmentStockpile: Float64Array,
): {
  merchantConvoys: Float64Array;
  fleets: NavalFleet[];
  nextFleetId: number;
} {
  const n = defs.length;
  const merchantConvoys = new Float64Array(n);
  const fleets: NavalFleet[] = [];
  let nextFleetId = 1;

  defs.forEach((d, c) => {
    if (!isCoastalCountry(d.countryId)) {
      merchantConvoys[c] = 0;
      return;
    }

    const baseConvoys =
      d.countryId === 'USA'
        ? 180
        : d.countryId === 'CHN'
          ? 160
          : d.countryId === 'JPN'
            ? 140
            : d.countryId === 'SAU' || d.countryId === 'ARE'
              ? 65
              : d.aiTier === 1
                ? 90
                : d.aiTier === 2
                  ? 35
                  : 12;
    merchantConvoys[c] = baseConvoys;

    // Create a standing home-waters military fleet for Tier-1 and key regional coastal powers
    const off = c * EQUIPMENT_TYPE_COUNT; // transportShips = 4, warships = 5
    const availTransport = Math.floor(equipmentStockpile[off + 4] ?? 0);
    const availWarships = Math.floor(equipmentStockpile[off + 5] ?? 0);
    if ((d.aiTier === 1 || d.countryId === 'IRQ') && availWarships >= 4) {
      const seas = FLEET_SEAS[d.countryId] ?? [[primarySeaZoneForCountry(d.countryId, d.geoRegion), 1] as const];
      const warships = Math.max(4, Math.floor(availWarships * 0.5));
      const transportShips = Math.max(2, Math.floor(availTransport * 0.5));
      for (const [seaZoneId, share] of seas) {
        const sz = SEA_ZONE_DEFS[seaZoneId];
        fleets.push({
          id: nextFleetId++,
          countryIndex: c,
          nameAr: seas[0][0] === seaZoneId ? `الأسطول الوطني (${sz.nameAr})` : `أسطول ${sz.nameAr}`,
          seaZoneId,
          lng: sz.lng,
          lat: sz.lat,
          warships: Math.floor(warships * share),
          transportShips: Math.floor(transportShips * share),
          mission: 'supremacy',
        });
      }
    }
  });

  return { merchantConvoys, fleets, nextFleetId };
}

/** Counts warships and transportShips currently deployed in fleets for country `c`. */
export function getDeployedFleetShips(
  w: WorldState,
  c: number,
): { warships: number; transportShips: number } {
  let warships = 0;
  let transportShips = 0;
  for (const f of w.fleets) {
    if (f.countryIndex === c) {
      warships += f.warships;
      transportShips += f.transportShips;
    }
  }
  return { warships, transportShips };
}

function setNavalCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  if (c < 0 || c >= w.n) return;
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

/** Deploys a new military fleet into a named sea zone using available warships & transportShips. */
export function deployFleet(
  w: WorldState,
  c: number,
  seaZoneId: SeaZoneId,
  warshipsReq: number,
  transportShipsReq: number,
  mission: NavalMissionType,
  nameAr?: string,
): NavalFleet | null {
  if (c < 0 || c >= w.n || !SEA_ZONE_DEFS[seaZoneId]) {
    setNavalCommandError(w, c, 'FLEET_INVALID_ZONE', 'تعذر إنشاء الأسطول: المنطقة البحرية غير صالحة.');
    return null;
  }
  if (!isCoastalCountry(w.ids[c])) {
    setNavalCommandError(w, c, 'FLEET_LANDLOCKED', 'لا يمكن إنشاء أسطول بحري لدولة غير ساحلية.');
    return null;
  }
  const deployed = getDeployedFleetShips(w, c);
  const availWar = Math.max(0, Math.floor(getEquipmentCount(w, c, 'warships')) - deployed.warships);
  const availTrans = Math.max(0, Math.floor(getEquipmentCount(w, c, 'transportShips')) - deployed.transportShips);

  const warships = Math.floor(clamp(warshipsReq, 0, availWar));
  const transportShips = Math.floor(clamp(transportShipsReq, 0, availTrans));
  if (warships <= 0 && transportShips <= 0) {
    setNavalCommandError(
      w,
      c,
      'FLEET_NO_SHIPS',
      'لا توجد سفن حربية أو سفن نقل متاحة غير موزّعة لتشكيل أسطول جديد.',
    );
    return null;
  }

  const sz = SEA_ZONE_DEFS[seaZoneId];
  const fleet: NavalFleet = {
    id: w.nextFleetId++,
    countryIndex: c,
    nameAr: (nameAr || `أسطول ${sz.nameAr} #${w.fleets.filter((f) => f.countryIndex === c).length + 1}`).slice(0, 64),
    seaZoneId,
    lng: sz.lng,
    lat: sz.lat,
    warships,
    transportShips,
    mission,
  };
  w.fleets.push(fleet);
  return fleet;
}

/** The sea tile a fleet is on. */
export function fleetTileId(f: Pick<NavalFleet, 'seaZoneId' | 'tileId'>): string {
  return f.tileId && getSeaTile(f.tileId)?.zoneId === f.seaZoneId ? f.tileId : f.seaZoneId;
}

/** Daily: every fleet under way sails one tile. */
export function dailyNavalMoveTick(w: WorldState): void {
  for (const f of w.fleets) {
    if (!f.path?.length) continue;
    const tile = getSeaTile(f.path.shift()!)!;
    f.tileId = tile.id;
    f.seaZoneId = tile.zoneId;
    [f.lng, f.lat] = tile.center;
    if (f.path.length === 0) delete f.path;
  }
}

/** Where a convoy is along its route today: it shuttles from one end to the other. */
export function convoyTileId(route: Pick<ConvoyRoute, 'path' | 'seaZoneId' | 'id'>, day: number): string {
  const path = route.path ?? [route.seaZoneId];
  if (path.length === 1) return path[0];
  const lap = 2 * (path.length - 1);
  const step = (day + route.id) % lap;
  return path[step < path.length ? step : lap - step];
}

/** Sea tiles from the partner's main tile to the owner's, both ends included. */
function convoyPath(from: SeaZoneId, to: SeaZoneId): string[] {
  return [from, ...findSeaPath(from, to)];
}

/** Updates an existing military fleet's mission and/or sends it to a sea zone or sea tile. */
export function setFleetMission(
  w: WorldState,
  c: number,
  fleetId: number,
  mission: NavalMissionType,
  seaZoneId?: SeaZoneId,
  seaTileId?: string,
): boolean {
  const fleet = w.fleets.find((f) => f.id === fleetId && f.countryIndex === c);
  if (!fleet) {
    setNavalCommandError(w, c, 'FLEET_NOT_FOUND', 'تعذر تحديث الأسطول: الأسطول غير موجود.');
    return false;
  }
  fleet.mission = mission;
  if (seaZoneId) {
    if (!SEA_ZONE_DEFS[seaZoneId]) {
      setNavalCommandError(w, c, 'FLEET_INVALID_ZONE', 'تعذر نقل الأسطول: المنطقة البحرية غير صالحة.');
      return false;
    }
    const goal = seaTileId && getSeaTile(seaTileId)?.zoneId === seaZoneId ? seaTileId : seaZoneId;
    const path = findSeaPath(fleetTileId(fleet), goal);
    if (path.length > 0) fleet.path = path;
    else delete fleet.path;
  }
  return true;
}

/** Purchases commercial merchant convoys via Treasury (distinct from military ships). */
export function purchaseMerchantConvoys(w: WorldState, c: number, amount: number): boolean {
  if (c < 0 || c >= w.n || !isCoastalCountry(w.ids[c])) return false;
  const cleanAmount = Math.round(clamp(amount, 1, 100));
  const costB = Math.round(cleanAmount * CONVOY_UNIT_COST_B * 100) / 100;
  const fallbackDebtPct = clamp((costB / Math.max(10, w.gdpBillions[c])) * 100, 0.1, 6);
  if (w.treasury[c] < costB && w.debtToGdp[c] + fallbackDebtPct > 285) return false;
  if (creditBlockReason(w, c, costB)) return false;

  spendTreasuryOrDebt(w, c, costB, fallbackDebtPct);
  w.merchantConvoys[c] = Math.round((w.merchantConvoys[c] + cleanAmount) * 10) / 10;
  return true;
}

/**
 * Computes Naval Supremacy ratio (0..1) for country `c` in `seaZoneId`.
 * Only counts military warships (commercial convoys NEVER grant naval supremacy).
 */
export function getNavalSupremacy(w: WorldState, c: number, seaZoneId: SeaZoneId): number {
  if (c < 0 || c >= w.n) return 0;
  let friendlyPower = 0;
  let hostilePower = 0;

  for (const f of w.fleets) {
    if (f.seaZoneId !== seaZoneId || f.warships <= 0) continue;
    const missionMul =
      f.mission === 'supremacy' || f.mission === 'amphibiousSupport'
        ? 1.0
        : f.mission === 'escortConvoys'
          ? 0.75
          : 0.65;
    const pwr = f.warships * missionMul * researchMul(w, f.countryIndex, 'shipAttack');
    if (f.countryIndex === c) {
      friendlyPower += pwr;
    } else if (findWar(w, c, f.countryIndex) || w.relations[c * w.n + f.countryIndex] < -20) {
      hostilePower += pwr;
    }
  }

  if (friendlyPower <= 0) return 0;
  // Missile-armed multirole fighters fight beside their nation's fleet.
  // Air defenses of the ships they strike take part of it.
  const shield = (o: number) => 1 - researchValue(w, o, 'shipAirDefense') / 100;
  const hostiles = new Set(
    w.fleets
      .filter((f) => f.seaZoneId === seaZoneId && f.warships > 0 && f.countryIndex !== c)
      .map((f) => f.countryIndex)
      .filter((o) => findWar(w, c, o) || w.relations[c * w.n + o] < -20),
  );
  if (w.antiShipMissiles[c]) {
    const struck = hostiles.size > 0 ? Math.min(...[...hostiles].map(shield)) : 1;
    friendlyPower += getEquipmentCount(w, c, 'multirole') * ANTI_SHIP_POWER * struck;
  }
  for (const o of hostiles) {
    if (w.antiShipMissiles[o]) hostilePower += getEquipmentCount(w, o, 'multirole') * ANTI_SHIP_POWER * shield(c);
  }
  if (hostilePower <= 0) return 1.0;
  return Math.round((friendlyPower / (friendlyPower + hostilePower)) * 100) / 100;
}

/** Returns total available military transportShips for sea-crossing (stockpile + fleets in seaZoneId). */
export function getAvailableTransportShipsForSeaZone(w: WorldState, c: number, seaZoneId: SeaZoneId): number {
  const totalStock = Math.floor(getEquipmentCount(w, c, 'transportShips'));
  let inOtherZones = 0;
  for (const f of w.fleets) {
    if (f.countryIndex === c && f.seaZoneId !== seaZoneId) {
      inOtherZones += f.transportShips;
    }
  }
  return Math.max(0, totalStock - inOtherZones);
}

export interface SeaCrossingCheck {
  ok: boolean;
  code: 'OK' | 'NO_TRANSPORT_SHIPS' | 'NO_SEA_OR_AIR_SUPREMACY';
  reasonAr?: string;
  navalSupremacy: number;
  airSupremacy: number;
  availableTransports: number;
}

/**
 * STRICT SEA-CROSSING RULE (Zero Magic Crossings):
 * A land division CANNOT cross a sea link or launch a naval invasion unless its nation has:
 *   1) Enough available military `transportShips` (>= requiredTransports), AND
 *   2) Naval Supremacy >= 50% in that sea zone OR Air Supremacy >= 50% over that sea zone.
 */
export function canCrossSeaZone(
  w: WorldState,
  c: number,
  seaZoneId: SeaZoneId,
  requiredTransports = TRANSPORT_SHIPS_PER_DIVISION,
): SeaCrossingCheck {
  const availableTransports = getAvailableTransportShipsForSeaZone(w, c, seaZoneId);
  const navalSupremacy = getNavalSupremacy(w, c, seaZoneId);
  const airSupremacy = getAirSuperiority(w, c, seaZoneId);

  if (availableTransports < requiredTransports) {
    return {
      ok: false,
      code: 'NO_TRANSPORT_SHIPS',
      reasonAr: `لا يمكن العبور البحري عبر ${SEA_ZONE_DEFS[seaZoneId].nameAr}: مطلوب ${requiredTransports} سفن نقل عسكرية (المتاح ${availableTransports})`,
      navalSupremacy,
      airSupremacy,
      availableTransports,
    };
  }

  if (navalSupremacy < 0.5 && airSupremacy < 0.5) {
    return {
      ok: false,
      code: 'NO_SEA_OR_AIR_SUPREMACY',
      reasonAr: `العبور البحري عبر ${SEA_ZONE_DEFS[seaZoneId].nameAr} محظور: يتطلب سيادة بحرية (≥50%) أو سيادة جوية (≥50%)`,
      navalSupremacy,
      airSupremacy,
      availableTransports,
    };
  }

  return {
    ok: true,
    code: 'OK',
    navalSupremacy,
    airSupremacy,
    availableTransports,
  };
}

/** Returns overseas convoy supply efficiency (0.35..1.0) for a nation based on its convoy routes. */
export function getOverseasConvoyEfficiency(w: WorldState, c: number): number {
  const routes = w.convoyRoutes.filter((r) => r.ownerIndex === c);
  if (routes.length === 0) return 1.0;
  let sum = 0;
  for (const r of routes) sum += r.efficiency;
  return Math.round((sum / routes.length) * 100) / 100;
}

/**
 * Weekly deterministic naval tick:
 * - Naval Dockyards build commercial merchant convoys.
 * - Auto-assigns commercial convoys to active overseas resource trade contracts & overseas supply lines.
 * - Resolves enemy convoy raiding (`raidConvoys`) countered by friendly escorts (`escortConvoys` / `supremacy`).
 */
export function weeklyNavalTick(w: WorldState): void {
  if (!w.merchantConvoys) return;

  // 1. Commercial convoy production from Naval Dockyards
  for (let c = 0; c < w.n; c++) {
    const dock = getBuildingCount(w, c, 'navalDockyard');
    if (dock <= 0) continue;
    w.merchantConvoys[c] = Math.min(2000, Math.round((w.merchantConvoys[c] + dock * 0.6) * 10) / 10);
  }

  // 2. Refresh active commercial convoy routes from overseas resource trade contracts + overseas supply
  const nextRoutes: ConvoyRoute[] = [];
  const usedConvoys = new Float64Array(w.n);
  let routeSeq = 1;

  for (const tr of w.resourceTrades) {
    if (!tr.active) continue;
    // Skip land-adjacent trade partners (only overseas trade requires commercial convoys)
    if (w.adjacency[tr.importerIndex]?.includes(tr.exporterIndex)) continue;
    const seaZoneId = primarySeaZoneForCountry(
      w.ids[tr.importerIndex],
      COUNTRIES[tr.importerIndex]?.geoRegion ?? 'mena',
    );
    const sz = SEA_ZONE_DEFS[seaZoneId];
    const needed = Math.max(2, Math.ceil(tr.amount / 6));
    const avail = Math.max(0, Math.floor(w.merchantConvoys[tr.importerIndex] - usedConvoys[tr.importerIndex]));
    const assigned = Math.min(needed, avail);
    usedConvoys[tr.importerIndex] += assigned;
    const eff = needed > 0 ? clamp(assigned / needed, 0.25, 1.0) : 1.0;

    const fromSea = primarySeaZoneForCountry(w.ids[tr.exporterIndex], COUNTRIES[tr.exporterIndex]?.geoRegion ?? 'mena');
    nextRoutes.push({
      path: convoyPath(fromSea, seaZoneId),
      id: routeSeq++,
      ownerIndex: tr.importerIndex,
      partnerIndex: tr.exporterIndex,
      kind: 'trade',
      seaZoneId,
      lng: sz.lng,
      lat: sz.lat,
      count: assigned,
      status: assigned < needed ? 'disrupted' : 'active',
      efficiency: Math.round(eff * 100) / 100,
    });
  }

  // Also create overseas supply convoy routes for nations with expeditionary wars
  for (const war of w.wars) {
    if (!war.expeditionary) continue;
    const owner = war.attacker;
    if (!isCoastalCountry(w.ids[owner])) continue;
    const seaZoneId = primarySeaZoneForCountry(
      w.ids[war.defender],
      COUNTRIES[war.defender]?.geoRegion ?? 'mena',
    );
    const sz = SEA_ZONE_DEFS[seaZoneId];
    const needed = 8;
    const avail = Math.max(0, Math.floor(w.merchantConvoys[owner] - usedConvoys[owner]));
    const assigned = Math.min(needed, avail);
    usedConvoys[owner] += assigned;
    nextRoutes.push({
      path: convoyPath(primarySeaZoneForCountry(w.ids[owner], COUNTRIES[owner]?.geoRegion ?? 'mena'), seaZoneId),
      id: routeSeq++,
      ownerIndex: owner,
      partnerIndex: war.defender,
      kind: 'supply',
      seaZoneId,
      lng: sz.lng,
      lat: sz.lat,
      count: assigned,
      status: assigned < needed ? 'disrupted' : 'active',
      efficiency: Math.round(clamp(assigned / needed, 0.3, 1.0) * 100) / 100,
    });
  }

  // 3. Resolve convoy raiding by hostile military fleets on `raidConvoys` mission
  const raiders = w.fleets.filter((f) => f.mission === 'raidConvoys' && f.warships > 0);
  if (raiders.length > 0 && nextRoutes.length > 0) {
    for (const route of nextRoutes) {
      if (route.count <= 0) continue;
      let raidPower = 0;
      let raiderOwner = -1;
      for (const r of raiders) {
        // A raider strikes a convoy whose way passes over its tile.
        if (route.path!.includes(fleetTileId(r)) && findWar(w, r.countryIndex, route.ownerIndex)) {
          raidPower += r.warships;
          raiderOwner = r.countryIndex;
        }
      }
      if (raidPower <= 0 || raiderOwner < 0) continue;

      let escortPower = 0;
      for (const f of w.fleets) {
        if (
          f.countryIndex === route.ownerIndex &&
          route.path!.includes(fleetTileId(f)) &&
          (f.mission === 'escortConvoys' || f.mission === 'supremacy')
        ) {
          escortPower += f.warships * (f.mission === 'escortConvoys' ? 1.35 : 0.85) * researchMul(w, f.countryIndex, 'antiSub');
        }
      }

      const netThreat = clamp((raidPower - escortPower * 0.8) / Math.max(8, raidPower + escortPower), 0, 0.85);
      if (netThreat > 0.05) {
        const sunk = Math.max(1, Math.min(route.count, Math.round(route.count * netThreat * 0.35 * (1 - researchValue(w, route.ownerIndex, 'convoyLosses') / 100))));
        w.merchantConvoys[route.ownerIndex] = Math.max(0, w.merchantConvoys[route.ownerIndex] - sunk);
        route.count = Math.max(0, route.count - sunk);
        route.status = 'raided';
        const afloat = route.count / (route.count + sunk);
        route.efficiency = Math.round(clamp(route.efficiency * Math.min(afloat, 1 - netThreat * 0.6), 0.2, 1.0) * 100) / 100;
        w.stats.convoysRaided += sunk;

        const id = emitEvent(
          w,
          'convoy_raided',
          raiderOwner,
          route.ownerIndex,
          [getCause(w, raiderOwner, CAUSE_SLOT.war)],
          sunk,
          `${SEA_ZONE_DEFS[route.seaZoneId].nameAr} (-${sunk} سفينة تجارية)`,
        );
        setCause(w, route.ownerIndex, CAUSE_SLOT.war, id);
      }
    }
  }

  w.convoyRoutes = nextRoutes;
  w.nextConvoyRouteId = routeSeq;
}
