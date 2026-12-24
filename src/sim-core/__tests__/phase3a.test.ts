import { describe, expect, it } from 'vitest';
import { dailyImportTick, deliveryDays, orderImport } from '../imports';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import {
  CORE_EQUIPMENT_2000,
  MAX_DIVISIONS_PER_GENERAL,
  SAVE_VERSION,
  assignDivisionToGeneral,
  awardCombatXp,
  buyArmsPackage,
  computeCashflow,
  computeDivisionStats,
  createDiffTracker,
  createWorld,
  enqueueCommand,
  exportWorldState,
  flushCommands,
  getConscriptionLaw,
  getConscriptionModifiers,
  getEffectiveGeneralBonuses,
  getEquipmentCount,
  getSpecialForcesStatus,
  hashWorld,
  importWorldState,
  runDays,
  saveDivisionTemplate,
  selectOfficerTrait,
  setConscriptionLaw,
  validateWorld,
  type DivisionTemplate,
} from '../index';

describe('Phase 3-A — Manpower, Equipment Stockpile, Divisions, Special Forces & Generals', () => {
  it('applies conscription laws with Political Power cost, manpower scaling & economic/stability penalties', () => {
    const w = createWorld(20260301);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;
    w.politicalPower[sau] = 500;

    expect(getConscriptionLaw(w, sau)).toBe('volunteer');
    const basePool = w.manpowerPool[sau];
    const baseIncome = computeCashflow(w, sau).income;
    const baseStab = w.stability[sau];

    // Switch to limited (3%, -4% factory output)
    expect(setConscriptionLaw(w, sau, 'limited')).toBe(true);
    expect(getConscriptionLaw(w, sau)).toBe('limited');
    expect(w.manpowerPool[sau]).toBeGreaterThan(basePool);
    expect(getConscriptionModifiers(w, sau).factoryOutputMul).toBeCloseTo(0.96, 5);
    expect(w.politicalPower[sau]).toBeCloseTo(450, 2);

    // Switch to extensive (6%, -10% factory output, -3% income)
    expect(setConscriptionLaw(w, sau, 'extensive')).toBe(true);
    const extMod = getConscriptionModifiers(w, sau);
    expect(extMod.factoryOutputMul).toBeCloseTo(0.9, 5);
    expect(extMod.incomeMul).toBeCloseTo(0.97, 5);
    expect(computeCashflow(w, sau).income).toBeLessThan(baseIncome);

    // Switch to totalMobilization (10%, -18% factory, -8% income, -5 stability)
    expect(setConscriptionLaw(w, sau, 'totalMobilization')).toBe(true);
    const totMod = getConscriptionModifiers(w, sau);
    expect(totMod.factoryOutputMul).toBeCloseTo(0.82, 5);
    expect(totMod.incomeMul).toBeCloseTo(0.92, 5);
    expect(totMod.stabilityPenalty).toBe(5);
    expect(w.stability[sau]).toBeCloseTo(baseStab - 5, 2);
  });

  it('tracks Year-2000 equipment stockpiles, weekly factory/dockyard production & treasury arms purchases', () => {
    const w = createWorld(20260302);
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    expect(getEquipmentCount(w, usa, 'armor')).toBe(CORE_EQUIPMENT_2000.USA.armor);
    expect(getEquipmentCount(w, usa, 'warships')).toBe(CORE_EQUIPMENT_2000.USA.warships);

    // Full-strength divisions draw nothing, so only production moves the stockpile.
    for (const d of w.divisions[sau]) d.strength = 100;
    const armorBefore = getEquipmentCount(w, sau, 'armor');
    const warshipsBefore = getEquipmentCount(w, sau, 'warships');
    const fightersBefore = getEquipmentCount(w, sau, 'fighters');

    // Run 14 days (2 weekly production ticks). P5.11: a Gulf state makes no heavy weapons itself.
    const heavy = ['armor', 'warships', 'fighters'] as const;
    const usaBefore = heavy.map((t) => getEquipmentCount(w, usa, t));
    const gearBefore = getEquipmentCount(w, sau, 'infantryGear');
    runDays(w, 14);
    heavy.forEach((t, k) => expect(getEquipmentCount(w, usa, t)).toBeGreaterThan(usaBefore[k]));
    expect(getEquipmentCount(w, sau, 'infantryGear')).toBeGreaterThan(gearBefore);
    expect([armorBefore, warshipsBefore, fightersBefore]).toEqual(heavy.map((t) => getEquipmentCount(w, sau, t)));

    // A cash purchase is an import contract: paid now, delivered later.
    const artBefore = getEquipmentCount(w, sau, 'artillery');
    expect(orderImport(w, sau, 'artillery', 50)).toBe(true);
    expect(getEquipmentCount(w, sau, 'artillery')).toBeCloseTo(artBefore, 1);
    for (let i = 0; i < deliveryDays('artillery'); i++) dailyImportTick(w);
    expect(getEquipmentCount(w, sau, 'artillery')).toBeCloseTo(artBefore + 50, 1);

    // Arms market package adds to equipment stockpile too
    const armorPreDeal = getEquipmentCount(w, sau, 'armor');
    const deal = buyArmsPackage(w, sau, 'usa_abrams');
    expect(deal).not.toBeNull();
    expect(getEquipmentCount(w, sau, 'armor')).toBeGreaterThan(armorPreDeal);
  });

  it('computes division stats with TankDesign & support companies, enforces Special Forces cap & completes training queue', () => {
    const w = createWorld(20260303);
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    w.player = usa;

    // 3x3 (9 battalions) + 4 support companies
    const heavyArmorTpl: DivisionTemplate = {
      id: 'heavy_spearhead',
      nameAr: 'فرقة رأس الحربة المدرعة',
      battalions: ['armor', 'armor', 'armor', 'armor', 'infantry', 'infantry', 'infantry', 'artillery', 'artillery'],
      supportCompanies: ['radio', 'engineer', 'logistics', 'medical'],
    };
    const saved = saveDivisionTemplate(w, usa, heavyArmorTpl);
    expect(saved).not.toBeNull();
    expect(saved!.battalions.length).toBe(9);
    expect(saved!.supportCompanies.length).toBe(4);

    const statsWithTank = computeDivisionStats(saved!, w.customTankStats[usa], w.industryLevel[usa]);
    const statsNoTank = computeDivisionStats(saved!, null, 0);
    expect(statsWithTank.hardAttack).toBeGreaterThan(statsNoTank.hardAttack);
    expect(statsWithTank.softAttack).toBeGreaterThan(statsNoTank.softAttack);
    expect(statsWithTank.manpowerCost).toBeGreaterThan(6000);

    // Queue division via PlayerCommand and verify manpower + equipment deduction and deployment
    const mpBefore = w.manpowerPool[usa];
    const armorBefore = getEquipmentCount(w, usa, 'armor');
    const divCountBefore = w.divisions[usa].length;

    enqueueCommand(w, { type: 'queueDivisionTraining', country: usa, templateId: 'heavy_spearhead' });
    flushCommands(w);
    expect(w.divisionTrainingQueue[usa].length).toBe(1);
    expect(w.manpowerPool[usa]).toBe(mpBefore - statsWithTank.manpowerCost);
    expect(getEquipmentCount(w, usa, 'armor')).toBeCloseTo(armorBefore - statsWithTank.equipmentCost.armor, 1);

    const trainDays = w.divisionTrainingQueue[usa][0].totalDays;
    runDays(w, trainDays);
    expect(w.divisionTrainingQueue[usa].length).toBe(0);
    expect(w.divisions[usa].length).toBe(divCountBefore + 1);

    // Special Forces cap enforcement (min floor 2, 6% of total army battalions)
    const sfStatus = getSpecialForcesStatus(w, usa);
    expect(sfStatus.cap).toBeGreaterThanOrEqual(2);

    const bigSfTpl: DivisionTemplate = {
      id: 'oversized_sf',
      nameAr: 'فرقة قوات خاصة ضخمة',
      battalions: ['mountaineer', 'marine', 'paratrooper', 'mountaineer', 'marine', 'paratrooper'],
      supportCompanies: ['radio'],
    };
    saveDivisionTemplate(w, usa, bigSfTpl);
    const sfStats = computeDivisionStats(bigSfTpl, null, w.industryLevel[usa]);
    expect(sfStats.terrainBonus.mountain).toBeGreaterThan(0);
    expect(sfStats.terrainBonus.amphibious).toBeGreaterThan(0);
    expect(sfStats.terrainBonus.airdrop).toBeGreaterThan(0);

    // Exceeding cap must be rejected cleanly
    enqueueCommand(w, { type: 'queueDivisionTraining', country: usa, templateId: 'oversized_sf' });
    flushCommands(w);
    expect(w.divisionTrainingQueue[usa].length).toBe(0);

    // Within cap (2 SF battalions) succeeds
    enqueueCommand(w, { type: 'queueDivisionTraining', country: usa, templateId: 'specops_bn' });
    flushCommands(w);
    expect(w.divisionTrainingQueue[usa].length).toBe(1);
  });

  it('enforces Field Marshal 50% pass-through, 4-division general cap, combat XP, level-ups & traits', () => {
    const w = createWorld(20260304);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;

    const fm = w.fieldMarshals[sau];
    const [g1, g2] = w.generals[sau];
    expect(fm.role).toBe('fieldMarshal');
    expect(g1.role).toBe('general');

    // Verify 50% Field Marshal stat pass-through
    const effBefore = getEffectiveGeneralBonuses(w, sau, g1.id)!;
    expect(effBefore.attack).toBeCloseTo(g1.attack + fm.attack * 0.5, 2);
    expect(effBefore.defense).toBeCloseTo(g1.defense + fm.defense * 0.5, 2);

    // Verify division reassignment & max 4 cap per general
    const divId = w.divisions[sau][0].id;
    expect(assignDivisionToGeneral(w, sau, divId, g2.id)).toBe(true);
    expect(g2.assignedDivisionIds).toContain(divId);
    expect(g1.assignedDivisionIds).not.toContain(divId);
    expect(g1.assignedDivisionIds.length).toBeLessThanOrEqual(MAX_DIVISIONS_PER_GENERAL);

    // Combat XP -> level up -> trait point -> select trait
    const prevLevel = g2.level;
    awardCombatXp(w, sau, 350);
    expect(g2.level).toBeGreaterThan(prevLevel);
    expect(g2.availableTraitPoints).toBeGreaterThanOrEqual(1);

    expect(selectOfficerTrait(w, sau, g2.id, 'desertFox')).toBe(true);
    expect(g2.traits).toContain('desertFox');
    const effAfterTrait = getEffectiveGeneralBonuses(w, sau, g2.id)!;
    expect(effAfterTrait.attackBonusPct).toBeGreaterThan(effBefore.attackBonusPct);
  });

  it('preserves byte-identical save/load (SAVE_VERSION=10), backward compatibility & diff sync', () => {
    const w = createWorld(20260305);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.player = sau;
    w.politicalPower[sau] = 250;

    enqueueCommand(w, { type: 'setConscriptionLaw', country: sau, law: 'limited' });
    enqueueCommand(w, { type: 'purchaseEquipment', country: sau, equipmentType: 'armor', amount: 40 });
    enqueueCommand(w, { type: 'queueDivisionTraining', country: sau, templateId: 'infantry_div' });
    enqueueCommand(w, { type: 'recruitGeneral', country: sau, nameAr: 'اللواء طارق' });
    flushCommands(w);
    runDays(w, 20);

    const saved = exportWorldState(w);
    expect(saved.version).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(10);

    const restored = importWorldState(JSON.parse(JSON.stringify(saved)));
    expect(hashWorld(restored)).toBe(hashWorld(w));

    runDays(w, 45);
    runDays(restored, 45);
    expect(hashWorld(restored)).toBe(hashWorld(w));
    expect(validateWorld(restored)).toEqual([]);

    // Backward-compatible v9 save load without Phase 3-A fields
    const legacyV9 = JSON.parse(JSON.stringify(saved));
    legacyV9.version = 9;
    delete legacyV9.conscriptionLaw;
    delete legacyV9.manpowerPool;
    delete legacyV9.equipmentStockpile;
    delete legacyV9.divisions;
    delete legacyV9.fieldMarshals;
    delete legacyV9.generals;
    const migrated = importWorldState(legacyV9);
    expect(migrated.manpowerPool[sau]).toBeGreaterThan(0);
    expect(migrated.divisions[sau].length).toBeGreaterThan(0);
    expect(migrated.fieldMarshals[sau].role).toBe('fieldMarshal');

    // DiffTracker snapshot exposes all Phase 3-A fields
    const tracker = createDiffTracker();
    const snap = tracker.snapshot(restored, sau);
    expect(snap.fields.manpowerPool[sau]).toBeGreaterThan(0);
    expect(snap.playerDetail?.conscriptionLaw).toBe('limited');
    expect(snap.playerDetail?.equipmentStockpile.armor).toBeGreaterThan(0);
    expect(snap.playerDetail?.fieldMarshal?.role).toBe('fieldMarshal');
    expect(snap.playerDetail?.generals.length).toBe(3);
  });
});
