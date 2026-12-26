/**
 * Developer mode (E13): orders that reach any situation of the game in seconds. Each one checks its
 * input, answers with an Arabic reason when it refuses, and goes through the existing function of
 * its system, so the state it leaves is one the game itself could have reached.
 */
import { NATION_TREES } from '../data/trees';
import { getTile, getZoneTiles } from '../data/tiles';
import { canDeclareWar, startWar } from './actions';
import { evaluateNemesis } from './ai/nemesis';
import { CAMPAIGN_DAYS, isCampaignOver, stepDay } from './engine';
import { completeQueuedBuilding, isCoastalCountry } from './construction';
import { CRISIS_KINDS, startCrisis } from './crises';
import { startScenario, nextScenarioStep, scenarioMissing } from './devScenarios';
import { DEV_SCENARIO_IDS, type DevCommand, type DevNationValues } from './devTypes';
import { deployTrainedDivision, disbandDivision } from './divisions';
import { completeActiveResearch } from './research';
import { COMING_SOON_AR } from './engineViews';
import { addEquipment } from './equipment';
import { deployFleet, SEA_ZONE_DEFS } from './naval';
import { ensureZoneOccupation } from './occupation';
import { annexZone, finalizePeaceConference, hasReachedZoneCapitulation, imposeCeasefire, openPeaceConference } from './peaceConference';
import { resolveNewspaperChoice } from './pulse';
import { completeActiveDecision } from './systems/focus';
import { fireTreeEventNow } from './systems/treeEvents';
import { isoDate } from './systems/treeRules';
import {
  captureTile,
  getCountryStrategicZones,
  getStrategicZoneById,
  getTileOwner,
  getZoneOwner,
  getZoneSovereign,
  returnZone,
} from './theater';
import { EQUIPMENT_TYPES, type DivisionUnit, type WorldState } from './types';
import { adjustWorldTension, findWar, isAllied } from './util';

export interface DevResult {
  ok: boolean;
  reasonAr?: string;
}

const OK: DevResult = { ok: true };
const no = (reasonAr: string): DevResult => ({ ok: false, reasonAr });

const isNation = (w: WorldState, c: unknown): c is number => typeof c === 'number' && Number.isInteger(c) && c >= 0 && c < w.n;
const inRange = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const isCount = (v: unknown, max: number): v is number => inRange(v, 1, max) && Number.isInteger(v);

const BAD_NATION = 'الدولة غير صالحة.';
const BAD_ZONE = 'المنطقة غير صالحة.';
/** Allowed values of devSetNation, by field. */
export const DEV_NATION_RANGES = {
  treasury: [-500, 100_000],
  debt: [0, 300],
  stability: [0, 100],
  politicalPower: [0, 2000],
  manpower: [0, 100_000_000],
  inflation: [-2, 120],
  warWeariness: [0, 100],
  worldTension: [0, 100],
} as const;

/** Is a time jump or a scenario still being worked on? */
export const devBusy = (w: WorldState): boolean => w.devJob?.running === true || w.devScenario !== null;

function setNation(w: WorldState, c: number, values: DevNationValues | undefined): DevResult {
  if (!isNation(w, c)) return no(BAD_NATION);
  const entries = Object.entries(values ?? {}).filter(([, v]) => v !== undefined);
  if (entries.length === 0) return no('لم تُحدد أي قيمة.');
  // Everything is checked before anything changes.
  for (const [key, value] of entries) {
    if (key === 'relations') {
      const r = values!.relations!;
      if (!r || !isNation(w, r.with) || r.with === c) return no('الدولة الثانية في العلاقات غير صالحة.');
      if (!inRange(r.value, -100, 100)) return no('العلاقات بين -100 و100.');
      continue;
    }
    const range = Object.hasOwn(DEV_NATION_RANGES, key) ? DEV_NATION_RANGES[key as keyof typeof DEV_NATION_RANGES] : undefined;
    if (!range) return no(`قيمة غير معروفة: ${key}.`);
    if (!inRange(value, range[0], range[1])) return no(`${key}: القيمة يجب أن تكون بين ${range[0]} و${range[1]}.`);
  }
  const v = values!;
  if (v.treasury !== undefined) w.treasury[c] = v.treasury;
  if (v.debt !== undefined) w.debtToGdp[c] = v.debt;
  if (v.stability !== undefined) w.stability[c] = v.stability;
  if (v.politicalPower !== undefined) w.politicalPower[c] = v.politicalPower;
  if (v.manpower !== undefined) w.manpowerPool[c] = Math.round(v.manpower);
  if (v.inflation !== undefined) w.inflation[c] = v.inflation;
  if (v.warWeariness !== undefined) w.warWeariness[c] = v.warWeariness;
  if (v.relations) {
    w.relations[c * w.n + v.relations.with] = v.relations.value;
    w.relations[v.relations.with * w.n + c] = v.relations.value;
  }
  if (v.worldTension !== undefined) adjustWorldTension(w, v.worldTension - w.worldTension, 'dev');
  return OK;
}

