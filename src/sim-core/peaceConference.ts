/**
 * Pure Headless Occupant-Priority Peace Conference Engine (Phase 4-A).
 * - Opens a structured `PeaceConference` when a warring nation capitulates
 *   (key strategic zones occupied or surrender threshold reached).
 * - Calculates deterministic `warScore` per victor from battles won, casualties inflicted,
 *   and strategic zones physically occupied.
 * - Enforces Occupant-Priority Rules:
 *     • Physical occupier of a strategic zone gets first claim at base warScore cost (1.0x)
 *       and locks/overrides competing claims on that zone.
 *     • Allies pay a steep 2.5x surcharge (`ALLY_CONTEST_SURCHARGE = 2.5`) to contest an
 *       ally-occupied zone.
 * - Supports 4 demands: `annexZone`, `puppetNation`, `warReparations` (3 years), `demilitarize` (3 years).
 * ZERO React/DOM/MapLibre imports, ZERO Math.random().
 */
import { makeSubject } from './subjects';
import { sendDivisionHome } from './homecoming';
import { changeIraqRegime, lossesAreToCoalition } from './systems/iraq';
import { endWar } from './actions';
import { endLimitedWar } from './datedCrises';
import { recordSpoils } from './warSummary';
import { emitEvent, setCause } from './causality';
import { adjustWorldTension } from './diplomacyWar';
import { COUNTRIES } from '../data/countries';
import { enqueueWarCall } from './pulse';
import {
  getCountryStrategicZones,
  getNationZones,
  getStrategicZoneById,
  getZoneOwner,
  getZoneSovereign,
  returnZone,
} from './theater';
import { getZoneTiles } from '../data/tiles';
import { CAPITULATION_SHARE, CAPITULATION_SHARE_WITH_CAPITAL, mayNotLose, occupiedShare, usesHiddenFront } from './warGround';

export { occupiedShare };
import {
  CAUSE_SLOT,
  STRATEGIC_RESOURCE_COUNT,
  type PeaceConference,
  type PeaceConferenceParticipant,
  type PeaceDemand,
  type PeaceDemandInput,
  type PeaceDemandType,
  type War,
  type WorldState,
} from './types';
import { clamp, treasuryFloor } from './util';

export const ALLY_CONTEST_SURCHARGE = 2.5;
export const PEACE_TREATY_DURATION_DAYS = 1095; // 3 years
export const MAX_WAR_DURATION_DAYS = 5 * 365; // 1825 days (5 years)
export const CEASEFIRE_REFUSAL_STABILITY_COST = 15;
export const CEASEFIRE_REFUSAL_TENSION_COST = 12;
export const WAR_REPARATIONS_TREASURY_SHARE = 0.12; // 12% of monthly income
export const WAR_REPARATIONS_RESOURCE_SHARE = 0.15; // 15% of base strategic resources
export const DEMILITARIZE_MAX_MIL_SPEND = 1.5;

export type CeasefireReason = 'max_duration' | 'negotiated';

function offerReason(w: WorldState, war: War): CeasefireReason {
  return w.day - war.startDay >= MAX_WAR_DURATION_DAYS ? 'max_duration' : 'negotiated';
}

export interface CeasefireOffer {
  warId: number;
  playerIndex: number;
  opponentIndex: number;
  offeredDay: number;
  refusalStabilityCost: number;
  refusalTensionCost: number;
  /** Five years of war, or a side that can no longer go on. */
  reason: CeasefireReason;
}

export const PEACE_DEMAND_BASE_COSTS: Readonly<Record<PeaceDemandType, number>> = {
  annexZone: 35,
  warReparations: 40,
  demilitarize: 45,
  puppetNation: 90,
};

const r2 = (v: number) => Math.round(v * 100) / 100;

function setCommandError(w: WorldState, c: number, code: string, messageAr: string): void {
  w.lastCommandError = { code, messageAr, day: w.day, countryIndex: c };
}

/** Records battle victory / casualties on active war(s) between `actor` and `opponent`. */
export function recordWarContribution(
  w: WorldState,
  actor: number,
  opponent: number,
  battlesWonDelta: number,
  casualtiesInflictedDelta: number,
): void {
  const war = w.wars.find(
    (item) =>
      (item.attacker === actor && item.defender === opponent) ||
      (item.attacker === opponent && item.defender === actor),
  );
  if (!war) return;
  if (!war.contributions) war.contributions = {};
  const entry = war.contributions[actor] ?? { battlesWon: 0, casualtiesInflicted: 0 };
  entry.battlesWon += Math.max(0, battlesWonDelta);
  entry.casualtiesInflicted += Math.max(0, casualtiesInflictedDelta);
  war.contributions[actor] = entry;
}

/** Computes base warScore cost for annexing a specific strategic zone. */
export function computeZoneAnnexBaseCost(zoneId: string, loserIndex: number): number {
  const zone = getStrategicZoneById(zoneId);
  const loserZones = getCountryStrategicZones(loserIndex);
  const isCapital = loserZones.length > 0 && loserZones[0].id === zoneId;
  let cost = PEACE_DEMAND_BASE_COSTS.annexZone;
  if (isCapital) cost += 20;
  if (zone?.terrain === 'urban') cost += 10;
  else if (zone?.hasPort) cost += 5;
  return cost;
}

/**
 * Checks whether `loserIndex` has reached the Strategic Zone Capitulation threshold
 * (>= 65% of strategic zones occupied including capital, or >= 75% of all zones).
 */
