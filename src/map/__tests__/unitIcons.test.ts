import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BATTALION_TYPES } from '../../sim-core';
import { CountryMiniFlag, DivisionIconSvg, getGroundUnitSpriteSrc } from '../unitSprites';

describe('unit icons', () => {
  it('tells the six land types apart by shape, not colour', () => {
    const shapes = BATTALION_TYPES.map((kind) =>
      renderToStaticMarkup(createElement(DivisionIconSvg, { kind })).replace(/fill-opacity="[^"]*"/g, ''),
    );
    expect(new Set(shapes).size).toBe(6);
  });

  it('does not draw special forces as infantry', () => {
    for (const kind of ['mountaineer', 'marine', 'paratrooper'] as const) {
      expect(getGroundUnitSpriteSrc(kind)).toBe('/assets/units/special_forces.webp');
    }
    expect(getGroundUnitSpriteSrc('infantry')).toBe('/assets/units/infantry.webp');
  });

  it('shows a short Arabic name, not the code, for a nation without a flag', () => {
    const html = renderToStaticMarkup(createElement(CountryMiniFlag, { countryId: 'BRA' }));
    expect(html).toContain('>برا<');
    expect(html).not.toContain('BRA');
    expect(renderToStaticMarkup(createElement(CountryMiniFlag, { countryId: 'SAU' }))).toContain('<svg');
  });
});
