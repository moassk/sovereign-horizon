/**
 * Pure Headless Occupation Resistance, Compliance, City Looting & Scorched Earth Engine (Phase 4-A).
 * - Occupied enemy zones track `resistance` (0..100) and `compliance` (0..100).
 * - High resistance damages local railways/factories and drains garrison manpower unless garrisoned.
 * - `lootZone(zoneId)`: immediate one-time treasury + equipment + strategic resource windfall,
 *   at the cost of heavy World Tension spike, +resistance, and temporary infrastructure damage.
 * - `scorchedEarth(zoneId)`: defender or retreating force destroys railways, supply hubs, and refineries
 *   in a threatened zone to starve advancing enemies of supply (costs Political Power & damages postwar economy).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { getTile, getZoneTiles } from '../data/tiles';
import { accessUntil, grantAccess } from './access';
import { sharesDefenseBloc } from './blocs';
import { makeSubject } from './subjects';
import { lossesAreToCoalition } from './systems/iraq';
import { emitEvent, getCause, setCause } from './causality';
import { adjustWorldTension } from './diplomacyWar';
import { addEquipment } from './equipment';
import {
  captureTile,
  getCountryStrategicZones,
  getNationZones,
  getStrategicZoneById,
  getTileOwner,
  getZoneOwner,
  getZoneSovereign,
  returnZone,
} from './theater';
import {
  BUILDING_INDEX,
  BUILDING_TYPE_COUNT,
  CAUSE_SLOT,
  STRATEGIC_RESOURCE_COUNT,
  STRATEGIC_RESOURCE_INDEX,
  type WorldState,
  type ZoneOccupationState,
} from './types';
import { addRelation, clamp, findWar, isAllied, isAtWar, treasuryFloor } from './util';

export const SCORCHED_EARTH_PP_COST = 25;
export const LOOT_WORLD_TENSION_SPIKE = 10;
export const LOOT_RESISTANCE_SPIKE = 35;
export const SCORCHED_WORLD_TENSION_SPIKE = 6;
export const BASE_OCCUPATION_WEEKLY_TENSION_PER_ZONE = 0.06;
/** An occupied nation keeps a dormant identity; after this long it starts to stir. */
export const DORMANT_REVIVAL_DAYS = 5 * 365;
export const REVIVAL_RESISTANCE_PER_WEEK = 0.5;
export const REBELLION_RESISTANCE = 75;

const r1 = (v: number) => Math.round(v * 10) / 10;
const r2 = (v: number) => Math.round(v * 100) / 100;

export interface ExpansionCostProfile {
  occupiedZonesCount: number;
  overextensionMultiplier: number;
  garrisonNeedPerZone: number;
  totalGarrisonNeed: number;
  weeklyAdminCostBPerZone: number;
  totalWeeklyAdminCostB: number;
  weeklyResistancePressurePerZone: number;
  weeklyWorldTensionPerZone: number;
  totalWeeklyWorldTension: number;
}

export const OUTPUT_GROWTH_PER_WEEK = 3;
export const OUTPUT_LOSS_PER_WEEK = 8;
export const STRIKE_RESISTANCE = 50;
export const REVOLT_RESISTANCE = 70;
/** Building in an occupied zone waits until resistance is below this. */
export const FREE_BUILD_RESISTANCE = 30;

/**
 * Convex per-zone overextension multiplier as total occupied territory grows:
 * 1 zone = 1.00x, 2 = 1.25x, 3 = 1.56x, 4 = 1.93x, 5 = 2.36x, 6 = 2.85x.
 */
export function getExpansionOverextensionMultiplier(occupiedZonesCount: number): number {
  if (occupiedZonesCount <= 1) return 1.0;
  const extra = occupiedZonesCount - 1;
  return r2(1 + extra * 0.22 + extra * extra * 0.03);
}

/** Fast O(k) count of foreign strategic zones occupied by `countryIndex` (zero allocation when empty). */
export function countOccupiedZonesByCountry(w: WorldState, countryIndex: number): number {
  if (countryIndex < 0 || countryIndex >= w.n) return 0;
  const zc = w.zoneControl;
  if (!zc) return 0;
  let count = 0;
  for (const zoneId in zc) {
    if (zc[zoneId] !== countryIndex) continue;
    const zone = getStrategicZoneById(zoneId);
    if (zone && getZoneSovereign(w, zoneId) !== countryIndex) count++;
  }
  return count;
}

/** Returns deterministically sorted list of foreign strategic zone IDs occupied by `countryIndex`. */
export function getOccupiedZonesByCountry(w: WorldState, countryIndex: number): string[] {
  if (countryIndex < 0 || countryIndex >= w.n) return [];
  const zc = w.zoneControl;
  if (!zc) return [];
  const zones: string[] = [];
  for (const zoneId in zc) {
    if (zc[zoneId] !== countryIndex) continue;
    const zone = getStrategicZoneById(zoneId);
    if (zone && getZoneSovereign(w, zoneId) !== countryIndex) {
      zones.push(zoneId);
    }
  }
  if (zones.length > 1) zones.sort();
  return zones;
}

