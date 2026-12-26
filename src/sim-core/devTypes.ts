/** Types of the developer mode (E13). `country` is always the player who gives the order. */
import type { EquipmentType, SeaZoneId } from './types';

export const DEV_SCENARIO_IDS = [
  'iraq_2003',
  'player_loses_war',
  'player_is_subject',
  'stability_20',
  'near_collapse',
  'near_victory',
  'big_battle',
  'encirclement',
  'peace_as_winner',
  'landing',
  'bankrupt',
  'news_with_decision',
] as const;
export type DevScenarioId = (typeof DEV_SCENARIO_IDS)[number];

export interface DevNationValues {
  /** USD billions. */
  treasury?: number;
  /** Percent of GDP. */
  debt?: number;
  stability?: number;
  politicalPower?: number;
  manpower?: number;
  inflation?: number;
  warWeariness?: number;
  /** Both directions of the relations with one country. */
  relations?: { with: number; value: number };
  /** One number for the whole world. */
  worldTension?: number;
}

export type DevFinishKind = 'decision' | 'construction' | 'training' | 'research';

export type DevCommand =
  | { type: 'setDevMode'; country: number; on: boolean }
  | { type: 'devAdvance'; country: number; days: number }
  /** `date` as YYYY-MM-DD. */
  | { type: 'devAdvanceTo'; country: number; date: string }
  | { type: 'devCancel'; country: number }
  | { type: 'devSetNation'; country: number; nation: number; values: DevNationValues }
  | { type: 'devSwitchPlayer'; country: number; nation: number }
  | { type: 'devAddDivision'; country: number; nation: number; templateId: string; zoneId?: string; tileId?: string; count?: number }
  | { type: 'devSetDivision'; country: number; divisionId: number; organization?: number; strength?: number }
  | { type: 'devRemoveDivision'; country: number; divisionId: number }
  | { type: 'devAddEquipment'; country: number; nation: number; equipmentType: EquipmentType; amount: number }
  | { type: 'devAddShips'; country: number; nation: number; seaZoneId: SeaZoneId; count: number }
  /** `allies: true` lets the alliances of the defender come in, as in a normal war. */
  | { type: 'devStartWar'; country: number; a: number; b: number; allies?: boolean }
  | { type: 'devEndWar'; country: number; a: number; b: number }
  | { type: 'devSetZoneOwner'; country: number; zoneId: string; nation: number; mode: 'occupied' | 'annexed' }
  | { type: 'devOpenPeace'; country: number; loser: number }
  | { type: 'devFinish'; country: number; kind: DevFinishKind; nation?: number }
  /** A dated event of the decision trees, or `crisis:<kind>` for a crisis in the player's country. */
  | { type: 'devFireEvent'; country: number; eventId: string }
  | { type: 'devReveal'; country: number; on: boolean }
  /** The player's tree decisions open whatever their dates; other conditions still hold. */
  | { type: 'devIgnoreTreeDates'; country: number; on: boolean }
  | { type: 'devLoadScenario'; country: number; scenarioId: DevScenarioId };

/** A decision the time jump took for the player: always the first option. */
export interface DevChoice {
  day: number;
  headlineAr: string;
  choiceAr: string;
}

export interface DevJob {
  running: boolean;
  fromDay: number;
  untilDay: number;
  choices: DevChoice[];
}

export interface DevAiInsight {
  /** The nation's plan; not available before the AI has one. */
  plan: { available: boolean; textAr: string };
  /** Its last steps, newest first, each with the events that led to it. */
  decisions: { day: number; kind: string; target: number; labelAr?: string; becauseOf: { day: number; kind: string; labelAr?: string }[] }[];
  /** What a war against its worst rivals would bring today. */
  wars: { target: number; go: boolean; winChance: number; net: number; reasonAr: string; gains: { labelAr: string; pct: number }[]; costs: { labelAr: string; pct: number }[] }[];
}

export interface DevView {
  mode: boolean;
  /** Once true the campaign never records a victory. */
  used: boolean;
  reveal: boolean;
  /** Tree decisions of the player ignore their dates. */
  ignoreTreeDates: boolean;
  /** The running time jump, or the last one with the choices it took. */
  job: DevJob | null;
  /** The scenario still being built. */
  scenario: DevScenarioId | null;
}
