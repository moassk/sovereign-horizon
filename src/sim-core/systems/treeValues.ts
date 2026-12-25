/** The lasting modifiers tree decisions and events leave on a nation. A leaf module: types only. */
import type { WorldState } from '../types';

export function treeValue(w: WorldState, c: number, key: string): number {
  let sum = 0;
  for (const m of w.treeState.mods) {
    if (m.nation !== c || !m.started || (m.until >= 0 && w.day >= m.until)) continue;
    const v = m.effects[key];
    if (typeof v === 'number') sum += v;
    else if (v === true) sum += 1;
  }
  return sum;
}

/** True when a lasting effect names `id`, as in { neutralIn: "IRQ" }. */
export function treeNames(w: WorldState, c: number, key: string, id: string): boolean {
  return w.treeState.mods.some((m) => m.nation === c && m.started && (m.until < 0 || w.day < m.until) && m.effects[key] === id);
}

/** The land a borderDefense effect covers, by the word the tree files use for it. */
const DEFENDED_ZONE: Record<string, Record<string, string>> = {
  SAU: { south: 'SAU_asir', YEM: 'SAU_asir', east: 'SAU_eastern' },
  IRQ: { baghdad: 'IRQ_baghdad' },
};

/** Percent added to the defence of one zone by borderDefense effects. */
export function treeBorderDefense(w: WorldState, c: number, zoneId: string): number {
  let sum = 0;
  for (const m of w.treeState.mods) {
    if (m.nation !== c || !m.started || (m.until >= 0 && w.day >= m.until)) continue;
    for (const [side, pct] of Object.entries((m.effects.borderDefense ?? {}) as Record<string, number>)) {
      if (DEFENDED_ZONE[w.ids[c]]?.[side] === zoneId) sum += pct;
    }
  }
  return sum;
}

/** Price factor for arms from `supplier`, from every importPrice effect that covers the item. */
export function treeImportPriceMul(w: WorldState, c: number, supplier: string, item: string): number {
  let pct = 0;
  for (const m of w.treeState.mods) {
    if (m.nation !== c || !m.started) continue;
    const list = m.effects.importPrice as Array<{ from: string; item: string; pct: number }> | undefined;
    for (const p of list ?? []) {
      if ((p.from === 'any' || p.from === supplier) && (p.item === 'all' || p.item === item)) pct += p.pct;
    }
  }
  return Math.max(0.5, 1 + pct / 100);
}
