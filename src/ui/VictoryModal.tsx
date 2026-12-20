import { Sparkles, Trophy } from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatGdpAr, formatSimDateAr } from '../i18n/ar';
import { useSimStore } from './store';

export function VictoryModal() {
  const victory = useSimStore((s) => s.victory);
  const victoryDismissed = useSimStore((s) => s.victoryDismissed);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  const fields = useSimStore((s) => s.fields);
  const dismissVictory = useSimStore((s) => s.dismissVictory);

  if (!victory.achieved || victoryDismissed) return null;

  const country = COUNTRIES[playerCountry];
  const pathTitle =
    victory.path === 'economic' ? 'مسار الهيمنة الاقتصادية' : 'مسار القوة الإقليمية العظمى';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0b1120] p-6 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/50 bg-amber-500/15 text-amber-300">
          <Trophy size={30} />
        </div>
        <h2 className="mt-4 text-xl font-extrabold text-amber-200">تحقق النصر الاستراتيجي!</h2>
        <p className="mt-1 text-sm font-bold text-slate-100">
          {country.nameAr} — {pathTitle}
        </p>
        <p className="mt-2 text-xs text-slate-400">تاريخ الإنجاز: {formatSimDateAr(day)}</p>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs">
          <div>
            <div className="text-[10px] text-slate-400">الناتج المحلي</div>
            <div className="font-bold text-sky-300">{formatGdpAr(fields.gdpBillions[playerCountry])}</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">الاستقرار</div>
            <div className="font-bold text-emerald-300">{Math.round(fields.stability[playerCountry])}%</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">القرارات</div>
            <div className="font-bold text-amber-300">{victory.completedFocusCount}</div>
          </div>
        </div>

        <button
          type="button"
          onClick={dismissVictory}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-amber-500 to-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 transition hover:brightness-110"
        >
          <Sparkles size={16} />
          <span>متابعة اللعب الحر</span>
        </button>
      </div>
    </div>
  );
}
