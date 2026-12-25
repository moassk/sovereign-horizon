import { ESCAPE_PRIORITY, isTypingTarget, keyboardManager, type KeyEventLike, type KeyboardManager } from './keyboard';
import { useSimStore } from './store';

/**
 * Registers the standard Escape chain on a KeyboardManager:
 * 1. Close confirm dialog
 * 2. Close the topmost popover / wide modal / side panel / drawer
 * 3. Clear active selection (divisions, general, battle, country)
 * 4. Pause & open main/settings menu (when playing)
 */
export function registerStoreEscapeChain(manager: KeyboardManager = keyboardManager): () => void {
  const unsubConfirm = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      if (!st.confirmDialogOpen) return false;
      st.setConfirmDialogOpen(false);
      return true;
    },
    ESCAPE_PRIORITY.CONFIRM_DIALOG,
  );

  const unsubWideModal = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      if (st.activeSidePanel !== null) {
        st.setActiveSidePanel(null);
        return true;
      }
      // Topmost first: one press closes one layer.
      const layers: Array<[boolean, (open: boolean) => void]> = [
        [st.victoryPopoverOpen, st.setVictoryPopoverOpen],
        [st.saveMenuOpen, st.setSaveMenuOpen],
        [st.settingsOpen, st.setSettingsOpen],
        [st.politicsOpen, st.setPoliticsOpen],
        [st.ledgerOpen, st.setLedgerOpen],
        [st.unscOpen, st.setUnscOpen],
        [st.blocsOpen, st.setBlocsOpen],
        [st.influenceMarketOpen, st.setInfluenceMarketOpen],
        [st.tankCustomizerOpen, st.setTankCustomizerOpen],
        [st.focusTreeOpen, st.setFocusTreeOpen],
        [st.warsOpen, st.setWarsOpen],
        [st.causalityOpen, st.setCausalityOpen],
      ];
      const top = layers.find(([open]) => open);
      if (!top) return false;
      top[1](false);
      return true;
    },
    ESCAPE_PRIORITY.WIDE_MODAL,
  );

  const unsubClearSelection = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      const hasSelection =
        st.selectedDivisionIds.length > 0 ||
        st.selectedGeneralId !== null ||
        st.selectedBattleId !== null ||
        st.selectedCountry !== null;
      if (!hasSelection) return false;
      st.clearDivisionSelection();
      st.selectBattle(null);
      st.selectCountry(null);
      return true;
    },
    ESCAPE_PRIORITY.CLEAR_SELECTION,
  );

  const unsubPauseMenu = manager.register(
    'Escape',
    () => {
      const st = useSimStore.getState();
      if (st.phase !== 'playing') return false;
      if (!st.paused && !st.pauseLocked) {
        st.togglePause();
      }
      st.setSettingsOpen(true);
      return true;
    },
    ESCAPE_PRIORITY.PAUSE_MENU,
  );

  return () => {
    unsubConfirm();
    unsubWideModal();
    unsubClearSelection();
    unsubPauseMenu();
  };
}

type SpaceListenerTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

/**
 * While playing, Space only toggles pause. Both keydown and keyup are consumed
 * in the capture phase so a focused button is never clicked by it.
 */
export function handleSpaceKey(event: KeyEventLike & { type: string }): boolean {
  if (event.code !== 'Space') return false;
  if (useSimStore.getState().phase !== 'playing') return false;
  if (isTypingTarget(event.target)) return false;
  event.preventDefault?.();
  event.stopPropagation?.();
  if (event.type === 'keydown' && !event.repeat) useSimStore.getState().togglePause();
  return true;
}

export function attachSpacePause(target: SpaceListenerTarget): () => void {
  const listener = (e: Event) => {
    handleSpaceKey(e as KeyboardEvent);
  };
  target.addEventListener('keydown', listener, { capture: true });
  target.addEventListener('keyup', listener, { capture: true });
  return () => {
    target.removeEventListener('keydown', listener, { capture: true });
    target.removeEventListener('keyup', listener, { capture: true });
  };
}

