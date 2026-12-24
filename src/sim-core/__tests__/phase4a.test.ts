import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  ALLY_CONTEST_SURCHARGE,
  BUILDING_INDEX,
  BUILDING_TYPE_COUNT,
  CASUS_BELLI_DEFS,
  DEMILITARIZE_MAX_MIL_SPEND,
  EQUIPMENT_INDEX,
  EQUIPMENT_TYPE_COUNT,
  MAX_ACTIVE_MERCENARY_CONTRACTS,
  MERCENARY_GRACE_DAYS,
  MERCENARY_POOL,
  PEACE_TREATY_DURATION_DAYS,
  SAVE_VERSION,
  SCORCHED_EARTH_PP_COST,
  WORLD_TENSION_THRESHOLDS,
  computeDivisionSupplyStatus,
  computeMercenaryMonthlyUpkeepB,
  createDiffTracker,
  createWorld,
  declareWarWithCasusBelli,
  enqueueCommand,
  ensureZoneOccupation,
  exportWorldState,
  finalizePeaceConference,
  findWar,
  flushCommands,
  getActiveMercenaryContracts,
  getCountryStrategicZones,
  getPeaceDemandQuote,
  getReadyCasusBelli,
  getSpecialForcesStatus,
  getZoneOwner,
  hashWorld,
  hireMercenaryContract,
  importWorldState,
  issueDefensiveGuarantee,
  lootZone,
  monthlyDiplomacyWarTick,
  openPeaceConference,
  recordWarContribution,
  runDays,
  scorchedEarth,
  setWorldTension,
  startCasusBelliJustification,
  startWar,
  submitPeaceDemand,
  validateWorld,
} from '../index';

