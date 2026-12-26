/**
 * The world war. It needs a world that its nations drove to the edge themselves (dated historical
 * events do not count) and a direct war between two great powers. Then the world splits into two or
 * three blocs whose members defend each other. The rules of nuclear weapons stay as they are.
 */
import { COUNTRIES } from '../data/countries';
import { canDeclareWar, endWar, startWar } from './actions';
import { emitEvent } from './causality';
import { isPlayersWar, offerPeaceToPlayer } from './peaceOffers';
import { enqueueNotice, enqueueWarCall } from './pulse';
import { freshTension, rivalryDepth } from './rivalry';
import { overlordOf } from './subjects';
import type { NewspaperChoice, War, WorldState, WorldWarBloc, WorldWarView } from './types';
import { adjustWorldTension, findWar, isAdjacent, isAllied, militaryPower, rel } from './util';

export const WORLD_WAR = {
  /** Tension, without its historical part, that has to last this many days in a row. */
  tension: 85,
  days: 90,
  /** The news warns the player after this many of them. */
  warningDays: 45,
  /** A nation joins the side it prefers by at least this much. */
  minPreference: 6,
  /** A great power that likes neither side this little leads a third bloc. */
  thirdBlocBelow: -20,
  /** Fronts one member opens at most: its neighbours on the other side, and their leader. */
  maxFronts: 3,
  /** Wars one nation can have to face before the others leave it to those already fighting. */
  maxEnemies: 5,
  /** Two blocs do not talk about peace before this many days. */
  minDays: 365,
  /** Years before the world can fall into another one. */
  quietYears: 10,
} as const;

