import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { U6_AR } from '../../i18n/ar';
import { formatRange } from '../IntelSection';
import { SubjectStateSection } from '../panels/SubjectStateSection';
import { VictoryPanel } from '../VictoryPanel';
import { useSimStore } from '../store';

const initial = { ...useSimStore.getInitialState() };

afterEach(() => {
  Object.assign(useSimStore.getInitialState(), initial);
});

describe('U6 — intel unknown ?, victory progress & hold bar, subject state panel', () => {
  it('shows "؟" when intel is unknown and formats ranges otherwise', () => {
    expect(formatRange([0, 0, 0], true)).toBe(U6_AR.intelUnknown);
    expect(formatRange([10, 12, 15], false)).toContain('10');
    expect(formatRange([10, 12, 15], false)).toContain('15');
  });

  it('shows development indicator (no race) and hold bar in VictoryPanel', () => {
    Object.assign(useSimStore.getInitialState(), {
      victory: {
        ...initial.victory,
        topAiRival: { countryIndex: 0, path: 'economic', pct: 48 },
      },
      playerDetail: {
        victoryProgress: [
          {
            path: 'economic',
            labelAr: 'القطب الاقتصادي',
            met: false,
            conditions: [
              { labelAr: 'الحصة من الناتج العالمي', value2000: 0.6, now: 0.8, target: 0.9, unit: 'pct', met: false },
            ],
            daysHeld: 120,
            daysRequired: 365,
          },
        ],
      },
    });
    const html = renderToStaticMarkup(createElement(VictoryPanel));
    expect(html).toContain(U6_AR.victory.devIndicator);
    expect(html).toContain('صمدت 120 من 365 يومًا');
  });

  it('renders subject state autonomy bar, terms, and 3 freedom paths', () => {
    Object.assign(useSimStore.getInitialState(), {
      playerCountry: 1,
      subjectStates: [
        {
          subjectIndex: 1,
          overlordIndex: 0,
          startedDay: 100,
          autonomy: 34,
          terms: { incomeSharePct: 10, maxMilSpendPct: 2, textAr: ['10% من الدخل الشهري'] },
          factors: [{ labelAr: 'الاستقرار', perMonth: 0.6 }],
          freedomPaths: [
            { id: 'peaceful', available: false, reasonAr: 'الاستقلالية 34 من 100' },
            { id: 'war', available: false, reasonAr: 'تحتاج استقلالية 50' },
            { id: 'overlordFall', available: false, reasonAr: 'الدولة المهيمنة ما زالت قائمة' },
          ],
        },
      ],
    });
    const html = renderToStaticMarkup(createElement(SubjectStateSection, { countryIndex: 1 }));
    expect(html).toContain(U6_AR.subject.title);
    expect(html).toContain('34%');
    expect(html).toContain('من الدخل الشهري');
    expect(html).toContain(U6_AR.subject.pathLabels.peaceful);
  });
});
