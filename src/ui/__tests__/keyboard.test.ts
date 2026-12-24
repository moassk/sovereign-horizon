import { afterEach, describe, expect, it, beforeEach } from 'vitest';
import {
  ESCAPE_PRIORITY,
  getClickModifiers,
  isTypingTarget,
  KeyboardManager,
} from '../keyboard';
import { attachSpacePause, registerStoreEscapeChain, useSimStore } from '../store';

describe('P1.13 Central keyboard manager', () => {
  it('invokes handlers in descending priority order and stops when a handler returns true', () => {
    const km = new KeyboardManager();
    const order: string[] = [];

    km.register('Escape', () => {
      order.push('low');
      return true;
    }, 10);
    km.register('Escape', () => {
      order.push('high-pass');
      return false;
    }, 30);
    km.register('Escape', () => {
      order.push('mid-consume');
      return true;
    }, 20);

    let prevented = false;
    let stopped = false;
    const handled = km.handleKeyDown({
      key: 'Escape',
      preventDefault: () => {
        prevented = true;
      },
      stopImmediatePropagation: () => {
        stopped = true;
      },
    });

    expect(handled).toBe(true);
    expect(prevented).toBe(true);
    expect(stopped).toBe(true);
    expect(order).toEqual(['high-pass', 'mid-consume']);
  });

  it('ignores keys while typing in inputs, textareas, selects, and contentEditable elements', () => {
    const km = new KeyboardManager();
    let calls = 0;
    km.register('Escape', () => {
      calls += 1;
      return true;
    }, 100);
    km.register('b', () => {
      calls += 1;
      return true;
    }, 100);

    expect(isTypingTarget({ tagName: 'INPUT' })).toBe(true);
    expect(isTypingTarget({ tagName: 'textarea' })).toBe(true);
    expect(isTypingTarget({ tagName: 'SELECT' })).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV', isContentEditable: true })).toBe(true);
    expect(isTypingTarget({ tagName: 'DIV' })).toBe(false);

    expect(km.handleKeyDown({ key: 'Escape', target: { tagName: 'INPUT' } })).toBe(false);
    expect(km.handleKeyDown({ key: 'B', target: { tagName: 'TEXTAREA' } })).toBe(false);
    expect(km.handleKeyDown({ key: 'Escape', target: { tagName: 'SELECT' } })).toBe(false);
    expect(km.handleKeyDown({ key: 'b', target: { tagName: 'DIV', isContentEditable: true } })).toBe(false);
    expect(calls).toBe(0);

    expect(km.handleKeyDown({ key: 'B', target: { tagName: 'BODY' } })).toBe(true);
    expect(calls).toBe(1);
  });

  it('supports unregistering handlers and extracts Shift/Ctrl click modifiers', () => {
    const km = new KeyboardManager();
    let count = 0;
    const unsub = km.register('F1', () => {
      count += 1;
      return true;
    }, 50);

    expect(km.handleKeyDown({ key: 'F1' })).toBe(true);
    expect(count).toBe(1);
    unsub();
    expect(km.handleKeyDown({ key: 'F1' })).toBe(false);
    expect(count).toBe(1);

    expect(getClickModifiers({ shiftKey: true, ctrlKey: false, metaKey: true, altKey: false })).toEqual({
      shift: true,
      ctrl: true,
      alt: false,
    });
  });

  describe('Store Escape chain order', () => {
    beforeEach(() => {
      useSimStore.setState({
        phase: 'playing',
        paused: true,
        pauseLocked: false,
        confirmDialogOpen: false,
        focusTreeOpen: false,
        ledgerOpen: false,
        influenceMarketOpen: false,
        blocsOpen: false,
        unscOpen: false,
        causalityOpen: false,
        tankCustomizerOpen: false,
        warsOpen: false,
        saveMenuOpen: false,
        victoryPopoverOpen: false,
        settingsOpen: false,
        selectedCountry: null,
        selectedRegionId: null,
        selectedDivisionIds: [],
        selectedGeneralId: null,
        selectedBattleId: null,
      });
    });

    it('follows confirm dialog -> wide modal -> clear selection -> pause/main menu in exact order', () => {
      expect(ESCAPE_PRIORITY.CONFIRM_DIALOG).toBeGreaterThan(ESCAPE_PRIORITY.WIDE_MODAL);
      expect(ESCAPE_PRIORITY.WIDE_MODAL).toBeGreaterThan(ESCAPE_PRIORITY.CLEAR_SELECTION);
      expect(ESCAPE_PRIORITY.CLEAR_SELECTION).toBeGreaterThan(ESCAPE_PRIORITY.PAUSE_MENU);

      const km = new KeyboardManager();
      const unsub = registerStoreEscapeChain(km);

      useSimStore.setState({
        confirmDialogOpen: true,
        focusTreeOpen: true,
        selectedCountry: 0,
        selectedDivisionIds: [101],
        selectedGeneralId: 7,
        selectedBattleId: 42,
        settingsOpen: false,
      });

      // Step 1: closes confirm dialog only
      expect(km.handleKeyDown({ key: 'Escape' })).toBe(true);
      let st = useSimStore.getState();
      expect(st.confirmDialogOpen).toBe(false);
      expect(st.focusTreeOpen).toBe(true);
      expect(st.selectedCountry).toBe(0);
      expect(st.settingsOpen).toBe(false);

      // Step 2: closes wide modal only
      expect(km.handleKeyDown({ key: 'Escape' })).toBe(true);
      st = useSimStore.getState();
      expect(st.focusTreeOpen).toBe(false);
      expect(st.selectedCountry).toBe(0);
      expect(st.selectedDivisionIds).toEqual([101]);
      expect(st.settingsOpen).toBe(false);

      // Step 3: clears selection only
      expect(km.handleKeyDown({ key: 'Escape' })).toBe(true);
      st = useSimStore.getState();
      expect(st.selectedCountry).toBeNull();
      expect(st.selectedDivisionIds).toEqual([]);
      expect(st.selectedGeneralId).toBeNull();
      expect(st.selectedBattleId).toBeNull();
      expect(st.settingsOpen).toBe(false);

      // Step 4: opens pause/main menu (settings)
      expect(km.handleKeyDown({ key: 'Escape' })).toBe(true);
      st = useSimStore.getState();
      expect(st.settingsOpen).toBe(true);

      // Step 5: pressing Escape again closes the menu via wide-modal priority
      expect(km.handleKeyDown({ key: 'Escape' })).toBe(true);
      st = useSimStore.getState();
      expect(st.settingsOpen).toBe(false);

      // Ignored while typing in an input
      useSimStore.setState({ confirmDialogOpen: true });
      expect(km.handleKeyDown({ key: 'Escape', target: { tagName: 'INPUT' } })).toBe(false);
      expect(useSimStore.getState().confirmDialogOpen).toBe(true);

      unsub();
    });

    it('closes exactly one layer per press, topmost first', () => {
      const km = new KeyboardManager();
      const unsub = registerStoreEscapeChain(km);
      const keys = [
        'victoryPopoverOpen',
        'saveMenuOpen',
        'settingsOpen',
        'ledgerOpen',
        'unscOpen',
        'blocsOpen',
        'influenceMarketOpen',
        'tankCustomizerOpen',
        'focusTreeOpen',
        'warsOpen',
        'causalityOpen',
      ] as const;
      useSimStore.setState(Object.fromEntries(keys.map((k) => [k, true])));

      for (let i = 0; i < keys.length; i++) {
        expect(km.handleKeyDown({ key: 'Escape' })).toBe(true);
        const st = useSimStore.getState();
        expect(keys.map((k) => st[k])).toEqual(keys.map((_, j) => j > i));
      }
      expect(useSimStore.getState().settingsOpen).toBe(false);

      unsub();
    });
  });
});

