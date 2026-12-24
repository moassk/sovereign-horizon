/** The lasting modifiers of a nation's completed decisions. */
import { getNationContentPack } from './contentPacks';
import { clamp } from './util';

export interface DecisionModifiers {
  /** Share off army upkeep; negative makes it dearer. */
  upkeepDiscount: number;
  /** Multiplier on the price of arms bought from the treasury. */
  procurementMul: number;
  intelBonus: number;
  /** Share added to ground attack and defence. */
  commandBonus: number;
}

export function decisionModifiers(nationId: string, completed: readonly string[]): DecisionModifiers {
  let budget = 0;
  let procurement = 0;
  let intel = 0;
  let command = 0;
  const tree = getNationContentPack(nationId)?.decisionTree ?? [];
  for (const id of completed) {
    const fx = tree.find((n) => n.id === id)?.effects;
    if (!fx) continue;
    budget += fx.defenseBudgetCost ?? 0;
    procurement += fx.defenseProcurementCost ?? 0;
    intel += fx.intelligenceEfficiency ?? 0;
    command += fx.commandEfficiency ?? 0;
  }
  return {
    upkeepDiscount: clamp(-budget, -0.2, 0.2),
    procurementMul: 1 + clamp(procurement, -0.4, 0.3),
    intelBonus: clamp(intel * 0.35, 0, 0.12),
    commandBonus: clamp(command, 0, 0.2),
  };
}
