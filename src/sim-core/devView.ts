/** What the developer panel reads (E13). Nothing here changes the world. */
import { assessWar } from './ai/warRisk';
import type { DevAiInsight, DevView } from './devTypes';
import { planTextAr } from './ai/plan';
import type { WorldState } from './types';
import { findWar, isAllied, rel } from './util';

const DECISIONS_SHOWN = 12;
const RIVALS_SHOWN = 3;

/** Absent in a campaign that never touched the developer mode. */
export function buildDevView(w: WorldState): DevView | undefined {
  if (!w.devMode && !w.devUsed) return undefined;
  return {
    mode: w.devMode,
    used: w.devUsed,
    reveal: w.devReveal,
    ignoreTreeDates: w.devIgnoreTreeDates,
    job: structuredClone(w.devJob),
    scenario: w.devScenario?.id ?? null,
  };
}

export function buildAiInsight(w: WorldState, c: number): DevAiInsight | undefined {
  if (!w.devMode || c === w.player) return undefined;
  const byId = new Map(w.events.map((e) => [e.id, e]));
  const decisions: DevAiInsight['decisions'] = [];
  for (let i = w.events.length - 1; i >= 0 && decisions.length < DECISIONS_SHOWN; i--) {
    const e = w.events[i];
    if (e.countryIndex !== c) continue;
    decisions.push({
      day: e.day,
      kind: e.kind,
      target: e.targetIndex,
      labelAr: e.label,
      becauseOf: e.causes.flatMap((id) => {
        const cause = byId.get(id);
        return cause ? [{ day: cause.day, kind: cause.kind, labelAr: cause.label }] : [];
      }),
    });
  }
  const wars = w.ids
    .map((_, o) => o)
    .filter((o) => o !== c && !isAllied(w, c, o) && !findWar(w, c, o) && (w.adjacency[c].includes(o) || rel(w, c, o) < -40))
    .sort((a, b) => rel(w, c, a) - rel(w, c, b) || a - b)
    .slice(0, RIVALS_SHOWN)
    .map((target) => {
      const { go, winChance, net, reasonAr, gains, costs } = assessWar(w, c, target);
      return { target, go, winChance, net, reasonAr, gains, costs };
    });
  const plan = planTextAr(w, c);
  return { plan: { available: plan !== null, textAr: plan ?? 'لم تضع الدولة خطتها بعد.' }, decisions, wars };
}