export function hasReachedZoneCapitulation(w: WorldState, loserIndex: number): boolean {
  return capitulationProgress(w, loserIndex) >= 100;
}

/** How close a nation is to surrender: the share of the zones that must fall (65% with the capital, else 75%). */
export function capitulationProgress(w: WorldState, loserIndex: number): number {
  const zones = getNationZones(w, loserIndex);
  if (zones.length === 0) return 0;
  let occupied = 0;
  let capitalOccupied = false;
  for (let i = 0; i < zones.length; i++) {
    const owner = getZoneOwner(w, zones[i].id);
    if (owner !== loserIndex) {
      occupied++;
      if (i === 0 && zones[i].countryIndex === loserIndex) capitalOccupied = true;
    }
  }
  const ratio = occupied / zones.length;
  return Math.min(100, Math.floor((ratio / (capitalOccupied ? CAPITULATION_SHARE_WITH_CAPITAL : CAPITULATION_SHARE)) * 100));
}

/**
 * Opens a structured `PeaceConference` when `loserIndex` capitulates.
 * Gathers all active warring opponents (and physical zone occupiers) as victors and computes
 * deterministic `warScore` from battles won, casualties inflicted, and strategic zones occupied.
 */
export function openPeaceConference(
  w: WorldState,
  loserIndex: number,
  primaryWar?: War,
  primaryVictorIndex?: number,
): PeaceConference | null {
  if (loserIndex < 0 || loserIndex >= w.n) return null;
  if (lossesAreToCoalition(w, loserIndex)) {
    changeIraqRegime(w);
    return null;
  }
  if (primaryWar?.limitedUntilDay !== undefined) {
    endLimitedWar(w, primaryWar);
    return null;
  }
  if (primaryVictorIndex !== undefined && mayNotLose(w, loserIndex, primaryVictorIndex)) return null;
  // Prevent duplicate open conference for the same capitulated nation
  const existing = w.peaceConferences.find((pc) => pc.status === 'open' && pc.loserIndex === loserIndex);
  if (existing) return existing;

  const relatedWars = w.wars.filter((war) => war.attacker === loserIndex || war.defender === loserIndex);
  const loserZones = getNationZones(w, loserIndex);

  // Snapshot physical occupation of every strategic zone of the capitulated nation
  const zoneOccupiers: Record<string, number> = {};
  const occupiedByCountry = new Map<number, string[]>();
  for (const z of loserZones) {
    const owner = getZoneOwner(w, z.id);
    zoneOccupiers[z.id] = owner;
    if (owner !== loserIndex && owner >= 0 && owner < w.n) {
      const list = occupiedByCountry.get(owner) ?? [];
      list.push(z.id);
      occupiedByCountry.set(owner, list);
    }
  }

  // Collect all victors (opponents in related wars + primaryVictor + any hostile physical occupiers)
  const victorSet = new Set<number>();
  if (primaryVictorIndex !== undefined && primaryVictorIndex >= 0 && primaryVictorIndex !== loserIndex) {
    victorSet.add(primaryVictorIndex);
  }
  for (const war of relatedWars) {
    const other = war.attacker === loserIndex ? war.defender : war.attacker;
    if (other !== loserIndex) victorSet.add(other);
  }
  for (const occ of occupiedByCountry.keys()) {
    if (occ !== loserIndex) victorSet.add(occ);
  }
  if (victorSet.size === 0) return null;

  // Aggregate battles won & casualties inflicted per victor
  const battlesByVictor = new Map<number, number>();
  const casualtiesByVictor = new Map<number, number>();
  for (const war of relatedWars) {
    const other = war.attacker === loserIndex ? war.defender : war.attacker;
    const contrib = war.contributions?.[other];
    if (contrib) {
      battlesByVictor.set(other, (battlesByVictor.get(other) ?? 0) + contrib.battlesWon);
      casualtiesByVictor.set(other, (casualtiesByVictor.get(other) ?? 0) + contrib.casualtiesInflicted);
    }
    // Include strategic force-package losses inflicted on loser so frontline wars also award warScore
    const loserPkgLosses = war.attacker === loserIndex ? war.attackerLosses : war.defenderLosses;
    if (loserPkgLosses > 0) {
      casualtiesByVictor.set(other, (casualtiesByVictor.get(other) ?? 0) + Math.round(loserPkgLosses * 400));
    }
  }

  // Build sorted participants list with deterministic warScore
  const victors: PeaceConferenceParticipant[] = [];
  for (const vIdx of Array.from(victorSet).sort((a, b) => a - b)) {
    const battlesWon = battlesByVictor.get(vIdx) ?? 0;
    const casualtiesInflicted = casualtiesByVictor.get(vIdx) ?? 0;
    const occZones = occupiedByCountry.get(vIdx) ?? [];
    const zonesOccupied = occZones.length;

    const scoreFromBattles = battlesWon * 25;
    const scoreFromCasualties = Math.min(180, Math.round(casualtiesInflicted / 250));
    const scoreFromZones = Math.round(occupiedShare(w, loserIndex, vIdx) * 45);
    const isPrimary = primaryVictorIndex === vIdx || (primaryWar && (primaryWar.attacker === vIdx || primaryWar.defender === vIdx));
    const minFloor = isPrimary ? 110 : 65;
    const totalWarScore = Math.max(minFloor, scoreFromBattles + scoreFromCasualties + scoreFromZones);

    victors.push({
      countryIndex: vIdx,
      battlesWon,
      casualtiesInflicted,
      zonesOccupied,
      occupiedZoneIds: occZones.slice(),
      totalWarScore,
      remainingWarScore: totalWarScore,
      passed: false,
    });
  }
  victors.sort((a, b) => b.totalWarScore - a.totalWarScore || a.countryIndex - b.countryIndex);

  // Stop active ground battles involving the capitulated nation
  w.activeBattles = w.activeBattles.filter(
    (b) => b.attackerIndex !== loserIndex && b.defenderIndex !== loserIndex,
  );

  // Conclude active wars involving loser as victory for opponents while preserving zoneControl for peace talks
  const warId = primaryWar?.id ?? relatedWars[0]?.id ?? 0;
  for (const war of relatedWars.slice()) {
    const outcome = war.attacker === loserIndex ? 'defender' : 'attacker';
    endWar(w, war, outcome, []);
  }

  const conference: PeaceConference = {
    id: w.nextPeaceConferenceId++,
    warId,
    loserIndex,
    openedDay: w.day,
    deadlineDay: w.day + 30,
    status: 'open',
    victors,
    zoneOccupiers,
    demands: [],
    nextDemandId: 1,
  };
  w.peaceConferences.push(conference);

  const leadVictor = victors[0].countryIndex;
  const evId = emitEvent(
    w,
    'peace_conference_opened',
    leadVictor,
    loserIndex,
    [],
    victors[0].totalWarScore,
    `${victors.length} منتصرين`,
  );
  setCause(w, leadVictor, CAUSE_SLOT.diplomacy, evId);
  setCause(w, loserIndex, CAUSE_SLOT.war, evId);
  return conference;
}

