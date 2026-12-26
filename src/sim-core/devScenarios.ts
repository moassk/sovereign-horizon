/**
 * Ready situations for testing (E13). Each starts a new campaign with a fixed seed and is built only
 * from developer commands, one step after another; a step may read what the last one left.
 */
import { getTile, getZoneTiles } from '../data/tiles';
import { getCountryStrategicZones, getNationZones, getZoneOwner } from './theater';
import { capitulationProgress } from './peaceConference';
import { createWorld } from './world';
import { evaluateNemesis } from './ai/nemesis';
import type { DevCommand, DevScenarioId } from './devTypes';
import type { WorldState } from './types';

type Order = DevCommand extends infer C ? (C extends DevCommand ? Omit<C, 'country'> : never) : never;
type Step = (w: WorldState) => Order[];

interface Scenario {
  player: string;
  seed: number;
  steps: Step[];
}

const id = (w: WorldState, nation: string) => w.index[nation];
const infantry = (w: WorldState, nation: number) => w.divisionTemplates[nation][0].id;

/** Occupies zones of `loser`, far ones last, while it still stays short of surrender. */
const occupyUntil = (winner: string, loser: string, capitalToo: boolean): Step => (w) => {
  const [win, lose] = [id(w, winner), id(w, loser)];
  const zones = getNationZones(w, lose);
  const share = capitalToo ? 0.65 : 0.75;
  const list = capitalToo ? zones : zones.slice(1).reverse();
  const orders: Order[] = [];
  for (const [i, z] of list.entries()) {
    if (!capitalToo && (i + 1) / zones.length >= share) break;
    orders.push({ type: 'devSetZoneOwner', zoneId: z.id, nation: win, mode: 'occupied' });
    if (capitalToo && (i + 1) / zones.length >= share) break;
  }
  return orders;
};

/** Zones that touch a zone on the ground, tile by tile. */
const touching = (zoneId: string): string[] => [
  ...new Set(getZoneTiles(zoneId).flatMap((t) => t.neighbors.map((n) => getTile(n)!.zoneId)).filter((z) => z !== zoneId)),
];

/** An inland zone of the enemy, not its capital, that few of its own zones touch. */
function pocketZone(w: WorldState, enemy: number): { zone: string; around: string[] } {
  const own = getCountryStrategicZones(enemy).slice(1).filter((z) => !z.hasPort);
  const around = (z: string) => touching(z).filter((n) => getZoneOwner(w, n) === enemy);
  return own
    .map((z) => ({ zone: z.id, around: around(z.id) }))
    .filter((p) => p.around.length > 0)
    .sort((a, b) => a.around.length - b.around.length || (a.zone < b.zone ? -1 : 1))[0];
}

