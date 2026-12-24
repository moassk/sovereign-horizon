import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WINDOWS_AR } from '../../i18n/ar';
import { useSimStore } from '../store';
import { CommandWindows } from '../CommandWindows';

vi.mock('maplibre-gl', () => ({ Map: class {}, LngLat: class {}, setWorkerUrl: () => {} }));

// Server rendering reads the store's initial state object, so the test writes into it.
const render = () => renderToStaticMarkup(createElement(CommandWindows));
const initial = { ...useSimStore.getInitialState() };

afterEach(() => {
  Object.assign(useSimStore.getInitialState(), initial);
  useSimStore.setState({ commandWindow: null, phase: 'select' });
});

describe('economy and forces windows', () => {
  it.each([
    ['economy', WINDOWS_AR.economyTitle, 'الميزانية الثلاثية المختصرة'],
    ['forces', WINDOWS_AR.forcesTitle, 'قوانين التجنيد'],
  ] as const)('opens the %s window with its controls', (window, title, control) => {
    Object.assign(useSimStore.getInitialState(), { phase: 'playing', commandWindow: window });
    const html = render();
    expect(html).toContain(title);
    expect(html).toContain(control);
  });

  it('closes on a new campaign and renders nothing outside play', () => {
    useSimStore.getState().setCommandWindow('economy');
    useSimStore.getState().startNewCampaign();
    expect(useSimStore.getState().commandWindow).toBeNull();
    expect(render()).toBe('');
  });
});