/** Halts active battles and freezes moving divisions between two warring countries. */
function freezeWarFrontlines(w: WorldState, a: number, d: number): void {
  w.activeBattles = w.activeBattles.filter(
    (b) =>
      !((b.attackerIndex === a && b.defenderIndex === d) || (b.attackerIndex === d && b.defenderIndex === a)),
  );
  for (const c of [a, d]) {
    const other = c === a ? d : a;
    const countryDivs = w.divisions[c] ?? [];
    for (const div of countryDivs) {
      if (!div.targetZoneId) continue;
      const targetOwner = getZoneOwner(w, div.targetZoneId);
      if (targetOwner === other) {
        div.targetZoneId = null;
        div.moveProgress = 0;
        div.moveSeaZoneId = null;
      }
    }
  }
}

/**
 * Ends a war on the lines as they are: after 5 years, or when a side is exhausted. Exhaustion is not a
 * defeat. The side that took more land may ask for part of it in a short conference; when neither did,
 * or the gain is too small for any demand, it is a plain ceasefire with nothing to sign.
 */
export function imposeCeasefire(w: WorldState, war: War, reason: CeasefireReason = 'max_duration'): PeaceConference | null {
  const { attacker: a, defender: d } = war;
  if (a < 0 || a >= w.n || d < 0 || d >= w.n) return null;

  const [aHolds, dHolds] = [occupiedShare(w, d, a), occupiedShare(w, a, d)];
  const loserIndex = aHolds > dHolds ? d : a;
  const leader = loserIndex === a ? d : a;
  const leadFront = usesHiddenFront(w, war) ? Math.max(0, leader === a ? war.front : -war.front) : 0;

  // 1. Stop the fighting and freeze the lines.
  freezeWarFrontlines(w, a, d);
  endWar(w, war, 'peace', [war.eventId]);

  // 2. Who holds what on the leading side's gains.
  const zoneOccupiers: Record<string, number> = {};
  const occZones: string[] = [];
  for (const z of getNationZones(w, loserIndex)) {
    const owner = getZoneOwner(w, z.id);
    zoneOccupiers[z.id] = owner;
    if (owner === leader) occZones.push(z.id);
  }

  const contrib = war.contributions?.[leader];
  const battlesWon = contrib?.battlesWon ?? 0;
  const loserPkgLosses = war.attacker === loserIndex ? war.attackerLosses : war.defenderLosses;
  const casualtiesInflicted = (contrib?.casualtiesInflicted ?? 0) + Math.round(loserPkgLosses * 400);
  const landHeld = Math.max(aHolds, dHolds);
  const totalWarScore = clamp(
    Math.round(landHeld * 40) + Math.round(leadFront * 0.45) + Math.min(30, battlesWon * 10),
    occZones.length > 0 ? 45 : 0,
    Math.max(80, occZones.length * 45 + 45),
  );
  const plain = aHolds === dHolds || totalWarScore < PEACE_DEMAND_BASE_COSTS.annexZone;

  const victors: PeaceConferenceParticipant[] = plain
    ? []
    : [
        {
          countryIndex: leader,
          battlesWon,
          casualtiesInflicted,
          zonesOccupied: occZones.length,
          occupiedZoneIds: occZones.slice(),
          totalWarScore,
          remainingWarScore: totalWarScore,
          passed: false,
        },
      ];

  // An open conference about the same nation takes the leading side in.
  const existing = w.peaceConferences.find((pc) => pc.status === 'open' && pc.loserIndex === loserIndex);
  if (existing) {
    if (!existing.victors.some((v) => v.countryIndex === leader)) existing.victors.push(...victors);
    return existing;
  }

  const conference: PeaceConference = {
    id: w.nextPeaceConferenceId++,
    warId: war.id,
    loserIndex,
    openedDay: w.day,
    deadlineDay: w.day + 30,
    status: plain ? 'finalized' : 'open',
    victors,
    zoneOccupiers,
    demands: [],
    nextDemandId: 1,
    ceasefire: true,
  };
  w.peaceConferences.push(conference);
  if (plain) {
    w.stats.peaceConferencesResolved++;
    return conference;
  }

  const labelAr = reason === 'max_duration' ? 'وقف إطلاق نار (مرور 5 سنوات)' : 'وقف إطلاق نار على الخطوط الحالية بسبب الإنهاك';
  const evId = emitEvent(w, 'peace_conference_opened', leader, loserIndex, [war.eventId], totalWarScore, labelAr);
  setCause(w, leader, CAUSE_SLOT.diplomacy, evId);
  setCause(w, loserIndex, CAUSE_SLOT.war, evId);
  return conference;
}