/** The shortcuts that open windows, save and pick commanders (listed in the settings window). */
export function registerStoreShortcuts(manager: KeyboardManager = keyboardManager): () => void {
  const off: (() => void)[] = [];
  const bind = (key: string, run: (st: ReturnType<typeof useSimStore.getState>) => void, withModifiers = false) => {
    off.push(
      manager.register(key, (e) => {
        const st = useSimStore.getState();
        if (st.phase !== 'playing') return false;
        if (!withModifiers && (e.ctrlKey || e.metaKey || e.altKey)) return false;
        run(st);
        return true;
      }),
    );
  };
  /** Windows about the player's own country open on it, whatever was being inspected. */
  const own = (st: ReturnType<typeof useSimStore.getState>) => {
    if (st.selectedCountry !== st.playerCountry) st.selectCountry(st.playerCountry);
  };
  /** Number keys close any covering wide modal so the requested screen never opens hidden behind one. */
  const clearCoveringModals = (st: ReturnType<typeof useSimStore.getState>) => {
    st.setFocusTreeOpen(false);
    st.setLedgerOpen(false);
    st.setCausalityOpen(false);
    st.setBlocsOpen(false);
    st.setUnscOpen(false);
    st.setSettingsOpen(false);
    st.setCommandWindow(null);
  };
  const faster = (step: number) => (st: ReturnType<typeof useSimStore.getState>) =>
    st.setSpeed(Math.max(1, Math.min(5, (st.speed || 1) + step)) as 1 | 2 | 3 | 4 | 5, true);
  // Ctrl+Shift+D toggles Developer Side Panel (U11)
  off.push(
    manager.register('D', (e) => {
      if (!e.ctrlKey || !e.shiftKey) return false;
      const st = useSimStore.getState();
      if (st.phase !== 'playing') return false;
      st.setActiveSidePanel(st.activeSidePanel === 'dev' ? null : 'dev');
      return true;
    }),
  );
  bind('+', faster(1), true);
  bind('=', faster(1), true);
  bind('-', faster(-1), true);
  bind('1', (st) => {
    const wasOpen = st.focusTreeOpen;
    clearCoveringModals(st);
    st.setActiveSidePanel(null);
    st.setFocusTreeOpen(!wasOpen);
  });
  bind('2', (st) => {
    const was = st.activeSidePanel === 'construction';
    clearCoveringModals(st);
    own(st);
    st.setActiveSidePanel(was ? null : 'construction');
  });
  bind('3', (st) => {
    const was = st.activeSidePanel === 'recruitment';
    clearCoveringModals(st);
    own(st);
    st.setActiveSidePanel(was ? null : 'recruitment');
  });
  bind('4', (st) => {
    const was = st.activeSidePanel === 'diplomacy';
    clearCoveringModals(st);
    own(st);
    st.setInspectorTab('diplomacy');
    st.setActiveSidePanel(was ? null : 'diplomacy');
  });
  bind('5', (st) => {
    const was = st.ledgerOpen;
    clearCoveringModals(st);
    st.setLedgerOpen(!was);
  });
  bind('6', (st) => {
    const was = st.causalityOpen;
    clearCoveringModals(st);
    st.setCausalityOpen(!was);
  });
  bind('p', (st) => {
    const was = st.activeSidePanel === 'policies';
    clearCoveringModals(st);
    st.setActiveSidePanel(was ? null : 'policies');
  });
  bind('i', (st) => st.setInfluenceMarketOpen(!st.influenceMarketOpen));
  bind('k', (st) => st.setBlocsOpen(!st.blocsOpen));
  bind('u', (st) => st.setUnscOpen(!st.unscOpen));
  bind('F5', (st) => void st.quickSave());
  bind('7', (st) => {
    const ids = st.playerDetail?.divisions.map((d) => d.id) ?? [];
    if (ids.length > 0) st.selectDivisions(ids, null);
  });
  ['8', '9'].forEach((key, i) =>
    bind(key, (st) => {
      const general = st.playerDetail?.generals?.[i];
      if (general && general.assignedDivisionIds.length > 0) {
        st.selectDivisions(general.assignedDivisionIds.slice(), general.id);
      }
    }),
  );
  return () => off.forEach((remove) => remove());
}
