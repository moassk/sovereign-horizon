/**
 * One handler per effect key used in the tree files. Keys whose system does not exist yet are listed
 * as pending and shown as "قريبًا". scripts/check-trees.mjs reads both lists from this file.
 */
import { asHistory } from '../rivalry';
import type { TreeEffects } from '../../data/trees';
import { COUNTRIES } from '../../data/countries';
import { grantAccess } from '../access';
import { endWar, startWar } from '../actions';
import { joinWarOrAsk } from '../callToWar';
import { isPlayersWar, offerPeaceToPlayer } from '../peaceOffers';
import { addInfluence } from '../tradeInfluence';
import { startLiberationWar } from '../palestine';
import type { Gauge } from '../palestineRules';
import { occupied, shiftGauge } from '../palestineState';
import type { TreeMod, WorldState } from '../types';
import { addRelation, adjustWorldTension, clamp, findWar } from '../util';
import { installLeaderByName } from '../succession';
import { borderClash, callWillingAllies, foreignTroopsLeave, type BorderClash } from './treeForces';
import { NAMED_WARS } from './treeRules';

/** Read continuously while the effect lasts (see treeValues.ts and the monthly tick). */
export const MODIFIER_KEYS = [
  'civilianFactories', 'militaryFactoryEfficiency', 'unlockLocalArms', 'researchSpeed', 'airDefense', 'missileDefense',
  'divisionOrg', 'importPrice', 'oilIncome', 'oilProduction', 'taxIncome', 'domesticDecisionSpeed', 'stabilityPerWarYear',
  'borderDefense', 'rentSlots', 'powerDemand', 'power', 'workforce', 'oilDependence', 'canJoinWar', 'neutralIn', 'keepAlly',
  'terrorRisk', 'divisionLimit', 'clearanceReserve',
];
/** Applied once when the effect takes hold. */
export const INSTANT_KEYS = [
  'stability', 'growth', 'debt', 'inflation', 'worldTension', 'deterrence', 'relations', 'influence', 'treasuryPctGdp',
  'oilPrice', 'defensePact', 'unlockSupplier', 'sanctionsRelief', 'endCrisis', 'startWar', 'endWar', 'followUp', 'timed',
  'borderClash', 'foreignTroopsLeave', 'allies', 'leader',
  'gauges', 'gaugeShock', 'closure', 'clearanceHold', 'divided', 'control',
];
export const PENDING_KEYS = [] as string[];

const ISLAMIC = ['SAU', 'ARE', 'KWT', 'QAT', 'BHR', 'OMN', 'EGY', 'TUR', 'PAK', 'IDN', 'MYS', 'JOR', 'MAR', 'DZA', 'IRQ', 'IRN', 'SYR', 'YEM', 'AFG', 'BGD'];
const ARMS_SELLERS = ['USA', 'RUS', 'CHN', 'GBR', 'FRA'];
const GROUPS: Record<string, (o: number, w: WorldState) => boolean> = {
  gcc: (o) => COUNTRIES[o].bloc === 'gcc',
  arab: (o) => COUNTRIES[o].bloc === 'gcc' || COUNTRIES[o].bloc === 'arab',
  west: (o) => COUNTRIES[o].bloc === 'west',
  europe: (o) => COUNTRIES[o].geoRegion === 'europe',
  islamic: (o, w) => ISLAMIC.includes(w.ids[o]),
  majors: (o) => COUNTRIES[o].aiTier === 1,
  armsSellers: (o, w) => ARMS_SELLERS.includes(w.ids[o]),
};

/** The nations a key of a `relations` effect stands for: a group name or one country id. */
export function relationTargets(w: WorldState, c: number, who: string): number[] {
  if (!GROUPS[who]) return w.index[who] === undefined ? [] : [w.index[who]];
  const out: number[] = [];
  for (let o = 0; o < w.n; o++) if (o !== c && GROUPS[who](o, w)) out.push(o);
  return out;
}

/** Lifts `pct` percent of the sanctions on a nation, the smaller powers' first. */
function relieveSanctions(w: WorldState, c: number, pct: number): void {
  const actors: number[] = [];
  for (let o = 0; o < w.n; o++) if (w.sanctions[o * w.n + c] === 1) actors.push(o);
  actors.sort((a, b) => Number(COUNTRIES[a].aiTier === 1) - Number(COUNTRIES[b].aiTier === 1) || a - b);
  for (const o of actors.slice(0, Math.round((actors.length * pct) / 100))) w.sanctions[o * w.n + c] = 0;
}

