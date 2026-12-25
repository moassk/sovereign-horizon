import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { UI_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';

interface SidePanelProps {
  open: boolean;
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

/**
 * Right-docked slide-in side panel (420 px wide, <= 200 ms slide).
 * Sits directly under the 56 px top bar + 40 px menu strip with no backdrop,
 * keeping the map fully visible, pannable, and clickable.
 */
export function SidePanel({ open, title, subtitle, icon, onClose, children }: SidePanelProps) {
  if (!open) return null;

  return (
    <aside
      dir="rtl"
      role="region"
      aria-label={title}
      className="side-panel-slide fixed top-24 right-0 bottom-0 z-30 flex w-[420px] max-w-[calc(100vw-16px)] flex-col border-l border-gold/45 bg-surface/96 text-right shadow-2xl backdrop-blur-md"
    >
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-panel/95 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {icon && <span className="shrink-0">{icon}</span>}
          <div className="min-w-0">
            <h2 className="truncate font-editorial text-lg font-bold leading-tight text-amber-100">
              <Bidi>{title}</Bidi>
            </h2>
            {subtitle && (
              <div className="truncate text-[11px] text-slate-400">
                <Bidi>{subtitle}</Bidi>
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={UI_AR.close}
          title={`${UI_AR.close} (Esc)`}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-surface text-slate-300 transition duration-150 hover:border-gold/60 hover:text-amber-200"
        >
          <X size={14} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </aside>
  );
}
