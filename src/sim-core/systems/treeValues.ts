/** The lasting modifiers tree decisions and events leave on a nation. A leaf module: types only. */
import type { TreeMod, WorldState } from '../types';

const NONE: readonly TreeMod[] = [];
const byNation = new WeakMap<readonly TreeMod[], { size: number; lists: Map<number, TreeMod[]> }>();

/**
 * The modifiers of one nation, in the order of the list. The list only grows at its end or is
 * replaced whole, so the index holds while the list and its length are the same.
 */
function modsOf(w: WorldState, c: number): readonly TreeMod[] {
  const mods = w.treeState.mods;
  let index = byNation.get(mods);
  if (!index || index.size !== mods.length) {
    const lists = new Map<number, TreeMod[]>();
    for (const m of mods) {
      const list = lists.get(m.nation);
      if (list) list.push(m);
      else lists.set(m.nation, [m]);
    }
    index = { size: mods.length, lists };
    byNation.set(mods, index);
  }
  return index.lists.get(c) ?? NONE;
}

export function treeValue(w: WorldState, c: number, key: string): number {
  let sum = 0;
  for (const m of modsOf(w, c)) {
    if (!m.started || (m.until >= 0 && w.day >= m.until)) continue;
    const v = m.effects[key];
    if (typeof v === 'number') sum += v;
    else if (v === true) sum += 1;
  }
  return sum;
}

/** True when a lasting effect names `id`, as in { neutralIn: "IRQ" }. */
export function treeNames(w: WorldState, c: number, key: string, id: string): boolean {
  return modsOf(w, c).some((m) => m.started && (m.until < 0 || w.day < m.until) && m.effects[key] === id);
}

/** The land a borderDefense effect covers, by the word the tree files use for it. */
const SAUDI_SOUTH = ['SAU_asir', 'SAU_jazan', 'SAU_najran'] as const;
const DEFENDED_ZONES: Record<string, Record<string, readonly string[] | 'all'>> = {
  SAU: { south: SAUDI_SOUTH, YEM: SAUDI_SOUTH, east: ['SAU_eastern'] },
  IRQ: { baghdad: ['IRQ_baghdad'] },
  PSE: { ISR: 'all' },
};

/** Percent added to the defence of one zone by borderDefense effects. */
export function treeBorderDefense(w: WorldState, c: number, zoneId: string): number {
  let sum = 0;
  for (const m of modsOf(w, c)) {
    if (!m.started || (m.until >= 0 && w.day >= m.until)) continue;
    for (const [side, pct] of Object.entries((m.effects.borderDefense ?? {}) as Record<string, number>)) {
      const land = DEFENDED_ZONES[w.ids[c]]?.[side];
      if (land === 'all' ? zoneId.startsWith(`${w.ids[c]}_`) : land?.includes(zoneId)) sum += pct;
    }
  }
  return sum;
}

/** Price factor for arms from `supplier`, from every importPrice effect that covers the item. */
export function treeImportPriceMul(w: WorldState, c: number, supplier: string, item: string): number {
  let pct = 0;
  for (const m of modsOf(w, c)) {
    if (!m.started) continue;
    const list = m.effects.importPrice as Array<{ from: string; item: string; pct: number }> | undefined;
    for (const p of list ?? []) {
      if ((p.from === 'any' || p.from === supplier) && (p.item === 'all' || p.item === item)) pct += p.pct;
    }
  }
  return Math.max(0.5, 1 + pct / 100);
}