function declareNamedWar(w: WorldState, name: string): void {
  const attackers = name === 'IRQ_coalition' ? ['USA', 'GBR'] : [NAMED_WARS[name]?.[0]];
  const target = NAMED_WARS[name]?.[1];
  for (const id of attackers) {
    // Allies are not dragged in: these wars stay between the named nations.
    const casusBelliType = name === 'IRQ_coalition' ? 'unPariah' : 'borderDispute';
    if (!id || !target) continue;
    // A player who leads a partner of the coalition is asked; the leader of a war chose it already.
    if (id !== attackers[0] && w.index[id] === w.player) {
      joinWarOrAsk(w, { member: w.player, caller: w.index[attackers[0]!], enemy: w.index[target], reason: 'coalition', intensity: 0.9 });
    } else {
      const war = startWar(w, w.index[id], w.index[target], [], 0.9, true, { casusBelliType });
      if (war) war.isHistorical = true;
    }
    // Kuwait was the coalition's base in 2003. A player who leads it keeps the choice.
    const base = w.index['KWT'];
    if (name === 'IRQ_coalition' && base !== w.player && !findWar(w, base, w.index[id])) grantAccess(w, w.index[id], base);
  }
}

function applyInstant(w: WorldState, c: number, key: string, value: unknown): void {
  const n = value as number;
  switch (key) {
    case 'stability':
      w.stability[c] = clamp(w.stability[c] + n, 0, 100);
      break;
    case 'growth':
      w.baseGrowthPct[c] = clamp(w.baseGrowthPct[c] + n, -4, 10);
      break;
    case 'debt':
      w.debtToGdp[c] = clamp(w.debtToGdp[c] + n, 0, 300);
      break;
    case 'inflation':
      w.inflation[c] = clamp(w.inflation[c] + n, -2, 120);
      break;
    case 'worldTension':
      adjustWorldTension(w, n, 'tree_event');
      break;
    case 'deterrence':
      w.strategicMunitions[c] = clamp(w.strategicMunitions[c] + n, 0, 100);
      break;
    case 'oilPrice':
      w.oilPrice = clamp(Math.round(w.oilPrice * (1 + n / 100) * 10) / 10, 14, 95);
      break;
    case 'treasuryPctGdp':
      w.treasury[c] = Math.round((w.treasury[c] + (w.gdpBillions[c] * n) / 100) * 100) / 100;
      break;
    case 'relations':
      for (const [who, delta] of Object.entries(value as Record<string, number>)) {
        for (const o of relationTargets(w, c, who)) addRelation(w, c, o, delta);
      }
      break;
    case 'influence': {
      const i = value as { country: string; by: string; pct: number };
      addInfluence(w, w.index[i.by], w.index[i.country], i.pct);
      break;
    }
    case 'keepAlly': {
      const o = w.index[value as string];
      if (o !== undefined && !findWar(w, c, o)) w.alliances[c * w.n + o] = w.alliances[o * w.n + c] = 1;
      break;
    }
    case 'borderClash':
      borderClash(w, c, value as BorderClash);
      break;
    case 'foreignTroopsLeave':
      foreignTroopsLeave(w, c, w.index[value as string]);
      break;
    case 'allies':
      callWillingAllies(w, c, GROUPS[value as string]);
      break;
    case 'leader':
      installLeaderByName(w, c, value as string);
      break;
    case 'defensePact':
      for (const id of value as string[]) {
        const o = w.index[id];
        if (o === undefined || o === c || findWar(w, c, o)) continue;
        w.alliances[c * w.n + o] = w.alliances[o * w.n + c] = 1;
      }
      break;
    case 'unlockSupplier':
      for (const id of value as string[]) {
        const o = w.index[id];
        if (o !== undefined) w.sanctions[o * w.n + c] = 0;
      }
      break;
    case 'sanctionsRelief':
      relieveSanctions(w, c, n);
      break;
    case 'endCrisis':
      if (!w.treeState.flags.includes('iraqCrisisEnded')) w.treeState.flags.push('iraqCrisisEnded');
      break;
    case 'startWar':
      if (value === 'PSE_independence') startLiberationWar(w);
      else declareNamedWar(w, value as string);
      break;
    case 'endWar': {
      const pair = NAMED_WARS[value as string];
      const war = pair && findWar(w, w.index[pair[0]], w.index[pair[1]]);
      if (war && c !== w.player && isPlayersWar(w, war)) offerPeaceToPlayer(w, war);
      else if (war) endWar(w, war, 'peace');
      break;
    }
    case 'gauges':
    case 'gaugeShock':
      for (const [g, delta] of Object.entries(value as Record<Gauge, number>)) shiftGauge(w, g as Gauge, delta, key === 'gauges');
      break;
    case 'closure':
      if (occupied(w)) w.palestine.closure = clamp(w.palestine.closure + n, 0, 100);
      break;
    case 'clearanceHold':
      // Months without the tax money that Israel collects.
      if (occupied(w)) w.palestine.clearanceHeldUntil = Math.max(w.palestine.clearanceHeldUntil, w.day + Math.round(n * 30));
      break;
    case 'control':
      if (!occupied(w)) break;
      w.palestine.control = clamp(w.palestine.control + n, 0, 99);
      if (n > 0) w.palestine.controlBase = Math.min(60, w.palestine.controlBase + n);
      break;
    case 'divided':
      w.palestine.divided = Boolean(value) && occupied(w);
      break;
    case 'followUp': {
      const f = value as { afterDays: number; effects: TreeEffects };
      w.treeState.mods.push({ nation: c, effects: f.effects, from: w.day + f.afterDays, until: -1, started: false });
      break;
    }
    case 'timed':
      for (const t of value as Array<{ effect: TreeEffects; forDays?: number; afterDays?: number }>) {
        const from = w.day + (t.afterDays ?? 0);
        const mod: TreeMod = { nation: c, effects: t.effect, from, until: t.forDays ? from + t.forDays : -1, started: false };
        w.treeState.mods.push(mod);
        if (from <= w.day) startMod(w, mod);
      }
      break;
  }
}

