import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../../data/countries';
import { getCountryProfile } from '../../data/profiles';
import { NATION_TREES } from '../../data/trees';
import { createWorld, enqueueCommand, flushCommands, resolveNewspaperChoice, runDays } from '../index';
import { fireTreeEventNow } from '../systems/treeEvents';
import { treeEffectParts } from '../systems/treeText';
import type { WorldState } from '../types';

const EVENTS = Object.values(NATION_TREES).flatMap((t) => t.events.map((e) => ({ nation: t.nation, e })));

function newsOf(nation: string, id: string) {
  const w = createWorld(1);
  w.player = w.index[nation];
  expect(fireTreeEventNow(w, id)).toBe(true);
  const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key === `tree:${id}`);
  return { w, news };
}

describe('news of the decision trees', () => {
  it('tells every event in two or three sentences, without its effects', () => {
    expect(EVENTS.length).toBeGreaterThanOrEqual(169);
    for (const { e } of EVENTS) {
      const sentences = (e.news ?? '').split(/[.؟!](?:\s|$)/).filter((s) => s.trim());
      expect(sentences.length, e.id).toBeGreaterThanOrEqual(2);
      expect(sentences.length, e.id).toBeLessThanOrEqual(3);
      expect(e.news, e.id).not.toMatch(/(استقرار|توتر|نمو|تضخم|ردع|الدين|علاقات)\s*[+-]\d/);
      expect(e.news.includes(e.text), e.id).toBe(false);
    }
    expect(new Set(EVENTS.map(({ e }) => e.news)).size).toBe(EVENTS.length);
  });

  it('keeps the effect apart from the text: the Riyadh bombings and the invasion of Iraq', () => {
    const riyadh = newsOf('SAU', 'sau_ev_riyadh').news!;
    expect(riyadh.bodyAr).toContain('الرياض');
    expect(riyadh.bodyAr).not.toContain('استقرار');
    expect(riyadh.subheadlineAr).toBe('السعودية · 12 مايو 2003');
    expect(riyadh.choices[0].effectsSummaryAr).toBe('-6 استقرار · -4 استقرار بعد 180 يومًا');
    const iraq = newsOf('SAU', 'sau_ev_iraq').news!;
    expect(iraq.choices[0].effectsSummaryAr).toBe('+15% سعر النفط · +8 توتر عالمي');
  });

  it('shows each answer with its own effects', () => {
    const { w, news } = newsOf('SAU', 'sau_ev_qatar');
    expect(news!.needsDecision).toBe(true);
    expect(news!.choices.map((c) => c.effectsSummaryAr)).toEqual([
      '-50 علاقات مع قطر · +8 علاقات مع الإمارات · +8 علاقات مع مصر · -10 علاقات مع تركيا',
      '+10 علاقات مع قطر · -5 علاقات مع الإمارات · +5 علاقات مع الكويت',
    ]);
    expect(resolveNewspaperChoice(w, w.player, news!.id, news!.choices[1].id)).toBe(true);
  });

  it('puts every effect of every event into words', () => {
    const w = createWorld(1);
    for (const { e } of EVENTS) {
      for (const effects of [e.effects ?? {}, ...(e.options ?? []).map((o) => o.effects)]) {
        for (const key of Object.keys(effects)) {
          expect(treeEffectParts(w, { [key]: effects[key] }).length, `${e.id}: ${key}`).toBeGreaterThan(0);
        }
        expect(treeEffectParts(w, effects).join(' '), e.id).not.toMatch(/undefined|NaN|[a-z]/i);
      }
    }
  });

  it('moves relations with Europe when an effect says so', () => {
    const w = createWorld(1);
    w.player = -1;
    const [irn, fra] = [w.index['IRN'], w.index['FRA']];
    const before = w.relations[irn * w.n + fra];
    fireTreeEventNow(w, 'irn_ev_natanz');
    expect(w.relations[irn * w.n + fra]).toBeCloseTo(before - 5);
  });
});

