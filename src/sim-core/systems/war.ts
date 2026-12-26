/**
 * DAILY TICK — Active wars: division & officer combat balance,
 * missile/drone/interceptor ammo economy, and adjacency/projection factor.
 */
import { blocWarTooYoung } from '../worldWar';
import { researchValue } from '../researchValues';
import { independenceTooYoung } from '../actions';
import { emitEvent, setCause } from '../causality';
import { getBuildingCombatBonuses, getSupplyThroughput } from '../construction';
import { awardCombatXp } from '../generals';
import { getSatelliteBonuses } from '../industry';
import {
  hasRefusedCeasefireOffer,
  imposeCeasefire,
  MAX_WAR_DURATION_DAYS,
  openPeaceConference,
  presentCeasefireOffer,
  type CeasefireReason,
} from '../peaceConference';
import { chance, nextGaussian } from '../rng';
import { getCyberCombatModifiers } from '../shadowWar';
import { CAUSE_SLOT, type War, type WorldState } from '../types';
import { hasActiveUnscMeasure } from '../unsc';
import { groundFront, usesHiddenFront } from '../warGround';
import {
  clamp,
  commanderBonuses,
  groundAttack,
  groundDefense,
  interceptPower,
  projectionScore,
  totalForces,
} from '../util';

/** Rounds fired for each one that counts: misses, duds and warning shots empty the stores too. */
const AMMO_BURN = 1.6;

function strike(w: WorldState, war: War, from: number, to: number): number {
  const fromCmd = commanderBonuses(w, from);
  const supplyThroughput = getSupplyThroughput(w, from);
  const supplyEff = clamp((1 - fromCmd.supply * 0.45) / supplyThroughput, 0.45, 1.3); // Better supply commander & railways/hubs burn less ammo per salvo

  const missilesBefore = w.missiles[from];
  const interceptorsBefore = w.interceptors[to];
  const salvoM = Math.min(w.missiles[from], Math.max(0.5, w.missiles[from] * 0.012) * war.intensity * supplyEff);
  const salvoD = Math.min(w.drones[from], Math.max(1.0, w.drones[from] * 0.02) * war.intensity * supplyEff);
  w.missiles[from] = Math.max(0, w.missiles[from] - salvoM * AMMO_BURN);
  w.drones[from] = Math.max(0, w.drones[from] - salvoD * AMMO_BURN);

  const cyber = getCyberCombatModifiers(w, from, to);
  const toSat = getSatelliteBonuses(w, to);
  const ad = interceptPower(w, to) * (1 - cyber.targetAirDefPenalty);
  const coverage = ad / (ad + 14);
  const wanted = (salvoM + salvoD * 0.5) * coverage;
  const used = Math.min(w.interceptors[to], wanted);
  w.interceptors[to] = Math.max(0, w.interceptors[to] - used * AMMO_BURN);
  // Early Warning satellite cues interceptors (+15% intercept efficiency) and cuts early-war surprise strike penalty by 35%
  const interceptEff = toSat.hasEarlyWarning ? 0.98 : 0.85;
  const intercepted = used * interceptEff;
  const noFlyStrikeMul = hasActiveUnscMeasure(w, from, 'NO_FLY_ZONE') ? 0.72 : 1.0;
  const earlySurpriseMul =
    w.day - war.startDay < 30 ? 1.15 * (1 - toSat.earlyWarningSurpriseReduction * 0.5) : 1.0;
  const hits = Math.max(
    0,
    (salvoM + salvoD * 0.35 * (1 - researchValue(w, to, 'antiDrone') / 100)) *
      (1 + fromCmd.combat * 0.5 + fromCmd.airPower * 0.35) *
      noFlyStrikeMul *
      earlySurpriseMul -
      intercepted,
  );

  if (missilesBefore >= 1 && w.missiles[from] < 1) {
    const id = emitEvent(w, 'ammo_depleted', from, to, [war.eventId], 0);
    setCause(w, from, CAUSE_SLOT.war, id);
  }
  if (interceptorsBefore >= 1 && w.interceptors[to] < 1) {
    const id = emitEvent(w, 'interceptors_depleted', to, from, [war.eventId], 0);
    setCause(w, to, CAUSE_SLOT.war, id);
  }
  return hits;
}