/**
 * Computes per-zone and total expansion costs (garrison need, administration cost,
 * resistance pressure, and world tension) scaling superlinearly with total occupied territory.
 */
export function getExpansionCostProfile(w: WorldState, countryIndex: number): ExpansionCostProfile {
  const count = countOccupiedZonesByCountry(w, countryIndex);
  if (count === 0) {
    return {
      occupiedZonesCount: 0,
      overextensionMultiplier: 1,
      garrisonNeedPerZone: 0,
      totalGarrisonNeed: 0,
      weeklyAdminCostBPerZone: 0,
      totalWeeklyAdminCostB: 0,
      weeklyResistancePressurePerZone: 0,
      weeklyWorldTensionPerZone: 0,
      totalWeeklyWorldTension: 0,
    };
  }

  const overextensionMultiplier = getExpansionOverextensionMultiplier(count);
  const garrisonNeedPerZone = r2(1 + (count - 1) * 0.35);
  const totalGarrisonNeed = r2(garrisonNeedPerZone * count);

  const gdpB = countryIndex >= 0 && countryIndex < w.n ? w.gdpBillions[countryIndex] : 50;
  const baseAdminPerZone = clamp(gdpB * 0.00055, 0.05, 1.2);
  const weeklyAdminCostBPerZone = r2(baseAdminPerZone * overextensionMultiplier);
  const totalWeeklyAdminCostB = r2(weeklyAdminCostBPerZone * count);

  const weeklyResistancePressurePerZone = r1(Math.max(0, (overextensionMultiplier - 1) * 2.5));
  const weeklyWorldTensionPerZone = r2(BASE_OCCUPATION_WEEKLY_TENSION_PER_ZONE * overextensionMultiplier);
  const totalWeeklyWorldTension = r2(weeklyWorldTensionPerZone * count);

  return {
    occupiedZonesCount: count,
    overextensionMultiplier,
    garrisonNeedPerZone,
    totalGarrisonNeed,
    weeklyAdminCostBPerZone,
    totalWeeklyAdminCostB,
    weeklyResistancePressurePerZone,
    weeklyWorldTensionPerZone,
    totalWeeklyWorldTension,
  };
}

function setCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

/** Ensures an occupation tracking record exists for a strategic zone. */
export function ensureZoneOccupation(w: WorldState, zoneId: string): ZoneOccupationState | null {
  const zone = getStrategicZoneById(zoneId);
  if (!zone) return null;
  const occupier = getZoneOwner(w, zoneId);
  const sovereign = getZoneSovereign(w, zoneId);
  const existing = w.zoneOccupation[zoneId];
  if (existing) {
    existing.originalOwnerIndex = sovereign;
    if (occupier === sovereign) delete existing.heldSinceDay;
    else existing.heldSinceDay ??= w.day;
    // If occupation changed hands, reset looted flag and adjust occupier
    if (existing.occupierIndex !== occupier) {
      const previous = existing.occupierIndex;
      delete existing.seizedFromIndex;
      // Taken by force from another foreign occupier (a treaty transfer happens at peace).
      if (occupier !== sovereign && previous !== sovereign && findWar(w, occupier, previous)) {
        existing.seizedFromIndex = previous;
      }
      existing.occupierIndex = occupier;
      existing.looted = false;
      existing.lootedDay = null;
      if (occupier !== sovereign) {
        existing.resistance = clamp(Math.max(existing.resistance, 25), 0, 100);
        existing.compliance = Math.min(existing.compliance, 10);
      }
    }
    return existing;
  }

  const state: ZoneOccupationState = {
    zoneId,
    originalOwnerIndex: sovereign,
    occupierIndex: occupier,
    resistance: occupier !== sovereign ? 25 : 0,
    compliance: occupier !== sovereign ? 5 : 100,
    looted: false,
    lootedDay: null,
    scorched: false,
    scorchedDay: null,
    infraDamage: 0,
  };
  if (occupier !== sovereign) state.heldSinceDay = w.day;
  w.zoneOccupation[zoneId] = state;
  return state;
}

/**
 * P1.4: Returns true only when `c`'s capital zone falls OR >= 75% of `c`'s strategic zones are lost.
 * Losing a minor or expeditionary war never triggers military defeat.
 */
export function evaluatePlayerMilitaryDefeat(w: WorldState, c: number): boolean {
  if (c < 0 || c >= w.n) return false;
  const zones = getNationZones(w, c);
  if (zones.length === 0) return false;
  if (lossesAreToCoalition(w, c)) return false;
  const capital = zones[0];
  if (getZoneOwner(w, capital.id) !== c) return true;
  let lost = 0;
  for (const z of zones) {
    if (getZoneOwner(w, z.id) !== c) lost++;
  }
  return lost / zones.length >= 0.75;
}

