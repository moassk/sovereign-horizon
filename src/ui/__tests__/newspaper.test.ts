import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { NEWS_AR } from '../../i18n/ar';
import type { NewspaperEvent } from '../../sim-core';
import { NewspaperSheet, newsNeedsDecision, termNotes } from '../NewspaperModal';
import { useSimStore } from '../store';

const choice = (id: string, effects: string) => ({ id, labelAr: id, descAr: '', effectsSummaryAr: effects });
const news = (id: number, effects: string[]): NewspaperEvent => ({
  id,
  key: `k${id}`,
  day: 10,
  category: 'economy',
  headlineAr: 'عنوان',
  subheadlineAr: 'فرعي',
  bodyAr: 'متن',
  countryIndex: 0,
  targetIndex: -1,
  choices: effects.map((e, i) => choice(`c${i}`, e)),
});

describe('newspaper', () => {
  it('treats only news with a real choice as a decision', () => {
    expect(newsNeedsDecision(news(1, ['x']))).toBe(false);
    expect(newsNeedsDecision(news(2, ['x', 'y']))).toBe(true);
  });

  it('explains debt and stimulus when a choice mentions them', () => {
    expect(termNotes(news(1, ['+2.4% دين عام', '+1.6 تحفيز نمو']))).toEqual([NEWS_AR.debtNote, NEWS_AR.stimulusNote]);
    expect(termNotes(news(2, ['+3 استقرار']))).toEqual([]);
  });

  it('prints the headline in the editorial font', () => {
    const html = renderToStaticMarkup(createElement(NewspaperSheet, { news: news(1, ['x']), children: null }));
    expect(html).toMatch(/font-editorial[^"]*"[^>]*>عنوان/);
  });

  it('queues ordinary news once each, oldest first', () => {
    const { fileNews, dropNews } = useSimStore.getState();
    fileNews(news(1, ['x']));
    fileNews(news(2, ['x']));
    fileNews(news(1, ['x']));
    expect(useSimStore.getState().newsInbox.map((n) => n.id)).toEqual([1, 2]);
    dropNews(1);
    expect(useSimStore.getState().newsInbox.map((n) => n.id)).toEqual([2]);
  });
});
