import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SeaTransportDestinations } from '../SelectionPanel';

describe('E5 — Sea transport UI', () => {
  it('renders available port and landing destinations along with refusal reasons', () => {
    const html = renderToStaticMarkup(
      createElement(SeaTransportDestinations, {
        seaTransport: {
          ships: { total: 10, busy: 2, free: 8, perDivision: 2 },
          voyages: [],
          destinations: [
            { zoneId: 'KWT_capital', fromZoneId: 'SAU_east', kind: 'port', days: 4, ok: true },
            {
              zoneId: 'YEM_aden',
              fromZoneId: 'SAU_jeddah',
              kind: 'landing',
              days: 6,
              ok: false,
              reasonAr: 'لا تكفي سفن النقل',
            },
          ],
        },
        onTransport: () => {},
      }),
    );
    expect(html).toContain('الوجهات البحرية');
    expect(html).toContain('8/10');
    expect(html).toContain('ميناء');
    expect(html).toContain('إنزال');
    expect(html).toContain('لا تكفي سفن النقل');
  });
});
