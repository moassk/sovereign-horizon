import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { U9_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { INTERNAL_COLLAPSE_DAYS } from '../sim-core';
import { useSimStore } from './store';

/**
 * U9 item 5: The stability warning opens ONCE in the center when stability drops to <= 20,
 * explains why and what helps, and then stays as the red alert icon in MenuStrip.
 */
export function StabilityWarningModal() {
  const phase = useSimStore((s) => s.phase);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const fields = useSimStore((s) => s.fields);
  const victory = useSimStore((s) => s.victory);
  const stabilityWarning = useSimStore((s) => s.playerDetail?.stabilityWarning);
  const dataVersion = useSimStore((s) => s.dataVersion);

  const [open, setOpen] = useState(false);
  const shownRef = useRef(false);

  useEffect(() => {
    if (phase !== 'playing') {
      shownRef.current = false;
      setOpen(false);
    }
  }, [phase]);

  const stability = Math.round(fields.stability[playerCountry] ?? 100);
  const active = Boolean(stabilityWarning?.active) || stability <= 20;

  useEffect(() => {
    if (phase !== 'playing') return;
    if (active && !shownRef.current) {
      shownRef.current = true;
      setOpen(true);
    }
  }, [phase, active, dataVersion]);

  if (!open) return null;

  const daysLeft =
    stabilityWarning?.daysLeft ??
    (stability < 10 ? Math.max(0, INTERNAL_COLLAPSE_DAYS - (victory.lowStabilityDays ?? 0)) : null);

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-label={U9_AR.stabilityModalTitle}
    >
      <div className="w-full max-w-md rounded-2xl border border-contested-red/70 bg-surface p-5 text-right shadow-2xl">
        <div className="flex items-center gap-2.5 text-rose-300">
          <AlertTriangle size={22} className="shrink-0" />
          <h2 className="font-editorial text-lg font-bold text-rose-100">{U9_AR.stabilityModalTitle}</h2>
        </div>

        <p className="mt-2.5 text-xs leading-relaxed text-slate-200">
          <Bidi>{U9_AR.stabilityModalWhy(stability, daysLeft)}</Bidi>
        </p>

        <div className="mt-3 rounded-xl border border-border bg-panel/85 p-3">
          <div className="text-xs font-bold text-amber-200">{U9_AR.stabilityModalHelpsTitle}</div>
          <ul className="mt-1.5 space-y-1 text-[11px] leading-relaxed text-slate-300">
            {U9_AR.stabilityModalHelps.map((tip, idx) => (
              <li key={idx}>• {tip}</li>
            ))}
          </ul>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-xl border border-rose-500/60 bg-rose-500/20 px-4 py-2 text-xs font-extrabold text-rose-100 transition hover:bg-rose-500/35"
          >
            {U9_AR.stabilityModalAck}
          </button>
        </div>
      </div>
    </div>
  );
}