/**
 * Returns every zone of `nation` held by `occupier` to the nation. The occupier's divisions there
 * go back to its capital. Returns the number of zones freed.
 */
export function liberateNation(w: WorldState, nation: number, occupier: number): number {
  let freed = 0;
  const home = getCountryStrategicZones(occupier)[0]?.id;
  for (const zone of getNationZones(w, nation)) {
    if (getZoneOwner(w, zone.id) !== occupier) continue;
    returnZone(w, zone.id);
    delete w.zoneOccupation[zone.id];
    freed++;
    for (const d of w.divisions[occupier] ?? []) {
      if (d.zoneId === zone.id && home) {
        d.zoneId = home;
        d.targetZoneId = null;
        d.moveProgress = 0;
        d.moveSeaZoneId = null;
      }
    }
  }
  return freed;
}

/** True when a nation holds none of its own zones any more. Only then does somebody else decide its fate. */
export const hasFallen = (w: WorldState, nation: number): boolean => {
  const zones = getNationZones(w, nation);
  return zones.length > 0 && zones.every((z) => getZoneOwner(w, z.id) !== nation);
};

/** Does `captor` take this ground from `enemy` for `owner`? Allies do, and those who fight the same enemy. */
function fightsFor(w: WorldState, captor: number, owner: number, enemy: number): boolean {
  if (captor === owner || owner === enemy || findWar(w, captor, owner)) return false;
  return isAllied(w, captor, owner) || sharesDefenseBloc(w, captor, owner) || (Boolean(findWar(w, owner, enemy)) && Boolean(findWar(w, captor, enemy)));
}

/**
 * Takes a tile from `enemy` (see captureTile). Ground of a partner that has not fallen, home or annexed,
 * is the partner's again at once. Returns true when the zone changed hands.
 */
export function seizeTile(w: WorldState, tileId: string, captor: number, enemy: number): boolean {
  const zoneId = getTile(tileId)?.zoneId ?? tileId;
  const owner = getZoneSovereign(w, zoneId);
  const forPartner = fightsFor(w, captor, owner, enemy) && !hasFallen(w, owner);
  if (forPartner && getZoneOwner(w, zoneId) === owner) {
    delete w.tileControl[tileId];
    welcome(w, captor, owner);
    return false;
  }
  if (!captureTile(w, tileId, captor)) return false;
  if (!forPartner) {
    ensureZoneOccupation(w, zoneId);
    return true;
  }
  // What the enemy still holds of the zone stays to be taken.
  const enemyTiles = getZoneTiles(zoneId).map((t) => t.id).filter((id) => getTileOwner(w, id) === enemy);
  returnZone(w, zoneId);
  for (const id of enemyTiles) w.tileControl[id] = enemy;
  delete w.zoneOccupation[zoneId];
  welcome(w, captor, owner);
  return true;
}

/** The soldiers who freed the land may stand on it and march on. */
function welcome(w: WorldState, guest: number, host: number): void {
  if (!isAllied(w, guest, host) && accessUntil(w, guest, host) === null) grantAccess(w, guest, host);
}

export type SeizedNationOutcome = 'puppet' | 'freed' | 'return' | 'share';

/**
 * A third power decides the fate of an occupied nation whose zones it took from another occupier.
 * Relations pick the path: it frees a nation it is not hostile to, as a puppet when that nation had
 * fallen completely, and with no strings when it still stands. A hostile one it
 * negotiates over with the previous occupier, and interests decide: a neighbour of the nation shares
 * (keeps what it took), a distant power hands the zones back.
 */
export function decideSeizedNations(w: WorldState, c: number): { nation: number; outcome: SeizedNationOutcome }[] {
  const seized = new Map<number, { previous: number; zoneIds: string[] }>();
  for (const zoneId of Object.keys(w.zoneOccupation).sort()) {
    const state = w.zoneOccupation[zoneId];
    if (state.seizedFromIndex === undefined || getZoneOwner(w, zoneId) !== c) continue;
    const entry = seized.get(state.originalOwnerIndex) ?? { previous: state.seizedFromIndex, zoneIds: [] };
    entry.zoneIds.push(zoneId);
    seized.set(state.originalOwnerIndex, entry);
  }

  const decisions: { nation: number; outcome: SeizedNationOutcome }[] = [];
  for (const [nation, { previous, zoneIds }] of seized) {
    const likesNation = w.relations[c * w.n + nation] >= 0;
    const outcome: SeizedNationOutcome = likesNation ? (hasFallen(w, nation) ? 'puppet' : 'freed') : w.adjacency[c].includes(nation) ? 'share' : 'return';

    for (const zoneId of zoneIds) delete w.zoneOccupation[zoneId].seizedFromIndex;
    if (outcome === 'puppet' || outcome === 'freed') {
      liberateNation(w, nation, c);
      if (outcome === 'puppet') makeSubject(w, nation, c);
    } else {
      if (outcome === 'return') {
        for (const zoneId of zoneIds) {
          w.zoneControl[zoneId] = previous;
          w.zoneOccupation[zoneId].occupierIndex = previous;
          const home = getCountryStrategicZones(c)[0]?.id;
          for (const d of w.divisions[c] ?? []) if (d.zoneId === zoneId && home) d.zoneId = home;
        }
      }
      addRelation(w, c, previous, 15);
    }

    const label = outcome === 'puppet' ? 'تحرير وإقامة حكومة موالية' : outcome === 'freed' ? 'إعادة الأرض إلى صاحبها' : outcome === 'return' ? 'إعادة الأراضي بالتفاوض' : 'اقتسام بالتفاوض';
    const id = emitEvent(
      w,
      'occupation_sabotage',
      c,
      nation,
      [getCause(w, c, CAUSE_SLOT.war)],
      zoneIds.length,
      `${label}: ${getCountryStrategicZones(nation)[0]?.nameAr ?? ''}`,
    );
    setCause(w, c, CAUSE_SLOT.war, id);
    decisions.push({ nation, outcome });
  }
  return decisions;
}

