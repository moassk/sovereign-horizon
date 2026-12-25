import { ppAr } from '../../i18n/ar';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Crown } from 'lucide-react';
import { Bidi } from '../../i18n/numberFormat';

export interface InstantTooltipInfo {
  title: string;
  subtitle: string;
  costLabel?: string;
  ppCost?: number;
  pros: string[];
  cons: string[];
}

interface InstantTooltipProps {
  info: InstantTooltipInfo | null;
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const GAP = 10;
const EDGE = 8;

/**
 * Follows the cursor without covering the hovered control: below it (or above when there is
 * no room), to the left of the cursor first (RTL reading), kept inside the viewport.
 */
export function placeTooltip(
  cursor: { x: number; y: number },
  anchor: Box | null,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
): { left: number; top: number } {
  const clampX = (x: number) => Math.max(EDGE, Math.min(x, viewport.width - size.width - EDGE));
  const clampY = (y: number) => Math.max(EDGE, Math.min(y, viewport.height - size.height - EDGE));
  const box = anchor ?? { left: cursor.x, right: cursor.x, top: cursor.y, bottom: cursor.y };

  let left = cursor.x - GAP - size.width;
  if (left < EDGE) left = cursor.x + GAP;

  if (box.bottom + GAP + size.height <= viewport.height - EDGE) {
    return { left: clampX(left), top: box.bottom + GAP };
  }
  if (box.top - GAP - size.height >= EDGE) {
    return { left: clampX(left), top: box.top - GAP - size.height };
  }
  // Too tall for above or below: sit beside the control instead.
  let side = box.left - GAP - size.width;
  if (side < EDGE) side = box.right + GAP;
  return { left: clampX(side), top: clampY(cursor.y - size.height / 2) };
}

// Last pointer position, so a tooltip is already in place on its first frame.
const pointer = { x: 0, y: 0, target: null as Element | null };
if (typeof window !== 'undefined') {
  window.addEventListener(
    'mousemove',
    (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.target = e.target instanceof Element ? e.target : null;
    },
    { capture: true, passive: true },
  );
}

/** Small RTL hover tooltip showing exact costs, green pros, and red trade-offs. */
export function InstantTooltip({ info }: InstantTooltipProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState({ left: -9999, top: 0 });
  const [, setMoves] = useState(0);
  const open = info !== null;

  useEffect(() => {
    if (!open) return;
    const onMove = () => setMoves((n) => n + 1);
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [open]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const anchor = pointer.target?.closest('button') ?? pointer.target;
    const next = placeTooltip(
      pointer,
      anchor ? anchor.getBoundingClientRect() : null,
      { width: el.offsetWidth, height: el.offsetHeight },
      { width: window.innerWidth, height: window.innerHeight },
    );
    if (next.left !== pos.left || next.top !== pos.top) setPos(next);
  });

  if (!info) return null;

  return (
    <div
      ref={ref}
      dir="rtl"
      role="tooltip"
      style={pos}
      className="pointer-events-none fixed z-[60] w-60 rounded-lg border border-border bg-surface/97 p-2.5 text-right shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <div className="text-xs font-extrabold text-slate-100">{info.title}</div>
          <div className="text-[11px] font-bold text-sky-300"><Bidi>{info.subtitle}</Bidi></div>
        </div>
        {info.ppCost !== undefined && (
          <span className="flex shrink-0 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-bold text-violet-200">
            <Crown size={10} />
            {ppAr(info.ppCost)}
          </span>
        )}
      </div>

      {info.costLabel && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
          <span className="text-slate-300">الكلفة</span>
          <strong className="text-amber-300"><Bidi>{info.costLabel}</Bidi></strong>
        </div>
      )}

      {info.pros.length > 0 && (
        <div className="mt-2 space-y-1">
          <div className="text-[11px] font-extrabold text-emerald-400">الميزات</div>
          {info.pros.map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-300">
              <span>•</span>
              <span><Bidi>{item}</Bidi></span>
            </div>
          ))}
        </div>
      )}

      {info.cons.length > 0 && (
        <div className="mt-2 space-y-1">
          <div className="text-[11px] font-extrabold text-rose-400">الكلفة / المخاطر</div>
          {info.cons.map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-300">
              <span>•</span>
              <span><Bidi>{item}</Bidi></span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
