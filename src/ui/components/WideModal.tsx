import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { UI_AR } from '../../i18n/ar';
import { ESCAPE_PRIORITY, keyboardManager, type KeyboardManager } from '../keyboard';

let openCount = 0;

/**
 * Escape closes this modal before other popovers (a confirm dialog still goes first),
 * and the most recently opened modal closes first. Returns the unbind function.
 */
export function bindWideModalEscape(onClose: () => void, manager: KeyboardManager = keyboardManager): () => void {
  const depth = ++openCount;
  const off = manager.register(
    'Escape',
    () => {
      onClose();
      return true;
    },
    ESCAPE_PRIORITY.WIDE_MODAL + depth,
  );
  return () => {
    off();
    openCount -= 1;
  };
}

interface WideModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Optional fixed row under the scrolling body. */
  footer?: ReactNode;
}

/** Wide RTL dialog shell: Amiri title, close button, Escape through the keyboard manager. */
export function WideModal({ open, title, onClose, children, footer }: WideModalProps) {
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    if (!open) return;
    return bindWideModalEscape(() => close.current());
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        dir="rtl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[calc(100vh-32px)] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-border bg-surface text-right shadow-2xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border bg-panel px-5 py-3">
          <h2 id={titleId} className="font-editorial text-xl font-bold text-slate-50">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={UI_AR.close}
            title={UI_AR.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-slate-300 transition duration-150 hover:border-gold/60 hover:text-slate-100"
          >
            <X size={16} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <footer className="shrink-0 border-t border-border bg-panel px-5 py-3">{footer}</footer>}
      </div>
    </div>
  );
}