const CEASEFIRE_OFFER_PREFIX = 'ceasefire_offer_pending:';
const CEASEFIRE_REFUSED_PREFIX = 'ceasefire_offer_refused:';

function ceasefireOfferPrefixForWar(warId: number): string {
  return `${CEASEFIRE_OFFER_PREFIX}${warId}:`;
}

function ceasefireRefusedKey(warId: number): string {
  return `${CEASEFIRE_REFUSED_PREFIX}${warId}`;
}

/** Returns true if the player has already refused the 5-year ceasefire offer for `warId`. */
export function hasRefusedCeasefireOffer(w: WorldState, warId: number): boolean {
  return w.triggeredNewspaperKeys.includes(ceasefireRefusedKey(warId));
}

/** Returns the pending 5-year ceasefire offer for `warId`, if any, provided the war is still active. */
export function getPendingCeasefireOffer(w: WorldState, warId: number): CeasefireOffer | null {
  if (w.player < 0) return null;
  const war = w.wars.find((item) => item.id === warId);
  if (!war || (war.attacker !== w.player && war.defender !== w.player)) return null;
  const prefix = ceasefireOfferPrefixForWar(warId);
  const key = w.triggeredNewspaperKeys.find((k) => k.startsWith(prefix));
  if (!key) return null;
  const offeredDay = Number(key.slice(prefix.length));
  return {
    warId,
    playerIndex: w.player,
    opponentIndex: war.attacker === w.player ? war.defender : war.attacker,
    offeredDay: Number.isFinite(offeredDay) ? offeredDay : w.day,
    refusalStabilityCost: CEASEFIRE_REFUSAL_STABILITY_COST,
    refusalTensionCost: CEASEFIRE_REFUSAL_TENSION_COST,
    reason: offerReason(w, war),
  };
}

/** Returns all currently pending 5-year ceasefire offers for active player wars. */
export function getPendingCeasefireOffers(w: WorldState): CeasefireOffer[] {
  if (w.player < 0) return [];
  const offers: CeasefireOffer[] = [];
  for (const war of w.wars) {
    const offer = getPendingCeasefireOffer(w, war.id);
    if (offer) offers.push(offer);
  }
  return offers;
}

/**
 * Presents a 5-year ceasefire offer to the player instead of forcing immediate closure.
 * Idempotent while pending or already refused.
 */
export function presentCeasefireOffer(w: WorldState, war: War): CeasefireOffer | null {
  if (w.player < 0 || (war.attacker !== w.player && war.defender !== w.player)) return null;
  if (hasRefusedCeasefireOffer(w, war.id)) return null;
  const existing = getPendingCeasefireOffer(w, war.id);
  if (existing) return existing;

  w.triggeredNewspaperKeys.push(`${ceasefireOfferPrefixForWar(war.id)}${w.day}`);
  const opponentIndex = war.attacker === w.player ? war.defender : war.attacker;
  const enemyAr = COUNTRIES[opponentIndex].nameAr;
  const why =
    offerReason(w, war) === 'max_duration'
      ? `مرت 5 سنوات على الحرب مع ${enemyAr}.`
      : `أنهكت الحرب مع ${enemyAr} أحد الطرفين، ولم يعد يستطيع الاستمرار.`;
  enqueueWarCall(w, {
    key: `ceasefire_${war.id}`,
    headlineAr: `عرض وقف إطلاق النار مع ${enemyAr}`,
    subheadlineAr: 'يتوقف القتال على الخطوط الحالية، ولا يُعدّ ذلك هزيمة لأحد',
    bodyAr: `${why} إذا قبلت توقف القتال فورًا. ومن أخذ أرضًا أكثر يستطيع أن يطلب جزءًا منها.`,
    countryIndex: w.player,
    targetIndex: opponentIndex,
    triggerEventId: war.eventId,
    choices: [
      {
        id: `ceasefire:accept:${war.id}`,
        labelAr: 'نقبل وقف إطلاق النار',
        descAr: 'تتوقف الحرب على الخطوط الحالية.',
        effectsSummaryAr: 'تنتهي الحرب',
      },
      {
        id: `ceasefire:refuse:${war.id}`,
        labelAr: 'نرفض ونكمل الحرب',
        descAr: 'لن يصلك عرض آخر في هذه الحرب.',
        effectsSummaryAr: `الاستقرار -${CEASEFIRE_REFUSAL_STABILITY_COST} · التوتر العالمي +${CEASEFIRE_REFUSAL_TENSION_COST}`,
      },
    ],
  });
  return {
    warId: war.id,
    playerIndex: w.player,
    opponentIndex,
    offeredDay: w.day,
    refusalStabilityCost: CEASEFIRE_REFUSAL_STABILITY_COST,
    refusalTensionCost: CEASEFIRE_REFUSAL_TENSION_COST,
    reason: offerReason(w, war),
  };
}

