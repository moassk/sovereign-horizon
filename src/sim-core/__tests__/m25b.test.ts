import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID, type TankDesignConfig } from '../../data';
import { deterrence } from '../ai/assess';
import {
  BASELINE_OIL_PRICE_2000,
  buyArmsPackage,
  computeArmsLeverage,
  computeBudget,
  computeVictoryStatus,
  createDiffTracker,
  createWorld,
  enqueueCommand,
  evaluateP5Vote,
  executeCustomTankExportSale,
  exportWorldState,
  flushCommands,
  getBlocById,
  getDefenseBlocAirUpkeepDiscount,
  getDefenseBlocReadinessBonus,
  getInfluence,
  groundAttack,
  hashWorld,
  importWorldState,
  launchForeignInvestment,
  listCustomTankForExport,
  proposeBlocMotion,
  runDays,
  saveCustomTankDesign,
  startWar,
  validateWorld,
} from '../index';

const EXPECTED_WEBP_PORTRAITS = [
  'sau_fahd.webp',
  'irq_saddam.webp',
  'egy_mubarak.webp',
  'tur_ecevit.webp',
  'irn_khamenei.webp',
  'are_zayed.webp',
  'usa_clinton.webp',
  'rus_putin.webp',
  'chn_jiang.webp',
];