function applyLosses(w: WorldState, c: number, frac: number): number {
  const cmd = commanderBonuses(w, c);
  const f = clamp(frac * (1 - cmd.supply * 0.35), 0, 0.045);
  const divs = w.divisions[c];
  if (!divs || divs.length === 0) return 0;
  let lost = 0;
  for (let i = 0; i < divs.length; i++) {
    const d = divs[i];
    if (d.strength <= 0) continue;
    const strLoss = d.strength * f;
    d.strength = Math.max(5, d.strength - strLoss);
    // Never lifts a division worn out in a battle back to 5: it has to leave the line and rest.
    d.organization = Math.min(d.organization, Math.max(5, d.organization - f * 12));
    lost += (strLoss / 100) * Math.max(1, d.stats.totalBattalions);
  }
  return lost;
}

export { MAX_WAR_DURATION_DAYS };
export const NEGOTIATED_PEACE_MIN_DAYS = 90;
export const LOW_STABILITY_PEACE_THRESHOLD = 38;

function applyWarWearinessAndStability(
  w: WorldState,
  war: War,
  warDays: number,
  aLoss: number,
  dLoss: number,
  aTotalBefore: number,
  dTotalBefore: number,
  hitsOnA: number,
  hitsOnD: number,
): void {
  const { attacker: a, defender: d } = war;
  const yearsInWar = warDays / 365;
  const timeWeariness = war.intensity * (0.04 + Math.min(0.14, yearsInWar * 0.035));

  const aLossFrac = aLoss / Math.max(1, aTotalBefore);
  const dLossFrac = dLoss / Math.max(1, dTotalBefore);
  const aCasualtyWeariness = clamp(aLossFrac * 18 + hitsOnA * 0.008, 0, 1.5);
  const dCasualtyWeariness = clamp(dLossFrac * 18 + hitsOnD * 0.008, 0, 1.5);

  w.warWeariness[a] = clamp(w.warWeariness[a] + timeWeariness + aCasualtyWeariness, 0, 100);
  w.warWeariness[d] = clamp(w.warWeariness[d] + timeWeariness + dCasualtyWeariness, 0, 100);

  for (const c of [a, d]) {
    const ww = w.warWeariness[c];
    if (ww <= 0) continue;
    const drag = ((ww / 100) * 0.035 + (ww > 55 ? ((ww - 55) / 45) * 0.045 : 0)) * war.intensity;
    w.stability[c] = clamp(w.stability[c] - drag, 0, 100);
  }
}

/** A side at the end of its strength stops the war on the current lines. It does not lose by it. */
function tryNegotiatedPeace(w: WorldState, war: War, warDays: number): boolean {
  if (independenceTooYoung(w, war) || blocWarTooYoung(w, war)) return false;
  const sides = [war.attacker, war.defender];
  const spent = sides.some((c) => w.warWeariness[c] >= 100);
  if (!spent) {
    if (warDays < NEGOTIATED_PEACE_MIN_DAYS) return false;
    const distressed = sides.filter(
      (c) => w.stability[c] <= LOW_STABILITY_PEACE_THRESHOLD && (w.warWeariness[c] >= 40 || w.stability[c] <= 24),
    );
    if (distressed.length === 0) return false;
    const worst = Math.max(
      ...distressed.map(
        (c) =>
          Math.max(0, LOW_STABILITY_PEACE_THRESHOLD - w.stability[c]) * 0.0012 +
          (Math.max(0, w.warWeariness[c] - 30) / 70) * 0.012,
      ),
    );
    if (!chance(w.rng, clamp(0.004 + worst, 0.004, 0.08))) return false;
  }
  stopFighting(w, war, 'negotiated');
  return true;
}

/** The player is offered the ceasefire once and may refuse it; AI nations simply stop. */
function stopFighting(w: WorldState, war: War, reason: CeasefireReason): void {
  if (war.attacker !== w.player && war.defender !== w.player) imposeCeasefire(w, war, reason);
  else presentCeasefireOffer(w, war);
}