/** Player accepts a pending 5-year ceasefire offer: stops fighting, freezes lines, and opens the peace conference. */
export function acceptCeasefireOffer(w: WorldState, warId: number): PeaceConference | null {
  const offer = getPendingCeasefireOffer(w, warId);
  if (!offer) return null;
  const war = w.wars.find((item) => item.id === warId);
  if (!war) return null;

  const prefix = ceasefireOfferPrefixForWar(warId);
  w.triggeredNewspaperKeys = w.triggeredNewspaperKeys.filter((k) => !k.startsWith(prefix));
  return imposeCeasefire(w, war, offerReason(w, war));
}

/**
 * Player refuses a pending 5-year ceasefire offer at a heavy stability and world-tension cost.
 * The war remains active and fighting continues.
 */
export function refuseCeasefireOffer(w: WorldState, warId: number): boolean {
  const offer = getPendingCeasefireOffer(w, warId);
  if (!offer) return false;
  const war = w.wars.find((item) => item.id === warId);
  if (!war) return false;

  const prefix = ceasefireOfferPrefixForWar(warId);
  w.triggeredNewspaperKeys = w.triggeredNewspaperKeys.filter((k) => !k.startsWith(prefix));
  const refusedKey = ceasefireRefusedKey(warId);
  if (!w.triggeredNewspaperKeys.includes(refusedKey)) {
    w.triggeredNewspaperKeys.push(refusedKey);
  }

  w.stability[offer.playerIndex] = clamp(
    w.stability[offer.playerIndex] - CEASEFIRE_REFUSAL_STABILITY_COST,
    0,
    100,
  );
  adjustWorldTension(w, CEASEFIRE_REFUSAL_TENSION_COST, 'ceasefire_refused');
  return true;
}

export interface PeaceDemandQuote {
  canSubmit: boolean;
  baseCost: number;
  effectiveCost: number;
  costMultiplier: number;
  isOccupantClaim: boolean;
  occupiedBy: number | null;
  reasonAr?: string;
}

/**
 * Evaluates a demand in an open Peace Conference under strict Occupant-Priority Rules:
 * - Physical occupier of a strategic zone pays 1.0x base cost and has first-claim priority.
 * - An ally contesting an ally-occupied zone pays a 2.5x warScore surcharge.
 */
