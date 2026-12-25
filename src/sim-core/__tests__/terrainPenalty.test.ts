import { describe, expect, it } from 'vitest';
import { getTile } from '../../data/tiles';
import { createWorld, startWar, stepDay } from '../index';
import { terrainPenalty } from '../terrainPenalty';

describe('4D.1 — terrain effects', () => {
  it('always allows the attack: 30% for infantry and 50% for heavy equipment with no capability', () => {
    for (const obstacle of ['mountain', 'river'] as const) {
      expect(terrainPenalty(obstacle, 0, []).penaltyPct).toBe(30);
      expect(terrainPenalty(obstacle, 1, []).penaltyPct).toBe(50);
    }
    expect(terrainPenalty('desert', 0, []).penaltyPct).toBe(20);
    expect(terrainPenalty('desert', 1, []).penaltyPct).toBe(30);
  });

  it('lowers the penalty by each capability down to the floor', () => {
    expect(terrainPenalty('mountain', 0, ['mountaineers']).penaltyPct).toBe(15);
    expect(terrainPenalty('mountain', 0, ['engineer']).penaltyPct).toBe(20);
    expect(terrainPenalty('mountain', 0, ['airSuperiority']).penaltyPct).toBe(20);
    expect(terrainPenalty('mountain', 0, ['mountaineers', 'engineer', 'airSuperiority']).penaltyPct).toBe(0);
    expect(terrainPenalty('mountain', 1, ['mountaineers', 'engineer', 'airSuperiority']).penaltyPct).toBe(15);
    expect(terrainPenalty('river', 0, ['marines']).penaltyPct).toBe(15);
    expect(terrainPenalty('river', 0, ['airSuperiority']).penaltyPct).toBe(30);
    expect(terrainPenalty('desert', 0, ['engineer']).penaltyPct).toBe(10);
    expect(terrainPenalty('desert', 0, ['engineer', 'desertKit']).penaltyPct).toBe(0);
    expect(terrainPenalty('desert', 1, ['engineer', 'desertKit']).penaltyPct).toBe(10);
  });

  it('averages a mixed division and counts nothing twice', () => {
    expect(terrainPenalty('mountain', 0.5, []).penaltyPct).toBe(40);
    expect(terrainPenalty('river', 0, ['marines', 'paratroopers']).penaltyPct).toBe(15);
    expect(terrainPenalty('river', 0, ['engineer', 'engineer']).penaltyPct).toBe(20);
  });

  it('says what would lower it, in Arabic', () => {
    expect(terrainPenalty('mountain', 0, ['engineer']).wouldLower.map((x) => [x.capability, x.points])).toEqual([
      ['mountaineers', 15],
      ['mountainKit', 20],
      ['militaryRoad', 20],
      ['airSuperiority', 10],
    ]);
    expect(terrainPenalty('river', 0, []).wouldLower[0].labelAr).toBe('مشاة بحرية');
  });
});

describe('4D.1 — the AI attacks across mountains', () => {
  it('still opens battles on mountain tiles', () => {
    const mountains = new Set<string>();
    for (const [a, d] of [['IRQ', 'IRN'], ['SAU', 'YEM'], ['TUR', 'IRQ'], ['RUS', 'GEO']]) {
      const w = createWorld(20261224);
      w.player = -1;
      startWar(w, w.ids.indexOf(a), w.ids.indexOf(d), [], 0.8);
      for (let day = 0; day < 365; day++) {
        stepDay(w);
        for (const b of w.activeBattles) {
          const tile = getTile(b.tileId ?? b.zoneId);
          if (tile?.terrain === 'mountain') mountains.add(`${a}>${tile.id}`);
        }
      }
    }
    expect(mountains.size).toBeGreaterThan(0);
  });
});
