/**
 * Factory lines (P5.11). Each line turns a share of the military factories (or dockyards) into one
 * item. A line that keeps producing the same item grows efficient; switching it starts over.
 */
import { forbiddenWeapon } from './palestineState';
import { treeValue } from './systems/treeValues';
import { EQUIPMENT_TYPES, type EquipmentType, type FactoryLine, type WorldState } from './types';

export const NAVAL_ITEMS: ReadonlySet<EquipmentType> = new Set(['transportShips', 'warships']);
export const LAND_ITEMS = EQUIPMENT_TYPES.filter((t) => !NAVAL_ITEMS.has(t));
/** Gulf states buy these abroad until their defence industry reaches level 2. */
export const GCC_IDS: ReadonlySet<string> = new Set(['SAU', 'ARE', 'KWT', 'QAT', 'BHR', 'OMN']);
const GCC_IMPORT_ONLY: ReadonlySet<EquipmentType> = new Set([
  'armor',
  'fighters',
  'casBombers',
  'transportPlanes',
  'multirole',
  'attackHeli',
  'transportHeli',
  'transportShips',
  'warships',
]);
export const LOCALIZATION_LEVEL = 2;

export const NEW_LINE_EFFICIENCY = 10;
export const EFFICIENCY_PER_WEEK = 5;
/** Weekly upkeep per factory in billions: a working line costs more than an idle one. */
export const UPKEEP_ACTIVE_B = 0.001;
export const UPKEEP_IDLE_B = 0.0004;

export function canProduceLocally(w: WorldState, c: number, item: EquipmentType): boolean {
  if (forbiddenWeapon(w, c, item)) return false;
  // The cheap question first: only a few nations need a license or a decision for anything.
  if (!GCC_IDS.has(w.ids[c]) || !GCC_IMPORT_ONLY.has(item) || w.industryLevel[c] >= LOCALIZATION_LEVEL) return true;
  return treeValue(w, c, 'unlockLocalArms') > 0 || w.licenses.some((l) => l.country === c && l.item === item);
}

/** The lines every nation starts with: one per item, long established. */
export function initialFactoryLines(n: number): FactoryLine[][] {
  return Array.from({ length: n }, () => EQUIPMENT_TYPES.map((item) => ({ item, efficiency: 100, active: true })));
}

/** Share of the factories (of its kind) behind one line. */
export function lineShare(item: EquipmentType): number {
  return 1 / (NAVAL_ITEMS.has(item) ? NAVAL_ITEMS.size : LAND_ITEMS.length);
}

/** Switches what a line makes: land lines stay on land items, dockyard lines on ships. */
export function setLineItem(
  w: WorldState,
  c: number,
  index: number,
  item: EquipmentType,
): { ok: true } | { ok: false; reasonAr: string } {
  const line = w.factoryLines[c]?.[index];
  if (!line || !EQUIPMENT_TYPES.includes(item)) return { ok: false, reasonAr: 'خط إنتاج غير صالح' };
  if (NAVAL_ITEMS.has(line.item) !== NAVAL_ITEMS.has(item)) {
    return { ok: false, reasonAr: 'أحواض السفن لا تنتج إلا السفن، والمصانع لا تنتجها' };
  }
  if (!canProduceLocally(w, c, item)) return { ok: false, reasonAr: 'لا يمكن إنتاجه محليًا بعد: استورده' };
  if (line.item !== item) {
    line.item = item;
    line.efficiency = NEW_LINE_EFFICIENCY;
  }
  line.active = true;
  return { ok: true };
}

export function setLineActive(w: WorldState, c: number, index: number, active: boolean): boolean {
  const line = w.factoryLines[c]?.[index];
  if (!line) return false;
  line.active = active;
  return true;
}