export function getPeaceDemandQuote(
  w: WorldState,
  conferenceId: number,
  claimantIndex: number,
  demand: PeaceDemandInput,
): PeaceDemandQuote {
  const conf = w.peaceConferences.find((c) => c.id === conferenceId && c.status === 'open');
  if (!conf) {
    return {
      canSubmit: false,
      baseCost: 0,
      effectiveCost: 0,
      costMultiplier: 1,
      isOccupantClaim: false,
      occupiedBy: null,
      reasonAr: 'مؤتمر السلام غير مفتوح أو غير موجود',
    };
  }
  const participant = conf.victors.find((v) => v.countryIndex === claimantIndex);
  if (!participant) {
    return {
      canSubmit: false,
      baseCost: 0,
      effectiveCost: 0,
      costMultiplier: 1,
      isOccupantClaim: false,
      occupiedBy: null,
      reasonAr: 'هذه الدولة ليست طرفاً منتصراً في مؤتمر السلام',
    };
  }

  if (demand.type === 'annexZone') {
    const zoneId = demand.zoneId;
    if (!zoneId || !(zoneId in conf.zoneOccupiers)) {
      return {
        canSubmit: false,
        baseCost: PEACE_DEMAND_BASE_COSTS.annexZone,
        effectiveCost: PEACE_DEMAND_BASE_COSTS.annexZone,
        costMultiplier: 1,
        isOccupantClaim: false,
        occupiedBy: null,
        reasonAr: 'المنطقة الاستراتيجية لا تتبع الدولة المستسلمة',
      };
    }

    if (zoneId === getCountryStrategicZones(conf.loserIndex)[0]?.id) {
      return {
        canSubmit: false,
        baseCost: PEACE_DEMAND_BASE_COSTS.annexZone,
        effectiveCost: PEACE_DEMAND_BASE_COSTS.annexZone,
        costMultiplier: 1,
        isOccupantClaim: false,
        occupiedBy: conf.zoneOccupiers[zoneId],
        reasonAr: 'العاصمة لا تُضم: الدولة المهزومة تصبح تابعة ولا تختفي',
      };
    }

    const baseCost = computeZoneAnnexBaseCost(zoneId, conf.loserIndex);
    const occupier = conf.zoneOccupiers[zoneId];
    const isOccupantClaim = occupier === claimantIndex;
    const isAllyOccupied = occupier !== conf.loserIndex && occupier !== claimantIndex;
    const costMultiplier = isAllyOccupied ? ALLY_CONTEST_SURCHARGE : 1.0;
    const effectiveCost = Math.round(baseCost * costMultiplier);

    // Check existing claims on this zone
    const existingClaim = conf.demands.find((d) => d.type === 'annexZone' && d.zoneId === zoneId);
    if (existingClaim) {
      if (existingClaim.claimantIndex === claimantIndex) {
        return {
          canSubmit: false,
          baseCost,
          effectiveCost,
          costMultiplier,
          isOccupantClaim,
          occupiedBy: occupier,
          reasonAr: 'تم تقديم مطالبة بضم هذه المنطقة بالفعل',
        };
      }
      // Occupant Priority: if physical occupier already claimed it, an ally CANNOT steal it
      if (existingClaim.isOccupantClaim) {
        return {
          canSubmit: false,
          baseCost,
          effectiveCost,
          costMultiplier,
          isOccupantClaim,
          occupiedBy: occupier,
          reasonAr: 'أولوية المحتل الميداني: المحتل الفعلي ثبّت مطالبته بهذه المنطقة ولا يمكن انتزاعها منه',
        };
      }
      // Non-occupier trying to contest another non-occupier's claim
      if (!isOccupantClaim) {
        return {
          canSubmit: false,
          baseCost,
          effectiveCost,
          costMultiplier,
          isOccupantClaim,
          occupiedBy: occupier,
          reasonAr: 'المنطقة محجوزة لمطالبة سابقة في هذا المؤتمر',
        };
      }
      // If `isOccupantClaim` is true and existingClaim was a non-occupant's contested claim,
      // the physical occupier CAN override it at base 1.0x cost!
    }

    if (participant.remainingWarScore < effectiveCost) {
      return {
        canSubmit: false,
        baseCost,
        effectiveCost,
        costMultiplier,
        isOccupantClaim,
        occupiedBy: occupier,
        reasonAr: isAllyOccupied
          ? `نقاط الحرب غير كافية لمنافسة منطقة يحتلها حليف (الكلفة 2.5× = ${effectiveCost}، المتاح ${participant.remainingWarScore})`
          : `نقاط الحرب غير كافية (المطلوب ${effectiveCost}، المتاح ${participant.remainingWarScore})`,
      };
    }

    return {
      canSubmit: true,
      baseCost,
      effectiveCost,
      costMultiplier,
      isOccupantClaim,
      occupiedBy: occupier,
    };
  }

  if (demand.type === 'puppetNation' && conf.ceasefire) {
    return {
      canSubmit: false,
      baseCost: PEACE_DEMAND_BASE_COSTS.puppetNation,
      effectiveCost: PEACE_DEMAND_BASE_COSTS.puppetNation,
      costMultiplier: 1,
      isOccupantClaim: false,
      occupiedBy: null,
      reasonAr: 'وقف إطلاق النار لا يجعل أي دولة تابعة. التبعية لمن استسلم فقط',
    };
  }

  // Non-zone demands: puppetNation, warReparations, demilitarize
  const baseCost = PEACE_DEMAND_BASE_COSTS[demand.type];
  const duplicate = conf.demands.find(
    (d) =>
      d.type === demand.type &&
      (demand.type === 'puppetNation' || demand.type === 'demilitarize' || d.claimantIndex === claimantIndex),
  );
  if (duplicate) {
    return {
      canSubmit: false,
      baseCost,
      effectiveCost: baseCost,
      costMultiplier: 1,
      isOccupantClaim: false,
      occupiedBy: null,
      reasonAr: 'تم إدراج هذا المطلب بالفعل في مسودة السلام',
    };
  }
  if (participant.remainingWarScore < baseCost) {
    return {
      canSubmit: false,
      baseCost,
      effectiveCost: baseCost,
      costMultiplier: 1,
      isOccupantClaim: false,
      occupiedBy: null,
      reasonAr: `نقاط الحرب غير كافية (المطلوب ${baseCost}، المتاح ${participant.remainingWarScore})`,
    };
  }
  return {
    canSubmit: true,
    baseCost,
    effectiveCost: baseCost,
    costMultiplier: 1,
    isOccupantClaim: false,
    occupiedBy: null,
  };
}

/** Submits a peace conference demand enforcing Occupant-Priority and 2.5x ally-contest surcharge. */
export function submitPeaceDemand(
  w: WorldState,
  conferenceId: number,
  claimantIndex: number,
  demand: PeaceDemandInput,
): PeaceDemand | null {
  const quote = getPeaceDemandQuote(w, conferenceId, claimantIndex, demand);
  if (!quote.canSubmit) {
    if (quote.reasonAr) setCommandError(w, claimantIndex, 'PEACE_DEMAND_REJECTED', quote.reasonAr);
    return null;
  }

  const conf = w.peaceConferences.find((c) => c.id === conferenceId && c.status === 'open')!;
  const participant = conf.victors.find((v) => v.countryIndex === claimantIndex)!;

  // If the physical occupier is asserting First Claim over a zone previously contested by an ally,
  // override the ally's claim and refund the ally's warScore!
  if (demand.type === 'annexZone' && demand.zoneId && quote.isOccupantClaim) {
    const prevIdx = conf.demands.findIndex((d) => d.type === 'annexZone' && d.zoneId === demand.zoneId);
    if (prevIdx >= 0) {
      const [overridden] = conf.demands.splice(prevIdx, 1);
      const prevOwner = conf.victors.find((v) => v.countryIndex === overridden.claimantIndex);
      if (prevOwner) {
        prevOwner.remainingWarScore += overridden.effectiveCost;
      }
    }
  }

  participant.remainingWarScore = Math.max(0, participant.remainingWarScore - quote.effectiveCost);
  participant.passed = false;

  const created: PeaceDemand = {
    id: conf.nextDemandId++,
    claimantIndex,
    type: demand.type,
    zoneId: demand.zoneId,
    baseCost: quote.baseCost,
    effectiveCost: quote.effectiveCost,
    costMultiplier: quote.costMultiplier,
    isOccupantClaim: quote.isOccupantClaim,
    contestedFromIndex: quote.costMultiplier > 1 ? quote.occupiedBy : null,
    submittedDay: w.day,
  };
  conf.demands.push(created);

  emitEvent(
    w,
    'peace_demand_submitted',
    claimantIndex,
    conf.loserIndex,
    [],
    created.effectiveCost,
    demand.type === 'annexZone'
      ? `ضم ${getStrategicZoneById(demand.zoneId!)?.nameAr ?? demand.zoneId}`
      : demand.type === 'puppetNation'
        ? 'فرض وصاية وتبعية سياسية'
        : demand.type === 'warReparations'
          ? 'تعويضات حرب لمدة 3 سنوات'
          : 'نزع السلاح لمدة 3 سنوات',
  );
  return created;
}