describe('the first question of a Palestinian campaign', () => {
  const start = (): WorldState => {
    const w = createWorld(4);
    w.player = w.index['PSE'];
    w.earlyDilemmaDay = 100;
    w.day = 100;
    runDays(w, 1);
    return w;
  };

  it('is about the land, not about an American arms deal', () => {
    const w = start();
    const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key === 'early_dilemma')!;
    expect(news.choices.every((c) => c.id.startsWith('dilemma_pse_'))).toBe(true);
    expect(`${news.headlineAr} ${news.bodyAr}`).toContain('الضفة');
    expect(`${news.headlineAr} ${news.bodyAr}`).not.toMatch(/سلاح|ترسان|صفقة/);
    expect(news.needsDecision).toBe(true);
  });

  it('does what each answer says', () => {
    const answer = (id: string) => {
      const w = start();
      const news = [w.activeNewspaper, ...w.newspaperQueue].find((n) => n?.key === 'early_dilemma')!;
      w.activeNewspaper = news;
      const g = { ...w.palestine.gauges };
      const [stability, debt, corruption] = [w.stability[w.player], w.debtToGdp[w.player], w.corruption[w.player]];
      const usa = w.relations[w.player * w.n + w.index['USA']];
      expect(resolveNewspaperChoice(w, w.player, news.id, id)).toBe(true);
      const p = w.player;
      return {
        recognition: w.palestine.gauges.recognition - g.recognition,
        institutions: w.palestine.gauges.institutions - g.institutions,
        resilience: w.palestine.gauges.resilience - g.resilience,
        stability: w.stability[p] - stability,
        debt: w.debtToGdp[p] - debt,
        corruption: w.corruption[p] - corruption,
        usa: w.relations[p * w.n + w.index['USA']] - usa,
      };
    };
    const diplomacy = answer('dilemma_pse_diplomacy');
    expect(diplomacy.recognition).toBeCloseTo(2);
    expect(diplomacy.usa).toBeCloseTo(6);
    expect(diplomacy.stability).toBeCloseTo(-2);
    const institutions = answer('dilemma_pse_institutions');
    expect(institutions.institutions).toBeCloseTo(3);
    expect(institutions.corruption).toBeCloseTo(-4);
    const people = answer('dilemma_pse_people');
    expect(people.resilience).toBeCloseTo(3);
    expect(people.stability).toBeCloseTo(3);
    expect(people.debt).toBeCloseTo(1.5);
  });
});

describe('developer mode: tree decisions without their dates', () => {
  const send = (w: WorldState, cmd: object) => {
    w.lastCommandError = null;
    enqueueCommand(w, { country: w.player, ...cmd } as never);
    flushCommands(w);
    return w.lastCommandError as { messageAr: string } | null;
  };

  it('opens a dated decision in 2000, for the player only, and only while it is on', () => {
    const w = createWorld(2);
    w.player = w.index['SAU'];
    const vision = NATION_TREES.SAU.decisions.find((d) => d.id === 'sau_vision')!;
    w.completedFocuses[w.player].push(...(vision.requires ?? []), ...(vision.requiresAny ?? []));
    const begin = () => send(w, { type: 'startFocus', focusId: 'sau_vision' });
    expect(begin()).not.toBeNull();
    expect(send(w, { type: 'devIgnoreTreeDates', on: true })).not.toBeNull();
    send(w, { type: 'setDevMode', on: true });
    expect(send(w, { type: 'devIgnoreTreeDates', on: 'yes' })).not.toBeNull();
    expect(send(w, { type: 'devIgnoreTreeDates', on: true })).toBeNull();
    expect(w.devUsed).toBe(true);
    expect(begin()).toBeNull();
    expect(w.activeFocus[w.player]?.focusId).toBe('sau_vision');

    w.activeFocus[w.player] = null;
    send(w, { type: 'devIgnoreTreeDates', on: false });
    expect(begin()).not.toBeNull();
    send(w, { type: 'devIgnoreTreeDates', on: true });
    send(w, { type: 'setDevMode', on: false });
    expect(w.devIgnoreTreeDates).toBe(false);
    expect(begin()).not.toBeNull();
  });
});

describe('the text about Turkey', () => {
  it('gives the inflation the game starts with', () => {
    const start = COUNTRIES.find((c) => c.countryId === 'TUR')!.inflation;
    const text = JSON.stringify(getCountryProfile('TUR'));
    const rates = [...text.matchAll(/ضخم[^(]{0,30}\((\d+)%\)/g)].map((m) => Number(m[1]));
    expect(rates.length).toBeGreaterThanOrEqual(2);
    for (const rate of rates) expect(rate).toBe(start);
  });
});
