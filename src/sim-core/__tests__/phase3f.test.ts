import { describe, expect, it } from 'vitest';
import { COUNTRY_INDEX_BY_ID } from '../../data';
import { getCountryProfile } from '../../data/profiles';
import { createWorld, startWar } from '../index';
import { openPeaceConference, passPeaceConference, dailyPeaceConferenceTick } from '../peaceConference';
import { resolveNewspaperChoice, triggerCrisisChapterNewspaper } from '../pulse';
import { exportWorldState, importWorldState } from '../serialize';
import { getSuccessionTraitDeltas, resolveLeaderForYear } from '../succession';
import { leaderBonuses } from '../util';

describe('3F — peace conference, succession, news queue', () => {
  it('never closes a conference the player is in without their signature', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    const irq = COUNTRY_INDEX_BY_ID['IRQ'];
    w.player = sau;
    startWar(w, sau, irq, [], 0.8);
    w.zoneControl['IRQ_basra'] = sau;
    const conf = openPeaceConference(w, irq, w.wars[0], sau)!;
    expect(passPeaceConference(w, conf.id, sau)).toBe(true);
    for (let day = 0; day < 400; day++) {
      w.day++;
      dailyPeaceConferenceTick(w);
    }
    expect(conf.status).toBe('open');
    expect(w.puppets.some((p) => p.puppetIndex === irq)).toBe(false);
  });

  it('replaces the old leader traits on succession instead of stacking them', () => {
    const w = createWorld(20261224);
    const sau = COUNTRY_INDEX_BY_ID['SAU'];
    w.day = 365 * 7;
    w.activeLeaderIds[sau] = resolveLeaderForYear('SAU', 2007)!.id;
    const others = getCountryProfile('SAU').politicalLeaders.slice(1);
    const expected =
      others.reduce((sum, l) => sum + (l.bonuses.diplomacyBonus ?? 0), 0) +
      getSuccessionTraitDeltas(w, sau).diplomacyBonus;
    expect(leaderBonuses(w, sau).diplomacyBonus).toBeCloseTo(expected, 6);
    const oldHead = getCountryProfile('SAU').politicalLeaders[0].bonuses;
    const oldStability = others.reduce((sum, l) => sum + (l.bonuses.stabilityMonthly ?? 0), 0);
    expect(oldHead).toBeDefined();
    expect(leaderBonuses(w, sau).stabilityMonthly).toBeCloseTo(
      oldStability + getSuccessionTraitDeltas(w, sau).stabilityMonthly,
      6,
    );
  });

  it('queues several news of one day and shows each, through save and load', () => {
    const w = createWorld(20261224);
    w.player = COUNTRY_INDEX_BY_ID['SAU'];
    const news = (key: string) => ({
      key,
      headlineAr: key,
      subheadlineAr: key,
      bodyAr: key,
      countryIndex: w.player,
      choices: [{ id: 'ok', labelAr: 'ok', descAr: 'ok', effectsSummaryAr: 'ok' }],
    });
    for (const key of ['a', 'b', 'c']) expect(triggerCrisisChapterNewspaper(w, news(key))).toBe(true);
    const restored = importWorldState(JSON.parse(JSON.stringify(exportWorldState(w))));
    const seen: string[] = [];
    while (restored.activeNewspaper) {
      seen.push(restored.activeNewspaper.key);
      resolveNewspaperChoice(restored, restored.player, restored.activeNewspaper.id, 'ok');
    }
    expect(seen).toEqual(['a', 'b', 'c']);
  });
});
