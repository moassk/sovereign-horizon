import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RESEARCH_UI_AR } from '../../i18n/ar';
import { ResearchPanelContent } from '../panels/ResearchPanel';

describe('U10 — Research Panel (E9)', () => {
  it('renders slots, points, sources, scholarships, categories, and research items with notes', () => {
    const html = renderToStaticMarkup(
      createElement(ResearchPanelContent, {
        research: {
          slots: 2,
          slotsUsed: 1,
          pointsPerMonth: 7.2,
          sources: [
            { labelAr: 'حصة ثابتة من الناتج', points: 5.2 },
            { labelAr: 'الجامعات', points: 2.0 },
          ],
          nextSlotAr: 'الخانة التالية: أكمل 4 أبحاث',
          scholarships: {
            level: 1,
            maxLevel: 2,
            yearlyCostB: 0.09,
            abroad: 1,
            textAr: 'لكل مستوى تدفع 0.05% من الناتج',
          },
          items: [
            {
              id: 'at_wire',
              nameAr: 'صواريخ موجهة بالسلك',
              category: 'artillery',
              lineAr: 'مضاد دروع',
              year: 2000,
              daysNow: 365,
              daysLeft: 120,
              timing: 'onTime',
              effectAr: 'ضد الدبابات +10%',
              noteAr: 'يزيد الاختراق للمشاة',
              state: 'active',
            },
            {
              id: 'at_fire_forget',
              nameAr: 'صواريخ أطلق وانسَ',
              category: 'artillery',
              lineAr: 'مضاد دروع',
              year: 2005,
              daysNow: 900,
              timing: 'early',
              effectAr: 'ضد الدبابات +15%',
              state: 'locked',
              reasonAr: 'يحتاج: صواريخ موجهة بالسلك',
            },
          ],
        },
        onStart: () => {},
        onCancel: () => {},
        onSetScholarships: () => {},
      }),
    );
    expect(html).toContain('7.2');
    expect(html).toContain('الخانة التالية: أكمل 4 أبحاث');
    expect(html).toContain(RESEARCH_UI_AR.scholarshipsTitle);
    expect(html).toContain('صواريخ موجهة بالسلك');
    expect(html).toContain('يزيد الاختراق للمشاة');
    expect(html).toContain('يحتاج: صواريخ موجهة بالسلك');
    for (const label of Object.values(RESEARCH_UI_AR.categories)) {
      expect(html).toContain(label);
    }
  });
});