/** Answers everything on the player's desk with the first option and writes down what was chosen. */
export function answerForPlayer(w: WorldState): void {
  const note = (headlineAr: string, choiceAr: string) => w.devJob?.choices.push({ day: w.day, headlineAr, choiceAr });
  // An offer that expired meanwhile is no error of the jump.
  const error = w.lastCommandError;
  for (let guard = 0; w.activeNewspaper && guard < 200; guard++) {
    const news = w.activeNewspaper;
    const first = news.choices[0];
    if (first && resolveNewspaperChoice(w, w.player, news.id, first.id)) {
      if (news.needsDecision) note(news.headlineAr, first.labelAr);
    } else w.activeNewspaper = w.newspaperQueue.shift() ?? null;
  }
  w.lastCommandError = error;
  for (const conf of w.peaceConferences) {
    if (conf.status !== 'open') continue;
    if (conf.loserIndex !== w.player && !conf.victors.some((v) => v.countryIndex === w.player)) continue;
    if (finalizePeaceConference(w, conf.id)) note('مؤتمر السلام', 'توقيع المعاهدة كما هي');
  }
}

function switchPlayer(w: WorldState, nation: number): DevResult {
  if (!isNation(w, nation)) return no(BAD_NATION);
  if (nation === w.player) return no('أنت تقود هذه الدولة الآن.');
  answerForPlayer(w);
  w.frontPlans = w.frontPlans.filter((p) => p.countryIndex !== w.player);
  w.player = nation;
  w.nemesis = evaluateNemesis(w);
  w.lowStabilityDays[nation] = 0;
  w.victoryHold = { days: { economic: 0, bloc: 0, military: 0 }, month: { fromDay: w.day, samples: 0, sum: {} } };
  return OK;
}

function findDivision(w: WorldState, id: unknown): DivisionUnit | undefined {
  for (const list of w.divisions) {
    const found = list.find((d) => d.id === id);
    if (found) return found;
  }
  return undefined;
}

function addDivisions(w: WorldState, cmd: Extract<DevCommand, { type: 'devAddDivision' }>): DevResult {
  const { nation, templateId, count = 1 } = cmd;
  if (!isNation(w, nation)) return no(BAD_NATION);
  if (!isCount(count, 50)) return no('عدد الفرق بين 1 و50.');
  const template = w.divisionTemplates[nation].find((t) => t.id === templateId);
  if (!template) return no('قالب الفرقة غير موجود عند هذه الدولة.');
  const home = getCountryStrategicZones(nation).find((z) => getZoneOwner(w, z.id) === nation)?.id;
  const tileId = cmd.tileId ?? cmd.zoneId ?? home;
  const tile = tileId === undefined ? undefined : getTile(tileId);
  if (!tile) return no(tileId === undefined ? 'لا تملك الدولة أرضًا توضع عليها الفرقة.' : BAD_ZONE);
  const owner = getTileOwner(w, tile.id);
  if (owner !== nation && !isAllied(w, nation, owner)) return no('توضع الفرقة على أرض الدولة أو أرض حليف لها.');
  for (let i = 0; i < count; i++) {
    const unit = deployTrainedDivision(w, nation, template, `${template.nameAr} #${w.nextDivisionId}`, tile.zoneId);
    if (tile.id !== tile.zoneId) unit.tileId = tile.id;
    w.manpowerUsed[nation] += unit.stats.manpowerCost;
  }
  return OK;
}