const SCENARIOS: Partial<Record<DevScenarioId, Scenario>> = {
  iraq_2003: {
    player: 'SAU',
    seed: 20130001,
    steps: [() => [{ type: 'devAdvanceTo', date: '2003-03-22' }]],
  },
  player_loses_war: {
    player: 'SAU',
    seed: 20130002,
    steps: [
      (w) => [{ type: 'devStartWar', a: id(w, 'IRQ'), b: id(w, 'SAU') }],
      (w) => w.divisions[id(w, 'SAU')].map((d) => ({ type: 'devSetDivision', divisionId: d.id, organization: 2, strength: 10 })),
      occupyUntil('IRQ', 'SAU', false),
      (w) => [{ type: 'devAddDivision', nation: id(w, 'IRQ'), templateId: infantry(w, id(w, 'IRQ')), count: 12 }],
    ],
  },
  player_is_subject: {
    player: 'SAU',
    seed: 20130003,
    steps: [
      (w) => [{ type: 'devStartWar', a: id(w, 'IRQ'), b: id(w, 'SAU') }],
      (w) => [{ type: 'devOpenPeace', loser: id(w, 'SAU') }],
      () => [{ type: 'devAdvance', days: 1 }],
    ],
  },
  stability_20: {
    player: 'SAU',
    seed: 20130004,
    steps: [(w) => [{ type: 'devSetNation', nation: w.player, values: { stability: 20 } }]],
  },
  near_collapse: {
    player: 'IRQ',
    seed: 20130005,
    // Low stability is counted day by day, so it is held down until 160 of the 180 days are behind.
    steps: Array.from({ length: 16 }, (): Step[] => [
      (w) => [{ type: 'devSetNation', nation: w.player, values: { stability: 1 } }],
      () => [{ type: 'devAdvance', days: 10 }],
    ]).flat(),
  },
  near_victory: {
    player: 'SAU',
    seed: 20130006,
    steps: [
      (w) => [{ type: 'devSetNation', nation: w.player, values: { treasury: 100_000, debt: 0, stability: 90 } }],
      (w) => Array.from({ length: 6 }, (): Order => ({ type: 'devAddDivision', nation: w.player, templateId: infantry(w, w.player), count: 50 })),
      (w) => (['strait_of_hormuz', 'bab_el_mandeb'] as const).map((seaZoneId) => ({ type: 'devAddShips', nation: w.player, seaZoneId, count: 200 })),
      () => [{ type: 'devAdvance', days: 370 }],
    ],
  },
  big_battle: {
    player: 'SAU',
    seed: 20130007,
    steps: [
      (w) => [{ type: 'devStartWar', a: id(w, 'IRQ'), b: id(w, 'SAU') }],
      (w) => {
        const [sau, irq] = [id(w, 'SAU'), id(w, 'IRQ')];
        const [mine, theirs] = borderPair(w, sau, irq);
        return [
          { type: 'devAddDivision', nation: sau, templateId: infantry(w, sau), zoneId: mine, count: 8 },
          { type: 'devAddDivision', nation: irq, templateId: infantry(w, irq), zoneId: theirs, count: 30 },
        ];
      },
      () => [{ type: 'devAdvance', days: 10 }],
    ],
  },
  encirclement: {
    player: 'SAU',
    seed: 20130008,
    steps: [
      (w) => [{ type: 'devStartWar', a: id(w, 'SAU'), b: id(w, 'IRQ') }],
      (w) => pocketZone(w, id(w, 'IRQ')).around.map((zoneId) => ({ type: 'devSetZoneOwner', zoneId, nation: w.player, mode: 'occupied' })),
      (w) => {
        const irq = id(w, 'IRQ');
        const pocket = getCountryStrategicZones(irq).slice(1).find((z) => !z.hasPort && getZoneOwner(w, z.id) === irq && touching(z.id).every((n) => getZoneOwner(w, n) !== irq))!;
        const ring = touching(pocket.id).filter((n) => getZoneOwner(w, n) === w.player);
        return [
          { type: 'devAddDivision', nation: irq, templateId: infantry(w, irq), zoneId: pocket.id, count: 3 },
          ...ring.map((zoneId): Order => ({ type: 'devAddDivision', nation: w.player, templateId: infantry(w, w.player), zoneId, count: 5 })),
        ];
      },
    ],
  },
  peace_as_winner: {
    player: 'SAU',
    seed: 20130009,
    steps: [
      (w) => [{ type: 'devStartWar', a: id(w, 'SAU'), b: id(w, 'YEM') }],
      occupyUntil('SAU', 'YEM', true),
      (w) => (capitulationProgress(w, id(w, 'YEM')) < 100 ? [{ type: 'devOpenPeace', loser: id(w, 'YEM') }] : []),
    ],
  },
  /** Six divisions wait on the quay of Jeddah, with ships and an escort, for an order to land in Yemen. */
  landing: {
    player: 'SAU',
    seed: 20130010,
    steps: [
      (w) => [{ type: 'devStartWar', a: id(w, 'SAU'), b: id(w, 'YEM') }],
      (w) => [
        { type: 'devAddEquipment', nation: id(w, 'SAU'), equipmentType: 'transportShips', amount: 40 },
        { type: 'devAddShips', nation: id(w, 'SAU'), seaZoneId: 'red_sea', count: 12 },
        { type: 'devAddDivision', nation: id(w, 'SAU'), templateId: infantry(w, id(w, 'SAU')), zoneId: 'SAU_jeddah', count: 6 },
      ],
    ],
  },
  bankrupt: {
    player: 'EGY',
    seed: 20130011,
    steps: [(w) => [{ type: 'devSetNation', nation: w.player, values: { treasury: -50, debt: 280, inflation: 45, stability: 35 } }]],
  },
  news_with_decision: {
    player: 'SAU',
    seed: 20130012,
    steps: [() => [{ type: 'devFireEvent', eventId: 'crisis:unrest' }]],
  },
};

/** Two neighbouring zones, one on each side of a border. */
function borderPair(w: WorldState, a: number, b: number): [string, string] {
  for (const z of getCountryStrategicZones(a)) {
    const other = z.landNeighbors.find((n) => getZoneOwner(w, n) === b);
    if (other) return [z.id, other];
  }
  throw new Error('no common border');
}

/** Scenarios that wait for a system not built yet. */
export const scenarioMissing = (scenarioId: DevScenarioId): boolean => SCENARIOS[scenarioId] === undefined;

/** Replaces the whole campaign with the first day of the scenario. */
export function startScenario(w: WorldState, scenarioId: DevScenarioId): void {
  const scenario = SCENARIOS[scenarioId]!;
  const fresh = createWorld(scenario.seed);
  for (const key of Object.keys(w)) delete (w as unknown as Record<string, unknown>)[key];
  Object.assign(w, fresh);
  w.player = w.index[scenario.player];
  w.nemesis = evaluateNemesis(w);
  w.devMode = true;
  w.devScenario = { id: scenarioId, step: 0 };
}

/** Gives the orders of the next step; the scenario is finished after its last one. */
export function nextScenarioStep(w: WorldState, run: (w: WorldState, cmd: DevCommand) => { ok: boolean; reasonAr?: string }): void {
  const at = w.devScenario;
  if (!at) return;
  const steps = SCENARIOS[at.id]?.steps ?? [];
  if (at.step >= steps.length) {
    w.devScenario = null;
    return;
  }
  const orders = steps[at.step](w);
  at.step++;
  for (const order of orders) {
    const result = run(w, { ...order, country: w.player } as DevCommand);
    if (result.ok) continue;
    w.devScenario = null;
    w.lastCommandError = { code: 'DEV_REFUSED', messageAr: result.reasonAr ?? '', day: w.day, countryIndex: w.player };
    return;
  }
}
