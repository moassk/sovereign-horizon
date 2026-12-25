import { RotateCcw, Skull, Sparkles, Trophy } from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatGdpAr, formatSimDateAr, UI_AR, PLAIN_LABEL_AR } from '../i18n/ar';
import { DEFEAT_REASON_LABELS_AR, VICTORY_PATH_LABELS_AR } from '../sim-core';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

export function VictoryModal() {
  const victory = useSimStore((s) => s.victory);
  const victoryDismissed = useSimStore((s) => s.victoryDismissed);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const day = useSimStore((s) => s.day);
  const fields = useSimStore((s) => s.fields);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const continueFreeplay = useSimStore((s) => s.continueFreeplay);
  const startNewCampaign = useSimStore((s) => s.startNewCampaign);

  if (victory.outcome === 'ongoing' || victoryDismissed) return null;
  // E2B: military defeat makes the player a subject state and never ends the campaign.
  if (victory.outcome === 'defeat' && victory.defeatReason === 'military_collapse') return null;

  const isVictory = victory.outcome === 'victory';
  const country = COUNTRIES[playerCountry];
  const winnerName =
    victory.winnerCountryIndex >= 0 && victory.winnerCountryIndex < COUNTRIES.length
      ? COUNTRIES[victory.winnerCountryIndex].nameAr
      : '';

  const headline = isVictory ? 'تحقق النصر الاستراتيجي!' : 'نهاية الحملة — هزيمة استراتيجية';
  const subtitle = isVictory
    ? `${country.nameAr} — مسار ${victory.path !== 'none' ? VICTORY_PATH_LABELS_AR[victory.path] : 'السيادة'}`
    : victory.defeatReason === 'ai_victory' && winnerName
      ? `تفوّقت ${winnerName} في مسار ${victory.path !== 'none' ? VICTORY_PATH_LABELS_AR[victory.path] : 'السيادة'} قبل دولتك`
      : `${country.nameAr} — ${victory.defeatReason !== 'none' ? DEFEAT_REASON_LABELS_AR[victory.defeatReason] : 'سقوط الحملة'}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label={UI_AR.campaignEnd}
    >
      <div
        className={`w-full max-w-lg rounded-2xl border bg-[#0b1120] p-6 text-center shadow-2xl ${
          isVictory ? 'border-amber-400/55' : 'border-rose-500/55'
        }`}
      >
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border ${
            isVictory
              ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
              : 'border-rose-500/50 bg-rose-500/15 text-rose-300'
          }`}
        >
          {isVictory ? <Trophy size={30} /> : <Skull size={30} />}
        </div>

        <div className="mt-2 text-[11px] font-bold tracking-wide text-slate-400">{UI_AR.campaignEnd}</div>
        <h2 className={`mt-1 text-xl font-extrabold ${isVictory ? 'text-amber-200' : 'text-rose-200'}`}>
          {headline}
        </h2>
        <p className="mt-1 text-sm font-bold text-slate-100"><Bidi>{subtitle}</Bidi></p>
        <p className="mt-1.5 text-xs text-slate-400">تاريخ الحسم: {formatSimDateAr(day)}</p>

        {/* Campaign Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs">
          <div>
            <div className="text-[11px] text-slate-400">الناتج المحلي</div>
            <div className="font-bold text-sky-300"><Bidi>{formatGdpAr(fields.gdpBillions[playerCountry])}</Bidi></div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">الترتيب العالمي</div>
            <div className="font-bold text-amber-300">#{victory.gdpRank}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">الاستقرار</div>
            <div className="font-bold text-emerald-300"><Bidi>{Math.round(fields.stability[playerCountry])}%</Bidi></div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">الصناعة الدفاعية</div>
            <div className="font-bold text-emerald-300">{PLAIN_LABEL_AR.level(playerDetail?.industryLevel ?? 0)}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">القرارات المنجزة</div>
            <div className="font-bold text-sky-200">{victory.completedFocusCount}</div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">الحروب المكتسبة</div>
            <div className="font-bold text-rose-300">{victory.warsWon}</div>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={startNewCampaign}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-sm font-extrabold text-slate-100 transition hover:border-sky-400/60 hover:bg-slate-800"
          >
            <RotateCcw size={16} />
            <span>حملة جديدة</span>
          </button>
          <button
            type="button"
            onClick={continueFreeplay}
            className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-extrabold text-slate-950 transition hover:brightness-110 ${
              isVictory
                ? 'bg-gradient-to-l from-amber-500 to-emerald-500'
                : 'bg-gradient-to-l from-sky-400 to-indigo-400'
            }`}
          >
            <Sparkles size={16} />
            <span>استمرار في اللعب الحر</span>
          </button>
        </div>
      </div>
    </div>
  );
}
