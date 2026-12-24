import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { DIVISION_DESIGNER_AR } from '../../i18n/ar';
import { ArmyXpToggle, DivisionDesignerPanel } from '../DivisionDesignerModal';

describe('division designer window', () => {
  it('keeps the designer and recruitment controls in the wide layout', () => {
    const html = renderToStaticMarkup(
      createElement(DivisionDesignerPanel, { countryIndex: 0, isPlayer: true, wide: true }),
    );
    for (const text of ['مصمم الفرق القتالية', 'طابور التدريب', 'تدريب ونشر', 'حفظ القالب', 'سقف القوات الخاصة']) {
      expect(html).toContain(text);
    }
    // P1.9: an empty draft cannot be trained.
    expect(html).toContain(DIVISION_DESIGNER_AR.needOneBattalion);
  });

  it('shows the Army XP switch turned off', () => {
    const html = renderToStaticMarkup(createElement(ArmyXpToggle));
    expect(html).toContain(DIVISION_DESIGNER_AR.armyXpToggle);
    expect(html).not.toContain('checked=""');
  });
});