describe('KEYS.1 Space toggles pause', () => {
  const realToggle = useSimStore.getState().togglePause;
  let toggles = 0;
  let target: EventTarget;
  let detach: () => void;

  beforeEach(() => {
    toggles = 0;
    useSimStore.setState({ phase: 'playing', togglePause: () => void (toggles += 1) });
    target = new EventTarget();
    detach = attachSpacePause(target as unknown as Window);
  });

  afterEach(() => {
    detach();
    useSimStore.setState({ togglePause: realToggle });
  });

  const press = (type: 'keydown' | 'keyup', tagName: string, extra: object = {}) => {
    const event = new Event(type, { cancelable: true });
    for (const [k, value] of Object.entries({ code: 'Space', target: { tagName }, ...extra })) {
      Object.defineProperty(event, k, { value });
    }
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it('pauses and resumes with a button focused, without clicking it', () => {
    for (let i = 1; i <= 2; i++) {
      expect(press('keydown', 'BUTTON')).toBe(true);
      expect(press('keyup', 'BUTTON')).toBe(true);
      expect(toggles).toBe(i);
    }
  });

  it('toggles once while Space is held', () => {
    press('keydown', 'BODY');
    expect(press('keydown', 'BODY', { repeat: true })).toBe(true);
    expect(toggles).toBe(1);
  });

  it('leaves form fields, other phases and Enter alone', () => {
    for (const tag of ['INPUT', 'SELECT', 'TEXTAREA']) {
      expect(press('keydown', tag)).toBe(false);
      expect(press('keyup', tag)).toBe(false);
    }
    expect(press('keydown', 'BUTTON', { code: 'Enter' })).toBe(false);
    useSimStore.setState({ phase: 'select' });
    expect(press('keydown', 'BUTTON')).toBe(false);
    expect(toggles).toBe(0);
  });
});