function setDivision(w: WorldState, cmd: Extract<DevCommand, { type: 'devSetDivision' }>): DevResult {
  const div = findDivision(w, cmd.divisionId);
  if (!div) return no('الفرقة غير موجودة.');
  if (cmd.organization === undefined && cmd.strength === undefined) return no('لم تُحدد أي قيمة.');
  if (cmd.strength !== undefined && !inRange(cmd.strength, 1, 100)) return no('القوة بين 1 و100.');
  if (cmd.organization !== undefined && !inRange(cmd.organization, 0, div.stats.organization)) {
    return no(`التنظيم بين 0 و${div.stats.organization}.`);
  }
  if (cmd.strength !== undefined) div.strength = cmd.strength;
  if (cmd.organization !== undefined) div.organization = cmd.organization;
  return OK;
}

function addShips(w: WorldState, cmd: Extract<DevCommand, { type: 'devAddShips' }>): DevResult {
  if (!isNation(w, cmd.nation)) return no(BAD_NATION);
  if (!Object.hasOwn(SEA_ZONE_DEFS, String(cmd.seaZoneId))) return no('المنطقة البحرية غير صالحة.');
  if (!isCount(cmd.count, 500)) return no('عدد السفن بين 1 و500.');
  if (!isCoastalCountry(w.ids[cmd.nation])) return no('هذه الدولة ليس لها ساحل.');
  addEquipment(w, cmd.nation, 'warships', cmd.count);
  return deployFleet(w, cmd.nation, cmd.seaZoneId, cmd.count, 0, 'supremacy') ? OK : no('تعذر نشر السفن.');
}

function beginWar(w: WorldState, a: unknown, b: unknown, allies: boolean): DevResult {
  if (!isNation(w, a) || !isNation(w, b) || a === b) return no(BAD_NATION);
  if (findWar(w, a, b)) return no('الدولتان في حرب الآن.');
  if (isAllied(w, a, b)) return no('الدولتان حليفتان.');
  if (!canDeclareWar(w, a, b)) return no('لا تستطيع الدولة الأولى إعلان هذه الحرب: لا حدود ولا قدرة على الوصول، أو تمنعها تبعية أو إذن مرور.');
  return startWar(w, a, b, [], 0.8, !allies, { reasonAr: 'وضع المطور' }) ? OK : no('تعذر بدء الحرب.');
}

/** Soldiers of the other side leave a zone that changed hands for the nearest zone they still hold. */
function evacuate(w: WorldState, zoneId: string, owner: number): void {
  const near = getStrategicZoneById(zoneId)?.landNeighbors ?? [];
  w.activeBattles = w.activeBattles.filter((b) => b.zoneId !== zoneId);
  for (let c = 0; c < w.n; c++) {
    if (c === owner || isAllied(w, c, owner)) continue;
    for (const div of w.divisions[c]) {
      if (div.zoneId !== zoneId) continue;
      const refuge = near.find((z) => getZoneOwner(w, z) === c) ?? getCountryStrategicZones(c).find((z) => getZoneOwner(w, z.id) === c)?.id;
      if (!refuge) continue;
      div.zoneId = refuge;
      delete div.tileId;
      delete div.path;
      div.targetZoneId = null;
      div.moveProgress = 0;
      div.moveSeaZoneId = null;
    }
  }
}

function setZoneOwner(w: WorldState, cmd: Extract<DevCommand, { type: 'devSetZoneOwner' }>): DevResult {
  const { zoneId, nation, mode } = cmd;
  const zone = typeof zoneId === 'string' ? getStrategicZoneById(zoneId) : undefined;
  if (!zone) return no(BAD_ZONE);
  if (!isNation(w, nation)) return no(BAD_NATION);
  if (mode !== 'occupied' && mode !== 'annexed') return no('النوع إما احتلال أو ضم.');
  const holder = getZoneOwner(w, zoneId);
  const sovereign = getZoneSovereign(w, zoneId);

  if (mode === 'annexed') {
    if (sovereign === nation && holder === nation) return no('المنطقة لهذه الدولة أصلًا.');
    if (zone.countryIndex !== nation && getCountryStrategicZones(zone.countryIndex)[0]?.id === zoneId) return no('العاصمة لا تُضم أبدًا.');
    annexZone(w, zoneId, nation, sovereign);
    evacuate(w, zoneId, nation);
    return OK;
  }
  if (holder === nation) return no('المنطقة بيد هذه الدولة أصلًا.');
  if (sovereign === nation) {
    returnZone(w, zoneId);
    delete w.zoneOccupation[zoneId];
    evacuate(w, zoneId, nation);
    return OK;
  }
  const war = findWar(w, nation, holder);
  if (!war) return no('الاحتلال يحتاج حربًا بين الدولتين. ابدأ الحرب أولًا.');
  // The city last: the zone flips once most of its tiles are taken.
  for (const tile of getZoneTiles(zoneId)) if (getTileOwner(w, tile.id) !== nation) captureTile(w, tile.id, nation);
  for (const tile of getZoneTiles(zoneId)) delete w.tileControl[tile.id];
  ensureZoneOccupation(w, zoneId);
  evacuate(w, zoneId, nation);
  if (hasReachedZoneCapitulation(w, holder)) openPeaceConference(w, holder, war, nation);
  return OK;
}

