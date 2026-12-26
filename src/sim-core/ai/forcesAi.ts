/**
 * The AI's buildings, fleets, air wings, mercenaries, terrain training and contracts, all through the same functions, limits and
 * prices as the player's orders. Runs once a month per nation.
 */
import { buildZoneWork, ZONE_WORK_DEFS } from '../construction';
import { assignAirMission, getAirbaseCapacity, recallAirMission } from '../air';
import { powerDemand, powerSupply } from '../power';
import { aiRepairOccupied } from '../warRuins';
import { bestPlant, plantOutput } from '../plants';
import { BUILDING_DEFS, getAvailableCivilianFactories, getBuildingCount, getBuildingSlotsUsed, getEffectiveBuildingSlotsMax, getQueueBuildingQuote, projectLimit, queueBuilding } from '../construction';
import {
  dismissMercenaryContract,
  getActiveMercenaryContracts,
  getHireMercenaryQuote,
  hireMercenaryContract,
} from '../mercenaries';
import { estimate } from '../fogOfWar';
import { deployFleet, getDeployedFleetShips, primarySeaZoneForCountry, setFleetMission } from '../naval';
import { getEquipmentCount } from '../equipment';
import { getCountryStrategicZones, getZoneOwner } from '../theater';
import { MERCENARY_CONTRACT_TYPES, type BuildingType, type NavalFleet, type WorldState } from '../types';
import { COUNTRIES } from '../../data';
import { enemiesAtWar, MAX_DEBT_PCT, threat } from './assess';
import { aiEconomy } from './economyAi';
import { aiGovernment } from './govAi';
import { mayInvest } from './plan';
import { aiTerrainPrep } from './terrainAi';

/** Cash the AI keeps back: it builds only with this many times the price in hand. */
const BUILD_CASH_FACTOR = 4;
const RACE_CASH_FACTOR = 2.5;
/** Factories the AI wants on each project before it opens another. */
const FAIR_CREW = 3;

function aiBuild(w: WorldState, c: number, atWar: boolean): void {
  if (w.debtToGdp[c] > MAX_DEBT_PCT || !mayInvest(w, c)) return;
  // As many projects as it can work on, while each still gets a fair crew.
  const wanted = Math.min(projectLimit(w, c), Math.max(1, Math.floor(getAvailableCivilianFactories(w, c) / FAIR_CREW)));
  while (w.buildQueue[c].length < wanted && aiBuildOne(w, c, atWar));
}

/** Electricity runs short with what is under construction: the plant is started before that. */
function needsPlant(w: WorldState, c: number): boolean {
  let demand = powerDemand(w, c);
  let supply = powerSupply(w, c);
  for (const q of w.buildQueue[c]) {
    demand += BUILDING_DEFS[q.type].powerDemand;
    if (q.type === 'powerPlant') supply += plantOutput(w, c, q.plant ?? 'regular');
  }
  return supply < demand + POWER_MARGIN;
}
/** Units of electricity the AI wants to spare: about two factories. */
const POWER_MARGIN = 2.5;

function aiBuildOne(w: WorldState, c: number, atWar: boolean): boolean {
  const fighters = getEquipmentCount(w, c, 'fighters');
  const coming = (type: BuildingType) => w.buildQueue[c].filter((q) => q.type === type).length;
  const wants: BuildingType[] = [];
  // Factories without electricity are worth less than a power plant.
  if (needsPlant(w, c)) wants.push('powerPlant');
  if (atWar || threat(w, c) > 0.75) {
    if (fighters > getAirbaseCapacity(w, c) && coming('airbase') === 0) wants.push('airbase');
    if (coming('militaryFactory') === 0) wants.push('militaryFactory');
  }
  // A nation behind its rivals builds before it saves.
  const racing = w.aiPlans[c]?.kind === 'catchUp' && w.aiPlans[c].behind.includes('factories');
  // One of each in turn: whichever of the two the nation has fewer of.
  wants.push(
    getBuildingCount(w, c, 'civilianFactory') + coming('civilianFactory') <= (getBuildingCount(w, c, 'railwayLevel') + coming('railwayLevel')) * 4
      ? 'civilianFactory'
      : 'railwayLevel',
    'civilianFactory',
  );
  for (const type of wants) {
    const plant = type === 'powerPlant' ? bestPlant(w, c, w.powerShortDays[c] > 0, getEffectiveBuildingSlotsMax(w, c) - getBuildingSlotsUsed(w, c)) : undefined;
    const quote = getQueueBuildingQuote(w, c, type, plant);
    if (quote.canQueue && w.treasury[c] >= quote.treasuryCostB * (racing ? RACE_CASH_FACTOR : BUILD_CASH_FACTOR) && queueBuilding(w, c, type, plant)) return true;
  }
  return false;
}