describe('Phase 4-A — Casus Belli, World Tension, Peace Conference, Occupation & Mercenaries', () => {
  it('justifies Casus Belli with PP over deterministic days, penalizes surprise wars, and unlocks guarantees/coalitions at high tension', () => {
    const w = createWorld(20260501);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    w.player = sau;

    // 1. Strict CB-only war declaration blocked without a ready Casus Belli
    const blocked = declareWarWithCasusBelli(w, sau, irq, { allowSurprise: false });
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('NO_CASUS_BELLI');

    // 2. Justify borderDispute Casus Belli using Political Power
    w.politicalPower[sau] = 120;
    const tensionStart = w.worldTension;
    const cb = startCasusBelliJustification(w, sau, irq, 'borderDispute');
    expect(cb).not.toBeNull();
    expect(w.politicalPower[sau]).toBeCloseTo(120 - CASUS_BELLI_DEFS.borderDispute.ppCost, 2);
    expect(w.worldTension).toBeGreaterThan(tensionStart);
    expect(getReadyCasusBelli(w, sau, irq)).toBeUndefined();

    // Advance exact deterministic durationDays -> CB becomes ready
    runDays(w, CASUS_BELLI_DEFS.borderDispute.durationDays);
    const ready = getReadyCasusBelli(w, sau, irq);
    expect(ready).toBeDefined();
    expect(ready!.status).toBe('ready');

    // Declare war using the justified CB (no surprise war penalty)
    const stabBefore = w.stability[sau];
    const justified = declareWarWithCasusBelli(w, sau, irq, { allowSurprise: false });
    expect(justified.ok).toBe(true);
    expect(justified.isSurprise).toBe(false);
    expect(justified.war?.casusBelliType).toBe('borderDispute');
    expect(w.stability[sau]).toBe(stabBefore);
    expect(ready!.status).toBe('used');

    // 3. Surprise war without Casus Belli inflicts severe World Tension + Stability + Sanctions penalties
    const w2 = createWorld(20260502);
    w2.player = sau;
    const stabBeforeSurprise = w2.stability[sau];
    const tensionBeforeSurprise = w2.worldTension;
    const sanctionsBefore = w2.stats.sanctionsImposed;
    const surprise = declareWarWithCasusBelli(w2, sau, irq, { allowSurprise: true });
    expect(surprise.ok).toBe(true);
    expect(surprise.isSurprise).toBe(true);
    expect(w2.worldTension).toBeGreaterThanOrEqual(tensionBeforeSurprise + 10);
    expect(w2.stability[sau]).toBeLessThanOrEqual(stabBeforeSurprise - 14);
    expect(w2.stats.sanctionsImposed).toBeGreaterThan(sanctionsBefore);
    expect(w2.events.some((e) => e.kind === 'surprise_war_penalty')).toBe(true);

    // 4. High World Tension unlocks Defensive Guarantees (>= 35) & Coalition Interventions (>= 65) + peacetime decay
    const w3 = createWorld(20260503);
    w3.player = sau;
    setWorldTension(w3, 20);
    expect(issueDefensiveGuarantee(w3, usa, irq)).toBeNull(); // Below threshold 35

    setWorldTension(w3, WORLD_TENSION_THRESHOLDS.guaranteeUnlock + 5);
    w3.relations[usa * w3.n + irq] = 20;
    w3.relations[irq * w3.n + usa] = 20;
    const guarantee = issueDefensiveGuarantee(w3, usa, irq);
    expect(guarantee).not.toBeNull();

    // Attacking guaranteed IRQ pulls guarantor USA into war against attacker!
    const warVsIrq = startWar(w3, sau, irq);
    expect(warVsIrq).not.toBeNull();
    expect(w3.wars.some((war) => war.attacker === usa && war.defender === sau)).toBe(true);
    expect(w3.events.some((e) => e.kind === 'coalition_intervention')).toBe(true);

    // Peacetime World Tension gradual decay (tested directly at moderate tension without AI high-tension escalations)
    const w4 = createWorld(20260504);
    w4.player = egy;
    w4.wars = [];
    w4.casusBellis = [];
    setWorldTension(w4, 25);
    monthlyDiplomacyWarTick(w4);
    expect(w4.worldTension).toBeLessThan(25);
  });

  it('runs Occupant-Priority Peace Conferences with 2.5x ally contest surcharge and all 4 peace demands', () => {
    const w = createWorld(20260505);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const tur = COUNTRY_INDEX_BY_ID['TUR'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    // Two victors (SAU & TUR) fight IRQ and physically occupy different Iraqi zones
    const war1 = startWar(w, sau, irq)!;
    startWar(w, tur, irq);
    recordWarContribution(w, sau, irq, 3, 18000);
    recordWarContribution(w, tur, irq, 2, 12000);

    w.zoneControl['IRQ_basra'] = sau;
    w.zoneControl['IRQ_baghdad'] = sau;
    w.zoneControl['IRQ_anbar'] = sau;
    w.zoneControl['IRQ_mosul'] = tur;
    w.zoneControl['IRQ_erbil'] = tur;

    const conf = openPeaceConference(w, irq, war1, sau);
    expect(conf).not.toBeNull();
    expect(conf!.status).toBe('open');
    expect(conf!.victors.length).toBe(2);

    const sauPart = conf!.victors.find((v) => v.countryIndex === sau)!;
    const turPart = conf!.victors.find((v) => v.countryIndex === tur)!;
    expect(sauPart.totalWarScore).toBeGreaterThan(turPart.totalWarScore);
    expect(sauPart.zonesOccupied).toBe(3);
    expect(turPart.zonesOccupied).toBe(2);

    // Occupant-Priority Check 1: TUR pays 1.0x for TUR-occupied IRQ_mosul, while SAU pays 2.5x to contest it!
    const turOwnQuote = getPeaceDemandQuote(w, conf!.id, tur, { type: 'annexZone', zoneId: 'IRQ_mosul' });
    const sauContestQuote = getPeaceDemandQuote(w, conf!.id, sau, { type: 'annexZone', zoneId: 'IRQ_mosul' });
    expect(turOwnQuote.isOccupantClaim).toBe(true);
    expect(turOwnQuote.costMultiplier).toBe(1);
    expect(sauContestQuote.isOccupantClaim).toBe(false);
    expect(sauContestQuote.costMultiplier).toBe(ALLY_CONTEST_SURCHARGE);
    expect(sauContestQuote.effectiveCost).toBe(Math.round(turOwnQuote.baseCost * ALLY_CONTEST_SURCHARGE));

    // Occupant-Priority Check 2: Even if SAU submits a contested 2.5x claim on IRQ_mosul first,
    // physical occupier TUR overrides it at 1.0x base cost and refunds SAU!
    const sauScoreBefore = sauPart.remainingWarScore;
    const sauContestedDemand = submitPeaceDemand(w, conf!.id, sau, { type: 'annexZone', zoneId: 'IRQ_mosul' });
    expect(sauContestedDemand).not.toBeNull();
    expect(sauPart.remainingWarScore).toBe(sauScoreBefore - sauContestQuote.effectiveCost);

    const turFirstClaim = submitPeaceDemand(w, conf!.id, tur, { type: 'annexZone', zoneId: 'IRQ_mosul' });
    expect(turFirstClaim).not.toBeNull();
    expect(turFirstClaim!.effectiveCost).toBe(turOwnQuote.baseCost);
    expect(sauPart.remainingWarScore).toBe(sauScoreBefore); // SAU refunded cleanly!

    // Once TUR locked its occupied zone, SAU cannot steal it
    const deniedSteal = getPeaceDemandQuote(w, conf!.id, sau, { type: 'annexZone', zoneId: 'IRQ_mosul' });
    expect(deniedSteal.canSubmit).toBe(false);

    // Submit all 4 supported demands across the conference: annexZone, warReparations, demilitarize, puppetNation
    sauPart.remainingWarScore += 200; // Give room to test all 4 demand types in one conference
    expect(submitPeaceDemand(w, conf!.id, sau, { type: 'annexZone', zoneId: 'IRQ_basra' })).not.toBeNull();
    expect(submitPeaceDemand(w, conf!.id, sau, { type: 'warReparations' })).not.toBeNull();
    expect(submitPeaceDemand(w, conf!.id, sau, { type: 'demilitarize' })).not.toBeNull();
    expect(submitPeaceDemand(w, conf!.id, sau, { type: 'puppetNation' })).not.toBeNull();

    const tensionBeforeFinalize = w.worldTension;
    expect(finalizePeaceConference(w, conf!.id)).toBe(true);
    expect(conf!.status).toBe('finalized');
    expect(w.worldTension).toBeGreaterThan(tensionBeforeFinalize);

    // Verify effects of finalized peace conference
    expect(getZoneOwner(w, 'IRQ_basra')).toBe(sau);
    expect(getZoneOwner(w, 'IRQ_mosul')).toBe(tur);
    // Unclaimed IRQ_baghdad returned to IRQ
    expect(getZoneOwner(w, 'IRQ_baghdad')).toBe(irq);
    expect(w.puppets.some((p) => p.active && p.overlordIndex === sau && p.puppetIndex === irq)).toBe(true);
    expect(
      w.warReparations.some(
        (r) =>
          r.active &&
          r.payerIndex === irq &&
          r.receiverIndex === sau &&
          r.expiresDay - r.startedDay === PEACE_TREATY_DURATION_DAYS,
      ),
    ).toBe(true);
    expect(
      w.demilitarized.some((dm) => dm.active && dm.targetIndex === irq && dm.maxMilSpendPct === DEMILITARIZE_MAX_MIL_SPEND),
    ).toBe(true);
    expect(w.milSpendPct[irq]).toBeLessThanOrEqual(DEMILITARIZE_MAX_MIL_SPEND);

    // Demilitarized nation cannot declare war
    const demilBlocked = declareWarWithCasusBelli(w, irq, tur, { allowSurprise: true });
    expect(demilBlocked.ok).toBe(false);
    expect(demilBlocked.code).toBe('DEMILITARIZED_BLOCK');

    // Reparations transfer treasury/resources on 30-day settlement
    const sauTreasuryBefore = w.treasury[sau];
    const irqTreasuryBefore = w.treasury[irq];
    runDays(w, 30);
    expect(w.treasury[sau] - sauTreasuryBefore).toBeGreaterThan(w.treasury[irq] - irqTreasuryBefore - 50);
  });

  it('tracks occupation resistance/compliance, city looting windfall & costs, and scorched earth supply starvation', () => {
    const w = createWorld(20260506);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;
    startWar(w, sau, irq);

    // Occupy IRQ_basra with NO garrison divisions -> resistance rises & drains manpower
    w.zoneControl['IRQ_basra'] = sau;
    w.divisions[irq] = []; // no counter-attack: the zone must stay occupied
    const occ = ensureZoneOccupation(w, 'IRQ_basra')!;
    expect(occ.resistance).toBeGreaterThanOrEqual(25);

    const manpowerBefore = w.manpowerPool[sau];
    runDays(w, 42); // 6 weekly ticks ungarrisoned
    expect(occ.resistance).toBeGreaterThan(50);
    expect(w.manpowerPool[sau]).toBeLessThan(manpowerBefore + 50000);

    // Loot IRQ_basra: one-time Treasury + Equipment + Resource windfall at cost of World Tension, +resistance & infraDamage
    const treasuryBefore = w.treasury[sau];
    const infGearBefore = w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.infantryGear];
    const tensionBeforeLoot = w.worldTension;
    const resBeforeLoot = occ.resistance;

    const lootRes = lootZone(w, sau, 'IRQ_basra');
    expect(lootRes.ok).toBe(true);
    expect(lootRes.treasuryGainB).toBeGreaterThan(0);
    expect(w.treasury[sau]).toBeGreaterThan(treasuryBefore);
    expect(w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.infantryGear]).toBeGreaterThan(infGearBefore);
    expect(w.worldTension).toBeGreaterThanOrEqual(tensionBeforeLoot + 9);
    expect(occ.resistance).toBeGreaterThan(resBeforeLoot);
    expect(occ.infraDamage).toBeGreaterThan(0.3);

    // Second loot attempt on same occupation rejected
    expect(lootZone(w, sau, 'IRQ_basra').ok).toBe(false);

    // Station a garrison division in IRQ_basra -> resistance drops & compliance grows
    const garrison = w.divisions[sau][0];
    garrison.zoneId = 'IRQ_basra';
    garrison.targetZoneId = null;
    const resPeak = occ.resistance;
    const compBefore = occ.compliance;
    runDays(w, 28);
    expect(occ.resistance).toBeLessThan(resPeak);
    expect(occ.compliance).toBeGreaterThan(compBefore);

    // Scorched Earth on defender's own threatened zone (IRQ_baghdad): costs PP, destroys buildings, starves supply!
    if (!findWar(w, sau, irq)) startWar(w, sau, irq);
    const irqZones = getCountryStrategicZones(irq);
    const baghdad = irqZones[0].id;
    w.politicalPower[irq] = 80;
    const bBase = irq * BUILDING_TYPE_COUNT;
    w.buildings[bBase + BUILDING_INDEX.railwayLevel] = 4;
    w.buildings[bBase + BUILDING_INDEX.supplyHub] = 3;
    w.buildings[bBase + BUILDING_INDEX.refinery] = 3;

    const supplyBeforeScorch = computeDivisionSupplyStatus(w, sau, baghdad);
    const gdpBeforeScorch = w.gdpBillions[irq];
    const warDamageBefore = w.warDamage[irq];

    const scorchRes = scorchedEarth(w, irq, baghdad);
    expect(scorchRes.ok).toBe(true);
    expect(scorchRes.destroyedBuildings).toBeGreaterThanOrEqual(3);
    expect(w.politicalPower[irq]).toBeCloseTo(80 - SCORCHED_EARTH_PP_COST, 2);
    expect(w.buildings[bBase + BUILDING_INDEX.railwayLevel]).toBeLessThan(4);
    expect(w.buildings[bBase + BUILDING_INDEX.supplyHub]).toBeLessThan(3);
    expect(w.buildings[bBase + BUILDING_INDEX.refinery]).toBeLessThan(3);
    expect(w.warDamage[irq]).toBeGreaterThan(warDamageBefore);
    expect(w.gdpBillions[irq]).toBeLessThan(gdpBeforeScorch);

    // Advancing enemy division supply in scorched zone is severely starved
    const supplyAfterScorch = computeDivisionSupplyStatus(w, sau, baghdad);
    expect(supplyAfterScorch).toBeLessThan(supplyBeforeScorch - 25);
  });

  it('enforces Balanced Mercenaries (cap=2, zero manpower drain, immediate disband on bankruptcy)', () => {
    const w = createWorld(20260507);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;
    w.treasury[sau] = 50;

    const manpowerBefore = w.manpowerPool[sau];
    const manpowerUsedBefore = w.manpowerUsed[sau];
    const sfBefore = getSpecialForcesStatus(w, sau);
    const tensionBefore = w.worldTension;

    // Hire 1st PMC contract
    const c1 = hireMercenaryContract(w, sau, 'armoredAssaultWing');
    expect(c1).not.toBeNull();
    expect(w.treasury[sau]).toBeCloseTo(50 - MERCENARY_POOL.armoredAssaultWing.upfrontCostB, 2);
    expect(w.manpowerPool[sau]).toBe(manpowerBefore); // ZERO national manpower drain!
    expect(w.manpowerUsed[sau]).toBe(manpowerUsedBefore);
    expect(w.divisions[sau].some((d) => d.id === c1!.divisionId && d.isMercenary)).toBe(true);

    // Hire 2nd PMC contract (Mountain Rangers - does NOT count against national Special Forces cap!)
    const c2 = hireMercenaryContract(w, sau, 'mountainRangers');
    expect(c2).not.toBeNull();
    expect(getActiveMercenaryContracts(w, sau).length).toBe(MAX_ACTIVE_MERCENARY_CONTRACTS);
    expect(w.manpowerPool[sau]).toBe(manpowerBefore);
    expect(getSpecialForcesStatus(w, sau).used).toBe(sfBefore.used);
    expect(w.worldTension).toBeGreaterThan(tensionBefore + 4);

    // Strict cap: 3rd contract rejected!
    const c3 = hireMercenaryContract(w, sau, 'airGroundContractors');
    expect(c3).toBeNull();
    expect(getActiveMercenaryContracts(w, sau).length).toBe(MAX_ACTIVE_MERCENARY_CONTRACTS);

    // Drain Treasury dry -> mercenaries stay active during the 30-day grace period, then disband!
    w.treasury[sau] = 0;
    runDays(w, 1);
    expect(getActiveMercenaryContracts(w, sau).length).toBe(2);
    for (let d = 0; d < MERCENARY_GRACE_DAYS; d++) {
      w.treasury[sau] = 0;
      runDays(w, 1);
    }
    expect(getActiveMercenaryContracts(w, sau).length).toBe(0);
    expect(w.divisions[sau].some((d) => d.isMercenary)).toBe(false);
    expect(w.stats.mercenariesDisbanded).toBe(2);
    expect(w.events.some((e) => e.kind === 'mercenary_disbanded')).toBe(true);
  });

  it('preserves byte-identical Save/Load (SAVE_VERSION>=12), v11 backward compatibility, and DiffTracker sync', () => {
    const w = createWorld(20260508);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    w.player = sau;
    w.treasury[sau] = 120;
    w.politicalPower[sau] = 200;
    setWorldTension(w, 52);

    enqueueCommand(w, { type: 'justifyCasusBelli', country: sau, target: irq, cbType: 'borderDispute' });
    enqueueCommand(w, { type: 'issueGuarantee', country: sau, target: egy });
    enqueueCommand(w, { type: 'hireMercenary', country: sau, contractType: 'armoredAssaultWing' });
    flushCommands(w);
    runDays(w, 10);

    const saved = exportWorldState(w);
    expect(saved.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(12);

    const restored = importWorldState(JSON.parse(JSON.stringify(saved)));
    expect(hashWorld(restored)).toBe(hashWorld(w));

    runDays(w, 25);
    runDays(restored, 25);
    expect(hashWorld(restored)).toBe(hashWorld(w));
    expect(validateWorld(restored)).toEqual([]);

    // Backward compatibility: loading a v11 save without Phase 4-A fields works cleanly
    const legacyV11 = JSON.parse(JSON.stringify(saved));
    legacyV11.version = 11;
    delete legacyV11.worldTension;
    delete legacyV11.casusBellis;
    delete legacyV11.defensiveGuarantees;
    delete legacyV11.peaceConferences;
    delete legacyV11.zoneOccupation;
    delete legacyV11.mercenaryContracts;
    const migrated = importWorldState(legacyV11);
    expect(migrated.worldTension).toBe(legacyV11.tension);
    expect(Array.isArray(migrated.casusBellis)).toBe(true);
    expect(Array.isArray(migrated.peaceConferences)).toBe(true);
    expect(Array.isArray(migrated.mercenaryContracts)).toBe(true);

    // DiffTracker snapshot exposes Phase 4-A state cleanly
    const tracker = createDiffTracker();
    const snap = tracker.snapshot(restored, sau);
    expect(snap.worldTension).toBeGreaterThan(0);
    expect(snap.casusBellis.length).toBeGreaterThanOrEqual(1);
    expect(snap.defensiveGuarantees.length).toBeGreaterThanOrEqual(1);
    expect(snap.mercenaryContracts.length).toBe(1);
    expect(snap.playerDetail?.activeMercenaries.length).toBe(1);
    expect(snap.playerDetail?.mercenaryMonthlyUpkeepB).toBe(
      computeMercenaryMonthlyUpkeepB(restored.gdpBillions[sau], 'armoredAssaultWing'),
    );
  });
});