function startMod(w: WorldState, m: TreeMod): void {
  m.started = true;
  for (const [key, value] of Object.entries(m.effects)) applyInstant(w, m.nation, key, value);
}

/** Puts a set of effects on a nation now. */
export function applyTreeEffects(w: WorldState, c: number, effects: TreeEffects): void {
  const mod: TreeMod = { nation: c, effects, from: w.day, until: -1, started: false };
  if (Object.keys(effects).some((k) => MODIFIER_KEYS.includes(k))) w.treeState.mods.push(mod);
  startMod(w, mod);
}

/** Starts delayed effects, ends timed ones and charges the monthly cost of a long war. */
export function treeModsDailyTick(w: WorldState, firstOfMonth: boolean): void {
  for (const m of [...w.treeState.mods]) {
    if (m.started || w.day < m.from) continue;
    if (m.nation === w.player) startMod(w, m);
    else asHistory(w, () => startMod(w, m));
  }
  w.treeState.mods = w.treeState.mods.filter((m) => {
    if (m.until < 0 || w.day < m.until) return true;
    // A temporary change to a standing figure is taken back when it lapses.
    for (const key of ['stability', 'growth']) {
      if (typeof m.effects[key] === 'number') applyInstant(w, m.nation, key, -(m.effects[key] as number));
    }
    return false;
  });
  if (!firstOfMonth) return;
  for (const m of w.treeState.mods) {
    const perYear = m.effects.stabilityPerWarYear;
    if (m.started && typeof perYear === 'number' && findWar(w, m.nation, w.index['YEM'])) {
      w.stability[m.nation] = clamp(w.stability[m.nation] + perYear / 12, 0, 100);
    }
  }
}

/** A set of effects made stronger or weaker by changedBy. */
export function scaleEffects(effects: TreeEffects, factor: number): TreeEffects {
  if (factor === 1) return effects;
  const scale = (v: unknown, key: string): unknown => {
    if (key === 'borderClash') return { with: v, force: factor };
    if (typeof v === 'number') return key === 'afterDays' || key === 'forDays' ? v : Math.round(v * factor * 100) / 100;
    if (Array.isArray(v)) return v.map((x) => scale(x, key));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scale(x, k)]));
    return v;
  };
  return Object.fromEntries(Object.entries(effects).map(([k, v]) => [k, scale(v, k)])) as TreeEffects;
}