function aiNavy(w: WorldState, c: number, enemies: number[]): void {
  const own: NavalFleet[] = w.fleets.filter((f) => f.countryIndex === c);
  const home = primarySeaZoneForCountry(w.ids[c], COUNTRIES[c]?.geoRegion ?? 'mena');
  if (own.length === 0) {
    const out = getDeployedFleetShips(w, c);
    const warships = getEquipmentCount(w, c, 'warships') - out.warships;
    const transports = getEquipmentCount(w, c, 'transportShips') - out.transportShips;
    if (warships < 1) return;
    // Half the navy puts to sea; the rest stays in port.
    deployFleet(w, c, home, Math.ceil(warships / 2), Math.floor(transports / 2), 'supremacy');
    return;
  }
  const enemy = enemies[0];
  const goal =
    enemy === undefined ? home : primarySeaZoneForCountry(w.ids[enemy], COUNTRIES[enemy]?.geoRegion ?? 'mena');
  const mission = enemy === undefined ? 'supremacy' : 'raidConvoys';
  for (const f of own) {
    if (f.mission !== mission || (f.seaZoneId !== goal && !f.path)) setFleetMission(w, c, f.id, mission, goal);
  }
}

/** Where the air force is needed: the war zones, or nowhere in peacetime. */
function aiAir(w: WorldState, c: number, enemies: number[]): void {
  const target =
    enemies.length === 0
      ? undefined
      : (w.activeBattles.find((b) => b.attackerIndex === c || b.defenderIndex === c)?.zoneId ??
        enemies
          .flatMap((e) => getCountryStrategicZones(e))
          .find(
            (z) =>
              enemies.includes(getZoneOwner(w, z.id)) &&
              z.landNeighbors.some((n) => getZoneOwner(w, n) === c || w.divisions[c].some((d) => d.zoneId === n)),
          )?.id);
  for (const a of w.airAssignments.filter((x) => x.countryIndex === c)) {
    if (a.targetZoneId !== target) recallAirMission(w, c, a.id);
  }
  if (!target) return;
  const half = Math.floor(getAirbaseCapacity(w, c) / 2);
  if (getEquipmentCount(w, c, 'fighters') >= 1) assignAirMission(w, c, target, 'airSuperiority', half, 0);
  if (getEquipmentCount(w, c, 'casBombers') >= 1) assignAirMission(w, c, target, 'cas', 0, half);
}

/** Contracts are for serious wars, against an army at least a third of one's own, and end with the war. */
function aiMercenaries(w: WorldState, c: number, enemies: number[]): void {
  const active = getActiveMercenaryContracts(w, c);
  if (enemies.length === 0) {
    for (const contract of active) dismissMercenaryContract(w, c, contract.id);
    return;
  }
  // The size of the enemy army is an intelligence estimate, not the true count.
  const enemyDivisions = enemies.reduce((sum, e) => sum + estimate(w, c, e, w.divisions[e].length).guess, 0);
  if (enemyDivisions * 3 < w.divisions[c].length || w.debtToGdp[c] > MAX_DEBT_PCT) return;
  for (const type of MERCENARY_CONTRACT_TYPES) {
    const quote = getHireMercenaryQuote(w, c, type);
    if (quote.canHire && w.treasury[c] >= quote.upfrontCostB + quote.monthlyUpkeepB * 6) {
      hireMercenaryContract(w, c, type);
      return;
    }
  }
}

/** One bridge or military road at a time, in a zone facing an enemy (or a threatening neighbour). */
function aiZoneWorks(w: WorldState, c: number, enemies: number[]): void {
  if (w.zoneWorks.some((z) => z.builder === c && z.daysLeft > 0)) return;
  const rivals = enemies.length > 0 ? enemies : w.adjacency[c].filter((nb) => threat(w, c) > 0.75 && nb !== c);
  if (rivals.length === 0) return;
  for (const zone of getCountryStrategicZones(c)) {
    if (getZoneOwner(w, zone.id) !== c) continue;
    if (!zone.landNeighbors.some((n) => rivals.includes(getZoneOwner(w, n)))) continue;
    for (const type of ['bridge', 'militaryRoad'] as const) {
      // Peacetime projects wait for spare money.
      if (enemies.length === 0 && w.treasury[c] < ZONE_WORK_DEFS[type].costB * 4) continue;
      if (buildZoneWork(w, c, zone.id, type).ok) return;
    }
  }
}

export function aiForces(w: WorldState, c: number): void {
  // Refused orders are the AI's own business, not messages for the screen.
  const error = w.lastCommandError;
  const enemies = enemiesAtWar(w, c);
  aiBuild(w, c, enemies.length > 0);
  aiRepairOccupied(w, c);
  aiNavy(w, c, enemies);
  aiAir(w, c, enemies);
  aiMercenaries(w, c, enemies);
  if (mayInvest(w, c)) {
    aiZoneWorks(w, c, enemies);
    aiTerrainPrep(w, c, enemies);
  }
  aiEconomy(w, c, enemies.length > 0);
  aiGovernment(w, c, enemies.length > 0);
  w.lastCommandError = error;
}
