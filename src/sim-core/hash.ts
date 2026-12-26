import { plainStateText } from './plainState';
import type { WorldState } from './types';

/** Rounding can leave -0, which equals 0 everywhere but in its bytes; JSON saves it as 0. */
function plainZeros(arr: ArrayBufferView): ArrayBufferView {
  if (!(arr instanceof Float64Array || arr instanceof Float32Array)) return arr;
  return arr.some((v) => Object.is(v, -0)) ? arr.map((v) => v + 0) : arr;
}

/** Deterministic FNV-1a hash across all numeric SoA arrays, industry, UNSC, wars, focuses & RNG state. */
const textSum = (text = '') => {
  let sum = 0;
  for (let i = 0; i < text.length; i++) sum = (sum * 31 + text.charCodeAt(i)) % 1_000_003;
  return sum;
};

export function hashWorld(w: WorldState): string {
  let h = 0x811c9dc5;
  const mix = (bytes: Uint8Array) => {
    for (let i = 0; i < bytes.length; i++) {
      h ^= bytes[i];
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  const arrays: Array<ArrayBufferView> = [
    w.gdpBillions,
    w.debtToGdp,
    w.inflation,
    w.stability,
    w.energyBalance,
    w.budgetBalance,
    w.treasury,
    w.monthlyIncome,
    w.monthlyExpenses,
    w.monthlyNet,
    w.politicalPower,
    w.dailyPoliticalPowerGain,
    w.resourceBaseProd,
    w.resourceProd,
    w.resourceCons,
    w.resourceNet,
    w.resourceDeficit,
    w.resourceStockpile,
    w.buildings,
    w.buildingSlotsMax,
    w.companies,
    w.gdpTrendPct,
    w.inflationAnchor,
    w.taxLevel,
    w.milSpendPct,
    w.infraInvestment,
    w.debtRepayment,
    w.corruption,
    w.eduBudget,
    w.secBudget,
    w.welfareBudget,
    w.missiles,
    w.drones,
    w.interceptors,
    w.conscriptionLaw,
    w.manpowerPool,
    w.manpowerUsed,
    w.equipmentStockpile,
    w.armyXp,
    w.antiShipMissiles,
    w.terrainKits,
    w.equipmentWeeklyProd,
    w.merchantConvoys,
    w.industryLevel,
    w.industryUpgradeDaysLeft,
    w.domesticEquipmentShare,
    w.customTankDesigned,
    w.warsWon,
    w.lowStabilityDays,
    w.capitalLost,
    w.prevGdpRank,
    w.relations,
    w.alliances,
    w.sanctions,
    w.influence,
    w.investmentIncomePct,
    w.satellites,
    w.shadowThreatBias,
    w.strategicMunitions,
    w.deterrenceDoctrine,
    w.escalationLevel,
    w.lastCause,
    w.market.price,
  ];
  for (const arr of arrays) {
    const clean = plainZeros(arr);
    mix(new Uint8Array(clean.buffer, clean.byteOffset, clean.byteLength));
  }
  const cycleNum =
    w.economicCycle === 'BOOM' ? 2 : w.economicCycle === 'STABLE' ? 1 : w.economicCycle === 'SLOWDOWN' ? -1 : -2;
  let leaderIdChecksum = 0;
  for (let i = 0; i < w.activeLeaderIds.length; i++) {
    const s = w.activeLeaderIds[i];
    for (let k = 0; k < s.length; k++) {
      leaderIdChecksum = (Math.imul(leaderIdChecksum, 31) + s.charCodeAt(k) + i) >>> 0;
    }
  }
  const meta = Float64Array.from([
    w.day,
    w.player,
    w.campaignMode === 'sandbox' ? 1 : 0,
    w.rng.s,
    w.globalEnergyCycle,
    w.lastGlobalEnergyEventId,
    w.lastEconomicCycleEventId,
    w.tension,
    w.worldTension,
    w.nextCasusBelliId,
    w.nextGuaranteeId,
    w.nextPeaceConferenceId,
    w.nextTreatyId,
    w.nextMercenaryContractId,
    w.casusBellis.reduce(
      (acc, cb) => acc + cb.id * 5 + cb.daysDone * 3 + (cb.status === 'ready' ? 17 : cb.status === 'used' ? 31 : 7),
      0,
    ),
    w.defensiveGuarantees.reduce((acc, g) => acc + g.id * 7 + (g.active ? 13 : 0) + g.targetIndex * 3, 0),
    w.peaceConferences.reduce(
      (acc, pc) =>
        acc +
        pc.id * 11 +
        (pc.status === 'open' ? 23 : 5) +
        pc.demands.length * 17 +
        pc.victors.reduce((s, v) => s + v.remainingWarScore * 3 + v.countryIndex, 0),
      0,
    ),
    w.puppets.reduce((acc, p) => acc + p.id * 5 + (p.active ? 11 : 0) + p.puppetIndex, 0),
    w.warReparations.reduce((acc, r) => acc + r.id * 5 + (r.active ? 13 : 0) + r.payerIndex, 0),
    w.demilitarized.reduce((acc, d) => acc + d.id * 5 + (d.active ? 19 : 0) + d.targetIndex, 0),
    Object.values(w.zoneOccupation).reduce(
      (acc, o) =>
        acc +
        Math.round(o.resistance) * 7 +
        Math.round(o.compliance) * 11 +
        (o.looted ? 29 : 0) +
        (o.scorched ? 37 : 0) +
        (o.heldSinceDay ?? -1) * 41 +
        (o.seizedFromIndex ?? -1) * 43 +
        Math.round(o.infraDamage * 100) +
        (o.output ?? 0) * 47,
      0,
    ),
    w.mercenaryContracts.reduce(
      (acc, mc) => acc + mc.id * 7 + (mc.active ? 19 : 0) + mc.divisionId * 3 + (mc.unpaidDays ?? 0) * 13,
      0,
    ),
    cycleNum,
    w.economicCycleDaysInPhase,
    w.economicCycleNextShiftDay,
    w.activeNewspaper?.id ?? 0,
    w.newspaperQueue.reduce((acc, n) => acc * 31 + n.id, 0),
    w.newspaperHistory.length,
    w.nextNewspaperId,
    w.playerMilitaryDefeat ? 1 : 0,
    w.freeplayMode ? 1 : 0,
    w.nextEventId,
    w.nextWarId,
    w.nextResolutionId,
    w.wars.length,
    w.wars.reduce(
      (acc, war) =>
        acc +
        Object.entries(war.casualties ?? {}).reduce(
          (s, [k, v]) =>
            s + (Number(k) + 1) * (v.men + v.infantryGear * 3 + v.armor * 5 + v.artillery * 7 + v.supportGear * 11 + (v.captured ?? 0) * 13 + (v.divisions ?? 0) * 17 + (v.aircraft ?? 0) * 19 + (v.ships ?? 0) * 23),
          0,
        ),
      0,
    ),
    w.unscActiveMeasures.length,
    w.unscResolutions.length,
    w.oilPrice,
    w.opecOilModifier,
    w.foreignInvestments.length,
    w.armsDeals.length,
    w.customTankListings.length,
    w.blocVotes.length,
    w.blocs.reduce((acc, b) => acc + b.members.length * 13 + b.quotaStance * 7 + b.exercisesExpiresDay + b.airDefenseLinkExpiresDay, 0),
    w.stats.focusesCompleted,
    w.stats.industryUpgrades,
    w.stats.foreignInvestments,
    w.stats.armsDeals,
    w.stats.tankExportsSold,
    w.stats.blocVotesPassed,
    w.stats.cyberOpsLaunched,
    w.stats.falseFlagsExposed,
    w.stats.satellitesUnlocked,
    w.stats.deterrenceAlerts,
    w.stats.nemesisCounterMoves,
    w.stats.leaderTransitions,
    w.stats.crisesResolved,
    w.stats.buildingsCompleted,
    w.stats.companyUpgrades,
    w.stats.resourceTradesCreated,
    w.stats.conscriptionChanges,
    w.stats.divisionsDeployed,
    w.stats.officerLevelUps,
    w.stats.battlesStarted,
    w.stats.battlesResolved,
    w.stats.convoysRaided,
    w.stats.airdropsExecuted,
    w.stats.casStrikes,
    w.stats.casusBellisJustified,
    w.stats.surpriseWarsDeclared,
    w.stats.peaceConferencesResolved,
    w.stats.zonesLooted,
    w.stats.scorchedEarthActions,
    w.stats.mercenariesHired,
    w.stats.mercenariesDisbanded,
    w.stats.subjectsMade,
    w.stats.subjectsFreed,
    textSum(JSON.stringify(w.puppets.map((p) => [p.autonomy, p.newsStep ?? 0, p.supporters ?? [], p.freedBy ?? '']))),
    w.nextBattleId,
    w.nextConvoyRouteId,
    w.nextFleetId,
    w.nextAirAssignmentId,
    Object.keys(w.zoneControl).length,
    textSum(plainStateText(w)),
    textSum(JSON.stringify(Object.entries(w.annexedZones).sort(([a], [b]) => (a < b ? -1 : 1)))),
    Object.keys(w.tileControl)
      .sort()
      .reduce((acc, id, i) => acc + textSum(id) * (i + 1) + w.tileControl[id] * 43, 0),
    Object.keys(w.zoneLogisticsDamage).length,
    w.activeBattles.reduce(
      (acc, b) => acc + b.id * 5 + Math.round(b.progress) * 11 + b.attackerDivisionIds.length * 7 + b.defenderDivisionIds.length * 13,
      0,
    ),
    w.fleets.reduce((acc, f) => acc + f.id * 3 + f.warships * 7 + f.transportShips * 11 + textSum(f.tileId) * 13 + textSum(f.path?.join()), 0),
    w.convoyRoutes.reduce((acc, r) => acc + r.id * 3 + r.count * 5 + Math.round(r.efficiency * 100), 0),
    w.airAssignments.reduce((acc, a) => acc + a.id * 3 + a.fighters * 7 + a.casBombers * 13, 0),
    w.nextDivisionId,
    textSum(JSON.stringify(w.treeState)),
    textSum(JSON.stringify(w.truces)),
    textSum(JSON.stringify(w.favors)),
    textSum(JSON.stringify(w.militaryAccess)) + w.lastOfferDay,
    textSum(JSON.stringify(w.declinedOffers)),
    w.leases.reduce((acc, l, i) => acc + (l.tenant * 3 + l.lessor * 5 + textSum(l.asset) * 7 + l.monthsLeft * 11) * (i + 1), 0),
    w.licenses.reduce((acc, l, i) => acc + (l.country * 3 + textSum(l.item) * 5) * (i + 1), 0),
    w.pledges.reduce(
      (acc, p, i) => acc + (p.owner * 3 + p.partner * 5 + textSum(p.resource) * 7 + textSum(p.asset) * 11 + p.monthsLeft * 13) * (i + 1),
      0,
    ),
    w.factoryLines.reduce(
      (acc, list, c) =>
        acc + list.reduce((s, l, i) => s + (textSum(l.item) * 3 + l.efficiency * 5 + (l.active ? 7 : 0)) * (i + 1), 0) * (c + 1),
      0,
    ),
    w.importContracts.reduce(
      (acc, k, i) => acc + (k.buyer * 3 + k.supplier * 5 + textSum(k.item) * 7 + k.amount * 11 + k.daysLeft * 13) * (i + 1),
      0,
    ),
    w.zoneWorks.reduce((acc, z, i) => acc + (textSum(z.zoneId) * 3 + textSum(z.type) * 5 + z.builder * 7 + z.daysLeft * 11) * (i + 1), 0),
    w.nextTrainingOrderId,
    w.nextOfficerId,
    w.divisions.reduce(
      (acc, list) =>
        acc + list.length * 11 + list.reduce((s, d) => s + d.id * 3 + (d.generalId ?? 0) * 5 + d.stats.totalBattalions + (d.encircledDays ?? 0) * 29 + (d.entrenchDays ?? 0) * 31 + (d.noRecoveryUntilDay ?? 0) * 37 + (d.retreatedDay ?? 0) * 71 + (d.byRail ? 43 : 0) + textSum(d.terrainTraining) * 47 + textSum(d.trainingTerrain) * 53 + (d.trainingDaysLeft ?? 0) * 59 + textSum(d.terrainKit) * 61 + textSum(d.tileId) * 41 + textSum(d.occupyZoneId) * 67 + (d.path ?? []).reduce((a, t, i) => a + textSum(t) * (i + 1), 0), 0),
      0,
    ),
    w.divisionTrainingQueue.reduce(
      (acc, q) => acc + q.length * 7 + q.reduce((s, o) => s + o.id * 3 + o.daysDone, 0),
      0,
    ),
    w.fieldMarshals.reduce(
      (acc, fm) => acc + fm.id * 3 + fm.level * 13 + Math.round(fm.xp) + fm.traits.length * 17,
      0,
    ),
    w.generals.reduce(
      (acc, list) =>
        acc +
        list.length * 5 +
        list.reduce(
          (s, g) => s + g.id * 3 + g.level * 11 + Math.round(g.xp) + g.traits.length * 19 + g.assignedDivisionIds.length * 23 + (g.planBonusPct ?? 0) * 29 + ((g.planTargetIndex ?? -1) + 1) * 31,
          0,
        ),
      0,
    ),
    w.nextTradeContractId,
    w.resourceTrades.reduce((acc, t) => acc + t.id * 5 + (t.active ? 1 : 0) * 11 + t.amount, 0),
    w.nextBuildItemId,
    w.buildQueue.reduce(
      (acc, q) => acc + q.length * 7 + q.reduce((s, item) => s + item.id * 3 + Math.round(item.progress) + (item.factories ?? 0) * 13, 0),
      0,
    ),
    w.lastDeterrenceNewsDay,
    w.nemesis.rivalIndex,
    w.nemesis.threatScore,
    w.nemesis.retaliationLevel,
    w.nemesis.counterMovesCount,
    w.nemesis.lastActionDay,
    w.lastSuccessionYear,
    leaderIdChecksum,
    textSum(JSON.stringify(w.crises)),
    w.nextShadowOpId,
    w.shadowOps.length,
    w.shadowOps.reduce(
      (acc, op) => acc + op.id * 7 + (op.active ? 1 : 0) * 13 + op.attributionConfidence * 3 + (op.apparentActorIndex + 2) * 19,
      0,
    ),
    w.dailyTicks,
    w.weeklyTicks,
    w.monthlyTicks,
  ]);
  const cleanMeta = plainZeros(meta);
  mix(new Uint8Array(cleanMeta.buffer, cleanMeta.byteOffset, cleanMeta.byteLength));
  return h.toString(16).padStart(8, '0');
}
