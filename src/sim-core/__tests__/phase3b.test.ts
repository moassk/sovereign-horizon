import { dailyNavalMoveTick } from '../naval';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  EQUIPMENT_INDEX,
  EQUIPMENT_TYPE_COUNT,
  SAVE_VERSION,
  assignAirMission,
  assignFrontline,
  canCrossSeaZone,
  computeCasBattleEffect,
  createDiffTracker,
  createResourceTrade,
  createWorld,
  deployFleet,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getAirSuperiority,
  getCountryStrategicZones,
  getNavalSupremacy,
  getZoneOwner,
  hashWorld,
  importWorldState,
  moveDivision,
  purchaseMerchantConvoys,
  queueDivisionTraining,
  runDays,
  setFleetMission,
  startWar,
  validateWorld,
} from '../index';

describe('Phase 3-B — Theater Zones, Frontlines, Battle Bubbles, Naval Fleets/Convoys & Air/CAS', () => {
  it('builds strategic zones (4–8 for core nations, 1–3 for others), moves divisions & distributes frontlines', () => {
    const w = createWorld(20260410);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const fji = COUNTRY_INDEX_BY_ID['FJI'];
    w.player = sau;

    const sauZones = getCountryStrategicZones(sau);
    const irqZones = getCountryStrategicZones(irq);
    const fjiZones = getCountryStrategicZones(fji);
    expect(sauZones.length).toBeGreaterThanOrEqual(4);
    // The thirteen provinces (N3.5).
    expect(sauZones.length).toBe(13);
    expect(irqZones.length).toBeGreaterThanOrEqual(4);
    expect(fjiZones.length).toBeGreaterThanOrEqual(1);
    expect(fjiZones.length).toBeLessThanOrEqual(3);

    // Manual land movement
    const div = w.divisions[sau][0];
    const dest = sauZones.find((z) => z.id !== div.zoneId)!;
    const res = moveDivision(w, sau, div.id, dest.id);
    expect(res.ok).toBe(true);
    expect(div.targetZoneId).toBe(dest.id);
    // The way from the edge of the country to the capital crosses more tiles since N3.5.
    runDays(w, 20);
    expect(div.zoneId).toBe(dest.id);
    expect(div.targetZoneId).toBeNull();

    // Automated frontline distribution facing IRQ
    const distributed = assignFrontline(w, sau, irq, w.generals[sau][0].id);
    expect(distributed).toBeGreaterThan(0);
  });

  it('strictly enforces Zero Magic Sea-Crossings (requires transportShips + Naval or Air Supremacy)', () => {
    const w = createWorld(20260411);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irn = COUNTRY_INDEX_BY_ID['IRN'];
    w.player = sau;
    startWar(w, sau, irn, [], 0.8);

    // Place a SAU division in SAU_eastern (linked to IRN_bandar_abbas across arabian_gulf)
    const div = w.divisions[sau][0];
    div.zoneId = 'SAU_eastern';
    div.targetZoneId = null;

    // Remove all SAU fleets & transportShips -> must fail with NO_TRANSPORT_SHIPS
    w.fleets = w.fleets.filter((f) => f.countryIndex !== sau);
    w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.transportShips] = 0;
    const blockedNoShips = moveDivision(w, sau, div.id, 'IRN_bandar_abbas');
    expect(blockedNoShips.ok).toBe(false);
    expect(blockedNoShips.code).toBe('NO_TRANSPORT_SHIPS');
    expect(w.lastCommandError?.code).toBe('NO_TRANSPORT_SHIPS');

    // Add transportShips, but still 0 Naval Supremacy & 0 Air Supremacy -> must fail with NO_SEA_OR_AIR_SUPREMACY
    w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.transportShips] = 12;
    expect(getNavalSupremacy(w, sau, 'arabian_gulf')).toBe(0);
    expect(getAirSuperiority(w, sau, 'arabian_gulf')).toBe(0);
    const blockedNoSup = moveDivision(w, sau, div.id, 'IRN_bandar_abbas');
    expect(blockedNoSup.ok).toBe(false);
    expect(blockedNoSup.code).toBe('NO_SEA_OR_AIR_SUPREMACY');

    // Establish Air Supremacy over arabian_gulf (without naval supremacy) -> crossing now permitted!
    const airAssign = assignAirMission(w, sau, 'arabian_gulf', 'airSuperiority', 40, 0);
    expect(airAssign).not.toBeNull();
    expect(getAirSuperiority(w, sau, 'arabian_gulf')).toBeGreaterThanOrEqual(0.5);
    expect(canCrossSeaZone(w, sau, 'arabian_gulf').ok).toBe(true);
    const allowed = moveDivision(w, sau, div.id, 'IRN_bandar_abbas');
    expect(allowed.ok).toBe(true);
    expect(div.moveSeaZoneId).toBe('arabian_gulf');
  });

  it('separates Commercial Convoys from Military Fleets and resolves convoy raiding', () => {
    const w = createWorld(20260412);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const irn = COUNTRY_INDEX_BY_ID['IRN'];
    w.player = sau;

    // Commercial convoys are distinct from military warships/transportShips
    const convoysBefore = w.merchantConvoys[sau];
    const warshipsBefore = w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.warships];
    expect(purchaseMerchantConvoys(w, sau, 20)).toBe(true);
    expect(w.merchantConvoys[sau]).toBe(convoysBefore + 20);
    expect(w.equipmentStockpile[sau * EQUIPMENT_TYPE_COUNT + EQUIPMENT_INDEX.warships]).toBe(warshipsBefore);

    // Commercial convoys alone NEVER grant Naval Supremacy
    w.fleets = w.fleets.filter((f) => f.countryIndex !== sau);
    expect(getNavalSupremacy(w, sau, 'arabian_gulf')).toBe(0);

    // Create an overseas resource trade contract (SAU imports rareEarths from USA)
    w.treasury[sau] = 200;
    const contract = createResourceTrade(w, sau, usa, 'rareEarths', 10);
    expect(contract).not.toBeNull();

    // Start war with IRN and deploy an Iranian raider fleet in arabian_gulf
    startWar(w, irn, sau, [], 0.8);
    const raider = deployFleet(w, irn, 'arabian_gulf', 12, 0, 'raidConvoys', 'أسطول اعتراض القوافل');
    expect(raider).not.toBeNull();

    const preRaidConvoys = w.merchantConvoys[sau];
    runDays(w, 8);
    expect(w.convoyRoutes.length).toBeGreaterThan(0);
    expect(w.convoyRoutes.some((r) => r.ownerIndex === sau && r.status === 'raided')).toBe(true);
    expect(w.stats.convoysRaided).toBeGreaterThan(0);
    expect(w.merchantConvoys[sau]).toBeLessThan(preRaidConvoys + 5);

    // Switching fleet mission works deterministically
    expect(setFleetMission(w, irn, raider!.id, 'supremacy', 'strait_of_hormuz')).toBe(true);
    for (let day = 0; day < 20 && raider!.path; day++) dailyNavalMoveTick(w);
    expect(raider!.seaZoneId).toBe('strait_of_hormuz');
    expect(raider!.mission).toBe('supremacy');
  });

  it('resolves ground battle bubbles, CAS bonuses & counters, XP awards, and paratrooper airdrops', () => {
    const w = createWorld(20260413);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;
    startWar(w, sau, irq, [], 0.9);

    // Position SAU divisions at border facing IRQ_basra and IRQ defender inside IRQ_basra
    const sauDiv1 = w.divisions[sau][0];
    const sauDiv2 = w.divisions[sau][1];
    sauDiv1.zoneId = 'SAU_north_border';
    sauDiv2.zoneId = 'SAU_north_border';
    const irqDiv = w.divisions[irq][0];
    irqDiv.zoneId = 'IRQ_basra';

    // Assign CAS bombers to IRQ_basra
    const casAssign = assignAirMission(w, sau, 'IRQ_basra', 'cas', 0, 50);
    expect(casAssign).not.toBeNull();
    const casEffect = computeCasBattleEffect(w, sau, irq, 'IRQ_basra');
    expect(casEffect.damageBonus).toBeGreaterThan(0);

    // Countering with enemy fighters reduces CAS effectiveness
    assignAirMission(w, irq, 'IRQ_basra', 'airSuperiority', 60, 0);
    const casCountered = computeCasBattleEffect(w, sau, irq, 'IRQ_basra');
    expect(casCountered.damageBonus).toBeLessThan(casEffect.damageBonus);

    // Attack IRQ_basra -> battle bubble spawns & awards general XP
    const genXpBefore = w.generals[sau][0].xp;
    expect(moveDivision(w, sau, sauDiv1.id, 'IRQ_basra').ok).toBe(true);
    expect(moveDivision(w, sau, sauDiv2.id, 'IRQ_basra').ok).toBe(true);
    runDays(w, 12);
    expect(w.stats.battlesStarted).toBeGreaterThanOrEqual(1);
    expect(w.generals[sau][0].xp).toBeGreaterThan(genXpBefore);

    // The airdrop is what is under test from here on: no Iraqi counter-attack during training.
    const garrison = w.divisions[irq][0];
    w.divisions[irq] = [];

    // Paratrooper airdrop: train specops_bn (contains paratrooper), require local air superiority
    const order = queueDivisionTraining(w, sau, 'specops_bn', 'لواء المظليين');
    expect(order).not.toBeNull();
    runDays(w, order!.totalDays);
    const paraDiv = w.divisions[sau].find((d) => d.nameAr === 'لواء المظليين')!;
    expect(paraDiv).toBeDefined();

    // Ensure war is still active after the 62-day training period (UNSC may have brokered peace)
    if (!w.wars.some((item) => (item.attacker === sau && item.defender === irq) || (item.attacker === irq && item.defender === sau))) {
      startWar(w, sau, irq, [], 0.9);
    }
    // Without air superiority over IRQ_baghdad -> rejected
    const deniedDrop = moveDivision(w, sau, paraDiv.id, 'IRQ_baghdad', true);
    expect(deniedDrop.ok).toBe(false);
    expect(deniedDrop.code).toBe('AIRDROP_NO_AIR_SUPERIORITY');

    // With air superiority + transportPlanes -> airdrop executes!
    assignAirMission(w, sau, 'IRQ_baghdad', 'airSuperiority', 45, 0);
    const okDrop = moveDivision(w, sau, paraDiv.id, 'IRQ_baghdad', true);
    expect(okDrop.ok).toBe(true);
    expect(w.stats.airdropsExecuted).toBe(1);
    Object.assign(garrison, { zoneId: 'IRQ_baghdad', tileId: undefined, path: undefined, targetZoneId: null, strength: 100, organization: garrison.stats.organization });
    w.divisions[irq] = [garrison];
    // The first day already meets the garrison; later it may march off to a breakthrough elsewhere.
    runDays(w, 1);
    expect(getZoneOwner(w, 'IRQ_baghdad') === sau || w.activeBattles.some((b) => b.zoneId === 'IRQ_baghdad')).toBe(true);
  });

  it('preserves byte-identical save/load (SAVE_VERSION=11), backward compatibility & diff sync', () => {
    const w = createWorld(20260414);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    enqueueCommand(w, { type: 'purchaseConvoys', country: sau, amount: 15 });
    enqueueCommand(w, {
      type: 'deployFleet',
      country: sau,
      seaZoneId: 'red_sea',
      warships: 6,
      transportShips: 4,
      mission: 'escortConvoys',
    });
    enqueueCommand(w, {
      type: 'assignAirMission',
      country: sau,
      targetZoneId: 'SAU_north_border',
      mission: 'airSuperiority',
      fighters: 30,
      casBombers: 0,
    });
    enqueueCommand(w, { type: 'assignFrontline', country: sau, targetCountry: irq, generalId: w.generals[sau][0].id });
    flushCommands(w);
    runDays(w, 15);

    const saved = exportWorldState(w);
    expect(saved.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(11);

    const restored = importWorldState(JSON.parse(JSON.stringify(saved)));
    expect(hashWorld(restored)).toBe(hashWorld(w));

    runDays(w, 30);
    runDays(restored, 30);
    expect(hashWorld(restored)).toBe(hashWorld(w));
    expect(validateWorld(restored)).toEqual([]);

    // Backward-compatible v10 save load without Phase 3-B fields
    const legacyV10 = JSON.parse(JSON.stringify(saved));
    legacyV10.version = 10;
    delete legacyV10.fleets;
    delete legacyV10.merchantConvoys;
    delete legacyV10.convoyRoutes;
    delete legacyV10.airAssignments;
    delete legacyV10.activeBattles;
    delete legacyV10.zoneControl;
    const migrated = importWorldState(legacyV10);
    expect(migrated.merchantConvoys[sau]).toBeGreaterThan(0);
    expect(migrated.fleets.length).toBeGreaterThan(0);

    // DiffTracker snapshot exposes fleets, convoys, airAssignments, activeBattles & zoneControl
    const tracker = createDiffTracker();
    const snap = tracker.snapshot(restored, sau);
    expect(snap.fleets.length).toBeGreaterThan(0);
    expect(snap.airAssignments.length).toBeGreaterThan(0);
    expect(snap.playerDetail?.merchantConvoys).toBeGreaterThan(0);
    expect(snap.playerDetail?.airbaseCapacity).toBeGreaterThanOrEqual(40);
  });
});
