import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Compass, X } from 'lucide-react';
import { UI_AR } from '../i18n/ar';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

export function QuickGuideCard() {
  const dismissed = useSimStore((s) => s.quickGuideDismissed);
  const dismiss = useSimStore((s) => s.dismissQuickGuide);
  const causalityOpen = useSimStore((s) => s.causalityOpen);
  const guide = useSimStore((s) => s.guideProgress);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const newspaperHistory = useSimStore((s) => s.newspaperHistory);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const setLedgerOpen = useSimStore((s) => s.setLedgerOpen);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setInspectorTab = useSimStore((s) => s.setInspectorTab);

  const [collapsed, setCollapsed] = useState(false);

  if (dismissed || causalityOpen) return null;

  const pickedFocus =
    guide.pickedFocus ||
    Boolean(playerDetail?.activeFocus) ||
    (playerDetail?.completedFocuses.length ?? 0) > 0;
  const adjustedBudget = guide.adjustedBudget;
  const answeredNews = guide.answeredNews || newspaperHistory.length > 0;
  const checkedLedger = guide.checkedLedger;

  const steps = [
    {
      id: 'focus',
      done: pickedFocus,
      label: 'اختر أول قرار من الشجرة',
      onClick: () => setFocusTreeOpen(true),
    },
    {
      id: 'budget',
      done: adjustedBudget,
      label: 'اضبط الميزانية الثلاثية',
      onClick: () => {
        selectCountry(playerCountry);
        setInspectorTab('economy');
      },
    },
    {
      id: 'news',
      done: answeredNews,
      label: 'استجب لأول خبر عاجل',
      onClick: undefined,
    },
    {
      id: 'ledger',
      done: checkedLedger,
      label: 'تفقّد ترتيبك في سجل الدول',
      onClick: () => setLedgerOpen(true),
    },
  ];

  const doneCount = steps.filter((s) => s.done).length;

  return (
    <section
      aria-label={UI_AR.quickGuide}
      className="fixed top-[160px] left-3 z-20 w-[252px] max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-sky-400/35 bg-[#0b1120]/90 shadow-xl backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <Compass size={14} className="shrink-0 text-sky-400" />
          <span className="text-xs font-extrabold text-slate-100">{UI_AR.quickGuide}</span>
          <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">
            {doneCount}/4
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'توسيع الدليل' : 'طي الدليل'}
            className="flex h-6 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-400 hover:text-slate-100"
          >
            {collapsed ? <ChevronDown size={13} /> : <ChevronUp size={13} />}
          </button>
          <button
            type="button"
            onClick={dismiss}
            aria-label={UI_AR.close}
            className="flex h-6 w-6 items-center justify-center rounded border border-slate-700/80 bg-slate-900 text-slate-400 hover:border-rose-400/50 hover:text-rose-200"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-1.5 p-2.5">
          {steps.map((step) => (
            <button
              key={step.id}
              type="button"
              disabled={!step.onClick}
              onClick={step.onClick}
              className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-1.5 text-right text-[11px] transition ${
                step.done
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200 line-through opacity-80'
                  : step.onClick
                    ? 'border-slate-800 bg-slate-900/80 text-slate-200 hover:border-sky-400/50 hover:bg-slate-800/90'
                    : 'cursor-default border-slate-800/70 bg-slate-900/55 text-slate-300'
              }`}
            >
              {step.done ? (
                <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
              ) : (
                <Circle size={13} className="shrink-0 text-slate-500" />
              )}
              <span className="truncate font-semibold"><Bidi>{step.label}</Bidi></span>
            </button>
          ))}
          {doneCount === 4 && (
            <div className="pt-0.5 text-center text-[10px] font-bold text-emerald-300">
              أحسنت! أصبحت جاهزاً لقيادة حملتك.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
