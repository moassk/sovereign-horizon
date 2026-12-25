import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { TreasuryExtras } from '../panels/TreasuryExtras';

describe('E8 — Force upkeep & money trouble UI', () => {
  it('renders force upkeep breakdown and money trouble warning when active', () => {
    const html = renderToStaticMarkup(
      createElement(TreasuryExtras, {
        forceUpkeep: {
          divisionsB: 0.42,
          shipsB: 0.15,
          aircraftB: 0.08,
          totalB: 0.65,
          budgetB: 0.5,
          extraB: 0.15,
        },
        moneyTrouble: {
          level: 2,
          overdraftB: 8.5,
          titleAr: 'ارتفاع كلفة الاقتراض',
          effectAr: 'فائدة الديون ترتفع +1.5%',
          helpAr: 'خفّض الإنفاق أو ارفع الضرائب أو اقترض.',
        },
      }),
    );
    expect(html).toContain('صيانة القوات/شهر');
    expect(html).toContain('فوق الميزانية العسكرية');
    expect(html).toContain('ارتفاع كلفة الاقتراض');
    expect(html).toContain('فائدة الديون ترتفع');
  });
});
