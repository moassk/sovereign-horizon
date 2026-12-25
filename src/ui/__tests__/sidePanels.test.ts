import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

import { SIDE_PANEL_AR } from '../../i18n/ar';
import { KeyboardManager } from '../keyboard';
import { computeConscriptionDiff, ConscriptionSection } from '../panels/ConscriptionSection';
import { SidePanel } from '../components/SidePanel';
import { registerStoreEscapeChain, useSimStore } from '../store';

afterEach(() => {
  useSimStore.setState({ activeSidePanel: null, influenceMarketOpen: false });
});

describe('U2 — side panels and conscription diffs', () => {
  it('renders SidePanel without a blocking full-screen backdrop so the map stays clickable', () => {
    const html = renderToStaticMarkup(
      createElement(SidePanel, {
        open: true,
        title: SIDE_PANEL_AR.titles.construction,
        onClose: () => {},
        children: createElement('div', null, 'محتوى البناء'),
      }),
    );
    expect(html).toContain(SIDE_PANEL_AR.titles.construction);
    expect(html).toContain('w-[420px]');
    expect(html).not.toContain('inset-0');
  });

  it('closes an open side panel on Escape and enforces one panel at a time', () => {
    const manager = new KeyboardManager();
    const off = registerStoreEscapeChain(manager);
    useSimStore.getState().setActiveSidePanel('construction');
    expect(useSimStore.getState().activeSidePanel).toBe('construction');
    useSimStore.getState().setActiveSidePanel('trade');
    expect(useSimStore.getState().activeSidePanel).toBe('trade');
    expect(manager.handleKeyDown({ key: 'Escape' })).toBe(true);
    expect(useSimStore.getState().activeSidePanel).toBeNull();
    off();
  });

  it('computes exact conscription diffs and explains "في الخدمة"', () => {
    const diff = computeConscriptionDiff('volunteer', 'totalMobilization', 20);
    expect(diff.manpowerDelta).toBeGreaterThan(0);
    expect(diff.factoryDeltaPct).toBe(-18);
    expect(diff.incomeDeltaPct).toBe(-8);
    expect(diff.stabilityDelta).toBe(-5);

    const html = renderToStaticMarkup(
      createElement(ConscriptionSection, {
        conscriptionLaw: 'volunteer',
        manpowerPool: 250_000,
        manpowerUsed: 50_000,
        manpowerMax: 300_000,
        popM: 20,
        pp: 100,
        isPlayer: true,
        onSelectLaw: () => {},
      }),
    );
    expect(html).toContain('في الخدمة');
    expect(html).toContain(SIDE_PANEL_AR.conscription.inServiceExplain);
    expect(html).toContain('-18%');
  });
});