/** A dormant nation whose capital has been held long enough, with high resistance, rises up. */
function checkRebellions(w: WorldState): void {
  for (let nation = 0; nation < w.n; nation++) {
    const capital = getCountryStrategicZones(nation)[0];
    if (!capital) continue;
    const occupier = getZoneOwner(w, capital.id);
    if (occupier === nation) continue;
    const state = w.zoneOccupation[capital.id];
    if (!state || state.heldSinceDay === undefined) continue;
    if (w.day - state.heldSinceDay < DORMANT_REVIVAL_DAYS || state.resistance < REBELLION_RESISTANCE) continue;

    liberateNation(w, nation, occupier);
    const id = emitEvent(
      w,
      'occupation_sabotage',
      nation,
      occupier,
      [getCause(w, occupier, CAUSE_SLOT.war)],
      100,
      `انتفاضة تستعيد استقلال ${capital.nameAr}`,
    );
    setCause(w, nation, CAUSE_SLOT.war, id);
  }
}

/** Counts friendly divisions of `countryIndex` stationed inside `zoneId`. */
export function countGarrisonDivisionsInZone(w: WorldState, countryIndex: number, zoneId: string): number {
  const list = w.divisions[countryIndex];
  if (!list || list.length === 0) return 0;
  let count = 0;
  for (const d of list) {
    if (d.zoneId === zoneId && d.strength > 0 && !d.targetZoneId) count++;
  }
  return count;
}

/** Returns total local supply damage (0..0.85) combining CAS damage and loot/scorched-earth infra damage. */
export function getZoneTotalLogisticsDamage(w: WorldState, zoneId: string): number {
  const casDmg = w.zoneLogisticsDamage?.[zoneId] ?? 0;
  const occDmg = w.zoneOccupation?.[zoneId]?.infraDamage ?? 0;
  return clamp(Math.max(casDmg, occDmg) + Math.min(casDmg, occDmg) * 0.35, 0, 0.85);
}

export interface LootZoneResult {
  ok: boolean;
  treasuryGainB: number;
  resistanceAfter: number;
  code: string;
  reasonAr?: string;
}

/**
 * Deterministic `lootZone(zoneId)` action on an occupied enemy strategic zone:
 * - Immediate one-time Treasury + Equipment + Strategic Resources windfall.
 * - Heavy World Tension spike (+10), +35 resistance, -15 compliance, temporary infrastructure damage.
 */
