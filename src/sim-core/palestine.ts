/**
 * Palestine (E14): life under occupation and the three hard ways out of it. History goes on by its
 * real dates (src/data/trees/PSE.json); the gauges here say what the player's decisions changed.
 * The AI follows history and never liberates Palestine by itself.
 */
import { startWar } from './actions';
import { joinWarOrAsk } from './callToWar';
import { emitEvent, getCause, setCause } from './causality';
import { deployTrainedDivision } from './divisions';
import { liberateNation } from './occupation';
import { endOccupation, gaugeTarget, occupied, PSE_ID, readWay, shiftGauge } from './palestineState';
import { GAUGES, PALESTINE, WAY_AR, type LiberationWay } from './palestineRules';
import { enqueueNotice } from './pulse';
import { holdsIndependence } from './subjects';
import { getNationZones, getZoneOwner } from './theater';
import { CAUSE_SLOT, type War, type WorldState } from './types';
import { clamp, findWar, isAllied, addRelation, rel } from './util';

const r1 = (v: number) => Math.round(v * 10) / 10;
const pse = (w: WorldState) => w.index[PSE_ID];
const isr = (w: WorldState) => w.index['ISR'];

function report(w: WorldState, key: string, headlineAr: string, bodyAr: string): void {
  const id = emitEvent(w, 'peace_conference_finalized', pse(w), isr(w), [getCause(w, pse(w), CAUSE_SLOT.diplomacy)], 0, headlineAr);
  setCause(w, pse(w), CAUSE_SLOT.diplomacy, id);
  enqueueNotice(w, {
    key: `${key}_${w.day}`,
    category: 'geopolitics',
    headlineAr,
    subheadlineAr: headlineAr,
    bodyAr,
    countryIndex: pse(w),
    targetIndex: isr(w),
    triggerEventId: id,
  });
}

const FREE_BODY_AR: Record<LiberationWay | 'fall', string> = {
  political: 'وقّع الطرفان الاتفاق النهائي بضغط دولي. انتهى الاحتلال، وصارت فلسطين دولة مستقلة.',
  steadfast: 'اكتمل الانسحاب التدريجي، وصارت كل الأرض تحت إدارتك. انتهى الاحتلال، وصارت فلسطين دولة مستقلة.',
  military: 'صمدت قواتك في حرب الاستقلال، واحتفظت بالعاصمة وأغلب المناطق. انتهى الاحتلال، وصارت فلسطين دولة مستقلة.',
  fall: 'لم تعد لإسرائيل سيطرة على أي منطقة. انتهى الاحتلال، وصارت فلسطين دولة مستقلة.',
};

export function liberate(w: WorldState, way: LiberationWay | 'fall'): void {
  if (!occupied(w)) return;
  const c = pse(w);
  endOccupation(w, way);
  liberateNation(w, c, isr(w));
  w.stability[c] = clamp(w.stability[c] + PALESTINE.free.stability, 0, 100);
  w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + PALESTINE.free.growth, -4, 10);
  w.sanctions[isr(w) * w.n + c] = 0;
  for (const id of ['EGY', 'JOR', 'SAU', 'QAT', 'KWT', 'ARE', 'DZA', 'TUN', 'MAR', 'LBN']) addRelation(w, c, w.index[id], PALESTINE.free.arab);
  report(w, 'palestine_free', 'فلسطين حرة', `${FREE_BODY_AR[way]} انفتح فرع «بعد التحرر» في شجرة القرارات.`);
}

/** The defence both sides find on their own land, until the war ends. */
const warDefense = (w: WorldState, nation: number, enemy: string, pct: number) =>
  w.treeState.mods.push({ nation, effects: { borderDefense: { [enemy]: pct }, liberationWar: true }, from: w.day, until: -1, started: true });

const RESERVE_AR = 'فرقة احتياط';

function callUpReserves(w: WorldState): void {
  const i = isr(w);
  const zones = getNationZones(w, i).filter((z) => getZoneOwner(w, z.id) === i);
  const [infantry, armoured] = w.divisionTemplates[i];
  const { reserves } = PALESTINE;
  for (let k = 0; k < reserves.infantry + reserves.armoured; k++) {
    const template = k < reserves.infantry ? infantry : armoured;
    deployTrainedDivision(w, i, template, `${RESERVE_AR} ${k + 1}`, zones[k % Math.max(1, zones.length)]?.id);
  }
}

function sendReservesHome(w: WorldState): void {
  const i = isr(w);
  w.treeState.mods = w.treeState.mods.filter((m) => m.effects.liberationWar === undefined);
  const reserves = new Set(w.divisions[i].filter((d) => d.nameAr.startsWith(RESERVE_AR)).map((d) => d.id));
  w.divisions[i] = w.divisions[i].filter((d) => !reserves.has(d.id));
  for (const g of w.generals[i] ?? []) g.assignedDivisionIds = g.assignedDivisionIds.filter((id) => !reserves.has(id));
}

