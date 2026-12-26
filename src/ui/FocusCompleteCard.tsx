import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Landmark, X } from 'lucide-react';
import { COUNTRIES, getCountryProfile } from '../data';
import { NATION_TREES } from '../data/trees';
import { U7_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { UnitSprite } from '../map/unitSprites';
import { playUiSfx } from './audio';
import { useSimStore } from './store';

interface CompletedNotice {
  id: string;
  name: string;
  effects: string;
  icon: string;
}

/**
 * The decision that has just finished, or null. Loading a save or jumping in time brings many days
 * at once: those decisions are old news and get no card.
 */
export function freshDecision(before: ReadonlySet<string>, now: readonly string[], daysPassed: number): string | null {
  if (daysPassed < 0 || daysPassed > 31) return null;
  return now.find((id) => !before.has(id)) ?? null;
}

/**
 * Non-pausing corner celebration card when a decision tree node completes:
 * displays its image, two lines + real effects, plays a sound, and offers "اختر التالي".
 */
export function FocusCompleteCard() {
  const phase = useSimStore((s) => s.phase);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const completed = useSimStore((s) => s.playerDetail?.completedFocuses);
  const sfxEnabled = useSimStore((s) => s.sfxEnabled);
  const sfxVolume = useSimStore((s) => s.sfxVolume);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);

  const day = useSimStore((s) => s.day);
  const prevRef = useRef<Set<string> | null>(null);
  const prevDayRef = useRef(day);
  const [notice, setNotice] = useState<CompletedNotice | null>(null);

  useEffect(() => {
    if (phase !== 'playing' || !completed) {
      prevRef.current = null;
      return;
    }
    if (prevRef.current === null) {
      prevRef.current = new Set(completed);
      prevDayRef.current = day;
      return;
    }
    const newlyDone = freshDecision(prevRef.current, completed, day - prevDayRef.current);
    prevRef.current = new Set(completed);
    prevDayRef.current = day;
    if (!newlyDone) return;

    const country = COUNTRIES[playerCountry];
    if (!country) return;
    const treeNode = NATION_TREES[country.countryId]?.decisions.find((d) => d.id === newlyDone);
    const profileNode = getCountryProfile(country.countryId).focusTree.find((f) => f.id === newlyDone);

    playUiSfx('confirm', sfxEnabled, sfxVolume);
    setNotice({
      id: newlyDone,
      name: treeNode?.name ?? profileNode?.nameAr ?? newlyDone,
      effects: treeNode?.gives ?? profileNode?.effectSummaryAr.join(' · ') ?? '',
      icon: treeNode?.icon ?? 'focus_27',
    });
  }, [phase, completed, day, playerCountry, sfxEnabled, sfxVolume]);

  // Once the next decision is under way the card has done its job.
  const nextStarted = useSimStore((s) => Boolean(s.playerDetail?.activeFocus));
  useEffect(() => {
    if (nextStarted) setNotice(null);
  }, [nextStarted]);

  if (!notice) return null;

  return (
    <aside
      dir="rtl"
      role="status"
      aria-live="polite"
      className="fixed bottom-24 left-4 z-35 w-80 rounded-xl border border-emerald-400/65 bg-surface/96 p-3 shadow-2xl backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
          <CheckCircle2 size={14} />
          <span>{U7_AR.finishedTitle}</span>
        </div>
        <button
          type="button"
          onClick={() => setNotice(null)}
          aria-label="إغلاق"
          className="text-slate-400 hover:text-slate-100"
        >
          <X size={13} />
        </button>
      </div>

      <div className="mt-2 flex items-start gap-2.5">
        <UnitSprite
          src={`/assets/focus/${notice.icon}.webp`}
          alt={notice.name}
          className="h-12 w-12 shrink-0 rounded-lg border border-emerald-400/50 object-cover"
          fallback={
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-emerald-400/50 bg-panel text-emerald-300">
              <Landmark size={18} />
            </div>
          }
        />
        <div className="min-w-0 flex-1">
          <div className="line-clamp-1 text-xs font-extrabold text-slate-50">{notice.name}</div>
          {notice.effects && (
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-emerald-200/90">
              <Bidi>{notice.effects}</Bidi>
            </p>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex justify-end">
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            setFocusTreeOpen(true);
          }}
          className="flex items-center gap-1.5 rounded-lg border border-gold/60 bg-gold/20 px-3 py-1 text-[11px] font-bold text-amber-100 transition hover:bg-gold/35"
        >
          <Landmark size={12} />
          <span>{U7_AR.chooseNext}</span>
        </button>
      </div>
    </aside>
  );
}