export const GREAT_POWERS = ['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'DEU', 'JPN', 'IND'] as const;

const isGreat = (w: WorldState, c: number): boolean => (GREAT_POWERS as readonly string[]).includes(w.ids[c]);
const nameOf = (c: number): string => COUNTRIES[c].nameAr;

/** The oldest war of two great powers against each other. */
export function greatPowerWar(w: WorldState): War | undefined {
  return w.wars.find((x) => !x.isHistorical && isGreat(w, x.attacker) && isGreat(w, x.defender));
}

/** The bloc of a nation in the world war under way: -1 for none. */
export function worldWarSide(w: WorldState, c: number): number {
  return w.worldWar.active ? w.worldWar.blocs.findIndex((b) => b.members.includes(c)) : -1;
}

const shareDefenseBloc = (w: WorldState, a: number, b: number): boolean =>
  w.blocs.some((x) => x.kind === 'defense' && x.members.includes(a) && x.members.includes(b));

/** An old rival among the close friends of a leader keeps a nation away from it. */
function rivalBeside(w: WorldState, c: number, leader: number): number {
  let worst = 0;
  for (let o = 0; o < w.n; o++) {
    if (o !== c && o !== leader && (isAllied(w, leader, o) || rel(w, leader, o) >= 70)) worst = Math.max(worst, rivalryDepth(w, c, o));
  }
  return worst;
}

/** How much a nation wants to stand with a leader against the others. */
function preference(w: WorldState, c: number, leader: number, others: readonly number[]): number {
  const bond = (o: number) =>
    rel(w, c, o) + (isAllied(w, c, o) ? 60 : 0) + (shareDefenseBloc(w, c, o) ? 60 : 0) - rivalryDepth(w, c, o) * 50 - rivalBeside(w, c, o) * 40;
  return bond(leader) - Math.max(...others.map(bond));
}

/** The strongest great power that wants neither side, if there is one. */
function thirdLeader(w: WorldState, a: number, b: number): number {
  let best = -1;
  for (let c = 0; c < w.n; c++) {
    if (!isGreat(w, c) || c === a || c === b || c === w.player || overlordOf(w, c) !== null) continue;
    if ([a, b].some((o) => isAllied(w, c, o) || shareDefenseBloc(w, c, o) || rel(w, c, o) > WORLD_WAR.thirdBlocBelow)) continue;
    if (best < 0 || militaryPower(w, c) > militaryPower(w, best)) best = c;
  }
  return best;
}

const warsOf = (w: WorldState, c: number): number => w.wars.filter((x) => x.attacker === c || x.defender === c).length;

/**
 * What a new member brings: war on the enemies it touches and, from a great power, on their leaders.
 * The others help their bloc with sanctions on the enemy leaders.
 */
function openFronts(w: WorldState, c: number, causeId: number): void {
  const side = worldWarSide(w, c);
  const enemies = w.worldWar.blocs.flatMap((b, i) => (i === side ? [] : b.members));
  const leaders = w.worldWar.blocs.filter((_, i) => i !== side).map((b) => b.leader);
  for (const l of leaders) w.sanctions[c * w.n + l] = 1;
  const targets = [...(isGreat(w, c) ? leaders : []), ...enemies.filter((e) => isAdjacent(w, c, e))];
  let fronts = warsOf(w, c);
  for (const t of new Set(targets)) {
    if (fronts >= WORLD_WAR.maxFronts) return;
    if (t === c || warsOf(w, t) >= WORLD_WAR.maxEnemies || findWar(w, c, t) || !canDeclareWar(w, c, t)) continue;
    const war = startWar(w, c, t, [causeId], 0.8, true, {
      casusBelliType: 'defensiveCoalition',
      tensionOverrideDelta: 0,
      onBehalfOf: w.worldWar.blocs[side].leader,
      reasonAr: 'الحرب العالمية',
    });
    if (war) fronts++;
  }
}

/** Nobody stays allied with the other side. */
function cutTies(w: WorldState, c: number): void {
  const side = worldWarSide(w, c);
  w.worldWar.blocs.forEach((b, i) => {
    if (i === side) return;
    for (const e of b.members) w.alliances[c * w.n + e] = w.alliances[e * w.n + c] = 0;
  });
}

function enlist(w: WorldState, c: number, side: number, causeId: number): void {
  w.worldWar.blocs[side].members.push(c);
  cutTies(w, c);
  openFronts(w, c, causeId);
}

function askPlayer(w: WorldState, causeId: number): void {
  const p = w.player;
  if (p < 0 || worldWarSide(w, p) >= 0) return;
  const choices: NewspaperChoice[] = w.worldWar.blocs.map((b, i) => ({
    id: `worldwar:join:${i}`,
    labelAr: `ننضم إلى ${b.nameAr}`,
    descAr: `تدخل الحرب مع ${b.members.length} دولة تقودها ${nameOf(b.leader)}.`,
    effectsSummaryAr: 'حرب مع التكتل الآخر',
  }));
  choices.push({ id: 'worldwar:neutral', labelAr: 'نبقى على الحياد', descAr: 'لا نحارب أحدًا. قد تغضب الدول القريبة منك.', effectsSummaryAr: 'لا شيء' });
  enqueueWarCall(w, {
    key: `worldwar_ask_${w.worldWar.startedDay}`,
    headlineAr: 'العالم ينقسم. أين تقف دولتك؟',
    subheadlineAr: 'الحرب العالمية',
    bodyAr: 'انضمت أغلب الدول إلى تكتل. لن تدخل دولتك الحرب إلا إذا اخترت.',
    countryIndex: p,
    targetIndex: w.worldWar.blocs[0].leader,
    triggerEventId: causeId,
    choices,
  });
}

/** The player's answer. A war that ended while the question waited is not reopened. */
export function resolveWorldWarChoice(w: WorldState, c: number, choiceId: string): void {
  const [, answer, index] = choiceId.split(':');
  const side = Number(index);
  if (answer !== 'join' || !w.worldWar.blocs[side] || !w.worldWar.active || worldWarSide(w, c) >= 0) return;
  enlist(w, c, side, w.worldWar.eventId);
}

function begin(w: WorldState, war: War): void {
  const leaders = [war.attacker, war.defender];
  const third = thirdLeader(w, war.attacker, war.defender);
  if (third >= 0) leaders.push(third);
  const blocs: WorldWarBloc[] = leaders.map((leader) => ({ nameAr: `تكتل ${nameOf(leader)}`, leader, members: [leader] }));
  const id = emitEvent(w, 'war_declared', war.attacker, war.defender, [war.eventId], leaders.length, 'اندلاع حرب عالمية');
  w.worldWar = { ...w.worldWar, active: true, startedDay: w.day, tenseDays: 0, eventId: id, blocs };
  for (const l of leaders) cutTies(w, l);
  if (third >= 0) openFronts(w, third, id);

  // The great and regional powers choose, the strongest first; a subject follows its overlord.
  const joining: { c: number; side: number }[] = [];
  for (let c = 0; c < w.n; c++) {
    if (leaders.includes(c) || c === w.player) continue;
    const overlord = overlordOf(w, c);
    const of = overlord !== null && leaders.includes(overlord) ? leaders.indexOf(overlord) : -1;
    if (of >= 0) joining.push({ c, side: of });
    else if (w.aiTier[c] <= 2) {
      const wants = leaders.map((l) => preference(w, c, l, leaders.filter((o) => o !== l)));
      const best = wants.indexOf(Math.max(...wants));
      if (wants[best] >= WORLD_WAR.minPreference) joining.push({ c, side: best });
    }
  }
  joining.sort((a, b) => w.aiTier[a.c] - w.aiTier[b.c] || a.c - b.c);
  for (const { c, side } of joining) w.worldWar.blocs[side].members.push(c);
  for (const { c } of joining) cutTies(w, c);
  for (const { c } of joining) openFronts(w, c, id);

  const sides = w.worldWar.blocs.map((b) => `${b.nameAr} (${b.members.length} دولة)`).join('، و');
  enqueueNotice(w, {
    key: `worldwar_start_${w.day}`,
    category: 'war',
    headlineAr: 'عاجل: اندلعت حرب عالمية',
    subheadlineAr: `${nameOf(war.attacker)} و${nameOf(war.defender)} في حرب مباشرة`,
    bodyAr: `انقسم العالم إلى ${sides}. دول كل تكتل تدافع عن بعضها.`,
    countryIndex: war.attacker,
    targetIndex: war.defender,
    triggerEventId: id,
  });
  askPlayer(w, id);
}

/** Between two blocs of the world war. */
export function isBlocWar(w: WorldState, x: War): boolean {
  const [a, b] = [worldWarSide(w, x.attacker), worldWarSide(w, x.defender)];
  return a >= 0 && b >= 0 && a !== b;
}

/** AI nations of two blocs keep fighting for a year at least. The player may always offer peace. */
export const blocWarTooYoung = (w: WorldState, x: War): boolean =>
  x.attacker !== w.player && x.defender !== w.player && w.day - w.worldWar.startedDay < WORLD_WAR.minDays && isBlocWar(w, x);

/** Once no leader fights another one, the rest of the war has lost its reason. */
function finish(w: WorldState): void {
  const wars = w.wars.filter((x) => isBlocWar(w, x));
  const blocs = w.worldWar.blocs;
  // The player's own war ends only with the player's yes.
  for (const x of wars) {
    if (isPlayersWar(w, x)) offerPeaceToPlayer(w, x, 'توقفت الدول الكبرى عن القتال، وانتهت الحرب العالمية.');
    else endWar(w, x, 'peace');
  }
  w.worldWar = { ...w.worldWar, active: false, endedDay: w.day, tenseDays: 0 };
  adjustWorldTension(w, -30, 'world_war_ended');
  enqueueNotice(w, {
    key: `worldwar_end_${w.day}`,
    category: 'war',
    headlineAr: 'انتهت الحرب العالمية',
    subheadlineAr: 'توقف القتال بين التكتلات الكبرى',
    bodyAr: `دامت الحرب ${w.day - w.worldWar.startedDay} يومًا.`,
    countryIndex: blocs[0].leader,
    targetIndex: blocs[1].leader,
  });
}

/** A new war on a member of a bloc: the members that can reach the attacker come to its help. */
export function worldWarDefenders(w: WorldState, attacker: number, defender: number): number[] {
  const side = worldWarSide(w, defender);
  if (side < 0 || worldWarSide(w, attacker) === side) return [];
  return w.worldWar.blocs[side].members.filter(
    (m) =>
      m !== defender &&
      !findWar(w, m, attacker) &&
      canDeclareWar(w, m, attacker) &&
      (isAdjacent(w, m, attacker) || m === w.worldWar.blocs[side].leader) &&
      (m === w.player || warsOf(w, m) < WORLD_WAR.maxFronts),
  );
}

export function dailyWorldWarTick(w: WorldState): void {
  const state = w.worldWar;
  if (state.active) {
    const leaders = state.blocs.map((b) => b.leader);
    if (!w.wars.some((x) => leaders.includes(x.attacker) && leaders.includes(x.defender))) finish(w);
    return;
  }
  if (freshTension(w) <= WORLD_WAR.tension) {
    if (state.tenseDays > 0) state.tenseDays = 0;
    return;
  }
  if (state.endedDay >= 0 && w.day - state.endedDay < WORLD_WAR.quietYears * 365) return;
  state.tenseDays++;
  if (state.tenseDays === WORLD_WAR.warningDays) {
    enqueueNotice(w, {
      key: `worldwar_edge_${w.day}`,
      category: 'geopolitics',
      headlineAr: 'العالم على حافة حرب كبرى',
      subheadlineAr: 'التوتر لا يهدأ منذ أسابيع',
      bodyAr: 'إذا بقي التوتر بهذا الارتفاع ودخلت قوتان كبيرتان في حرب مباشرة، فقد تتحول إلى حرب عالمية.',
      countryIndex: Math.max(0, w.player),
    });
  }
  const war = state.tenseDays >= WORLD_WAR.days ? greatPowerWar(w) : undefined;
  if (war) begin(w, war);
}

export function buildWorldWarView(w: WorldState): WorldWarView {
  const { active, startedDay, blocs } = w.worldWar;
  return {
    active,
    startedDay,
    blocs: active ? blocs.map((b) => ({ ...b, members: b.members.slice() })) : [],
    playerBloc: active && w.player >= 0 ? worldWarSide(w, w.player) : -1,
  };
}