function openPeace(w: WorldState, loser: unknown): DevResult {
  if (!isNation(w, loser)) return no(BAD_NATION);
  if (w.peaceConferences.some((p) => p.status === 'open' && p.loserIndex === loser)) return no('مؤتمر السلام مفتوح الآن.');
  const war = w.wars.find((x) => x.attacker === loser || x.defender === loser);
  if (!war) return no('هذه الدولة ليست في حرب.');
  const before = w.wars.length;
  const conference = openPeaceConference(w, loser, war);
  return conference || w.wars.length < before ? OK : no('تعذر فتح مؤتمر السلام.');
}

function finish(w: WorldState, kind: unknown, nation: unknown): DevResult {
  if (!isNation(w, nation)) return no(BAD_NATION);
  switch (kind) {
    case 'decision':
      return completeActiveDecision(w, nation) ? OK : no('لا يوجد قرار قيد التنفيذ.');
    case 'construction':
      if (w.buildQueue[nation].length === 0) return no('لا يوجد بناء قيد التنفيذ.');
      while (w.buildQueue[nation].length > 0) completeQueuedBuilding(w, nation);
      return OK;
    case 'training': {
      const queue = w.divisionTrainingQueue[nation];
      if (queue.length === 0) return no('لا توجد فرق في التدريب.');
      for (const order of queue.splice(0)) deployTrainedDivision(w, nation, order.template ?? order.templateId, order.nameAr);
      return OK;
    }
    case 'research':
      return completeActiveResearch(w, nation) ? OK : no('لا يوجد بحث جارٍ.');
    default:
      return no('نوع غير معروف.');
  }
}

function fireEvent(w: WorldState, eventId: unknown): DevResult {
  if (typeof eventId !== 'string') return no('الحدث غير معروف.');
  if (eventId.startsWith('crisis:')) {
    const kind = CRISIS_KINDS.find((k) => k === eventId.slice(7));
    if (!kind) return no('الأزمة غير معروفة.');
    return startCrisis(w, kind, w.player) ? OK : no('عدد الأزمات الجارية وصل إلى حده.');
  }
  if (!Object.values(NATION_TREES).some((t) => t.events.some((e) => e.id === eventId))) return no('الحدث غير معروف.');
  return fireTreeEventNow(w, eventId) ? OK : no('هذا الحدث وقع من قبل.');
}

function advance(w: WorldState, untilDay: number): DevResult {
  if (untilDay <= w.day) return no('التاريخ يجب أن يكون بعد اليوم.');
  if (untilDay > CAMPAIGN_DAYS) return no('التاريخ بعد نهاية الحملة.');
  w.devJob = { running: true, fromDay: w.day, untilDay, choices: [] };
  return OK;
}

function dayOfDate(date: unknown): number | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  // ISO dates sort like the days do.
  let [low, high] = [0, CAMPAIGN_DAYS];
  while (low < high) {
    const mid = (low + high) >> 1;
    if (isoDate(mid) < date) low = mid + 1;
    else high = mid;
  }
  return isoDate(low) === date ? low : null;
}

