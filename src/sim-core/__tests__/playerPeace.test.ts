import { describe, expect, it } from 'vitest';
import { endWar, proposePeace, startWar } from '../actions';
import { tier1Decide } from '../ai/tier1';
import { tier2Decide } from '../ai/tier2';
import { tier3Decide } from '../ai/tier3';
import { createWorld, exportWorldState, hashWorld, importWorldState, newsNeedsDecision, resolveNewspaperChoice } from '../index';
import { REFUSED_PEACE_DAYS } from '../peaceOffers';
import type { WorldState } from '../types';

function atWar() {
  const w = createWorld(6);
  w.player = w.index['SAU'];
  const irq = w.index['IRQ'];
  const war = startWar(w, w.player, irq, [], 0.8, true)!;
  w.activeNewspaper = null;
  w.newspaperQueue = [];
  // Exhausted: between AI nations this offer would be taken nearly always.
  w.warWeariness[irq] = w.warWeariness[w.player] = 100;
  w.day += 60;
  return { w, irq, war };
}
const answer = (w: WorldState, which: 'accept' | 'refuse', warId: number) =>
  resolveNewspaperChoice(w, w.player, w.activeNewspaper!.id, `peaceoffer:${which}:${warId}`);

describe('an AI enemy cannot end the war of the player', () => {
  it('asks, and the war goes on until the answer', () => {
    const { w, irq, war } = atWar();
    expect(proposePeace(w, irq, w.player)).toBe(false);
    expect(w.wars).toContain(war);
    const news = w.activeNewspaper!;
    expect(news.headlineAr).toContain('العراق');
    expect(news.needsDecision).toBe(true);
    expect(newsNeedsDecision(w, news)).toBe(true);
    // One question at a time.
    w.day += 40;
    proposePeace(w, irq, w.player);
    expect(w.newspaperQueue.filter((n) => n.key.startsWith('peaceoffer'))).toHaveLength(0);
  });

  it('ends the war on a yes', () => {
    const { w, irq, war } = atWar();
    proposePeace(w, irq, w.player);
    expect(answer(w, 'accept', war.id)).toBe(true);
    expect(w.wars).toHaveLength(0);
    expect(w.peaceOffers).toHaveLength(0);
  });

  it('goes on after a no, without a price, and is not asked again for a while', () => {
    const { w, irq, war } = atWar();
    const [stability, tension] = [w.stability[w.player], w.worldTension];
    proposePeace(w, irq, w.player);
    expect(answer(w, 'refuse', war.id)).toBe(true);
    expect(w.wars).toContain(war);
    expect([w.stability[w.player], w.worldTension]).toEqual([stability, tension]);
    w.day += REFUSED_PEACE_DAYS - 1;
    proposePeace(w, irq, w.player);
    expect(w.peaceOffers).toHaveLength(0);
    w.day += 2;
    proposePeace(w, irq, w.player);
    expect(w.peaceOffers).toHaveLength(1);
    expect(w.activeNewspaper?.key).toContain('peaceoffer');
  });

  it('takes the question away when the war ends another way, and survives a save', () => {
    const { w, irq, war } = atWar();
    proposePeace(w, irq, w.player);
    const back = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    expect(hashWorld(back)).toBe(hashWorld(w));
    expect(answer(back, 'accept', war.id)).toBe(true);
    expect(back.wars).toHaveLength(0);
    endWar(w, war, 'attacker');
    expect([w.activeNewspaper, ...w.newspaperQueue].some((n) => n?.key.startsWith('peaceoffer'))).toBe(false);
  });

  it('holds for every tier of the AI: its monthly turns only ask', () => {
    for (const [id, decide] of [['IRN', tier1Decide], ['IRQ', tier2Decide], ['YEM', tier2Decide], ['LBN', tier3Decide]] as const) {
      const w = createWorld(6);
      w.player = w.index['SAU'];
      const foe = w.index[id];
      const war = startWar(w, w.player, foe, [], 0.8, true)!;
      let asked = 0;
      for (let m = 0; m < 24; m++) {
        w.day += 31;
        w.warWeariness[foe] = 100;
        decide(w, foe);
        expect(w.wars, id).toContain(war);
        if (w.peaceOffers.length === 0) continue;
        asked++;
        w.activeNewspaper = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key.startsWith('peaceoffer'))!;
        answer(w, 'refuse', war.id);
      }
      expect(asked, id).toBeGreaterThan(1);
    }
  });

  it('still lets AI nations make peace among themselves', () => {
    const w = createWorld(6);
    w.player = w.index['SAU'];
    const [a, b] = [w.index['IRN'], w.index['IRQ']];
    startWar(w, a, b, [], 0.8, true);
    w.warWeariness[b] = 100;
    for (let i = 0; i < 6 && w.wars.length > 0; i++) {
      w.day += 31;
      proposePeace(w, a, b);
    }
    expect(w.wars).toHaveLength(0);
  });
});
