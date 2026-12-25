import type { WorldState } from '../types';
import { aiForces } from './forcesAi';
import { nationTree } from '../systems/treeRules';
import { aiPickDecision } from './decisionAi';
import { planPolicies, reviewPlan } from './plan';
import { aiRivalWars } from './rivalAi';
import { tier1Decide } from './tier1';
import { tier2Decide } from './tier2';
import { tier3Decide } from './tier3';
import { aiReleaseUnaffordableLands, aiTrainDivision } from './warAi';

export function runMonthlyAiTick(w: WorldState): void {
  for (let c = 0; c < w.n; c++) {
    if (c === w.player) continue;
    const tier = w.aiTier[c];
    reviewPlan(w, c);
    planPolicies(w, c);
    if (tier <= 2 || nationTree(w, c)) aiPickDecision(w, c);
    if (tier === 1) tier1Decide(w, c);
    else if (tier === 2) tier2Decide(w, c);
    else tier3Decide(w, c);
    aiRivalWars(w, c);
    aiReleaseUnaffordableLands(w, c);
    aiTrainDivision(w, c);
    aiForces(w, c);
  }
}
