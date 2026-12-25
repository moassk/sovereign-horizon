import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { U7_AR } from '../../i18n/ar';
import { GovDecisionsAndLoansPanel } from '../panels/GovDecisionsAndLoansPanel';
import { useSimStore } from '../store';

const initial = { ...useSimStore.getInitialState() };

afterEach(() => {
  Object.assign(useSimStore.getInitialState(), initial);
});

describe('U7 — government decisions and sovereign loans panel', () => {
  it('renders government decisions grouped by category and loan quotes with reasons', () => {
    Object.assign(useSimStore.getInitialState(), {
      playerCountry: 0,
      playerDetail: {
        govDecisions: [
          {
            id: 'anti_corruption',
            nameAr: 'حملة مكافحة الفساد',
            category: 'internal',
            cost: 40,
            days: 60,
            cooldownDays: 365,
            effectsAr: '-5 فساد إداري',
            available: false,
            reasonAr: 'القوة السياسية غير كافية',
          },
        ],
        loanQuotes: [
          { amountB: 3.8, interestPct: 6.4, newDebtPct: 89.2, available: false, reasonAr: 'قريبًا' },
        ],
        loanDebtB: 2.5,
      },
    });
    const html = renderToStaticMarkup(createElement(GovDecisionsAndLoansPanel));
    expect(html).toContain(U7_AR.govTitle);
    expect(html).toContain('حملة مكافحة الفساد');
    expect(html).toContain('القوة السياسية غير كافية');
    expect(html).toContain(U7_AR.loansTitle);
    expect(html).toContain(U7_AR.repayLoan);
  });
});