export function lootZone(w: WorldState, actor: number, zoneId: string): LootZoneResult {
  if (actor < 0 || actor >= w.n) {
    return { ok: false, treasuryGainB: 0, resistanceAfter: 0, code: 'INVALID_COUNTRY' };
  }
  const zone = getStrategicZoneById(zoneId);
  if (!zone) {
    const reasonAr = 'المنطقة الاستراتيجية غير موجودة';
    setCommandError(w, actor, 'ZONE_NOT_FOUND', reasonAr);
    return { ok: false, treasuryGainB: 0, resistanceAfter: 0, code: 'ZONE_NOT_FOUND', reasonAr };
  }
  const owner = getZoneOwner(w, zoneId);
  if (owner !== actor) {
    const reasonAr = 'لا يمكنك نهب منطقة لا تخضع لسيطرة قواتك';
    setCommandError(w, actor, 'NOT_ZONE_CONTROLLER', reasonAr);
    return { ok: false, treasuryGainB: 0, resistanceAfter: 0, code: 'NOT_ZONE_CONTROLLER', reasonAr };
  }
  if (getZoneSovereign(w, zoneId) === actor) {
    const reasonAr = 'لا يمكن نهب أراضيك الوطنية — النهب مخصص للمناطق المعادية المحتلة فقط';
    setCommandError(w, actor, 'CANNOT_LOOT_OWN_ZONE', reasonAr);
    return { ok: false, treasuryGainB: 0, resistanceAfter: 0, code: 'CANNOT_LOOT_OWN_ZONE', reasonAr };
  }

  const state = ensureZoneOccupation(w, zoneId)!;
  if (state.looted) {
    const reasonAr = 'تم نهب موارد هذه المنطقة بالفعل خلال الاحتلال الحالي';
    setCommandError(w, actor, 'ZONE_ALREADY_LOOTED', reasonAr);
    return {
      ok: false,
      treasuryGainB: 0,
      resistanceAfter: state.resistance,
      code: 'ZONE_ALREADY_LOOTED',
      reasonAr,
    };
  }

  const victim = getZoneSovereign(w, zoneId);
  const urbanBonus = zone.terrain === 'urban' ? 1.35 : zone.hasPort ? 1.15 : 1.0;
  const treasuryGainB = r2(clamp(w.gdpBillions[victim] * 0.012 * urbanBonus, 1.5, 22));

  // Immediate one-time Treasury + Equipment + Strategic Resources windfall
  w.treasury[actor] = r2(w.treasury[actor] + treasuryGainB);
  w.treasury[victim] = r2(Math.max(treasuryFloor(w, victim), w.treasury[victim] - treasuryGainB * 0.45));
  addEquipment(w, actor, 'infantryGear', Math.round(120 * urbanBonus));
  addEquipment(w, actor, 'armor', Math.round(16 * urbanBonus));
  addEquipment(w, actor, 'artillery', Math.round(14 * urbanBonus));
  addEquipment(w, actor, 'supportGear', Math.round(28 * urbanBonus));

  const rBase = actor * STRATEGIC_RESOURCE_COUNT;
  w.resourceStockpile[rBase + STRATEGIC_RESOURCE_INDEX.oil] = r2(
    w.resourceStockpile[rBase + STRATEGIC_RESOURCE_INDEX.oil] + 8,
  );
  w.resourceStockpile[rBase + STRATEGIC_RESOURCE_INDEX.steel] = r2(
    w.resourceStockpile[rBase + STRATEGIC_RESOURCE_INDEX.steel] + 10,
  );
  w.resourceStockpile[rBase + STRATEGIC_RESOURCE_INDEX.aluminum] = r2(
    w.resourceStockpile[rBase + STRATEGIC_RESOURCE_INDEX.aluminum] + 6,
  );

  // Severe costs: World Tension spike, +resistance, -compliance, temporary infra damage & diplomatic hit
  state.looted = true;
  state.lootedDay = w.day;
  state.resistance = r1(clamp(state.resistance + LOOT_RESISTANCE_SPIKE, 0, 100));
  state.compliance = r1(clamp(state.compliance - 15, 0, 100));
  state.infraDamage = r2(clamp(state.infraDamage + 0.35, 0, 0.75));
  w.zoneLogisticsDamage[zoneId] = r2(clamp((w.zoneLogisticsDamage[zoneId] ?? 0) + 0.3, 0, 0.75));

  adjustWorldTension(w, LOOT_WORLD_TENSION_SPIKE, 'zone_looted', { actor, target: victim });
  addRelation(w, actor, victim, -25);
  for (let c = 0; c < w.n; c++) {
    if (c !== actor && c !== victim && w.aiTier[c] === 1) {
      addRelation(w, c, actor, -10);
    }
  }

  w.stats.zonesLooted++;
  const evId = emitEvent(
    w,
    'zone_looted',
    actor,
    victim,
    [getCause(w, actor, CAUSE_SLOT.war)],
    treasuryGainB,
    `${zone.nameAr} (+${treasuryGainB} مليار $ · مقاومة ${Math.round(state.resistance)}%)`,
  );
  setCause(w, actor, CAUSE_SLOT.diplomacy, evId);
  return { ok: true, treasuryGainB, resistanceAfter: state.resistance, code: 'ZONE_LOOTED' };
}

export interface ScorchedEarthResult {
  ok: boolean;
  infraDamage: number;
  destroyedBuildings: number;
  code: string;
  reasonAr?: string;
}

/**
 * Deterministic `scorchedEarth(zoneId)` action:
 * - Defender or retreating force destroys railways, supply hubs, and refineries in a controlled/threatened zone
 *   to starve advancing enemies of supply.
 * - Costs Political Power (25 PP), damages own postwar economy, and raises World Tension (+6).
 */
