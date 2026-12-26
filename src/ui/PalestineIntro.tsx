import { useEffect } from 'react';
import { create } from 'zustand';
import { PANELS_AR } from '../i18n/panelsAr';
import { WideModal } from './components/WideModal';
import { useSimStore } from './store';

/** The opening page of a Palestine campaign: shown once on its first day, and again from the panel. */
export const usePalestineIntro = create<{ open: boolean; show: () => void; hide: () => void }>((set) => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}));

const T = PANELS_AR.palestine;

export function PalestineIntro() {
  const { open, show, hide } = usePalestineIntro();
  const view = useSimStore((s) => s.playerDetail?.palestine);
  const isPalestine = Boolean(view);

  // This component lives only while a campaign is on, so it mounts at each new start.
  useEffect(() => {
    if (isPalestine && useSimStore.getState().day === 0) show();
    return hide;
  }, [isPalestine]);

  if (!view) return null;
  return (
    <WideModal
      open={open}
      title={T.introTitle}
      onClose={hide}
      footer={
        <button
          type="button"
          onClick={hide}
          className="w-full rounded-lg bg-gold py-2 text-sm font-extrabold text-slate-950 transition duration-150 hover:brightness-110"
        >
          {T.introStart}
        </button>
      }
    >
      <p className="text-sm text-slate-200">{T.introLead}</p>
      <ol className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
        {view.background.map((e) => (
          <li key={e.date} className="flex items-baseline gap-3 border-b border-border/70 pb-1.5 text-xs">
            <span dir="ltr" className="w-20 shrink-0 text-left font-mono font-bold tabular-nums text-gold">{e.date}</span>
            <span className="leading-relaxed text-slate-200">{e.textAr}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 rounded-lg border border-gold/50 bg-gold/10 p-3 text-xs leading-relaxed">
        <strong className="text-amber-100">{T.introGoalTitle}: </strong>
        <span className="text-slate-200">{T.introGoal}</span>
        <p className="mt-1 text-slate-300">{T.introWhere}</p>
      </div>
    </WideModal>
  );
}
