import { describe, expect, it, vi } from 'vitest';
import { SHORTCUTS_AR } from '../../i18n/ar';
import appSource from '../../App.tsx?raw';
import { KeyboardManager } from '../keyboard';
import { registerStoreShortcuts, useSimStore } from '../store';

describe('CTRL.3 — shortcuts', () => {
  it('opens each window, picks commanders and quick saves, through the one keyboard manager', () => {
    const manager = new KeyboardManager();
    registerStoreShortcuts(manager);
    const press = (key: string, code?: string) => manager.handleKeyDown({ key, code });
    const quickSave = vi.fn(async () => {});
    useSimStore.setState({
      phase: 'playing',
      playerCountry: 3,
      selectedCountry: 7,
      quickSave,
      playerDetail: {
        divisions: [{ id: 1 }, { id: 2 }],
        generals: [{ id: 10, assignedDivisionIds: [1] }, { id: 11, assignedDivisionIds: [2] }],
      } as never,
    });
    const st = () => useSimStore.getState();

    for (const key of ['2', '3', '4']) {
      useSimStore.setState({ selectedCountry: 7 });
      expect(press(key)).toBe(true);
      expect(st().selectedCountry).toBe(3);
    }
    press('i');
    expect(st().influenceMarketOpen).toBe(true);
    press('k');
    expect(st().blocsOpen).toBe(true);
    press('ع', 'KeyU');
    expect(st().unscOpen).toBe(true);
    press('F5');
    expect(quickSave).toHaveBeenCalled();
    press('7');
    expect(st().selectedDivisionIds).toEqual([1, 2]);
    press('9');
    expect([st().selectedGeneralId, st().selectedDivisionIds]).toEqual([11, [2]]);
    expect(manager.handleKeyDown({ key: 'u', ctrlKey: true })).toBe(false);
  });

  it('lists them in the settings window and adds no second listener in the app', () => {
    const listed = SHORTCUTS_AR.list.map(([keys]) => keys).join(' ');
    for (const key of ['I', 'K', 'U', 'F5', '7', '8 / 9']) expect(listed).toContain(key);
    expect(appSource).not.toContain('keydown');
  });
});
