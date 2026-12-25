/**
 * Pure Headless Air Zones, Air Superiority & Close Air Support (CAS) Engine (Phase 3-B).
 * - Assigns fighters (Air Superiority) and casBombers (CAS) to theater land or sea zones
 *   bounded by available equipmentStockpile and airbase capacity.
 * - Computes deterministic air superiority (0..1) and CAS ground-battle & logistics-interdiction effects,
 *   countered by enemy fighters, antiAir, and radar detection.
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { multiroleShares, researchMul, researchValue } from './researchValues';
import { weaponCover } from './weapons';
import { emitEvent, getCause, setCause } from './causality';
import { getBuildingCombatBonuses, getBuildingCount } from './construction';
import { addEquipment, getEquipmentCount } from './equipment';
import {
  CAUSE_SLOT,
  type AirMissionType,
  type AirZoneAssignment,
  type WorldState,
} from './types';
import { clamp, findWar } from './util';

export const AIRCRAFT_PER_AIRBASE = 60;
export const MIN_AIRBASE_CAPACITY = 40;
/** Fixed year-2000 national capacity on top of the buildings (not saved: derived from the nation). */
export const NATIONAL_AIR_ALLOWANCE: Readonly<Record<string, number>> = {
  USA: 1860,
  RUS: 920,
  CHN: 970,
  SAU: 120,
  EGY: 230,
  TUR: 170,
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Total aircraft capacity supported by a nation's airbases. */
export function getAirbaseCapacity(w: WorldState, c: number): number {
  if (c < 0 || c >= w.n) return 0;
  const buildings = Math.max(MIN_AIRBASE_CAPACITY, getBuildingCount(w, c, 'airbase') * AIRCRAFT_PER_AIRBASE);
  return buildings + (NATIONAL_AIR_ALLOWANCE[w.ids[c]] ?? 0);
}

/** Counts currently deployed aircraft across all active air zone assignments for a country. */
export function getAssignedAirTotals(
  w: WorldState,
  c: number,
): { fighters: number; casBombers: number; total: number } {
  let fighters = 0;
  let casBombers = 0;
  if (w.airAssignments) {
    for (const a of w.airAssignments) {
      if (a.countryIndex === c) {
        fighters += a.fighters;
        casBombers += a.casBombers;
      }
    }
  }
  return { fighters, casBombers, total: fighters + casBombers };
}

function setAirCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  if (c < 0 || c >= w.n) return;
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

/** Aircraft a nation can send on each mission, its multirole fighters included. */
export function missionAircraft(w: WorldState, c: number): { fighters: number; casBombers: number } {
  const multirole = getEquipmentCount(w, c, 'multirole');
  const shares = multiroleShares(w, c);
  return {
    fighters: Math.floor(getEquipmentCount(w, c, 'fighters') + multirole * shares.fighters),
    casBombers: Math.floor(getEquipmentCount(w, c, 'casBombers') + multirole * shares.cas),
  };
}

/**
 * Assigns fighters and/or CAS bombers to a land or sea zone up to airbase capacity and stockpile availability.
 * Air Superiority missions deploy fighters only; CAS missions deploy CAS bombers only.
 */
export function assignAirMission(
  w: WorldState,
  c: number,
  targetZoneId: string,
  mission: AirMissionType,
  fightersRaw: number,
  casBombersRaw: number,
): AirZoneAssignment | null {
  if (c < 0 || c >= w.n || !targetZoneId) {
    setAirCommandError(w, c, 'AIR_ASSIGN_INVALID', 'تعذر إرسال السرب الجوي: منطقة الهدف غير صالحة.');
    return null;
  }

  const cap = getAirbaseCapacity(w, c);
  const existing = w.airAssignments.find(
    (a) => a.countryIndex === c && a.targetZoneId === targetZoneId && a.mission === mission,
  );
  const assigned = getAssignedAirTotals(w, c);
  const prevFighters = existing?.fighters ?? 0;
  const prevCas = existing?.casBombers ?? 0;

  // Multirole aircraft fly air-superiority missions too.
  const { fighters: stockFighters, casBombers: stockCas } = missionAircraft(w, c);

  const availFighters = Math.max(0, stockFighters - (assigned.fighters - prevFighters));
  const availCas = Math.max(0, stockCas - (assigned.casBombers - prevCas));
  const availCap = Math.max(0, cap - (assigned.total - prevFighters - prevCas));

  let fighters = mission === 'airSuperiority' ? Math.floor(clamp(fightersRaw, 0, availFighters)) : 0;
  let casBombers = mission === 'cas' ? Math.floor(clamp(casBombersRaw, 0, availCas)) : 0;

  if (fighters + casBombers > availCap) {
    const scale = availCap / Math.max(1, fighters + casBombers);
    fighters = Math.floor(fighters * scale);
    casBombers = Math.floor(casBombers * scale);
  }
  if (fighters <= 0 && casBombers <= 0) {
    setAirCommandError(
      w,
      c,
      'AIR_ASSIGN_NO_CAPACITY',
      'لا توجد طائرات متاحة أو سعة كافية في القواعد الجوية لهذه المهمة.',
    );
    return null;
  }

  if (existing) {
    existing.fighters = fighters;
    existing.casBombers = casBombers;
    return existing;
  }

  const assignment: AirZoneAssignment = {
    id: w.nextAirAssignmentId++,
    countryIndex: c,
    targetZoneId,
    mission,
    fighters,
    casBombers,
  };
  w.airAssignments.push(assignment);
  return assignment;
}

export function recallAirMission(w: WorldState, c: number, assignmentId: number): boolean {
  const idx = w.airAssignments.findIndex((a) => a.id === assignmentId && a.countryIndex === c);
  if (idx < 0) {
    setAirCommandError(w, c, 'AIR_RECALL_NOT_FOUND', 'تعذر استدعاء السرب: المهمة الجوية غير موجودة.');
    return false;
  }
  w.airAssignments.splice(idx, 1);
  return true;
}

/**
 * Deterministic Air Superiority ratio (0..1) for country `c` over `targetZoneId`.
 * Compares friendly fighters (+ radar bonus) against hostile fighters (+ enemy radar/antiAir).
 */
export function getAirSuperiority(w: WorldState, c: number, targetZoneId: string): number {
  if (c < 0 || c >= w.n || !w.airAssignments || w.airAssignments.length === 0) return 0;

  let friendlyFighters = 0;
  let hostileFighters = 0;
  const stealth = researchValue(w, c, 'stealth') > 0;

  for (const a of w.airAssignments) {
    if (a.targetZoneId !== targetZoneId || a.fighters <= 0) continue;
    if (a.countryIndex === c) {
      const radarBoost = 1 + getBuildingCombatBonuses(w, c).radarIntelBonus * 0.01;
      friendlyFighters += a.fighters * radarBoost * researchMul(w, c, 'airCombat');
    } else if (findWar(w, c, a.countryIndex) || w.relations[c * w.n + a.countryIndex] < -20) {
      // Radars do not see stealth fighters.
      const enemyRadar = stealth ? 1 : 1 + getBuildingCombatBonuses(w, a.countryIndex).radarIntelBonus * 0.01;
      hostileFighters += a.fighters * enemyRadar * researchMul(w, a.countryIndex, 'airCombat');
    }
  }

  if (friendlyFighters <= 0) return 0;
  if (hostileFighters <= 0) return 1.0;
  return r2(friendlyFighters / (friendlyFighters + hostileFighters));
}

export interface CasBattleEffect {
  /** Multiplier bonus to friendly ground battle damage (0..0.45). */
  damageBonus: number;
  /** Logistics/railway disruption inflicted on enemy zone (0..0.12 per battle tick). */
  logisticsDamage: number;
  /** Deterministic CAS bomber losses inflicted by enemy fighters, antiAir & radar. */
  casLosses: number;
}

/**
 * Computes Close Air Support (CAS) impact for `attacker` striking `defender` in `zoneId`.
 * Countered deterministically by enemy fighters, antiAir, and radar detection.
 */
export function computeCasBattleEffect(
  w: WorldState,
  attacker: number,
  defender: number,
  zoneId: string,
): CasBattleEffect {
  if (!w.airAssignments || w.airAssignments.length === 0) {
    return { damageBonus: 0, logisticsDamage: 0, casLosses: 0 };
  }

  let casCount = 0;
  let defenderFighters = 0;
  for (const a of w.airAssignments) {
    if (a.targetZoneId !== zoneId) continue;
    if (a.countryIndex === attacker && a.mission === 'cas') {
      casCount += a.casBombers;
    } else if (a.countryIndex === defender && a.fighters > 0) {
      defenderFighters += a.fighters;
    }
  }
  if (casCount <= 0) return { damageBonus: 0, logisticsDamage: 0, casLosses: 0 };

  const defBld = getBuildingCombatBonuses(w, defender);
  const airSup = getAirSuperiority(w, attacker, zoneId);
  const fighterCounter = clamp(defenderFighters / Math.max(10, casCount * 1.6), 0, 0.72);
  const aaCounter = clamp(
    defBld.antiAirInterceptBonus * 0.75 + defBld.radarIntelBonus * 0.006 + weaponCover(w, defender, 'antiAir') * 0.2 * researchMul(w, defender, 'antiAir'),
    0,
    0.7,
  );
  const survivalFactor = clamp(1 - fighterCounter * 0.65 - aaCounter * 0.55, 0.12, 1.0);
  const airSupMul = 0.65 + airSup * 0.55;

  const rawPower = clamp(casCount / 110, 0.04, 0.45);
  const damageBonus = r2(clamp(rawPower * survivalFactor * airSupMul, 0, 0.45) * researchMul(w, attacker, 'groundStrike'));
  const logisticsDamage = r2(clamp(damageBonus * 0.18, 0, 0.08));
  const casLosses = r2(
    clamp(casCount * (fighterCounter * 0.04 + aaCounter * 0.03), 0, Math.min(casCount, 8)) * (1 - researchValue(w, attacker, 'strikeLosses') / 100),
  );

  return { damageBonus, logisticsDamage, casLosses };
}

/** Applies CAS attrition and logistics damage during an active ground battle tick. */
export function applyCasStrikeInBattle(
  w: WorldState,
  attacker: number,
  defender: number,
  zoneId: string,
): CasBattleEffect {
  const eff = computeCasBattleEffect(w, attacker, defender, zoneId);
  if (eff.damageBonus <= 0 && eff.casLosses <= 0) return eff;

  if (eff.logisticsDamage > 0) {
    const prev = w.zoneLogisticsDamage[zoneId] ?? 0;
    w.zoneLogisticsDamage[zoneId] = r2(clamp(prev + eff.logisticsDamage, 0, 0.45));
    w.stats.casStrikes++;
  }

  if (eff.casLosses > 0) {
    // Multirole fighters on strike missions are lost once the bombers run out.
    const bombers = Math.min(eff.casLosses, getEquipmentCount(w, attacker, 'casBombers'));
    addEquipment(w, attacker, 'casBombers', -bombers);
    if (eff.casLosses > bombers) addEquipment(w, attacker, 'multirole', bombers - eff.casLosses);
    let rem = eff.casLosses;
    for (const a of w.airAssignments) {
      if (a.countryIndex === attacker && a.targetZoneId === zoneId && a.mission === 'cas' && rem > 0) {
        const lost = Math.min(a.casBombers, Math.ceil(rem));
        a.casBombers = Math.max(0, a.casBombers - lost);
        rem -= lost;
      }
    }
    w.airAssignments = w.airAssignments.filter((a) => a.fighters > 0 || a.casBombers > 0);
  }

  if (eff.damageBonus >= 0.15 && w.day % 5 === 0) {
    const id = emitEvent(
      w,
      'cas_strike',
      attacker,
      defender,
      [getCause(w, attacker, CAUSE_SLOT.war)],
      Math.round(eff.damageBonus * 100),
      zoneId,
    );
    setCause(w, attacker, CAUSE_SLOT.war, id);
  }

  return eff;
}

/** Weekly deterministic air maintenance tick: decays zone logistics damage & clamps assignments to stockpile. */
export function weeklyAirTick(w: WorldState): void {
  // Gently repair CAS-damaged railways/supply hubs each week
  for (const zId of Object.keys(w.zoneLogisticsDamage)) {
    const next = r2(w.zoneLogisticsDamage[zId] - 0.04);
    if (next <= 0.005) {
      delete w.zoneLogisticsDamage[zId];
    } else {
      w.zoneLogisticsDamage[zId] = next;
    }
  }

  if (!w.airAssignments || w.airAssignments.length === 0) return;
  for (const a of w.airAssignments) {
    const { fighters: maxF, casBombers: maxC } = missionAircraft(w, a.countryIndex);
    if (a.fighters > maxF) a.fighters = maxF;
    if (a.casBombers > maxC) a.casBombers = maxC;
  }
  w.airAssignments = w.airAssignments.filter((a) => a.fighters > 0 || a.casBombers > 0);
}
