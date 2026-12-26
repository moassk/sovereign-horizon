import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';

/** A titled section that opens on a click, for what is not needed all the time. */
export function Fold({ title, open = false, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group rounded-xl border border-border bg-panel/60">
      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-bold text-slate-200 hover:text-amber-100">
        {title}
        <ChevronDown size={14} className="transition duration-150 group-open:rotate-180" />
      </summary>
      <div className="p-2 pt-0">{children}</div>
    </details>
  );
}
