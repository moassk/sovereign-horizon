/**
 * Central keyboard manager for Sovereign Horizon 2000.
 *
 * Single global keydown registry with priority-ordered handlers and automatic
 * filtering while typing inside editable form controls.
 *
 * Later tasks register B (railway redeploy), F1–F4 (map lenses), and use
 * getClickModifiers (Shift-click max build, Ctrl-click top of queue) here.
 */

export interface KeyEventTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  contentEditable?: string;
}

export interface KeyEventLike {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  target?: EventTarget | KeyEventTargetLike | null;
  preventDefault?: () => void;
  stopPropagation?: () => void;
  stopImmediatePropagation?: () => void;
}

export interface ClickModifiers {
  shift: boolean;
  ctrl: boolean;
  alt: boolean;
}

export type KeyHandler = (event: KeyEventLike) => boolean | void;

export const ESCAPE_PRIORITY = {
  CONFIRM_DIALOG: 400,
  WIDE_MODAL: 300,
  CLEAR_SELECTION: 200,
  PAUSE_MENU: 100,
} as const;

interface RegisteredBinding {
  id: number;
  key: string;
  handler: KeyHandler;
  priority: number;
}

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function normalizeKey(key: string): string {
  if (key.length === 1) return key.toLowerCase();
  return key;
}

export function isTypingTarget(target: EventTarget | KeyEventTargetLike | null | undefined): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as KeyEventTargetLike;
  if (typeof el.tagName === 'string' && EDITABLE_TAGS.has(el.tagName.toUpperCase())) {
    return true;
  }
  if (el.isContentEditable === true) return true;
  if (el.contentEditable === 'true' || el.contentEditable === '') return true;
  return false;
}

export function getClickModifiers(event: {
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}): ClickModifiers {
  return {
    shift: Boolean(event.shiftKey),
    ctrl: Boolean(event.ctrlKey || event.metaKey),
    alt: Boolean(event.altKey),
  };
}

export class KeyboardManager {
  private bindings: RegisteredBinding[] = [];
  private nextId = 1;
  private attachedTarget: {
    addEventListener: (type: 'keydown', listener: (e: KeyboardEvent) => void, options?: boolean | AddEventListenerOptions) => void;
    removeEventListener: (type: 'keydown', listener: (e: KeyboardEvent) => void, options?: boolean | EventListenerOptions) => void;
  } | null = null;
  private boundListener: ((e: KeyboardEvent) => void) | null = null;

  register(key: string, handler: KeyHandler, priority = 0): () => void {
    const id = this.nextId++;
    const normalized = normalizeKey(key);
    this.bindings.push({ id, key: normalized, handler, priority });
    // Higher priority first; for equal priority preserve registration order.
    this.bindings.sort((a, b) => b.priority - a.priority || a.id - b.id);
    return () => {
      this.bindings = this.bindings.filter((b) => b.id !== id);
    };
  }

  handleKeyDown(event: KeyEventLike): boolean {
    if (isTypingTarget(event.target)) return false;
    const normalized = normalizeKey(event.key);
    let snapshot = this.bindings.filter((b) => b.key === normalized);
    // On a non-Latin layout (Arabic) a letter shortcut is found by the physical key.
    const physical = /^Key([A-Z])$/.exec(event.code ?? '')?.[1].toLowerCase();
    if (snapshot.length === 0 && physical && !/^[a-z]$/.test(normalized)) {
      snapshot = this.bindings.filter((b) => b.key === physical);
    }
    for (const binding of snapshot) {
      const handled = binding.handler(event);
      if (handled === true) {
        event.preventDefault?.();
        event.stopImmediatePropagation?.();
        return true;
      }
    }
    return false;
  }

  attach(
    target: {
      addEventListener: (type: 'keydown', listener: (e: KeyboardEvent) => void, options?: boolean | AddEventListenerOptions) => void;
      removeEventListener: (type: 'keydown', listener: (e: KeyboardEvent) => void, options?: boolean | EventListenerOptions) => void;
    } | null = typeof window !== 'undefined' ? window : null,
  ): void {
    if (!target || this.attachedTarget === target) return;
    this.detach();
    this.boundListener = (e: KeyboardEvent) => {
      this.handleKeyDown(e);
    };
    target.addEventListener('keydown', this.boundListener, { capture: true });
    this.attachedTarget = target;
  }

  detach(): void {
    if (this.attachedTarget && this.boundListener) {
      this.attachedTarget.removeEventListener('keydown', this.boundListener, { capture: true });
    }
    this.attachedTarget = null;
    this.boundListener = null;
  }

  clear(): void {
    this.bindings = [];
  }
}

export const keyboardManager = new KeyboardManager();

export function registerKey(key: string, handler: KeyHandler, priority = 0): () => void {
  return keyboardManager.register(key, handler, priority);
}
