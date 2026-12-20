import { Crown } from 'lucide-react';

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

/**
 * Compact fixed bottom-right instant hover tooltip (Arabic RTL)
 * showing exact costs, green pros, and red trade-offs.
 */
export function InstantTooltip({ info }: InstantTooltipProps) {
  if (!info) return null;

  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] w-80 rounded-xl border border-sky-400/50 bg-[#0b1120]/96 p-3.5 text-right shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
        <div>
          <div className="text-xs font-extrabold text-slate-100">{info.title}</div>
          <div className="text-[10px] font-bold text-sky-300">{info.subtitle}</div>
        </div>
        {info.ppCost !== undefined && (
          <span className="flex shrink-0 items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
            <Crown size={10} />
            {info.ppCost} ن.س
          </span>
        )}
      </div>

      {info.costLabel && (
        <div className="mt-2 flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px]">
          <span className="text-slate-300">الكلفة</span>
          <strong className="text-amber-300">{info.costLabel}</strong>
        </div>
      )}

      {info.pros.length > 0 && (
        <div className="mt-2 space-y-1">
          <div className="text-[10px] font-extrabold text-emerald-400">الميزات</div>
          {info.pros.map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-[11px] text-emerald-300">
              <span>•</span>
              <span>{item}</span>
            </div>
          ))}
        </div>
      )}

      {info.cons.length > 0 && (
        <div className="mt-2 space-y-1">
          <div className="text-[10px] font-extrabold text-rose-400">الكلفة / المخاطر</div>
          {info.cons.map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-[11px] text-rose-300">
              <span>•</span>
              <span>{item}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