export function scorchedEarth(w: WorldState, actor: number, zoneId: string): ScorchedEarthResult {
  if (actor < 0 || actor >= w.n) {
    return { ok: false, infraDamage: 0, destroyedBuildings: 0, code: 'INVALID_COUNTRY' };
  }
  const zone = getStrategicZoneById(zoneId);
  if (!zone) {
    const reasonAr = 'المنطقة الاستراتيجية غير موجودة';
    setCommandError(w, actor, 'ZONE_NOT_FOUND', reasonAr);
    return { ok: false, infraDamage: 0, destroyedBuildings: 0, code: 'ZONE_NOT_FOUND', reasonAr };
  }
  const owner = getZoneOwner(w, zoneId);
  if (owner !== actor) {
    const reasonAr = 'لا يمكن تنفيذ سياسة الأرض المحروقة في منطقة خارج سيطرتك';
    setCommandError(w, actor, 'NOT_ZONE_CONTROLLER', reasonAr);
    return { ok: false, infraDamage: 0, destroyedBuildings: 0, code: 'NOT_ZONE_CONTROLLER', reasonAr };
  }

  const zoneThreatened =
    isAtWar(w, actor) ||
    zone.landNeighbors.some((nid) => {
      const nOwner = getZoneOwner(w, nid);
      return nOwner !== actor && findWar(w, actor, nOwner) !== undefined;
    }) ||
    w.activeBattles.some((b) => b.zoneId === zoneId);

  if (!zoneThreatened) {
    const reasonAr = 'الأرض المحروقة تتطلب حالة حرب أو تهديداً عسكرياً مباشراً للمنطقة';
    setCommandError(w, actor, 'ZONE_NOT_THREATENED', reasonAr);
    return { ok: false, infraDamage: 0, destroyedBuildings: 0, code: 'ZONE_NOT_THREATENED', reasonAr };
  }

  const state = ensureZoneOccupation(w, zoneId)!;
  if (state.scorched) {
    const reasonAr = 'تم تطبيق سياسة الأرض المحروقة على هذه المنطقة بالفعل';
    setCommandError(w, actor, 'ZONE_ALREADY_SCORCHED', reasonAr);
    return {
      ok: false,
      infraDamage: state.infraDamage,
      destroyedBuildings: 0,
      code: 'ZONE_ALREADY_SCORCHED',
      reasonAr,
    };
  }

  if (w.politicalPower[actor] < SCORCHED_EARTH_PP_COST) {
    const reasonAr = `القوة السياسية غير كافية للأرض المحروقة (المطلوب ${SCORCHED_EARTH_PP_COST})`;
    setCommandError(w, actor, 'INSUFFICIENT_PP', reasonAr);
    return { ok: false, infraDamage: state.infraDamage, destroyedBuildings: 0, code: 'INSUFFICIENT_PP', reasonAr };
  }

  w.politicalPower[actor] = r2(Math.max(0, w.politicalPower[actor] - SCORCHED_EARTH_PP_COST));

  // Destroy railways, supply hubs, and refineries on the zone's home nation
  const targetNation = getZoneSovereign(w, zoneId);
  const bBase = targetNation * BUILDING_TYPE_COUNT;
  let destroyed = 0;
  const destroyBuilding = (idxOffset: number, maxRemove: number) => {
    const cur = w.buildings[bBase + idxOffset];
    const rem = Math.min(cur, maxRemove);
    if (rem > 0) {
      w.buildings[bBase + idxOffset] = cur - rem;
      destroyed += rem;
    }
  };
  destroyBuilding(BUILDING_INDEX.railwayLevel, 2);
  destroyBuilding(BUILDING_INDEX.supplyHub, 1);
  destroyBuilding(BUILDING_INDEX.refinery, 1);

  // Starve advancing enemies of supply + damage own postwar economy
  state.scorched = true;
  state.scorchedDay = w.day;
  state.infraDamage = r2(clamp(state.infraDamage + 0.55, 0, 0.75));
  w.zoneLogisticsDamage[zoneId] = r2(clamp((w.zoneLogisticsDamage[zoneId] ?? 0) + 0.55, 0, 0.75));

  w.warDamage[targetNation] = clamp(w.warDamage[targetNation] + 0.06, 0, 0.45);
  w.gdpBillions[targetNation] = r2(Math.max(0.5, w.gdpBillions[targetNation] * 0.985));

  adjustWorldTension(w, SCORCHED_WORLD_TENSION_SPIKE, 'scorched_earth', { actor });
  w.stats.scorchedEarthActions++;

  const evId = emitEvent(
    w,
    'scorched_earth',
    actor,
    targetNation === actor ? -1 : targetNation,
    [getCause(w, actor, CAUSE_SLOT.war)],
    destroyed,
    `${zone.nameAr} (تدمير ${destroyed} منشآت سكك/إمداد/مصافٍ)`,
  );
  setCause(w, actor, CAUSE_SLOT.war, evId);
  return { ok: true, infraDamage: state.infraDamage, destroyedBuildings: destroyed, code: 'SCORCHED_EARTH_EXECUTED' };
}

/**
 * Fast O(k) weekly occupation tick (skips immediately when no zones are occupied or scorched).
 * Updates resistance & compliance, applies sabotage to railways/factories and drains garrison manpower
 * when resistance is high.
 */
