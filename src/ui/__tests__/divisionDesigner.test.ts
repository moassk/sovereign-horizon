import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { DESIGNER_U8_AR, DIVISION_DESIGNER_AR } from '../../i18n/ar';
import { computeDivisionStats } from '../../sim-core';
import { ArmyXpToggle, DivisionDesignerPanel } from '../DivisionDesignerModal';
import { computeTemplateDiff, computeTerrainModifiers } from '../panels/DivisionStatsPanel';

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

  it('U8: renders 3 stat groups, terrain chips, one-line size explanation, and computes live diffs', () => {
    const html = renderToStaticMarkup(
      createElement(DivisionDesignerPanel, { countryIndex: 0, isPlayer: true, wide: true }),
    );
    expect(html).toContain(DESIGNER_U8_AR.sizeExplain);
    expect(html).toContain(DESIGNER_U8_AR.groupBasic);
    expect(html).toContain(DESIGNER_U8_AR.groupCombat);
    expect(html).toContain(DESIGNER_U8_AR.groupCost);
    expect(html).toContain(DESIGNER_U8_AR.terrainTitle);

    const base = computeDivisionStats({ id: 'a', nameAr: 'أ', battalions: ['infantry'], supportCompanies: [] }, null, 1);
    const bigger = computeDivisionStats(
      { id: 'a', nameAr: 'أ', battalions: ['infantry', 'armor'], supportCompanies: ['engineer'] },
      null,
      1,
    );
    const diff = computeTemplateDiff(base, bigger);
    expect(diff.hasChanges).toBe(true);
    expect(diff.manpowerCost).toBeGreaterThan(0);
    expect(diff.softAttack).toBeGreaterThan(0);
    expect(diff.trainingDays).toBeGreaterThan(0);

    const terrains = computeTerrainModifiers(['mountaineer'], ['engineer']);
    expect(terrains.find((t) => t.id === 'mountain')?.pct).toBeGreaterThan(0);
    expect(terrains.find((t) => t.id === 'urban')?.pct).toBeGreaterThan(0);
  });
});