function execute(w: WorldState, cmd: DevCommand): DevResult {
  switch (cmd.type) {
    case 'devAdvance':
      return isCount(cmd.days, CAMPAIGN_DAYS) ? advance(w, w.day + cmd.days) : no('عدد الأيام غير صالح.');
    case 'devAdvanceTo': {
      const day = dayOfDate(cmd.date);
      return day === null ? no('التاريخ غير صالح. اكتبه بالشكل 2003-03-20.') : advance(w, day);
    }
    case 'devSetNation':
      return setNation(w, cmd.nation, cmd.values);
    case 'devSwitchPlayer':
      return switchPlayer(w, cmd.nation);
    case 'devAddDivision':
      return addDivisions(w, cmd);
    case 'devSetDivision':
      return setDivision(w, cmd);
    case 'devRemoveDivision': {
      const div = findDivision(w, cmd.divisionId);
      return div && disbandDivision(w, div.countryIndex, div.id) ? OK : no('الفرقة غير موجودة.');
    }
    case 'devAddEquipment':
      if (!isNation(w, cmd.nation)) return no(BAD_NATION);
      if (!EQUIPMENT_TYPES.includes(cmd.equipmentType)) return no('نوع العتاد غير معروف.');
      if (!isCount(cmd.amount, 1_000_000)) return no('الكمية بين 1 ومليون.');
      addEquipment(w, cmd.nation, cmd.equipmentType, cmd.amount);
      return OK;
    case 'devAddShips':
      return addShips(w, cmd);
    case 'devStartWar':
      return beginWar(w, cmd.a, cmd.b, cmd.allies === true);
    case 'devEndWar': {
      if (!isNation(w, cmd.a) || !isNation(w, cmd.b)) return no(BAD_NATION);
      const war = findWar(w, cmd.a, cmd.b);
      if (!war) return no('لا توجد حرب بين الدولتين.');
      imposeCeasefire(w, war, 'negotiated');
      return OK;
    }
    case 'devSetZoneOwner':
      return setZoneOwner(w, cmd);
    case 'devOpenPeace':
      return openPeace(w, cmd.loser);
    case 'devFinish':
      return finish(w, cmd.kind, cmd.nation ?? cmd.country);
    case 'devFireEvent':
      return fireEvent(w, cmd.eventId);
    case 'devReveal':
      w.devReveal = cmd.on === true;
      return OK;
    case 'devIgnoreTreeDates':
      if (typeof cmd.on !== 'boolean') return no('القيمة إما تشغيل أو إيقاف.');
      w.devIgnoreTreeDates = cmd.on;
      return OK;
    case 'devLoadScenario': {
      if (!DEV_SCENARIO_IDS.includes(cmd.scenarioId)) return no('السيناريو غير معروف.');
      if (scenarioMissing(cmd.scenarioId)) return no(COMING_SOON_AR);
      startScenario(w, cmd.scenarioId);
      return OK;
    }
    default:
      return no('أمر غير معروف.');
  }
}

export const isDevCommand = (cmd: { type: string }): cmd is DevCommand =>
  cmd.type === 'setDevMode' || /^dev[A-Z]/.test(cmd.type);

export function runDevCommand(w: WorldState, cmd: DevCommand): DevResult {
  if (cmd.type === 'setDevMode') {
    if (typeof cmd.on !== 'boolean') return no('القيمة إما تشغيل أو إيقاف.');
    w.devMode = cmd.on;
    if (!cmd.on) {
      stopDevWork(w);
      w.devReveal = false;
      w.devIgnoreTreeDates = false;
    }
    return OK;
  }
  if (!w.devMode) return no('وضع المطور متوقف. شغّله أولًا.');
  if (cmd.type === 'devCancel') {
    if (!devBusy(w)) return no('لا توجد قفزة زمنية جارية.');
    stopDevWork(w);
    return OK;
  }
  if (w.devJob?.running) return no('قفزة زمنية جارية. انتظرها أو ألغها.');
  const result = execute(w, cmd);
  if (result.ok) w.devUsed = true;
  return result;
}

/** Stops the time jump and the scenario where they are. */
export function stopDevWork(w: WorldState): void {
  if (w.devJob) w.devJob.running = false;
  w.devScenario = null;
}

/** One simulation day of the running jump; false when the jump is over. */
function jumpDay(w: WorldState): boolean {
  const job = w.devJob;
  if (!job?.running) return false;
  answerForPlayer(w);
  stepDay(w);
  if (w.day >= job.untilDay || isCampaignOver(w) || w.victory.outcome === 'defeat') {
    answerForPlayer(w);
    job.running = false;
  }
  return true;
}

/**
 * Carries on with the running jump and the scenario behind it, up to `maxDays` days. The worker calls
 * it in small slices; tests and scripts call it once without a limit. Returns the days it ran.
 */
export function runDevWork(w: WorldState, maxDays = Infinity): number {
  let days = 0;
  while (days < maxDays && devBusy(w)) {
    if (jumpDay(w)) days++;
    else nextScenarioStep(w, runDevCommand);
  }
  return days;
}
