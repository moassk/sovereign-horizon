import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { BUILDING_DEFS, BUILDING_TYPES, COMPANY_SECTOR_DEFS, COMPANY_SECTORS } from '../../sim-core';
import { ConstructionPanel } from '../ConstructionModal';

const render = (section: 'construction' | 'companies') =>
  renderToStaticMarkup(
    createElement(ConstructionPanel, { countryIndex: 0, isPlayer: true, section, wide: true }),
  );

describe('construction panel shared by the side tab and the wide window', () => {
  it('offers every building type', () => {
    const html = render('construction');
    for (const type of BUILDING_TYPES) expect(html).toContain(BUILDING_DEFS[type].nameAr);
  });

  it('offers every company upgrade', () => {
    const html = render('companies');
    for (const sector of COMPANY_SECTORS) expect(html).toContain(COMPANY_SECTOR_DEFS[sector].nameAr);
  });

  it('still sends all three construction commands', () => {
    const source = ['../ConstructionModal.tsx', '../BuildSection.tsx']
      .map((f) => readFileSync(new URL(f, import.meta.url), 'utf8'))
      .join();
    for (const command of ['queueBuilding', 'cancelBuilding', 'upgradeCompany']) {
      expect(source).toContain(`type: '${command}'`);
    }
  });
});
