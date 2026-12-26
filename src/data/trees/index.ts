/**
 * Loads every <NATION>.json in this folder. The files are the only copy of the tree content: the
 * player edits them by hand (docs/TREES_GUIDE.md) and the game follows them.
 */
export type EffectValue = number | string | boolean | string[] | object;
export type TreeEffects = Record<string, EffectValue>;

export interface TreeDecision {
  id: string;
  name: string;
  branch: string;
  col: number;
  row: number;
  days: number;
  icon: string;
  requires?: string[];
  requiresAny?: string[];
  choiceGroup?: string;
  opens?: string;
  /** Real date of an internal decision: refused before it. */
  opensOn?: string;
  closes?: string;
  showIf?: string;
  /** History did not go this way: only a player takes it. */
  aiSkips?: boolean;
  /** When it happened in reality, for the comparison with the campaign. */
  history?: string;
  gives: string;
  cost: string;
  effects: TreeEffects;
}

export interface TreeEventResult {
  multiply?: number;
  cancelFollowUp?: boolean;
  text?: string;
}

export interface TreeEvent {
  id: string;
  name: string;
  date: string;
  /** Short note for the author of the file; the game writes the effects from the numbers. */
  text: string;
  /** What the player reads: two or three sentences about what happened, without the effects. */
  news: string;
  /** Something the event opens, shown beside its effects. */
  note?: string;
  pauses?: boolean;
  showIf?: string;
  effects?: TreeEffects;
  options?: Array<{ name: string; effects: TreeEffects }>;
  changedBy?: Array<{ decision: string; result: TreeEventResult }>;
}

export interface NationTree {
  nation: string;
  branches: Record<string, string>;
  defaults: Record<string, string>;
  decisions: TreeDecision[];
  events: TreeEvent[];
}

function loadFiles(): unknown[] {
  try {
    return Object.values(import.meta.glob('./*.json', { eager: true, import: 'default' }));
  } catch {
    // Node scripts run through tsx have no bundler, so they read the folder themselves.
    const fs = process.getBuiltinModule('node:fs');
    const dir = new URL('.', import.meta.url);
    return fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .sort()
      .map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8')) as unknown);
  }
}

export const NATION_TREES: Readonly<Record<string, NationTree>> = Object.freeze(
  Object.fromEntries((loadFiles() as NationTree[]).map((t) => [t.nation, t])),
);
