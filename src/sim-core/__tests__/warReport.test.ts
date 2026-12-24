import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { createDiffTracker, createWorld, getStrategicZoneById, getZoneOwner, moveDivision, startWar, stepDay } from '../index';
import { hasReachedZoneCapitulation } from '../peaceConference';

describe('4D.3 — war summary and battle window', () => {
  it('reports the real losses: exact for the player, ranges around the truth for the enemy', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;
    startWar(w, sau, irq, [], 0.8);
    let battleSeen = false;
    for (let day = 0; day < 120 && !(battleSeen && w.wars[0]?.casualties?.[sau]?.men); day++) {
      for (const d of w.divisions[sau]) {
        if (d.targetZoneId) continue;
        const next = getStrategicZoneById(d.zoneId)?.landNeighbors.find((z) => getZoneOwner(w, z) === irq);
        if (next) moveDivision(w, sau, d.id, next);
      }
      stepDay(w);
      battleSeen ||= w.activeBattles.length > 0;
    }
    const war = w.wars.find((x) => x.attacker === sau && x.defender === irq)!;
    const detail = createDiffTracker().snapshot(w).playerDetail!;
    const report = detail.warReports!.find((r) => r.warId === war.id)!;
    const [own, enemy] = report.sides;
    const truth = war.casualties![sau].men;
    expect(truth).toBeGreaterThan(0);
    expect(own.men).toEqual([truth, truth, truth]);
    expect(own.divisions[1]).toBe(w.divisions[sau].length);
    const enemyTruth = war.casualties![irq].men;
    expect(enemy.men[0]).toBeLessThanOrEqual(enemyTruth);
    expect(enemy.men[2]).toBeGreaterThanOrEqual(enemyTruth);
    expect(enemy.men[2]).toBeGreaterThan(enemy.men[0]);
    expect(own.capitulationPct >= 100).toBe(hasReachedZoneCapitulation(w, sau));
    expect(detail.battleReports).toHaveLength(w.activeBattles.length);
  });
});
