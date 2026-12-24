import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CONFIRM_AR } from '../../i18n/ar';
import { ESCAPE_PRIORITY, keyboardManager, type KeyboardManager } from '../keyboard';

/** Escape cancels the confirmation before any modal or popover underneath it. */
export function bindConfirmEscape(onCancel: () => void, manager: KeyboardManager = keyboardManager): () => void {
  return manager.register(
    'Escape',
    () => {
      onCancel();
      return true;
    },
    ESCAPE_PRIORITY.CONFIRM_DIALOG + 1,
  );
}

export interface ConfirmDialogProps {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialogView({ title, body, confirmLabel, onConfirm, onCancel }: ConfirmDialogProps) {
  const titleId = useId();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onCancel}>
      <div
        dir="rtl"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-xl border border-contested-red/70 bg-surface p-4 text-right shadow-2xl"
      >
        <h2 id={titleId} className="font-editorial text-lg font-bold text-slate-50">
          {title}
        </h2>
        <p className="mt-2 text-xs leading-6 text-slate-300">{body}</p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="flex-1 rounded-lg border border-border bg-panel py-2 text-xs font-bold text-slate-200 transition duration-150 hover:border-slate-500"
          >
            {CONFIRM_AR.cancel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 rounded-lg border border-rose-500/70 bg-rose-600/30 py-2 text-xs font-bold text-rose-100 transition duration-150 hover:bg-rose-600/45"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Portal to the page body so a side drawer never clips the dialog. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const cancel = useRef(props.onCancel);
  cancel.current = props.onCancel;
  useEffect(() => bindConfirmEscape(() => cancel.current()), []);
  return createPortal(<ConfirmDialogView {...props} />, document.body);
}
