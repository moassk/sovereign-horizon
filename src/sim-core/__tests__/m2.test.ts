import { describe, expect, it } from 'vitest';
import {
  COUNTRY_BY_ID,
  COUNTRY_INDEX_BY_ID,
  getCountryProfile,
  HISTORICAL_PROFILE_IDS,
  type TankDesignConfig,
} from '../../data';
import {
  calculateTankStats,
  computeArmsLeverage,
  CORE_RESOURCE_BASELINES_2000,
  createWorld,
  enqueueCommand,
  flushCommands,
  getIndustryUpgradeQuote,
  groundAttack,
  hasActiveUnscMeasure,
  improveRelations,
  leaderBonuses,
  lobbyP5Veto,
  proposeUnscResolution,
  rel,
  runDays,
  saveCustomTankDesign,
  startIndustryUpgrade,
  startWar,
  UNSC_RESOLUTION_COOLDOWN_DAYS,
  UNSC_RESOLUTION_PP_COST,
  validateWorld,
} from '../index';

describe('M1.5 & M2 — 9 Historical Profiles, Traits, Defense Industry L0–L3, Tank Customizer, UNSC Veto & Arms Leverage', () => {
  it('validates all 9 historical Year-2000 profiles, baselines, leaders, arsenals, and focus prerequisites', () => {
    const expectedBaselines: Record<
      string,
      { gdp: number; debt: number; infl: number; stab: number; energy: number; ind: number }
    > = {
      SAU: { gdp: 189, debt: 87, infl: 0.5, stab: 76, energy: 95, ind: 0 },
      IRQ: { gdp: 26, debt: 115, infl: 13.5, stab: 45, energy: 60, ind: 1 },
      EGY: { gdp: 100, debt: 75, infl: 2.8, stab: 70, energy: 10, ind: 1 },
      TUR: { gdp: 274, debt: 52, infl: 22, stab: 58, energy: -65, ind: 1 },
      IRN: { gdp: 110, debt: 16, infl: 14.5, stab: 62, energy: 80, ind: 1 },
      ARE: { gdp: 104, debt: 4, infl: 1.4, stab: 88, energy: 85, ind: 1 },
      USA: { gdp: 10250, debt: 56, infl: 3.4, stab: 82, energy: -25, ind: 3 },
      RUS: { gdp: 260, debt: 56, infl: 20.8, stab: 55, energy: 90, ind: 3 },
      CHN: { gdp: 1211, debt: 23, infl: 0.4, stab: 74, energy: -15, ind: 2 },
    };

    const w = createWorld(20000101);
    expect(HISTORICAL_PROFILE_IDS.length).toBe(9);

    for (const cid of HISTORICAL_PROFILE_IDS) {
      const idx = COUNTRY_INDEX_BY_ID[cid];
      const meta = COUNTRY_BY_ID[cid];
      const profile = getCountryProfile(cid);
      const exp = expectedBaselines[cid];

      expect(idx, `${cid} index`).toBeDefined();
      expect(meta.gdpBillions, `${cid} GDP`).toBe(exp.gdp);
      expect(meta.debtToGdp, `${cid} Debt`).toBe(exp.debt);
      expect(meta.inflation, `${cid} Inflation`).toBe(exp.infl);
      expect(meta.stability, `${cid} Stability`).toBe(exp.stab);
      expect(meta.energyBalance, `${cid} Energy`).toBe(exp.energy);
      expect(profile.initialIndustryLevel, `${cid} Industry`).toBe(exp.ind);
      expect(w.industryLevel[idx]).toBe(CORE_RESOURCE_BASELINES_2000[cid]?.startTier ?? exp.ind);

      expect(profile.politicalLeaders.length).toBeGreaterThanOrEqual(3);
      expect(profile.militaryCommanders.length).toBeGreaterThanOrEqual(3);
      expect(profile.arsenal.length).toBeGreaterThanOrEqual(3);
      expect(profile.defaultTankVisual.nameAr.length).toBeGreaterThan(2);

      // Verify focus tree has all 3 branches, valid prerequisites, and valid mutual exclusions
      const ids = new Set(profile.focusTree.map((f) => f.id));
      expect(ids.size).toBe(profile.focusTree.length);
      const branches = new Set(profile.focusTree.map((f) => f.branch));
      expect(branches.has('historical')).toBe(true);
      expect(branches.has('industrial')).toBe(true);
      expect(branches.has('deterrence')).toBe(true);

      for (const node of profile.focusTree) {
        for (const pre of node.prerequisites) {
          expect(ids.has(pre), `${cid} missing prerequisite ${pre}`).toBe(true);
        }
        for (const ex of node.mutuallyExclusive ?? []) {
          expect(ids.has(ex), `${cid} missing mutuallyExclusive ${ex}`).toBe(true);
        }
      }

      // Every nation starting below L3 must have a focus path that upgrades industry
      if (exp.ind < 3) {
        const hasIndUpgrade = profile.focusTree.some(
          (f) => f.effects.industryLevelUp || (f.effects.unlockIndustryLevel ?? 0) > exp.ind,
        );
        expect(hasIndUpgrade, `${cid} must have an industry upgrade focus path`).toBe(true);
      }
    }

    // Year-2000 Iraq starts under UNSC sanctions & No-Fly Zone
    expect(hasActiveUnscMeasure(w, COUNTRY_INDEX_BY_ID['IRQ'], 'ARMS_EMBARGO_SANCTIONS')).toBe(true);
    expect(hasActiveUnscMeasure(w, COUNTRY_INDEX_BY_ID['IRQ'], 'NO_FLY_ZONE')).toBe(true);
  });

  it('wires active leader and commander TraitModifiers into diplomacy, economy, and combat outputs', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const are = COUNTRY_INDEX_BY_ID['ARE'];
    const egy = COUNTRY_INDEX_BY_ID['EGY'];
    const jor = COUNTRY_INDEX_BY_ID['JOR'];

    // Diplomacy trait check: SAU (+15% Saud Al-Faisal) gains more relations than IRQ (-15% Saddam + +10% Tariq = -5%)
    const sauBon = leaderBonuses(w, sau);
    const irqBon = leaderBonuses(w, irq);
    expect(sauBon.diplomacyBonus).toBeCloseTo(0.15, 4);
    expect(irqBon.diplomacyBonus).toBeLessThan(0);

    const relSauBefore = rel(w, sau, jor);
    const relIrqBefore = rel(w, irq, jor);
    improveRelations(w, sau, jor);
    improveRelations(w, irq, jor);
    const sauGain = rel(w, sau, jor) - relSauBefore;
    const irqGain = rel(w, irq, jor) - relIrqBefore;
    expect(sauGain).toBeGreaterThan(irqGain);

    // Field Marshal / Generals command bonus check on UAE (raising general attack & defense increases groundAttack)
    const atkBeforeGen = groundAttack(w, are);
    w.generals[are][0].attack = Math.min(10, w.generals[are][0].attack + 4);
    w.generals[are][0].defense = Math.min(10, w.generals[are][0].defense + 4);
    const atkAfterGen = groundAttack(w, are);
    expect(atkAfterGen).toBeGreaterThan(atkBeforeGen);

    // Economy trait check: EGY has tradeIncomeBonus (+5%) + armyUpkeepDiscount (+5%)
    const egyBon = leaderBonuses(w, egy);
    expect(egyBon.tradeIncomeBonus).toBeCloseTo(0.05, 4);
    expect(egyBon.armyUpkeepDiscount).toBeCloseTo(0.05, 4);
  });

  it('supports Defense Industry L0 -> L3 upgrades, Tank Customizer stats, and sanction high-tech restrictions', () => {
    const w = createWorld(20000101);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;

    // SAU starts at L0: cannot save a custom tank yet
    expect(w.industryLevel[sau]).toBe(0);
    const highTechTank: TankDesignConfig = {
      nameAr: 'الرعد-2000',
      camo: 'desert',
      hull: 'heavy',
      turret: 'stealth',
      cannon: '130mm_rail',
      armor: 'aps_radar',
    };
    const standardTank: TankDesignConfig = {
      nameAr: 'الجزيرة-1',
      camo: 'desert',
      hull: 'heavy',
      turret: 'western',
      cannon: '120mm',
      armor: 'era_bricks',
    };
    expect(saveCustomTankDesign(w, sau, standardTank)).toBe(false);

    // Upgrade SAU L0 -> L1 -> L2 via industry upgrade workflow
    const q0 = getIndustryUpgradeQuote(w, sau);
    expect(q0.canUpgrade).toBe(true);
    expect(q0.nextLevel).toBe(1);
    expect(startIndustryUpgrade(w, sau)).toBe(true);
    runDays(w, q0.durationDays);
    expect(w.industryLevel[sau]).toBe(1);

    const q1 = getIndustryUpgradeQuote(w, sau);
    expect(q1.canUpgrade).toBe(true);
    expect(q1.nextLevel).toBe(2);
    expect(startIndustryUpgrade(w, sau)).toBe(true);
    runDays(w, q1.durationDays);
    expect(w.industryLevel[sau]).toBe(2);

    // At L2 (unsanctioned), SAU can design & save a custom tank, raising domestic share & combat power
    for (let actor = 0; actor < w.n; actor++) w.sanctions[actor * w.n + sau] = 0;
    const domBefore = w.domesticEquipmentShare[sau];
    const atkBefore = groundAttack(w, sau);
    expect(saveCustomTankDesign(w, sau, highTechTank)).toBe(true);
    expect(w.customTank[sau]?.nameAr).toBe('الرعد-2000');
    expect(w.domesticEquipmentShare[sau]).toBeGreaterThan(domBefore);
    expect(groundAttack(w, sau)).toBeGreaterThan(atkBefore);

    // Sanction part restrictions: calculateTankStats applies -15% reliability & +25% cost when under sanctions
    const unsanctionedStats = calculateTankStats(highTechTank, false);
    const sanctionedStats = calculateTankStats(highTechTank, true);
    expect(sanctionedStats.sanctionPenaltyApplied).toBe(true);
    expect(sanctionedStats.restrictedParts).toEqual(['stealth', '130mm_rail', 'aps_radar']);
    expect(sanctionedStats.reliability).toBe(unsanctionedStats.reliability - 15);
    expect(sanctionedStats.cost).toBeGreaterThan(unsanctionedStats.cost);

    // Under sanctions at L2 (e.g. IRQ promoted to L2), high-tech tank is locked while standard domestic tank succeeds
    w.industryLevel[irq] = 2;
    expect(saveCustomTankDesign(w, irq, highTechTank)).toBe(false);
    expect(saveCustomTankDesign(w, irq, standardTank)).toBe(true);

    // At L3 under sanctions, Gen-1 high-tech design unlocks with the -15% reliability penalty
    w.industryLevel[irq] = 3;
    expect(saveCustomTankDesign(w, irq, highTechTank)).toBe(true);
    expect(w.customTankStats[irq]?.sanctionPenaltyApplied).toBe(true);
  });

  it('simulates UNSC voting, P5 Veto blocking, Veto Lobbying, and Arms Supplier Leverage spare-parts cutoff', () => {
    const w = createWorld(20000101);
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const rus = COUNTRY_INDEX_BY_ID['RUS'];
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irn = COUNTRY_INDEX_BY_ID['IRN'];
    const prk = COUNTRY_INDEX_BY_ID['PRK'];

    // 1. P5 self-veto: proposing sanctions against RUS must be VETOed by RUS
    w.politicalPower[usa] = UNSC_RESOLUTION_PP_COST * 5;
    const resVsRus = proposeUnscResolution(w, usa, rus, 'ARMS_EMBARGO_SANCTIONS');
    expect(resVsRus?.status).toBe('vetoed');
    expect(resVsRus?.vetoedById).toBe('RUS');
    expect(w.events.some((e) => e.kind === 'unsc_resolution_vetoed')).toBe(true);

    // 2. Lobbying P5 for Veto protection blocks punitive resolutions against the lobbied nation
    // Ensure IRN has positive relations with RUS and lobbies RUS for Veto protection
    w.day += UNSC_RESOLUTION_COOLDOWN_DAYS;
    expect(lobbyP5Veto(w, irn, rus)).toBe(true);
    expect(w.vetoProtection[irn]?.p5Id).toBe('RUS');
    const resVsIrn = proposeUnscResolution(w, usa, irn, 'INTERVENTION_MANDATE');
    expect(resVsIrn?.status).toBe('vetoed');
    expect(resVsIrn?.vetoedById).toBe('RUS');

    // 3. Passing UNSC sanctions when P5 consensus exists (e.g., against PRK with low P5 relations)
    w.day += UNSC_RESOLUTION_COOLDOWN_DAYS;
    for (const p5 of ['USA', 'GBR', 'FRA', 'RUS', 'CHN']) {
      const p5Idx = COUNTRY_INDEX_BY_ID[p5];
      w.relations[p5Idx * w.n + prk] = -70;
      w.relations[prk * w.n + p5Idx] = -70;
    }
    const inflBefore = w.inflation[prk];
    const passedRes = proposeUnscResolution(w, usa, prk, 'ARMS_EMBARGO_SANCTIONS');
    expect(passedRes?.status).toBe('passed');
    expect(hasActiveUnscMeasure(w, prk, 'ARMS_EMBARGO_SANCTIONS')).toBe(true);
    expect(w.inflation[prk]).toBeGreaterThan(inflBefore);

    // 4. Arms Supplier Leverage (>40% from USA for SAU in 2000)
    const levPeace = computeArmsLeverage(w, sau);
    expect(levPeace.dominantSupplierId).toBe('USA');
    expect(levPeace.dominantShare).toBeGreaterThan(0.4);
    expect(levPeace.isVulnerable).toBe(true);
    expect(levPeace.sparePartsCutoffActive).toBe(false);

    // If USA turns hostile / sanctions SAU, spare parts cutoff drops combat reliability by -25%
    const atkNormal = groundAttack(w, sau);
    w.sanctions[usa * w.n + sau] = 1;
    const levCutoff = computeArmsLeverage(w, sau);
    expect(levCutoff.sparePartsCutoffActive).toBe(true);
    expect(levCutoff.reliabilityPenalty).toBe(0.25);
    const atkCutoff = groundAttack(w, sau);
    expect(atkCutoff).toBeLessThan(atkNormal * 0.8);

    // Building domestic L2/L3 industry dilutes foreign share below 40% and removes vulnerability!
    w.domesticEquipmentShare[sau] = 0.7;
    const levDomestic = computeArmsLeverage(w, sau);
    expect(levDomestic.isVulnerable).toBe(false);
    expect(levDomestic.sparePartsCutoffActive).toBe(false);

    // 5. UNSC Ceasefire command ends active war cleanly
    w.day += UNSC_RESOLUTION_COOLDOWN_DAYS;
    w.sanctions[usa * w.n + sau] = 0;
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const war = startWar(w, sau, irq);
    expect(war).not.toBeNull();
    w.player = usa;
    enqueueCommand(w, {
      type: 'proposeUnscResolution',
      country: usa,
      target: irq,
      resolutionType: 'CEASEFIRE_PEACEKEEPERS',
    });
    flushCommands(w);
    expect(w.wars.some((item) => item.attacker === sau && item.defender === irq)).toBe(false);
    expect(validateWorld(w)).toEqual([]);
  });
});
