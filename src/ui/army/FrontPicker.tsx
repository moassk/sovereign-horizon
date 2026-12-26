import { X } from 'lucide-react';
import { COUNTRIES } from '../../data';
import { FRONTLINE_UI_AR } from '../../i18n/ar';

/** Which country a commander's front faces: enemies first, then neighbours for a defensive line. */
export function FrontPicker({
  warTargets,
  peaceTargets,
  onPick,
  onClose,
}: {
  warTargets: readonly number[];
  peaceTargets: readonly number[];
  onPick: (country: number) => void;
  onClose: () => void;
}) {
  return (
    <div className="w-72 rounded-xl border border-gold/55 bg-surface/96 p-2.5 shadow-2xl backdrop-blur-md">
      <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-amber-100">
        <span>{FRONTLINE_UI_AR.pickerTitle}</span>
        <button type="button" onClick={onClose} aria-label="إغلاق" className="text-slate-400 hover:text-slate-100">
          <X size={12} />
        </button>
      </div>
      {warTargets.length > 0 && (
        <div className="mb-2">
          <div className="mb-1 text-[11px] font-semibold text-rose-300">
            {FRONTLINE_UI_AR.warFrontsHeading}
          </div>
          <div className="flex flex-wrap gap-1">
            {warTargets.map((tc) => (
              <button
                key={tc}
                type="button"
                onClick={() =>
                  onPick(tc)
                }
                className="rounded border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-[11px] font-bold text-rose-200 hover:bg-rose-500/35"
              >
                {COUNTRIES[tc]?.nameAr ?? tc}
              </button>
            ))}
          </div>
        </div>
      )}
      {peaceTargets.length > 0 && (
        <div>
          <div className="mb-1 text-[11px] font-semibold text-amber-300">
            {FRONTLINE_UI_AR.peaceFrontsHeading}
          </div>
          <div className="mb-1.5 text-[11px] leading-snug text-slate-400">
            {FRONTLINE_UI_AR.peacePostureHint}
          </div>
          <div className="flex flex-wrap gap-1">
            {peaceTargets.map((tc) => (
              <button
                key={tc}
                type="button"
                onClick={() =>
                  onPick(tc)
                }
                className="rounded border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-100 hover:bg-amber-500/30"
              >
                {COUNTRIES[tc]?.nameAr ?? tc}
              </button>
            ))}
          </div>
        </div>
      )}
      {warTargets.length === 0 && peaceTargets.length === 0 && (
        <div className="text-[11px] text-slate-400">
          {FRONTLINE_UI_AR.noBorderTargets}
        </div>
      )}
    </div>
  );
}