export function weeklyOccupationTick(w: WorldState): void {
  const controlKeys = Object.keys(w.zoneControl ?? {});
  const occKeys = Object.keys(w.zoneOccupation ?? {});
  if (controlKeys.length === 0 && occKeys.length === 0) return;

  // Ensure every occupied zone has an occupation state record and count occupied zones per occupier
  const occupiedCountByCountry = new Map<number, number>();
  for (const zoneId of controlKeys) {
    const zone = getStrategicZoneById(zoneId);
    if (!zone) continue;
    const owner = w.zoneControl[zoneId];
    if (owner !== getZoneSovereign(w, zoneId)) {
      ensureZoneOccupation(w, zoneId);
      occupiedCountByCountry.set(owner, (occupiedCountByCountry.get(owner) ?? 0) + 1);
    }
  }

  for (const zoneId of Object.keys(w.zoneOccupation)) {
    const state = w.zoneOccupation[zoneId];
    const zone = getStrategicZoneById(zoneId);
    if (!zone) {
      delete w.zoneOccupation[zoneId];
      continue;
    }

    const currentOwner = getZoneOwner(w, zoneId);
    const sovereign = getZoneSovereign(w, zoneId);
    state.originalOwnerIndex = sovereign;
    state.occupierIndex = currentOwner;

    // Home-controlled scorched zone: slowly recovers postwar infraDamage after 60 days
    if (currentOwner === sovereign) {
      state.resistance = 0;
      state.compliance = 100;
      delete state.heldSinceDay;
      delete state.output;
      if (state.infraDamage > 0 && (state.scorchedDay === null || w.day - state.scorchedDay > 60)) {
        state.infraDamage = r2(Math.max(0, state.infraDamage - 0.015));
      }
      if (state.infraDamage <= 0 && !state.scorched) {
        delete w.zoneOccupation[zoneId];
      }
      continue;
    }

    // Occupied enemy zone dynamics — garrison need & resistance scale with total occupied territory
    const occupier = currentOwner;
    const occCount = occupiedCountByCountry.get(occupier) ?? 1;
    const overextMul = getExpansionOverextensionMultiplier(occCount);
    const garrisonNeed = 1 + (occCount - 1) * 0.35;
    const garrisonCount = countGarrisonDivisionsInZone(w, occupier, zoneId);
    const garrisonRatio = clamp(garrisonCount / garrisonNeed, 0, 1.5);
    const atWarWithOrigin = findWar(w, occupier, sovereign) !== undefined;

    if (garrisonCount > 0) {
      const overextResFloor = (overextMul - 1) * 14;
      const targetRes = clamp(18 - state.compliance * 0.16 + (atWarWithOrigin ? 10 : 0) + overextResFloor, 0, 75);
      if (garrisonRatio >= 1) {
        // Sufficient garrison suppresses resistance and steadily builds compliance
        const suppression = 3.2 + Math.min(3, garrisonCount - garrisonNeed) * 1.6;
        if (state.resistance > targetRes) {
          state.resistance = r1(Math.max(targetRes, state.resistance - suppression));
        } else {
          state.resistance = r1(Math.min(targetRes, state.resistance + 0.8 * Math.min(2, overextMul)));
        }
        const complianceGain = 1.6 + Math.min(2, garrisonRatio) * 0.7 - state.resistance * 0.015;
        state.compliance = r1(clamp(state.compliance + Math.max(0.2, complianceGain), 0, 100));
      } else {
        // Under-garrisoned occupied zone in an overextended empire: resistance creeps up
        const overextPush = (overextMul - 1) * 2.5 + (atWarWithOrigin ? 2.4 : 1.1) * (1 - garrisonRatio);
        const netDelta = overextPush - garrisonRatio * 1.4;
        state.resistance = r1(clamp(state.resistance + netDelta, 0, 100));
        state.compliance = r1(clamp(state.compliance + (garrisonRatio * 0.7 - 0.35), 0, 100));
      }
    } else {
      // Ungarrisoned occupied enemy zone: resistance escalates faster per zone when overextended
      const growth = (atWarWithOrigin ? 6.0 : 3.8) * (1 - state.compliance / 200) * Math.min(2.5, overextMul);
      state.resistance = r1(clamp(state.resistance + growth, 0, 100));
      state.compliance = r1(clamp(state.compliance - 0.6 * Math.min(2, overextMul), 0, 100));
    }

    // The fourth of the resource sources: occupied land yields slowly, and only while guarded. Strikes,
    // sabotage and revolt stop it where the guards are too few or resistance runs high.
    const guarded = garrisonRatio >= 1 && state.resistance < STRIKE_RESISTANCE;
    state.output =
      state.resistance >= REVOLT_RESISTANCE
        ? 0
        : clamp((state.output ?? 0) + (guarded ? OUTPUT_GROWTH_PER_WEEK : -OUTPUT_LOSS_PER_WEEK), 0, 100);

    state.heldSinceDay ??= w.day;
    // National revival: a long-occupied nation pushes back harder unless well garrisoned.
    const capitalId = getCountryStrategicZones(sovereign)[0]?.id;
    const nationOccupied = capitalId !== undefined && getZoneOwner(w, capitalId) !== sovereign;
    if (nationOccupied && w.day - state.heldSinceDay >= DORMANT_REVIVAL_DAYS) {
      state.resistance = r1(clamp(state.resistance + REVIVAL_RESISTANCE_PER_WEEK, 0, 100));
    }

    // High resistance (>= 50) drains garrison manpower & sabotages local railways/factories
    if (state.resistance >= 50) {
      const severity = (state.resistance - 45) / 55; // 0.09..1.0
      const manpowerDrain = Math.round((garrisonCount === 0 ? 450 : 180) * severity * Math.min(2.5, overextMul));
      w.manpowerPool[occupier] = Math.max(0, w.manpowerPool[occupier] - manpowerDrain);

      // Mild attrition on garrison divisions if resistance is severe
      if (garrisonCount > 0 && state.resistance >= 70) {
        for (const d of w.divisions[occupier] ?? []) {
          if (d.zoneId === zoneId && d.strength > 15) {
            d.strength = r1(Math.max(15, d.strength - 1.2 * severity));
          }
        }
      }

      // Sabotage local logistics & railways/factories
      state.infraDamage = r2(clamp(state.infraDamage + 0.03 * severity, 0, 0.75));
      w.zoneLogisticsDamage[zoneId] = r2(clamp((w.zoneLogisticsDamage[zoneId] ?? 0) + 0.035 * severity, 0, 0.75));

      if (state.resistance >= 65 && w.weeklyTicks % 2 === 0) {
        const bBase = sovereign * BUILDING_TYPE_COUNT;
        let sabotagedAr = 'شبكة الإمداد';
        if (w.buildings[bBase + BUILDING_INDEX.railwayLevel] > 0) {
          w.buildings[bBase + BUILDING_INDEX.railwayLevel]--;
          sabotagedAr = 'السكك الحديدية';
        } else if (w.buildings[bBase + BUILDING_INDEX.civilianFactory] > 1) {
          w.buildings[bBase + BUILDING_INDEX.civilianFactory]--;
          sabotagedAr = 'مصنع مدني';
        } else if (w.buildings[bBase + BUILDING_INDEX.militaryFactory] > 1) {
          w.buildings[bBase + BUILDING_INDEX.militaryFactory]--;
          sabotagedAr = 'مصنع عسكري';
        }
        w.warDamage[occupier] = clamp(w.warDamage[occupier] + 0.008, 0, 0.45);
        emitEvent(
          w,
          'occupation_sabotage',
          sovereign,
          occupier,
          [getCause(w, occupier, CAUSE_SLOT.war)],
          Math.round(state.resistance),
          `تخريب ${sabotagedAr} في ${zone.nameAr} (مقاومة ${Math.round(state.resistance)}%)`,
        );
      }
    } else if (state.infraDamage > 0 && (!state.scorched || (state.scorchedDay !== null && w.day - state.scorchedDay > 45))) {
      state.infraDamage = r2(Math.max(0, state.infraDamage - 0.02));
    }
  }

  checkRebellions(w);

  // Apply convex weekly administration cost and world tension per occupier (deterministic order)
  const occupiers = Array.from(occupiedCountByCountry.keys()).sort((a, b) => a - b);
  for (const occupier of occupiers) {
    if (occupier < 0 || occupier >= w.n) continue;
    const profile = getExpansionCostProfile(w, occupier);
    if (profile.occupiedZonesCount <= 0) continue;

    // Treasury administration cost (overflowing onto sovereign debt if treasury is depleted)
    const prevTreasury = w.treasury[occupier];
    w.treasury[occupier] = r2(Math.max(treasuryFloor(w, occupier), prevTreasury - profile.totalWeeklyAdminCostB));
    if (prevTreasury < profile.totalWeeklyAdminCostB) {
      const uncovered = profile.totalWeeklyAdminCostB - Math.max(0, prevTreasury);
      const debtHit = clamp((uncovered / Math.max(10, w.gdpBillions[occupier])) * 100, 0, 1.5);
      w.debtToGdp[occupier] = clamp(w.debtToGdp[occupier] + debtHit, 0, 300);
    }

    // Overextension administrative drag on Political Power when occupying multiple zones
    if (profile.occupiedZonesCount > 1) {
      const ppDrain = r2((profile.occupiedZonesCount - 1) * 0.14 * profile.overextensionMultiplier);
      w.politicalPower[occupier] = r2(Math.max(0, w.politicalPower[occupier] - ppDrain));
    }

    // World tension rises faster per zone as total occupied territory expands
    if (profile.totalWeeklyWorldTension > 0) {
      adjustWorldTension(w, profile.totalWeeklyWorldTension, 'occupation', { actor: occupier });
    }
  }
}
