/** Who would enter a war against its attacker, before it is declared. Nothing here changes the world. */
import { canDeclareWar } from './actions';
import { powerRatio } from './ai/assess';
import { isCountryDemilitarized, WORLD_TENSION_THRESHOLDS } from './diplomacyWar';
import { subjectsOf } from './subjects';
import type { WorldState } from './types';
import { findWar, isAllied, rel } from './util';

export interface WarJoiner {
  country: number;
  reason: 'bloc' | 'guarantee' | 'coalition' | 'ally' | 'overlord';
  reasonAr: string;
  /** True when it enters at once; false when it may be called later. */
  certain: boolean;
}

/** World tension a surprise attack adds before the great powers decide. */
export const SURPRISE_WAR_TENSION = 18;

export function expectedJoiners(w: WorldState, attacker: number, target: number, isSurprise: boolean): WarJoiner[] {
  const joiners = new Map<number, WarJoiner>();
  const add = (country: number, reason: WarJoiner['reason'], reasonAr: string, certain = true) => {
    if (country !== attacker && country !== target && !joiners.has(country) && !findWar(w, country, attacker)) {
      joiners.set(country, { country, reason, reasonAr, certain });
    }
  };
  const canJoin = (c: number) => c !== w.player && !isAllied(w, c, attacker) && canDeclareWar(w, c, attacker);

  for (const bloc of w.blocs) {
    if (bloc.kind !== 'defense' || !bloc.collectiveDefense) continue;
    if (!bloc.members.includes(target) || bloc.members.includes(attacker)) continue;
    for (const m of bloc.members) {
      const busy = w.wars.filter((war) => war.attacker === m || war.defender === m).length >= 2;
      if (canJoin(m) && !busy) add(m, 'bloc', `عضو معها في «${bloc.nameAr}»`);
    }
  }
  for (const g of w.defensiveGuarantees) {
    if (!g.active || g.targetIndex !== target || g.expiresDay <= w.day) continue;
    if (canJoin(g.guarantorIndex)) add(g.guarantorIndex, 'guarantee', 'أعطتها ضمانًا دفاعيًا');
  }
  for (const s of subjectsOf(w, target)) {
    if (canJoin(s) || (s !== w.player && !findWar(w, s, attacker))) add(s, 'overlord', 'دولة تابعة لها');
  }
  const tension = w.worldTension + (isSurprise ? SURPRISE_WAR_TENSION : 0);
  if (tension >= WORLD_TENSION_THRESHOLDS.coalitionIntervention) {
    let places = isSurprise ? 2 : 1;
    for (let c = 0; c < w.n && places > 0; c++) {
      if (c === target || w.aiTier[c] !== 1 || joiners.has(c) || !canJoin(c) || findWar(w, c, attacker)) continue;
      if (isCountryDemilitarized(w, c)) continue;
      if (rel(w, c, target) < 10 && !isAllied(w, c, target)) continue;
      if (!isSurprise && rel(w, c, attacker) > 5) continue;
      if (powerRatio(w, c, attacker) < 1) continue;
      add(c, 'coalition', 'قوة كبرى قريبة منها والتوتر العالمي مرتفع');
      places--;
    }
  }
  for (let c = 0; c < w.n; c++) {
    if (isAllied(w, c, target) && canJoin(c)) add(c, 'ally', 'حليفتها وقد تلبي نداءها', false);
  }
  return [...joiners.values()];
}

let cache: { w: WorldState; day: number; player: number; byTarget: Record<number, WarJoiner[]> } | null = null;

/** For the war confirmation: every nation the player could attack that would not stand alone. */
export function playerWarJoiners(w: WorldState): Record<number, WarJoiner[]> {
  if (cache && cache.w === w && cache.day === w.day && cache.player === w.player) return cache.byTarget;
  const byTarget: Record<number, WarJoiner[]> = {};
  for (let t = 0; t < w.n; t++) {
    if (!canDeclareWar(w, w.player, t)) continue;
    const joiners = expectedJoiners(w, w.player, t, true);
    if (joiners.length > 0) byTarget[t] = joiners;
  }
  cache = { w, day: w.day, player: w.player, byTarget };
  return byTarget;
}
