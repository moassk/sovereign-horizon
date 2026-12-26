import { useEffect, useState } from 'react';
import { Newspaper, PauseCircle, X } from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatSimDateAr, NEWS_AR, U9_AR, UI_AR } from '../i18n/ar';
import type { NewspaperCategory, NewspaperEvent } from '../sim-core';
import { PANELS_AR } from '../i18n/panelsAr';
import { ESCAPE_PRIORITY, registerKey } from './keyboard';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

const CATEGORY_TONE: Record<NewspaperCategory, string> = {
  dilemma: 'text-amber-300',
  economy: 'text-rose-300',
  war: 'text-red-300',
  unsc: 'text-indigo-300',
  industry: 'text-emerald-300',
  geopolitics: 'text-sky-300',
  deterrence: 'text-rose-300',
  crisis: 'text-amber-300',
};

/** News that asks the player to choose; only this opens by itself and pauses. */
export function newsNeedsDecision(news: Pick<NewspaperEvent, 'choices'> & { needsDecision?: boolean }): boolean {
  return typeof news.needsDecision === 'boolean' ? news.needsDecision : news.choices.length > 1;
}

/** Plain-language notes for the terms a choice mentions. */
export function termNotes(news: Pick<NewspaperEvent, 'choices'>): string[] {
  const text = news.choices.map((c) => `${c.effectsSummaryAr} ${c.descAr}`).join(' ');
  return [
    ...(/دين/.test(text) ? [NEWS_AR.debtNote] : []),
    ...(/تحفيز/.test(text) ? [NEWS_AR.stimulusNote] : []),
  ];
}

interface SheetProps {
  news: NewspaperEvent;
  /** Buttons under the article: the choices, or "next / close". */
  children: React.ReactNode;
  headerExtra?: React.ReactNode;
}

/** One newspaper page. */
export function NewspaperSheet({ news, children, headerExtra }: SheetProps) {
  const actor = COUNTRIES[news.countryIndex]?.nameAr ?? NEWS_AR.worldOrder;
  const notes = termNotes(news);
  return (
    <div
      dir="rtl"
      className="flex max-h-[calc(100vh-32px)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-gold/55 bg-surface text-right shadow-2xl"
    >
      <header className="shrink-0 border-b-4 border-double border-gold/45 bg-panel px-6 py-3 text-center">
        <h2 className="font-editorial text-3xl font-bold text-amber-100">{UI_AR.worldNewspaper}</h2>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 text-[11px] text-slate-400">
          <span>
            {NEWS_AR.issue} <span className="font-mono tabular-nums">{news.id}</span>
          </span>
          <span>{formatSimDateAr(news.day)}</span>
          <span>{actor}</span>
          <span className={`font-bold ${CATEGORY_TONE[news.category]}`}>{NEWS_AR.categories[news.category]}</span>
          {headerExtra}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
        <article>
          <h3 className="font-editorial text-2xl font-bold leading-snug text-slate-50"><Bidi>{news.headlineAr}</Bidi></h3>
          <p className="mt-1 font-editorial text-base text-amber-200/90"><Bidi>{news.subheadlineAr}</Bidi></p>
          <p className="mt-3 border-t border-border pt-3 text-sm leading-loose text-slate-300"><Bidi>{news.bodyAr}</Bidi></p>
        </article>
        {notes.length > 0 && (
          <aside className="mt-3 space-y-1 rounded-lg border border-border bg-panel px-3 py-2 text-[11px] leading-relaxed text-slate-300">
            {notes.map((note) => (
              <p key={note}><Bidi>{note}</Bidi></p>
            ))}
          </aside>
        )}
        <div className="mt-4 space-y-2">{children}</div>
      </div>
    </div>
  );
}

/** The effects of a choice, one chip per effect. */
function EffectChips({ summary }: { summary: string }) {
  if (!summary.trim()) return null;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-1">
      <span className="text-[11px] font-bold text-gold">{PANELS_AR.effect}:</span>
      {summary.split('·').map((part) => (
        <span key={part} className="rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] text-sky-200">
          <bdi>{part.trim()}</bdi>
        </span>
      ))}
    </span>
  );
}

