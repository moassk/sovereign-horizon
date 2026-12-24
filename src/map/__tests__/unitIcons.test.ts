import { existsSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BATTALION_TYPES } from '../../sim-core';
import { CountryMiniFlag, DivisionIconSvg, getGroundUnitSpriteSrc, LIVERY_IDS } from '../unitSprites';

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

  it('gives each core nation its own paint, and everyone else the stock sprite', () => {
    expect(LIVERY_IDS.size).toBe(9);
    for (const nation of LIVERY_IDS) {
      for (const kind of BATTALION_TYPES) {
        const src = getGroundUnitSpriteSrc(kind, nation);
        expect(src).toMatch(new RegExp(`/liveries/[a-z_]+_${nation}\\.webp$`));
        expect(existsSync(new URL(`../../../public${src}`, import.meta.url)), src).toBe(true);
      }
    }
    expect(getGroundUnitSpriteSrc('armor', 'SAU')).toBe('/assets/units/liveries/tank_western_SAU.webp');
    expect(getGroundUnitSpriteSrc('armor', 'IRQ')).toBe('/assets/units/liveries/tank_eastern_IRQ.webp');
    expect(getGroundUnitSpriteSrc('armor', 'JOR')).toBe('/assets/units/tank_western.webp');
  });
});
