import { describe, expect, it } from 'vitest';
import {
  addRelation,
  crisisViews,
  createDiffTracker,
  createWorld,
  deescalateCrisis,
  enqueueCommand,
  evaluateNemesis,
  executeNemesisCounterMove,
  exportWorldState,
  flushCommands,
  getActiveLeadershipView,
  getDeterrenceDoctrine,
  getEscalationLevel,
  getNemesisAiModifiers,
  hashWorld,
  importWorldState,
  imposeSanctions,
  nuclearDeterrenceScore,
  resolveLeaderForYear,
  resolveNewspaperChoice,
  resolvePortraitId,
  runDays,
  setDeterrenceDoctrine,
  signalDeterrence,
  startWar,
  stockpileStrategicMunitions,
  startCrisis,
} from '../index';

describe('M3-B — Munitions & Nuclear Deterrence, Nemesis AI, Historical Succession & Crisis Chapters', () => {
  it('manages strategic munitions stockpile, doctrine transitions, escalation ladder, de-escalation, and breaking alerts', () => {
    const w = createWorld(6001);
    const sau = w.index['SAU'];
    const irn = w.index['IRN'];
    const usa = w.index['USA'];
    w.player = sau;

    // Initial historical Year-2000 posture
    expect(getDeterrenceDoctrine(w, usa)).toBe('SECOND_STRIKE_DOCTRINE');
    expect(getDeterrenceDoctrine(w, irn)).toBe('THRESHOLD_AMBIGUITY');
    expect(getDeterrenceDoctrine(w, sau)).toBe('CONVENTIONAL_ONLY');
    expect(nuclearDeterrenceScore(w, sau, usa)).toBeGreaterThan(nuclearDeterrenceScore(w, usa, sau));

    // Stockpile strategic munitions
    const munBefore = w.strategicMunitions[sau];
    expect(stockpileStrategicMunitions(w, sau)).toBe(true);
    expect(w.strategicMunitions[sau]).toBeGreaterThan(munBefore);
    expect(w.events.some((e) => e.kind === 'strategic_munitions_produced')).toBe(true);

    // Adopt THRESHOLD_AMBIGUITY, then upgrade industry + reserves to adopt SECOND_STRIKE_DOCTRINE
    expect(setDeterrenceDoctrine(w, sau, 'THRESHOLD_AMBIGUITY')).toBe(true);
    expect(getDeterrenceDoctrine(w, sau)).toBe('THRESHOLD_AMBIGUITY');

    w.industryLevel[sau] = 2;
    w.strategicMunitions[sau] = 55;
    expect(setDeterrenceDoctrine(w, sau, 'SECOND_STRIKE_DOCTRINE')).toBe(true);
    expect(getDeterrenceDoctrine(w, sau)).toBe('SECOND_STRIKE_DOCTRINE');
    expect(w.events.some((e) => e.kind === 'deterrence_doctrine_changed')).toBe(true);

    // Escalation ladder brinkmanship -> nuclear alert & breaking newspaper -> diplomatic de-escalation
    addRelation(w, sau, irn, -60);
    expect(signalDeterrence(w, sau, irn)).toBe(true);
    expect(getEscalationLevel(w, sau)).toBe(1);

    expect(signalDeterrence(w, sau, irn)).toBe(true);
    expect(getEscalationLevel(w, sau)).toBe(2);
    expect(w.activeNewspaper?.category).toBe('deterrence');
    expect(w.events.some((e) => e.kind === 'escalation_alert')).toBe(true);

    // Escalate further to standoff (stage 3)
    expect(signalDeterrence(w, sau, irn)).toBe(true);
    expect(getEscalationLevel(w, sau)).toBe(3);
    expect(w.events.some((e) => e.kind === 'deterrence_standoff')).toBe(true);

    // De-escalate via backchannel command
    const tensionAtPeak = w.tension;
    expect(deescalateCrisis(w, sau, irn)).toBe(true);
    expect(getEscalationLevel(w, sau)).toBeLessThan(3);
    expect(w.tension).toBeLessThan(tensionAtPeak);
    expect(w.events.some((e) => e.kind === 'crisis_deescalated')).toBe(true);
  });

  it('identifies the player Nemesis dynamically and executes adaptive counter-responses', () => {
    const w = createWorld(6002);
    const sau = w.index['SAU'];
    const irn = w.index['IRN'];
    w.player = sau;

    // Create acute hostility & sanctions against Iran -> Iran should emerge as Nemesis
    addRelation(w, sau, irn, -80);
    imposeSanctions(w, sau, irn);
    w.nemesis = evaluateNemesis(w);

    expect(w.nemesis.rivalIndex).toBe(irn);
    expect(w.nemesis.threatScore).toBeGreaterThanOrEqual(45);
    expect(w.nemesis.retaliationLevel).toBeGreaterThanOrEqual(1);

    const mods = getNemesisAiModifiers(w, irn, sau);
    expect(mods.isNemesis).toBe(true);
    expect(mods.sanctionBias).toBeGreaterThan(0);
    expect(mods.defenseBias).toBeGreaterThan(0);

    // Trigger Nemesis counter-move
    expect(executeNemesisCounterMove(w, true)).toBe(true);
    expect(w.nemesis.counterMovesCount).toBe(1);
    expect(w.nemesis.lastActionAr.length).toBeGreaterThan(0);
    expect(w.stats.nemesisCounterMoves).toBe(1);
    expect(w.events.some((e) => e.kind === 'nemesis_counter_move' && e.countryIndex === irn)).toBe(true);

    // Declaring war against another power elevates wartime threat score cleanly
    const irq = w.index['IRQ'];
    addRelation(w, sau, irq, -90);
    startWar(w, sau, irq, [], 0.8);
    const updated = evaluateNemesis(w);
    expect(updated.rivalIndex).toBe(irq);
    expect(updated.threatScore).toBeGreaterThanOrEqual(75);
  });

  it('advances historical leaders from contentPacks.ts with portrait alias safety and resolves all 3 crisis chapters', () => {
    const w = createWorld(6003);
    const sau = w.index['SAU'];
    const usa = w.index['USA'];
    const egy = w.index['EGY'];
    const irq = w.index['IRQ'];
    const tur = w.index['TUR'];
    w.player = sau;

    // Canonical Year-2000 portrait aliases preserved for existing .webp files
    expect(resolvePortraitId('sau_king_fahd')).toBe('sau_fahd');
    expect(resolvePortraitId('irq_saddam_hussein')).toBe('irq_saddam');
    expect(resolvePortraitId('egy_hosni_mubarak')).toBe('egy_mubarak');
    expect(resolvePortraitId('tur_bulent_ecevit')).toBe('tur_ecevit');
    expect(getActiveLeadershipView(w, sau).leader?.portraitId).toBe('sau_fahd');
    expect(getActiveLeadershipView(w, irq).leader?.portraitId).toBe('irq_saddam');
    expect(getActiveLeadershipView(w, egy).leader?.portraitId).toBe('egy_mubarak');
    expect(getActiveLeadershipView(w, tur).leader?.portraitId).toBe('tur_ecevit');

    // Deterministic leader lookup across 2000–2026+
    expect(resolveLeaderForYear('sau', 2000)?.id).toBe('sau_king_fahd');
    expect(resolveLeaderForYear('sau', 2006)?.id).toBe('sau_king_abdullah');
    expect(resolveLeaderForYear('sau', 2015)?.id).toBe('sau_king_salman');
    expect(resolveLeaderForYear('sau', 2020)?.id).toBe('sau_king_salman');
    expect(resolveLeaderForYear('usa', 2026)?.id).toBe('usa_biden'); // post-2025 safe fallback

    // Advance 6 years (2000 -> 2006) -> verify real in-sim leader transitions
    runDays(w, 2200);
    expect(w.activeLeaderIds[sau]).toBe('sau_king_abdullah');
    expect(w.activeLeaderIds[usa]).toBe('usa_bush');
    expect(w.stats.leaderTransitions).toBeGreaterThanOrEqual(4);
    expect(w.events.some((e) => e.kind === 'leader_succession' && e.countryIndex === sau)).toBe(true);

    // Three crises at once are shown one after another, and each takes a decision
    for (let news = w.activeNewspaper; news; news = w.activeNewspaper) {
      resolveNewspaperChoice(w, sau, news.id, news.choices[0].id);
    }
    w.crises.running = [];
    const answered = w.stats.crisesResolved;
    const kinds = [['insurgency', 'YEM'], ['unrest', 'EGY'], ['debt', 'JOR']] as const;
    for (const [kind, id] of kinds) expect(startCrisis(w, kind, w.index[id])).not.toBeNull();
    expect(startCrisis(w, 'debt', w.index['LBN'])).toBeNull();
    for (const crisis of [...w.crises.running]) {
      const news = w.activeNewspaper!;
      expect(news.key).toBe(`crisis:${crisis.id}`);
      expect(resolveNewspaperChoice(w, sau, news.id, news.choices[0].id)).toBe(true);
    }

    const views = crisisViews(w).filter((x) => x.running);
    expect(views).toHaveLength(3);
    expect(views.every((x) => x.answerAr !== undefined)).toBe(true);
    expect(w.stats.crisesResolved).toBe(answered + 3);
  });

  it('maintains 10-year byte-identical determinism and full Save/Load + DiffTracker round-trip for M3-B', () => {
    const runScenario = () => {
      const w = createWorld(20260302);
      const sau = w.index['SAU'];
      const irn = w.index['IRN'];
      w.player = sau;

      enqueueCommand(w, { type: 'stockpileStrategicMunitions', country: sau });
      enqueueCommand(w, { type: 'setDeterrenceDoctrine', country: sau, doctrine: 'THRESHOLD_AMBIGUITY' });
      enqueueCommand(w, { type: 'imposeSanctions', country: sau, target: irn });
      flushCommands(w);

      runDays(w, 1825); // 5 years (crosses the 2000->2005 successions)

      const saved = exportWorldState(w);
      const restored = importWorldState(saved);
      const tracker = createDiffTracker();
      const snap = tracker.snapshot(restored, irn);

      expect(snap.playerDetail?.deterrenceDoctrine).toBe('THRESHOLD_AMBIGUITY');
      expect(snap.playerDetail?.activeLeader).not.toBeNull();
      expect(snap.crises).toEqual(crisisViews(w));
      expect(snap.nemesis).toBeDefined();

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