/**
 * A victor passes its turn: the AI victors then make their demands. A conference the player takes part
 * in stays open until the player signs; an AI-only one closes once every victor has passed.
 */
export function passPeaceConference(w: WorldState, conferenceId: number, claimantIndex: number): boolean {
  const conf = w.peaceConferences.find((c) => c.id === conferenceId && c.status === 'open');
  if (!conf) return false;
  const participant = conf.victors.find((v) => v.countryIndex === claimantIndex);
  if (!participant) return false;
  participant.passed = true;
  if (involvesPlayer(w, conf)) runAiPeaceDemands(w, conf);
  else if (conf.victors.every((v) => v.passed)) finalizePeaceConference(w, conferenceId);
  return true;
}

function involvesPlayer(w: WorldState, conf: PeaceConference): boolean {
  return w.player >= 0 && (conf.loserIndex === w.player || conf.victors.some((v) => v.countryIndex === w.player));
}

/** Deterministic AI auto-selection of demands for non-player victors during finalization. */
function runAiPeaceDemands(w: WorldState, conf: PeaceConference): void {
  for (const victor of conf.victors) {
    if (victor.countryIndex === w.player || victor.passed) continue;

    // 1. The main victor of a surrender gets a whole subject state and wants no more. Any other victor
    //    takes at most one zone it holds, and only next to its own land.
    const getsSubject = !conf.ceasefire && victor === conf.victors[0];
    if (getsSubject) {
      victor.passed = true;
      continue;
    }
    const bordering = victor.occupiedZoneIds.find(
      (zoneId) =>
        getStrategicZoneById(zoneId)?.landNeighbors.some((n) => getZoneSovereign(w, n) === victor.countryIndex) &&
        getPeaceDemandQuote(w, conf.id, victor.countryIndex, { type: 'annexZone', zoneId }).canSubmit,
    );
    if (bordering) submitPeaceDemand(w, conf.id, victor.countryIndex, { type: 'annexZone', zoneId: bordering });

    // 2. War reparations if remaining warScore allows
    const repQ = getPeaceDemandQuote(w, conf.id, victor.countryIndex, { type: 'warReparations' });
    if (repQ.canSubmit) {
      submitPeaceDemand(w, conf.id, victor.countryIndex, { type: 'warReparations' });
    }

    // 3. Demilitarize only on decisive capitulation (negotiated/ceasefire talks stick to border zones & reparations)
    if (victor.totalWarScore >= 110) {
      const demilQ = getPeaceDemandQuote(w, conf.id, victor.countryIndex, { type: 'demilitarize' });
      if (demilQ.canSubmit) {
        submitPeaceDemand(w, conf.id, victor.countryIndex, { type: 'demilitarize' });
      }
    }

    victor.passed = true;
  }
}

/** By treaty the zone is the winner's own land at once: no occupation, no resistance, no split tiles. */
export function annexZone(w: WorldState, zoneId: string, owner: number, from: number): void {
  if (getStrategicZoneById(zoneId)?.countryIndex === owner) {
    // Land it had lost by an earlier treaty comes home.
    delete w.annexedZones[zoneId];
    delete w.zoneControl[zoneId];
  } else {
    w.annexedZones[zoneId] = { owner, from, day: w.day };
    w.zoneControl[zoneId] = owner;
  }
  delete w.zoneOccupation[zoneId];
  delete w.zoneLogisticsDamage[zoneId];
  for (const tile of getZoneTiles(zoneId)) delete w.tileControl[tile.id];
}

