/** Battles between equal armies, to measure the balance of attack and defense (scripts/battle-lab.ts). */
import { getLandTiles, getTile } from '../data/tiles';
import { dailyTheaterAndCombatTick, MAX_ENTRENCH_DAYS, startOrJoinGroundBattle } from './combat';
import { BUILDING_INDEX, BUILDING_TYPE_COUNT, EQUIPMENT_INDEX, EQUIPMENT_TYPE_COUNT } from './types';
import { deployTrainedDivision } from './divisions';
import { createRng, nextFloat } from './rng';
import { startWar } from './actions';
import { getZoneOwner } from './theater';
import { PER_DIVISION } from './weapons';
import type { DivisionUnit, EquipmentType, WorldState, ZoneTerrain } from './types';
import { createWorld } from './world';

export interface LabScenario {
  id: string;
  terrain: ZoneTerrain;
  river?: boolean;
  /** The defender has dug in for the full time. */
  entrenched?: boolean;
  landing?: boolean;
  /** The attacker has what this ground asks for. */
  equipped?: boolean;
}

const both = (s: LabScenario): LabScenario[] => [s, { ...s, id: `${s.id}+equipped`, equipped: true }];

export const SCENARIOS: readonly LabScenario[] = [
  { id: 'plains', terrain: 'plains' },
  ...both({ id: 'entrenched', terrain: 'plains', entrenched: true }),
  ...both({ id: 'river', terrain: 'plains', river: true }),
  ...both({ id: 'mountain', terrain: 'mountain' }),
  ...both({ id: 'desert', terrain: 'desert' }),
  ...both({ id: 'urban', terrain: 'urban' }),
  ...both({ id: 'coastal', terrain: 'coastal' }),
  ...both({ id: 'landing', terrain: 'coastal', landing: true }),
  { id: 'mountain+entrenched', terrain: 'mountain', entrenched: true },
];

export interface LabResult {
  battles: number;
  attackerWinPct: number;
  averageDays: number;
}

/** A border: the tile attacked, and the one the attack comes from. */
interface Ground {
  from: string;
  to: string;
}

function groundsFor(w: WorldState, s: LabScenario): Ground[] {
  const out: Ground[] = [];
  for (const to of getLandTiles()) {
    if (to.terrain !== s.terrain) continue;
    const defender = getZoneOwner(w, to.zoneId);
    // The defender needs somewhere to fall back to.
    if (!to.neighbors.some((n) => getZoneOwner(w, getTile(n)!.zoneId) === defender)) continue;
    for (const from of to.neighbors) {
      if (getZoneOwner(w, getTile(from)!.zoneId) === defender) continue;
      if (to.riverNeighbors.includes(from) === Boolean(s.river)) out.push({ from, to: to.id });
    }
  }
  return out;
}

/** Takes away everything that makes one nation better than another. */
function makeEqual(w: WorldState): void {
  w.equipmentStockpile.fill(0);
  w.industryLevel.fill(1);
  w.customTankStats.fill(null);
  w.missiles.fill(0);
  // Under occupation no ordinary war can start on that border.
  w.palestine.status = 'free';
  for (let c = 0; c < w.n; c++) {
    w.buildings[c * BUILDING_TYPE_COUNT + BUILDING_INDEX.landFort] = 0;
    w.research[c].done = [];
    w.generals[c] = [];
  }
}

const EQUIPMENT_FOR: Partial<Record<ZoneTerrain | 'river', 'mountain' | 'desert' | 'river'>> = {
  mountain: 'mountain',
  desert: 'desert',
  river: 'river',
};

/** What the ground asks for: its kit and training; marines on a beach; air power against cities and trenches. */
function equip(w: WorldState, s: LabScenario, c: number, divs: DivisionUnit[], zoneId: string): void {
  const kit = EQUIPMENT_FOR[s.river ? 'river' : s.terrain];
  for (const d of divs) {
    if (kit) Object.assign(d, { terrainKit: kit, terrainTraining: kit });
    if (s.landing) d.stats.terrainBonus.amphibious = 0.4;
  }
  // Helicopters and the air help on every ground but the open desert and the river.
  if (kit && kit !== 'mountain') return;
  const give = (type: EquipmentType, amount: number) => (w.equipmentStockpile[c * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX[type]] = amount);
  give('attackHeli', divs.length * PER_DIVISION.attackHeli!);
  w.airAssignments.push({ id: 1, countryIndex: c, targetZoneId: zoneId, mission: 'airSuperiority', fighters: 20, casBombers: 0 });
}

export function measureEqualBattles(s: LabScenario, battles: number, seed = 1): LabResult {
  const w = createWorld(seed);
  makeEqual(w);
  const grounds = groundsFor(w, s);
  const owners = { ...w.zoneControl };
  const rng = createRng(seed);
  let wins = 0;
  let days = 0;
  for (let i = 0; i < battles; i++) {
    // A captured border is given back before the next battle.
    Object.assign(w, { wars: [], activeBattles: [], airAssignments: [], peaceConferences: [], tileControl: {}, zoneOccupation: {}, annexedZones: {}, zoneControl: { ...owners }, events: [], causalLinks: [] });
    w.equipmentStockpile.fill(0);
    for (let c = 0; c < w.n; c++) w.divisions[c] = [];
    const { from, to } = grounds[Math.floor(nextFloat(rng) * grounds.length)];
    const zone = getTile(to)!.zoneId;
    const a = getZoneOwner(w, getTile(from)!.zoneId);
    const d = getZoneOwner(w, zone);
    startWar(w, a, d, [], 0.8);
    for (let c = 0; c < w.n; c++) w.divisions[c] = [];

    const ready = (div: DivisionUnit) => {
      div.strength = 80 + nextFloat(rng) * 20;
      div.organization *= 0.8 + nextFloat(rng) * 0.2;
      return div;
    };
    const army = Array.from({ length: 1 + Math.floor(nextFloat(rng) * 4) }, () => (nextFloat(rng) < 0.7 ? 'infantry_div' : 'armored_bde'));
    const attackers = army.map((t) => ready(Object.assign(deployTrainedDivision(w, a, t, '', getTile(from)!.zoneId), { tileId: from })));
    for (const t of army) ready(Object.assign(deployTrainedDivision(w, d, t, '', zone), { tileId: to, entrenchDays: s.entrenched ? MAX_ENTRENCH_DAYS : 0 }));
    if (s.equipped) equip(w, s, a, attackers, zone);
    for (const div of attackers) {
      Object.assign(div, { targetZoneId: zone, path: [to], moveProgress: 100 });
      startOrJoinGroundBattle(w, div, zone, d, Boolean(s.landing), false, to);
    }
    const resolved = w.stats.battlesResolved;
    let day = 0;
    while (w.stats.battlesResolved === resolved && day < 200) {
      w.day++;
      day++;
      dailyTheaterAndCombatTick(w);
    }
    days += day;
    if (w.events.some((e) => e.kind === 'battle_resolved' && e.value === 100)) wins++;
  }
  return { battles, attackerWinPct: (wins / battles) * 100, averageDays: days / battles };
}