function resolveWar(w: WorldState, war: War): void {
  const { attacker: a, defender: d } = war;
  const warDays = Math.max(0, w.day - war.startDay);

  // Max war length (5 years): AI-only wars get an imposed ceasefire; player wars receive a ceasefire offer
  if (warDays >= MAX_WAR_DURATION_DAYS) {
    const refused = hasRefusedCeasefireOffer(w, war.id);
    if (!refused) {
      stopFighting(w, war, 'max_duration');
      // An offer on the player's desk does not stop the war: it goes on until the answer.
      if (!w.wars.includes(war)) return;
    }
  }

  const hitsOnD = strike(w, war, a, d);
  const hitsOnA = war.expeditionary ? strike(w, war, d, a) * 0.45 : strike(w, war, d, a);

  w.warDamage[d] = clamp(w.warDamage[d] + hitsOnD * 2e-6, 0, 0.45);
  w.warDamage[a] = clamp(w.warDamage[a] + hitsOnA * 2e-6, 0, 0.45);

  const aAmmoPenalty = w.missiles[a] < 1 && w.drones[a] < 2 ? 0.78 : 1.0;
  const dAmmoPenalty = w.missiles[d] < 1 && w.drones[d] < 2 ? 0.82 : 1.0;

  const mandateVsD = hasActiveUnscMeasure(w, d, 'INTERVENTION_MANDATE') ? 1.12 : 1.0;
  const mandateVsA = hasActiveUnscMeasure(w, a, 'INTERVENTION_MANDATE') ? 1.12 : 1.0;

  const cyberA = getCyberCombatModifiers(w, a, d);
  const cyberD = getCyberCombatModifiers(w, d, a);
  const proj = war.expeditionary ? 0.38 + 0.62 * projectionScore(w, a) : 1.0;
  const coastalDefMul = war.expeditionary ? 1 + getBuildingCombatBonuses(w, d).coastalFortDefenseBonus : 1.0;
  const attPow = groundAttack(w, a) * proj * aAmmoPenalty * mandateVsD * (1 + cyberA.reconAttackBonus) + hitsOnD * 0.55 + 1;
  const defPow = groundDefense(w, d) * 1.22 * coastalDefMul * dAmmoPenalty * mandateVsA * (1 + cyberD.reconAttackBonus) + hitsOnA * 0.55 + 1;
  const ratio = attPow / (attPow + defPow);

  // Armies that can meet decide the war on the ground; the abstract front is for those that cannot.
  const hidden = usesHiddenFront(w, war);
  if (hidden) {
    const drift = (ratio - 0.5) * 2.4 * war.intensity + nextGaussian(w.rng) * 0.32;
    war.front = clamp(war.front + drift, -100, 100);
  } else {
    war.front = groundFront(w, war);
  }

  const baseAttr = 0.0014 * war.intensity;
  const aTotalBefore = totalForces(w, a);
  const dTotalBefore = totalForces(w, d);
  const aLoss = applyLosses(w, a, baseAttr * (1 - ratio) * 2 + hitsOnA / (aTotalBefore * 400 + 1));
  const dLoss = applyLosses(w, d, baseAttr * ratio * 2 + hitsOnD / (dTotalBefore * 400 + 1));
  war.attackerLosses += aLoss;
  war.defenderLosses += dLoss;

  applyWarWearinessAndStability(w, war, warDays, aLoss, dLoss, aTotalBefore, dTotalBefore, hitsOnA, hitsOnD);

  awardCombatXp(w, a, 1.5 * war.intensity);
  awardCombatXp(w, d, 1.5 * war.intensity);

  const milestone = Math.floor(Math.abs(war.front) / 25);
  if (milestone > war.lastMilestone) {
    const gainer = war.front > 0 ? a : d;
    const loser = gainer === a ? d : a;
    const id = emitEvent(w, 'front_shift', gainer, loser, [war.eventId], Math.round(war.front));
    setCause(w, gainer, CAUSE_SLOT.war, id);
    setCause(w, loser, CAUSE_SLOT.war, id);
  }
  war.lastMilestone = Math.max(war.lastMilestone, milestone);

  if (hidden && war.front >= 100 && openPeaceConference(w, d, war, a)) return;
  if (hidden && war.front <= -75 && openPeaceConference(w, a, war, d)) return;
  tryNegotiatedPeace(w, war, warDays);
}

export function dailyWarTick(w: WorldState): void {
  const wars = w.wars.slice();
  for (const war of wars) {
    if (w.wars.includes(war)) resolveWar(w, war);
  }
}