/** Decision 62. The allies who can fight are called; there is no way back. */
export function startLiberationWar(w: WorldState): War | null {
  const [c, enemy] = [pse(w), isr(w)];
  if (!occupied(w) || findWar(w, c, enemy)) return null;
  const war = startWar(w, c, enemy, [], 0.8, true, {
    casusBelliType: 'regimeChange',
    isIndependenceWar: true,
    reasonAr: 'حرب استقلال',
  });
  if (!war) return null;
  callUpReserves(w);
  warDefense(w, enemy, 'PSE', PALESTINE.israeliDefense);
  warDefense(w, c, 'ISR', Math.round(w.palestine.gauges.force * PALESTINE.ownDefensePerForce));
  for (let o = 0; o < w.n; o++) {
    if (o === c || o === enemy || !isAllied(w, c, o)) continue;
    // An ally at peace with Israel weighs the war first, and may stay out of it.
    joinWarOrAsk(w, { member: o, caller: c, enemy, reason: 'ally', intensity: 0.7, planned: rel(w, o, enemy) < 0, causeId: war.eventId });
  }
  report(
    w,
    'palestine_war',
    'بدأت حرب الاستقلال',
    'احتفظ بالعاصمة وأغلب المناطق سنة كاملة حتى ينتهي الاحتلال. ولا سلام قبل نهاية السنة.',
  );
  return war;
}

/** Called by endWar: how the war of independence settles the question. */
export function settleLiberationWar(w: WorldState, war: War, outcome: 'attacker' | 'defender' | 'peace'): void {
  const [c, enemy] = [pse(w), isr(w)];
  if (!occupied(w) || findWar(w, c, enemy) || ![war.attacker, war.defender].every((x) => x === c || x === enemy)) return;
  sendReservesHome(w);
  const won = outcome === (war.attacker === c ? 'attacker' : 'defender') || (outcome === 'peace' && holdsIndependence(w, c));
  if (won) return liberate(w, 'military');
  liberateNation(w, c, enemy);
  for (const g of GAUGES) shiftGauge(w, g, PALESTINE.lostWar[g] ?? 0, true);
  w.palestine.control = Math.max(5, r1(w.palestine.control / 2));
  w.palestine.closure = 100;
  report(w, 'palestine_war_lost', 'خسرت حرب الاستقلال', 'بقي الاحتلال، وضعفت القوة والوحدة والصمود، وزاد الضغط الإسرائيلي. تستطيع أن تبدأ من جديد.');
}

export function monthlyPalestineTick(w: WorldState): void {
  const c = pse(w);
  const p = w.palestine;
  if (c === undefined || !p) return;
  for (const g of GAUGES) {
    p.last[g] = p.gauges[g];
    p.gauges[g] = r1(clamp(p.gauges[g] + (gaugeTarget(w, g) - p.gauges[g]) * PALESTINE.pull, 0, 100));
  }
  if (!occupied(w)) return;
  p.closure = r1(clamp(p.closure + (p.gauges.pressure * 0.7 - p.closure) * PALESTINE.closurePull, 0, 100));

  if (getNationZones(w, isr(w)).every((z) => getZoneOwner(w, z.id) !== isr(w))) return liberate(w, 'fall');
  // Land lost to a raid comes back slowly.
  if (p.control < p.controlBase) p.control = r1(Math.min(p.controlBase, p.control + PALESTINE.controlLost));
  if (c !== w.player || findWar(w, c, isr(w))) return;
  const pace = p.gauges.pressure > PALESTINE.highPressure ? 0.5 : 1;
  if (readWay(w, 'political').ready) p.talks = Math.min(100, p.talks + PALESTINE.talksPerMonth * pace);
  else p.talks = Math.max(0, p.talks - PALESTINE.talksLost);
  if (readWay(w, 'steadfast').ready) p.control = r1(Math.min(100, p.control + PALESTINE.controlPerMonth * pace));
  else if (p.control > p.controlBase) p.control = r1(Math.max(p.controlBase, p.control - PALESTINE.controlLost));
  for (const way of ['political', 'steadfast'] as const) {
    const ready = readWay(w, way).ready;
    if (ready && !p.readySaid.includes(way)) {
      p.readySaid.push(way);
      report(w, `palestine_ready_${way}`, `اكتملت شروط ${WAY_AR[way]}`, way === 'political'
        ? 'بدأت مفاوضات الاتفاق النهائي. حافظ على الشروط حتى تكتمل المفاوضات.'
        : 'بدأ الانسحاب التدريجي. حافظ على الشروط حتى تصير كل الأرض تحت إدارتك.');
    }
  }
  if (p.talks >= 100) liberate(w, 'political');
  else if (p.control >= 100) liberate(w, 'steadfast');
}