export function NewspaperModal() {
  const active = useSimStore((s) => s.activeNewspaper);
  const inbox = useSimStore((s) => s.newsInbox);
  const phase = useSimStore((s) => s.phase);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const autoPause = useSimStore((s) => s.autoPauseNewspaper);
  const setAutoPause = useSimStore((s) => s.setAutoPauseNewspaper);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const fileNews = useSimStore((s) => s.fileNews);
  const dropNews = useSimStore((s) => s.dropNews);
  const reading = useSimStore((s) => s.newsInboxOpen);
  const setReading = useSimStore((s) => s.setNewsInboxOpen);
  const wars = useSimStore((s) => s.wars);
  const speed = useSimStore((s) => s.speed);
  const setSpeed = useSimStore((s) => s.setSpeed);
  const [cornerNotice, setCornerNotice] = useState<NewspaperEvent | null>(null);

  const decision = active && newsNeedsDecision(active) ? active : null;
  const current = reading ? inbox[0] : undefined;

  // Ordinary news goes behind the icon at once (plus a brief non-pausing corner notice).
  // E1 sends decision_done_ and stability_warning_ as single-button news; those already have
  // dedicated UI cards (FocusCompleteCard & StabilityWarningModal), so skip the duplicate corner notice.
  useEffect(() => {
    if (!active || newsNeedsDecision(active) || phase !== 'playing') return;
    const key = active.key ?? '';
    const hasDedicatedCard = key.startsWith('decision_done_') || key.startsWith('stability_warning_');
    if (!key.startsWith('stability_warning_')) {
      fileNews(active);
    }
    if (!hasDedicatedCard) {
      setCornerNotice(active);
    }
    const only = active.choices[0];
    if (only) {
      sendCommand({ type: 'resolveNewspaperChoice', country: playerCountry, eventId: active.id, choiceId: only.id });
    }
  }, [active?.id, phase]);

  useEffect(() => {
    if (!cornerNotice) return;
    const t = setTimeout(() => setCornerNotice(null), 5000);
    return () => clearTimeout(t);
  }, [cornerNotice?.id]);

  useEffect(() => {
    if (inbox.length === 0) setReading(false);
  }, [inbox.length]);

  // Escape closes the news being read; a decision keeps the screen until it is answered.
  const open = Boolean(decision || current);
  useEffect(() => {
    if (!open) return;
    return registerKey(
      'Escape',
      () => {
        // The settings and the nations' ledger open above the news: Escape belongs to them first.
        const { settingsOpen, ledgerOpen } = useSimStore.getState();
        if (settingsOpen || ledgerOpen) return false;
        setReading(false);
        return true;
      },
      ESCAPE_PRIORITY.WIDE_MODAL + 50,
    );
  }, [open]);

  const atWar = wars.some((w) => w.attacker === playerCountry || w.defender === playerCountry);
  const capWarSpeed = (category: NewspaperCategory) => {
    if (category === 'war' && atWar && speed > 2) {
      setSpeed(2);
    }
  };

  if (phase !== 'playing') return null;

  return (
    <>
      {cornerNotice && !open && (
        <button
          type="button"
          dir="rtl"
          onClick={() => {
            setCornerNotice(null);
            setReading(true);
          }}
          className="fixed top-[104px] left-24 z-30 flex max-w-xs items-center gap-2 rounded-xl border border-gold/55 bg-surface/96 px-3 py-2 text-right text-[11px] shadow-xl backdrop-blur-md transition hover:border-gold"
        >
          <Newspaper size={14} className="shrink-0 text-gold" />
          <span className="truncate font-bold text-slate-100">
            {U9_AR.newsCornerPrefix} {cornerNotice.headlineAr}
          </span>
        </button>
      )}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={UI_AR.worldNewspaper}
        >
          {decision ? (
            <NewspaperSheet
              news={decision}
              headerExtra={
                <label className="flex cursor-pointer items-center gap-1">
                  <input
                    type="checkbox"
                    checked={autoPause}
                    onChange={(e) => setAutoPause(e.target.checked)}
                    className="accent-gold"
                  />
                  <PauseCircle size={12} className="text-gold" />
                  {NEWS_AR.autoPause}
                </label>
              }
            >
              <div className="text-xs font-bold text-slate-300">{NEWS_AR.choose}</div>
              {decision.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  onClick={() => {
                    sendCommand(
                      {
                        type: 'resolveNewspaperChoice',
                        country: playerCountry,
                        eventId: decision.id,
                        choiceId: choice.id,
                      },
                      NEWS_AR.adopted(choice.labelAr),
                    );
                    capWarSpeed(decision.category);
                  }}
                  className="block w-full rounded-lg border border-border bg-panel p-3 text-right transition duration-150 hover:border-gold/70"
                >
                  <span className="block text-sm font-bold text-slate-100">{choice.labelAr}</span>
                  <span className="mt-0.5 block text-[11px] text-slate-400"><Bidi>{choice.descAr}</Bidi></span>
                  <EffectChips summary={choice.effectsSummaryAr} />
                </button>
              ))}
            </NewspaperSheet>
          ) : (
            current && (
              <NewspaperSheet news={current}>
                {current.choices[0] && <EffectChips summary={current.choices[0].effectsSummaryAr} />}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setReading(false)}
                    className="flex items-center gap-1 rounded-lg border border-border bg-panel px-3 py-1.5 text-xs font-bold text-slate-300 transition duration-150 hover:border-gold/60"
                  >
                    <X size={12} />
                    {NEWS_AR.later}
                  </button>
                  <button
                    type="button"
                    onClick={() => dropNews(current.id)}
                    className="rounded-lg border border-gold/60 bg-gold/15 px-4 py-1.5 text-xs font-bold text-amber-100 transition duration-150 hover:bg-gold/30"
                  ><Bidi>
                    {inbox.length > 1 ? NEWS_AR.next(inbox.length - 1) : NEWS_AR.done}
                  </Bidi></button>
                </div>
              </NewspaperSheet>
            )
          )}
        </div>
      )}
    </>
  );
}