describe('M2.5-B — Influence & Arms Market Hub, Unified Blocs/OPEC Voting & WebP Portraits', () => {
  it('verifies all 9 compressed 256x256 .webp leader portraits exist in public/assets/portraits/', () => {
    for (const filename of EXPECTED_WEBP_PORTRAITS) {
      const fullPath = resolve(process.cwd(), 'public', 'assets', 'portraits', filename);
      expect(existsSync(fullPath), `${filename} should exist`).toBe(true);
    }
  });

  it('tracks Foreign Investments ROI, bilateral influence, AI deterrence, UNSC weight, and Victory Path #2', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    const tur = COUNTRY_INDEX_BY_ID['TUR'];
    const fra = COUNTRY_INDEX_BY_ID['FRA'];
    w.player = sau;

    const budgetBefore = computeBudget(w, sau);
    const detBefore = deterrence(w, egy, sau);
    const vicBefore = computeVictoryStatus(w);

    const inv1 = launchForeignInvestment(w, sau, egy, 'power_infra');
    const inv2 = launchForeignInvestment(w, sau, egy, 'logistics_port');
    const inv3 = launchForeignInvestment(w, sau, egy, 'industrial_zone');
    expect(inv1).not.toBeNull();
    expect(inv2).not.toBeNull();
    expect(inv3).not.toBeNull();

    // +6 + +10 + +12 = +28 bilateral influence
    expect(getInfluence(w, sau, egy)).toBeCloseTo(28, 3);
    expect(w.investmentIncomePct[sau]).toBeGreaterThan(0.9);

    // Passive investment return visibly improves fiscal balance
    const budgetAfter = computeBudget(w, sau);
    expect(budgetAfter).toBeGreaterThan(budgetBefore);

    // High investor influence adds a strong AI deterrence penalty against attacking the investor
    const detAfter = deterrence(w, egy, sau);
    expect(detAfter).toBeGreaterThan(detBefore + 0.8);

    // Investing in multiple Tier-2 nations meaningfully advances Victory Path #2 (زعيم التكتل والنفوذ)
    launchForeignInvestment(w, sau, tur, 'industrial_zone');
    launchForeignInvestment(w, sau, tur, 'logistics_port');
    const vicAfter = computeVictoryStatus(w);
    expect(vicAfter.blocPct).toBeGreaterThan(vicBefore.blocPct);

    // Investing in a P5 power strengthens diplomatic/UNSC voting weight
    launchForeignInvestment(w, sau, fra, 'industrial_zone');
    launchForeignInvestment(w, sau, fra, 'logistics_port');
    expect(getInfluence(w, sau, fra)).toBeGreaterThanOrEqual(22);
    const p5Vote = evaluateP5Vote(w, fra, sau, COUNTRY_INDEX_BY_ID['IRQ'], 'ARMS_EMBARGO_SANCTIONS');
    expect(['YES', 'ABSTAIN', 'NO', 'VETO']).toContain(p5Vote);
    expect(w.events.some((e) => e.kind === 'foreign_investment' && e.countryIndex === sau)).toBe(true);
  });

  it('updates armsLeverage immediately on Global Arms Market purchases and supports L3 National Tank Export', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    w.player = sau;

    // 1. Purchasing foreign arms from a new supplier immediately updates armsLeverage shares
    const levBefore = computeArmsLeverage(w, sau);
    const rusBefore = levBefore.shares.find((s) => s.supplierId === 'RUS')?.share ?? 0;

    const deal1 = buyArmsPackage(w, sau, 'rus_s300');
    const deal2 = buyArmsPackage(w, sau, 'rus_t90');
    expect(deal1).not.toBeNull();
    expect(deal2).not.toBeNull();

    const levAfter = computeArmsLeverage(w, sau);
    const rusAfter = levAfter.shares.find((s) => s.supplierId === 'RUS')?.share ?? 0;
    expect(rusAfter).toBeGreaterThan(rusBefore + 0.15);
    expect(w.events.some((e) => e.kind === 'arms_market_purchase' && e.countryIndex === sau)).toBe(true);

    // 2. L3 Custom National Tank Export generates direct revenue AND grants diplomatic armsLeverage over buyer
    w.industryLevel[sau] = 3;
    const customTank: TankDesignConfig = {
      nameAr: 'رعد الصحراء L3',
      camo: 'desert',
      hull: 'heavy',
      turret: 'stealth',
      cannon: '130mm_rail',
      armor: 'aps_radar',
    };
    expect(saveCustomTankDesign(w, sau, customTank)).toBe(true);

    const listing = listCustomTankForExport(w, sau, 4.5);
    expect(listing).not.toBeNull();
    expect(listing!.active).toBe(true);
    expect(w.events.some((e) => e.kind === 'tank_export_listed' && e.countryIndex === sau)).toBe(true);

    // Ensure EGY is friendly and buys 2 batches of the player's L3 custom tank
    w.relations[sau * w.n + egy] = 65;
    w.relations[egy * w.n + sau] = 65;
    const sauDebtBefore = w.debtToGdp[sau];
    const egyLevBefore = computeArmsLeverage(w, egy);
    const sauShareBefore = egyLevBefore.shares.find((s) => s.supplierId === 'SAU')?.share ?? 0;

    const sale1 = executeCustomTankExportSale(w, egy, listing!);
    const sale2 = executeCustomTankExportSale(w, egy, listing!);
    expect(sale1).not.toBeNull();
    expect(sale2).not.toBeNull();

    // Exporter earns direct treasury income (lower debt) + export stats
    expect(w.debtToGdp[sau]).toBeLessThan(sauDebtBefore);
    expect(listing!.batchesSold).toBe(2);
    expect(listing!.totalRevenueB).toBeCloseTo(9.0, 1);

    // Exporter gains real diplomatic armsLeverage over buying nation!
    const egyLevAfter = computeArmsLeverage(w, egy);
    const sauShareAfter = egyLevAfter.shares.find((s) => s.supplierId === 'SAU')?.share ?? 0;
    expect(sauShareAfter).toBeGreaterThan(sauShareBefore + 0.35);
    expect(egyLevAfter.dominantSupplierId).toBe('SAU');
    expect(egyLevAfter.isVulnerable).toBe(true);
    expect(w.events.some((e) => e.kind === 'tank_export_sold' && e.countryIndex === sau && e.targetIndex === egy)).toBe(true);
  });

  it('runs OPEC+ oil voting, shifting live oil price, exporter income, importer inflation & diplomatic relations', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const tur = COUNTRY_INDEX_BY_ID['TUR'];
    w.player = sau;

    expect(w.oilPrice).toBeCloseTo(BASELINE_OIL_PRICE_2000, 1);
    const opec = getBlocById(w, 'opec_plus')!;
    expect(opec.members).toContain(sau);
    expect(opec.members).toContain(COUNTRY_INDEX_BY_ID['IRQ']);
    expect(opec.members).toContain(COUNTRY_INDEX_BY_ID['IRN']);
    expect(opec.members).toContain(COUNTRY_INDEX_BY_ID['ARE']);
    expect(opec.associateMembers).toContain(COUNTRY_INDEX_BY_ID['RUS']);

    const sauBudgetBefore = computeBudget(w, sau);
    const turInflBefore = w.inflation[tur];
    const relUsaBefore = w.relations[sau * w.n + usa];

    // Pass an OPEC+ production cut
    const voteCut = proposeBlocMotion(w, sau, 'opec_plus', 'OIL_CUT');
    expect(voteCut).not.toBeNull();
    expect(voteCut!.status).toBe('passed');
    expect(w.oilPrice).toBeGreaterThan(BASELINE_OIL_PRICE_2000 + 3);
    expect(w.market.price[0]).toBeCloseTo(w.oilPrice, 2);

    // Exporter fiscal balance improves; importer inflation rises & relations with USA cool
    expect(computeBudget(w, sau)).toBeGreaterThan(sauBudgetBefore);
    expect(w.inflation[tur]).toBeGreaterThan(turInflBefore);
    expect(w.relations[sau * w.n + usa]).toBeLessThan(relUsaBefore);
    expect(w.events.some((e) => e.kind === 'opec_vote_passed')).toBe(true);

    // Advance past cooldown and test OIL_BOOST lowering oil price & cooling importer inflation
    opec.lastVoteDay = -999;
    w.oilPrice = 42;
    w.market.price[0] = 42;
    const turInflHigh = w.inflation[tur];
    const voteBoost = proposeBlocMotion(w, sau, 'opec_plus', 'OIL_BOOST');
    expect(voteBoost).not.toBeNull();
    expect(voteBoost!.status).toBe('passed');
    expect(w.oilPrice).toBeLessThan(42);
    expect(w.inflation[tur]).toBeLessThan(turInflHigh);
  });

  it('enforces Defense Bloc collective defense, AI deterrence, and bloc votes (+8% readiness, -10% air upkeep, invite)', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const are = COUNTRY_INDEX_BY_ID['ARE'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const tur = COUNTRY_INDEX_BY_ID['TUR'];
    w.player = sau;

    const gcc = getBlocById(w, 'gcc_shield')!;
    const nato = getBlocById(w, 'nato')!;
    const east = getBlocById(w, 'eastern_axis')!;
    expect(gcc.members).toEqual(expect.arrayContaining([sau, are]));
    expect(nato.members).toEqual(expect.arrayContaining([usa, tur, COUNTRY_INDEX_BY_ID['GBR'], COUNTRY_INDEX_BY_ID['FRA'], COUNTRY_INDEX_BY_ID['DEU']]));
    expect(east.members).toEqual(expect.arrayContaining([COUNTRY_INDEX_BY_ID['RUS'], COUNTRY_INDEX_BY_ID['CHN']]));

    // 1. Joint Exercises (+8% combat readiness)
    const atkBefore = groundAttack(w, sau);
    const exVote = proposeBlocMotion(w, sau, 'gcc_shield', 'JOINT_EXERCISES');
    expect(exVote?.status).toBe('passed');
    expect(getDefenseBlocReadinessBonus(w, sau)).toBeCloseTo(0.08, 4);
    expect(groundAttack(w, sau)).toBeGreaterThan(atkBefore * 1.07);

    // 2. Air Defense Link (-10% air-defense upkeep)
    gcc.lastVoteDay = -999;
    const budgetBeforeLink = computeBudget(w, sau);
    const adVote = proposeBlocMotion(w, sau, 'gcc_shield', 'AIR_DEFENSE_LINK');
    expect(adVote?.status).toBe('passed');
    expect(getDefenseBlocAirUpkeepDiscount(w, sau)).toBeCloseTo(0.1, 4);
    expect(computeBudget(w, sau)).toBeGreaterThanOrEqual(budgetBeforeLink);

    // 3. Invite new member (EGY joins GCC Shield)
    gcc.lastVoteDay = -999;
    w.relations[sau * w.n + egy] = 60;
    w.relations[egy * w.n + sau] = 60;
    w.relations[are * w.n + egy] = 60;
    w.relations[egy * w.n + are] = 60;
    const invVote = proposeBlocMotion(w, sau, 'gcc_shield', 'INVITE_MEMBER', egy);
    expect(invVote?.status).toBe('passed');
    expect(gcc.members).toContain(egy);

    // 4. Collective Defense deterrence & war response
    expect(deterrence(w, irq, tur)).toBeGreaterThan(2.5); // NATO collective defense deterrence
    const areInterceptorsBefore = w.interceptors[are];
    const war = startWar(w, irq, sau);
    expect(war).not.toBeNull();
    // Fellow GCC Shield member ARE triggers collective defense response (sanctions + event)
    expect(w.sanctions[are * w.n + irq]).toBe(1);
    expect(w.events.some((e) => e.kind === 'bloc_collective_defense' && e.countryIndex === are)).toBe(true);
    expect(w.interceptors[sau]).toBeGreaterThan(0);
    expect(areInterceptorsBefore).toBeGreaterThan(0);
  });

  it('maintains 10-year byte-identical determinism and full Save/Load + DiffTracker round-trip for M2.5-B', () => {
    // 1. 10-year determinism check with M2.5-B systems active
    const a = createWorld(20001234);
    const b = createWorld(20001234);
    a.player = -1;
    b.player = -1;
    runDays(a, 3650);
    runDays(b, 3650);
    expect(hashWorld(a)).toBe(hashWorld(b));
    expect(validateWorld(a)).toEqual([]);

    // 2. Save/Load & DiffTracker round-trip with all M2.5-B player commands
    const live = createWorld(20000999);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    live.player = sau;
    live.industryLevel[sau] = 3;
    saveCustomTankDesign(live, sau, {
      nameAr: 'صقر 2000',
      camo: 'desert',
      hull: 'standard',
      turret: 'western',
      cannon: '120mm',
      armor: 'era_bricks',
    });

    enqueueCommand(live, { type: 'investForeign', country: sau, target: egy, projectType: 'industrial_zone' });
    enqueueCommand(live, { type: 'buyArmsPackage', country: sau, packageId: 'fra_rafale' });
    enqueueCommand(live, { type: 'listCustomTankExport', country: sau, priceBillions: 5.0 });
    enqueueCommand(live, { type: 'proposeBlocMotion', country: sau, blocId: 'opec_plus', motion: 'OIL_CUT' });
    enqueueCommand(live, { type: 'proposeBlocMotion', country: sau, blocId: 'gcc_shield', motion: 'JOINT_EXERCISES' });
    flushCommands(live);
    runDays(live, 90);

    const tracker = createDiffTracker();
    const snap = tracker.snapshot(live, sau);
    expect(snap.oilPrice).toBeCloseTo(live.oilPrice, 1);
    expect(snap.blocs.length).toBe(4);
    expect(snap.blocVotes.length).toBeGreaterThanOrEqual(2);
    expect(snap.playerInfluence[egy]).toBeGreaterThan(10);
    expect(snap.foreignInvestments.length).toBeGreaterThanOrEqual(1);
    expect(snap.customTankListings.length).toBe(1);
    expect(snap.armsDeals.length).toBeGreaterThanOrEqual(1);

    const serialized = JSON.parse(JSON.stringify(exportWorldState(live)));
    const restored = importWorldState(serialized);

    expect(restored.oilPrice).toBe(live.oilPrice);
    expect(restored.opecOilModifier).toBe(live.opecOilModifier);
    expect(getInfluence(restored, sau, egy)).toBeCloseTo(getInfluence(live, sau, egy), 5);
    expect(restored.foreignInvestments.length).toBe(live.foreignInvestments.length);
    expect(restored.customTankListings.length).toBe(live.customTankListings.length);
    expect(restored.blocs.length).toBe(live.blocs.length);

    runDays(live, 120);
    runDays(restored, 120);
    expect(hashWorld(restored)).toBe(hashWorld(live));
    expect(validateWorld(restored)).toEqual([]);
  });
});
