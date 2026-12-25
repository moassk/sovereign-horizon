import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data/countries';
import {
  AI_JUSTIFY_MIN_WORLD_TENSION,
  AI_WAR_MIN_WORLD_TENSION,
  canAiDeclareWar,
  createWorld,
  executeAiWarStep,
  exportWorldState,
  hashWorld,
  importWorldState,
  runDays,
  setWorldTension,
  startCasusBelliJustification,
} from '../index';

describe('P2.9 — Fewer early wars (AI requires world tension AND valid Casus Belli)', () => {
  it('blocks AI war declaration unless BOTH world tension >= threshold AND a ready Casus Belli exist', () => {
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const w = createWorld(20262901);
    w.player = -1;
    w.politicalPower[usa] = 200;
    // A prize worth the war, so that only tension and the casus belli decide here (E11 weighs the rest).
    w.gdpBillions[irq] = 4000;

    // 1. Low tension, no CB -> blocked
    setWorldTension(w, 6);
    expect(canAiDeclareWar(w, usa, irq)).toBe(false);
    expect(executeAiWarStep(w, usa, irq)).toBe('blocked');
    expect(w.wars.length).toBe(0);

    // 2. High tension, still no CB -> starts justifying instead of declaring war
    setWorldTension(w, AI_WAR_MIN_WORLD_TENSION + 5);
    expect(canAiDeclareWar(w, usa, irq)).toBe(false);
    expect(executeAiWarStep(w, usa, irq)).toBe('justifying');
    expect(w.wars.length).toBe(0);
    expect(w.casusBellis.some((cb) => cb.attackerIndex === usa && cb.targetIndex === irq && cb.status === 'justifying')).toBe(
      true,
    );

    // 3. Complete the CB, then drop tension below threshold -> still blocked!
    const cb = w.casusBellis.find((c) => c.attackerIndex === usa && c.targetIndex === irq)!;
    cb.status = 'ready';
    cb.readyDay = w.day;
    cb.expiresDay = w.day + 365;
    setWorldTension(w, AI_WAR_MIN_WORLD_TENSION - 5);
    expect(canAiDeclareWar(w, usa, irq)).toBe(false);
    expect(executeAiWarStep(w, usa, irq)).not.toBe('declared');
    expect(w.wars.length).toBe(0);

    // 4. Raise tension to threshold with ready CB -> allowed and declares justified (non-surprise) war!
    setWorldTension(w, AI_WAR_MIN_WORLD_TENSION);
    expect(canAiDeclareWar(w, usa, irq)).toBe(true);
    expect(executeAiWarStep(w, usa, irq)).toBe('declared');
    expect(w.wars.length).toBeGreaterThanOrEqual(1);
    expect(w.wars[0].isSurpriseWar).toBe(false);
    expect(w.wars[0].casusBelliType).not.toBe('surprise');
  });

  it('keeps Year-1 wars far below the original baseline across seeds and never starts Tier-1 surprise wars', () => {
    let totalY1Wars = 0;
    const seeds = [20000000, 20000001, 20000002, 20000003];
    for (const seed of seeds) {
      const w = createWorld(seed);
      w.player = -1;
      runDays(w, 365);
      totalY1Wars += w.stats.warsStarted;
      expect(w.stats.surpriseWarsDeclared).toBe(0);
    }
    const avgY1 = totalY1Wars / seeds.length;
    // Pre-P2.9 baseline was 5.75 wars/run in Year 1
    expect(avgY1).toBeLessThan(2.0);
  });

  it('respects justify tension threshold and preserves save/load determinism', () => {
    const usa = COUNTRY_INDEX_BY_ID['USA'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    const wA = createWorld(20262999);
    const wB = createWorld(20262999);
    wA.player = -1;
    wB.player = -1;
    wA.politicalPower[usa] = 200;
    wB.politicalPower[usa] = 200;
    setWorldTension(wA, AI_JUSTIFY_MIN_WORLD_TENSION);
    setWorldTension(wB, AI_JUSTIFY_MIN_WORLD_TENSION);
    startCasusBelliJustification(wA, usa, irq, 'regimeChange');
    startCasusBelliJustification(wB, usa, irq, 'regimeChange');

    runDays(wA, 365);
    runDays(wB, 60);
    const restored = importWorldState(exportWorldState(wB));
    runDays(restored, 305);

    expect(hashWorld(restored)).toBe(hashWorld(wA));
  });
});
