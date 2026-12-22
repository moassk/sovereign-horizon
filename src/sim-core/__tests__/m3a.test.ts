import { describe, expect, it } from 'vitest';
import {
  createDiffTracker,
  createWorld,
  enqueueCommand,
  estimateCyberAttribution,
  evaluateBlocMemberVote,
  exportWorldState,
  flushCommands,
  getBlocById,
  getCyberCombatModifiers,
  getCyberEconomicModifiers,
  getCyberPoliticsModifiers,
  getSatelliteBonuses,
  getShadowThreatBias,
  getUnlockedSatellites,
  groundAttack,
  groundDefense,
  hashWorld,
  hasSatellite,
  importWorldState,
  interceptPower,
  launchCyberOperation,
  rel,
  runDays,
  startFocus,
  unlockSatellite,
} from '../index';
import { threat } from '../ai/assess';

describe('M3-A — Shadow War, Cyber Operations, Attribution Fog, False Flag & Tech-Tree Satellites', () => {
  it('executes all 4 cyber operations with concrete economic, political, and combat effects', () => {
    const w = createWorld(3001);
    const sau = w.index['SAU'];
    const irn = w.index['IRN'];
    w.player = sau;

    const stabBefore = w.stability[irn];
    const corrBefore = w.corruption[irn];
    const energyBefore = w.energyBalance[irn];
    const inflBefore = w.inflation[irn];

    // 1. INTEL_LEAK
    const op1 = launchCyberOperation(w, sau, irn, 'INTEL_LEAK');
    expect(op1).not.toBeNull();
    expect(w.stability[irn]).toBeLessThan(stabBefore);
    expect(w.corruption[irn]).toBeGreaterThan(corrBefore);
    expect(getCyberCombatModifiers(w, sau, irn).reconAttackBonus).toBeGreaterThan(0);

    // 2. GRID_DISRUPTION
    const op2 = launchCyberOperation(w, sau, irn, 'GRID_DISRUPTION');
    expect(op2).not.toBeNull();
    expect(w.energyBalance[irn]).toBeLessThan(energyBefore);
    expect(getCyberEconomicModifiers(w, irn).growthDrag).toBeGreaterThan(0);
    expect(getCyberCombatModifiers(w, sau, irn).targetAirDefPenalty).toBeGreaterThan(0);

    // 3. LOGISTICS_FREEZE
    const op3 = launchCyberOperation(w, sau, irn, 'LOGISTICS_FREEZE');
    expect(op3).not.toBeNull();
    expect(w.inflation[irn]).toBeGreaterThan(inflBefore);
    const econMod = getCyberEconomicModifiers(w, irn);
    expect(econMod.budgetDrag).toBeGreaterThan(0);
    expect(econMod.inflationPush).toBeGreaterThan(0);
    expect(econMod.ammoProdMul).toBeLessThan(1.0);

    // 4. DISINFO_CAMPAIGN
    const op4 = launchCyberOperation(w, sau, irn, 'DISINFO_CAMPAIGN');
    expect(op4).not.toBeNull();
    const polMod = getCyberPoliticsModifiers(w, irn);
    expect(polMod.monthlyStabilityDrag).toBeGreaterThan(0);
    expect(polMod.monthlyWearinessPush).toBeGreaterThan(0);
    expect(w.stats.cyberOpsLaunched).toBe(4);

    // Advance past longest duration (90 days) -> all 4 player ops expire cleanly
    const launchedIds = new Set([op1!.id, op2!.id, op3!.id, op4!.id]);
    runDays(w, 95);
    expect(w.shadowOps.filter((o) => launchedIds.has(o.id) && o.active).length).toBe(0);
  });

  it('models Attribution Fog, False Flag misattribution (AI threat shift), and False Flag exposure blowback', () => {
    let sawMisattributed = false;
    let sawExposed = false;

    for (let seed = 4001; seed <= 4060 && (!sawMisattributed || !sawExposed); seed++) {
      const w = createWorld(seed);
      const sau = w.index['SAU'];
      const irn = w.index['IRN'];
      const tur = w.index['TUR'];
      w.player = sau;

      // Make first half favorable for false flag (actor SIGINT), second half high-risk (target SIGINT + high security)
      if (!sawMisattributed) {
        unlockSatellite(w, sau, 'sigint');
        w.secBudget[irn] = 0;
      } else {
        unlockSatellite(w, irn, 'sigint');
        w.secBudget[irn] = 2;
      }

      const relIrnTurBefore = rel(w, irn, tur);
      const relIrnSauBefore = rel(w, irn, sau);
      const threatBefore = threat(w, irn);

      const op = launchCyberOperation(w, sau, irn, 'GRID_DISRUPTION', tur);
      expect(op).not.toBeNull();
      expect(op!.attributionConfidence).toBeGreaterThanOrEqual(0);
      expect(op!.attributionConfidence).toBeLessThanOrEqual(100);

      if (!op!.falseFlagExposed && op!.apparentActorIndex === tur) {
        sawMisattributed = true;
        // Diplomatic friction shifted to framed nation, not actor
        expect(rel(w, irn, tur)).toBeLessThan(relIrnTurBefore);
        expect(getShadowThreatBias(w, irn, tur)).toBeGreaterThan(0);
        expect(threat(w, irn)).toBeGreaterThan(threatBefore);
        expect(w.events.some((e) => e.kind === 'shadow_false_flag_misattributed')).toBe(true);
      }

      if (op!.falseFlagExposed && op!.apparentActorIndex === sau) {
        sawExposed = true;
        // Blowback hit actor relations with both target and framed nation
        expect(rel(w, irn, sau)).toBeLessThan(relIrnSauBefore);
        expect(w.stats.falseFlagsExposed).toBeGreaterThanOrEqual(1);
        expect(w.events.some((e) => e.kind === 'shadow_false_flag_exposed')).toBe(true);
      }
    }

    expect(sawMisattributed).toBe(true);
    expect(sawExposed).toBe(true);
  });

  it('unlocks all 3 satellites via Tech/Focus tree nodes and applies combat, intel, intercept, and bloc bonuses', () => {
    const w = createWorld(5001);
    const sau = w.index['SAU'];
    const irn = w.index['IRN'];
    const are = w.index['ARE'];
    w.player = sau;

    const baseAtk = groundAttack(w, sau);
    const baseDef = groundDefense(w, sau);
    const baseInt = interceptPower(w, sau);
    const fogBefore = estimateCyberAttribution(w, irn, sau, 'INTEL_LEAK').attributionConfidence;

    // 1. Unlock SIGINT satellite via Focus Tree
    expect(startFocus(w, sau, 'sat_sigint')).toBe(true);
    runDays(w, 125);
    expect(hasSatellite(w, sau, 'sigint')).toBe(true);
    const fogAfter = estimateCyberAttribution(w, irn, sau, 'INTEL_LEAK').attributionConfidence;
    expect(fogAfter).toBeGreaterThan(fogBefore);
    expect(groundAttack(w, sau)).toBeGreaterThan(baseAtk);

    // 2. Unlock Comms Relay satellite via Focus Tree
    const atkWithSigint = groundAttack(w, sau);
    expect(startFocus(w, sau, 'sat_comms')).toBe(true);
    runDays(w, 145);
    expect(hasSatellite(w, sau, 'comms')).toBe(true);
    expect(groundAttack(w, sau)).toBeGreaterThan(atkWithSigint);
    expect(groundDefense(w, sau)).toBeGreaterThan(baseDef);
    expect(getSatelliteBonuses(w, sau).blocResponsivenessBonus).toBeGreaterThan(0);

    // Verify bloc vote responsiveness uses comms bonus cleanly
    const gcc = getBlocById(w, 'gcc_shield')!;
    const vote = evaluateBlocMemberVote(w, gcc, are, sau, 'JOINT_EXERCISES');
    expect(vote).toBe('YES');

    // 3. Unlock Early Warning satellite via Focus Tree
    const intBeforeEw = interceptPower(w, sau);
    expect(startFocus(w, sau, 'sat_early_warning')).toBe(true);
    runDays(w, 155);
    expect(hasSatellite(w, sau, 'early_warning')).toBe(true);
    const intWithEw = interceptPower(w, sau);
    expect(intWithEw).toBeGreaterThan(intBeforeEw);
    const savedSat = w.satellites[sau];
    w.satellites[sau] &= ~4;
    const intWithoutEw = interceptPower(w, sau);
    w.satellites[sau] = savedSat;
    expect(intWithEw).toBeGreaterThan(intWithoutEw * 1.15);
    expect(baseInt).toBeGreaterThan(0);
    expect(getSatelliteBonuses(w, sau).earlyWarningSurpriseReduction).toBeGreaterThan(0);

    expect(getUnlockedSatellites(w, sau)).toEqual(['sigint', 'comms', 'early_warning']);
    expect(w.stats.satellitesUnlocked).toBeGreaterThanOrEqual(3);
    expect(
      w.events.filter((e) => e.kind === 'satellite_unlocked' && e.countryIndex === sau).length,
    ).toBe(3);
  });

  it('maintains 10-year byte-identical determinism and full Save/Load + DiffTracker round-trip for M3-A', () => {
    const runScenario = () => {
      const w = createWorld(20260301);
      const sau = w.index['SAU'];
      const irn = w.index['IRN'];
      const tur = w.index['TUR'];
      w.player = sau;

      enqueueCommand(w, { type: 'startFocus', country: sau, focusId: 'sat_sigint' });
      enqueueCommand(w, {
        type: 'launchCyberOp',
        country: sau,
        target: irn,
        opType: 'INTEL_LEAK',
        falseFlagTarget: tur,
      });
      flushCommands(w);
      runDays(w, 1825); // 5 years

      const saved = exportWorldState(w);
      const restored = importWorldState(saved);
      const tracker = createDiffTracker();
      const snap = tracker.snapshot(restored, irn);

      expect(snap.playerDetail?.satellites).toContain('sigint');
      expect(snap.shadowOps.length).toBeGreaterThan(0);

      runDays(w, 1825); // another 5 years (10 years total)
      runDays(restored, 1825);

      return { origHash: hashWorld(w), restoredHash: hashWorld(restored) };
    };

    const run1 = runScenario();
    const run2 = runScenario();
    expect(run1.origHash).toBe(run1.restoredHash);
    expect(run1.origHash).toBe(run2.origHash);
  });
});