/** Finalizes an open Peace Conference, executing all accepted demands and returning unclaimed zones. */
export function finalizePeaceConference(w: WorldState, conferenceId: number): boolean {
  const conf = w.peaceConferences.find((c) => c.id === conferenceId && c.status === 'open');
  if (!conf) return false;

  // Let AI victors spend remaining warScore before closing
  runAiPeaceDemands(w, conf);

  const loser = conf.loserIndex;
  const annexedZoneIds = new Set<string>();
  let totalTensionAdded = 0;
  /** A nation that surrendered follows the victor with the highest war score. */
  let overlord = conf.ceasefire ? -1 : (conf.victors[0]?.countryIndex ?? -1);

  for (const d of conf.demands) {
    if (d.type === 'annexZone' && d.zoneId) {
      annexedZoneIds.add(d.zoneId);
      annexZone(w, d.zoneId, d.claimantIndex, loser);
      // Transfer proportional GDP & strategic resource share
      const loserZonesCount = Math.max(1, getCountryStrategicZones(loser).length);
      const gdpTransfer = r2(Math.min(w.gdpBillions[loser] * 0.25, w.gdpBillions[loser] / (loserZonesCount * 2.5)));
      if (gdpTransfer > 0.1) {
        w.gdpBillions[loser] = Math.max(0.5, r2(w.gdpBillions[loser] - gdpTransfer));
        w.gdpBillions[d.claimantIndex] = r2(w.gdpBillions[d.claimantIndex] + gdpTransfer);
      }
      totalTensionAdded += 4;
    } else if (d.type === 'puppetNation') {
      overlord = d.claimantIndex;
      totalTensionAdded += 7;
    } else if (d.type === 'warReparations') {
      w.warReparations.push({
        id: w.nextTreatyId++,
        payerIndex: loser,
        receiverIndex: d.claimantIndex,
        treasurySharePct: WAR_REPARATIONS_TREASURY_SHARE,
        resourceSharePct: WAR_REPARATIONS_RESOURCE_SHARE,
        startedDay: w.day,
        expiresDay: w.day + PEACE_TREATY_DURATION_DAYS,
        active: true,
      });
      totalTensionAdded += 2;
    } else if (d.type === 'demilitarize') {
      w.demilitarized.push({
        id: w.nextTreatyId++,
        targetIndex: loser,
        enforcerIndex: d.claimantIndex,
        maxMilSpendPct: DEMILITARIZE_MAX_MIL_SPEND,
        startedDay: w.day,
        expiresDay: w.day + PEACE_TREATY_DURATION_DAYS,
        active: true,
      });
      // Immediately cap military spending & reduce standing division strength by 40%
      w.milSpendPct[loser] = Math.min(w.milSpendPct[loser], DEMILITARIZE_MAX_MIL_SPEND);
      const loserDivs = w.divisions[loser] ?? [];
      for (const div of loserDivs) {
        div.strength = Math.max(10, r2(div.strength * 0.6));
      }
      totalTensionAdded += 1.5;
    }
  }

  // Return all un-annexed occupied zones back to loser
  for (const zoneId of Object.keys(conf.zoneOccupiers)) {
    if (!annexedZoneIds.has(zoneId)) {
      returnZone(w, zoneId);
      if (w.zoneOccupation[zoneId] && !w.zoneOccupation[zoneId].scorched) {
        delete w.zoneOccupation[zoneId];
      }
    }
  }

  if (overlord >= 0) makeSubject(w, loser, overlord);

  // The victors leave the land they gave back, a new subject's included.
  for (const { countryIndex } of conf.victors) {
    for (const div of w.divisions[countryIndex]) {
      if (div.zoneId in conf.zoneOccupiers && getZoneOwner(w, div.zoneId) === loser) {
        sendDivisionHome(w, countryIndex, div);
      }
    }
  }

  if (totalTensionAdded > 0) {
    adjustWorldTension(w, totalTensionAdded, 'peace_terms', { target: conf.loserIndex });
  }

  recordSpoils(w, conf, overlord);
  conf.status = 'finalized';
  w.stats.peaceConferencesResolved++;

  const lead = conf.victors[0]?.countryIndex ?? -1;
  emitEvent(
    w,
    'peace_conference_finalized',
    lead,
    loser,
    [],
    conf.demands.length,
    `توقيع معاهدة السلام (${annexedZoneIds.size} مناطق مضمومة · ${conf.demands.length} بنود)`,
  );
  return true;
}

/** Fast O(k) daily tick auto-finalizing AI-only Peace Conferences; player always signs their own treaties. */
export function dailyPeaceConferenceTick(w: WorldState): void {
  if (!w.peaceConferences || w.peaceConferences.length === 0) return;
  for (const conf of w.peaceConferences) {
    if (conf.status !== 'open') continue;
    if (!involvesPlayer(w, conf)) {
      finalizePeaceConference(w, conf.id);
    }
  }
}

/** 30-day deterministic settlement of active 3-year War Reparations treaties (treasury + resources). */
export function settleMonthlyWarReparationsTick(w: WorldState): void {
  if (!w.warReparations || w.warReparations.length === 0) return;

  for (const rep of w.warReparations) {
    if (!rep.active) continue;
    if (w.day >= rep.expiresDay) {
      rep.active = false;
      continue;
    }
    const payer = rep.payerIndex;
    const receiver = rep.receiverIndex;

    // Transfer percentage of monthly income (or available treasury floor)
    const baseIncome = Math.max(0.5, w.monthlyIncome[payer]);
    const payment = r2(clamp(baseIncome * rep.treasurySharePct, 0.1, 45));
    w.treasury[payer] = r2(clamp(w.treasury[payer] - payment, treasuryFloor(w, payer), 100_000));
    w.treasury[receiver] = r2(clamp(w.treasury[receiver] + payment, treasuryFloor(w, receiver), 100_000));

    // Transfer percentage of strategic resource production into receiver's stockpile
    const pBase = payer * STRATEGIC_RESOURCE_COUNT;
    const rBase = receiver * STRATEGIC_RESOURCE_COUNT;
    for (let ri = 0; ri < STRATEGIC_RESOURCE_COUNT; ri++) {
      const amt = r2(Math.max(0, w.resourceBaseProd[pBase + ri]) * rep.resourceSharePct * 0.25);
      if (amt > 0) {
        w.resourceStockpile[pBase + ri] = r2(Math.max(0, w.resourceStockpile[pBase + ri] - amt));
        w.resourceStockpile[rBase + ri] = r2(Math.min(500, w.resourceStockpile[rBase + ri] + amt));
      }
    }
  }
}
