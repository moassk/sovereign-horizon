import {
  AlertTriangle,
  Bell,
  Coins,
  FlaskConical,
  Fuel,
  Hammer,
  Handshake,
  Lightbulb,
  Newspaper,
  Package,
  Siren,
  Swords,
  Truck,
  Users,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { MENU_STRIP_AR, U9_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { INTERNAL_COLLAPSE_DAYS } from '../../sim-core';
import { useUnitLens } from '../LensBar';
import { zoneCrowds } from '../crowding';
import { menuStripAlerts } from '../menuStripAlerts';
import { useBuildTab } from '../buildTab';
import { useSimStore } from '../store';
import { buildAlerts, type Alert, type AlertId } from './buildAlerts';

const T = PANELS_AR.alerts;

const ICON: Record<AlertId, LucideIcon> = {
  stability: AlertTriangle,
  ceasefire: Handshake,
  money: Coins,
  crisis: Siren,
  supply: Truck,
  crowded: Users,
  fuel: Fuel,
  power: Zap,
  stock: Package,
  tree: Lightbulb,
  research: FlaskConical,
  build: Hammer,
  divisions: Swords,
  news: Newspaper,
};

const TONE: Record<Alert['tone'], string> = {
  danger: 'border-contested-red bg-contested-red/20 text-rose-200 hover:bg-contested-red/35',
  warn: 'border-tension-amber/70 bg-tension-amber/15 text-amber-200 hover:bg-tension-amber/30',
  info: 'border-sky-400/60 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30',
};

/**
 * The one place for alerts, at the left of the menu strip: a bell with the whole list, then one icon
 * for each alert. The headline of a fresh piece of news shows here for a few seconds; nothing pauses.
 */
export function AlertsBar() {
  const detail = useSimStore((s) => s.playerDetail);
  const newsInbox = useSimStore((s) => s.newsInbox);
  const stability = useSimStore((s) => Math.round(s.fields.stability[s.playerCountry] ?? 100));
  const lowStabilityDays = useSimStore((s) => s.victory.lowStabilityDays ?? 0);
  const crises = useSimStore((s) => s.crises);
  const setUnitLens = useUnitLens((s) => s.setLens);
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const root = useRef<HTMLDivElement | null>(null);
  // The simulation clears and refreshes `fields` in place, so a new delta must redraw the bar.
  void useSimStore((s) => s.dataVersion);

  const latest = newsInbox.at(-1);
  const seen = useRef(latest?.id ?? -1);
  useEffect(() => {
    if (!latest || latest.id === seen.current) return;
    seen.current = latest.id;
    // A finished decision has its own card.
    if ((latest.key ?? '').startsWith('decision_done_')) return;
    setFresh(latest.headlineAr);
    const timer = setTimeout(() => setFresh(null), 5000);
    return () => clearTimeout(timer);
  }, [latest?.id]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const alerts = buildAlerts({
    detail,
    newsInbox,
    stability,
    collapseDaysLeft: stability < 10 ? Math.max(0, INTERNAL_COLLAPSE_DAYS - lowStabilityDays) : null,
    crises,
  });

  const act = (id: AlertId) => {
    const st = useSimStore.getState();
    setOpen(false);
    switch (id) {
      case 'stability':
      case 'money':
        return st.setActiveSidePanel('policies');
      case 'ceasefire':
        return st.setWarsOpen(true);
      case 'crisis':
        st.setActiveSidePanel(null);
        st.setInspectorTab('overview');
        return st.selectCountry(st.playerCountry);
      case 'supply':
        return setUnitLens('supply');
      case 'crowded': {
        const full = new Set(zoneCrowds(detail).filter((z) => z.crowded).map((z) => z.zoneId));
        return st.selectDivisions((detail?.divisions ?? []).filter((d) => full.has(d.zoneId)).map((d) => d.id), null);
      }
      case 'fuel':
        return st.setInfluenceMarketOpen(true);
      case 'stock':
        return st.setActiveSidePanel('stockpile');
      case 'tree':
        return st.setFocusTreeOpen(true);
      case 'research':
        return st.setActiveSidePanel('research');
      case 'power':
        useBuildTab.getState().setTab('power');
        return st.setActiveSidePanel('construction');
      case 'build':
        useBuildTab.getState().setTab('construction');
        return st.setActiveSidePanel('construction');
      case 'divisions':
        return st.selectDivisions(menuStripAlerts(detail, newsInbox).idleDivisionIds, null);
      case 'news':
        return st.setNewsInboxOpen(true);
    }
  };

  const worst = alerts.some((a) => a.tone === 'danger') ? 'danger' : alerts.some((a) => a.tone === 'warn') ? 'warn' : 'info';
  return (
    <div ref={root} aria-label={MENU_STRIP_AR.alertsLabel} className="relative flex shrink-0 items-center gap-1">
      {fresh && (
        <button
          type="button"
          onClick={() => act('news')}
          className="flex h-7 max-w-[300px] items-center gap-1.5 rounded-full border border-gold/70 bg-gold/15 px-2.5 text-[11px] font-bold text-amber-100"
        >
          <Newspaper size={13} className="shrink-0" />
          <span className="truncate"><Bidi>{`${U9_AR.newsCornerPrefix} ${fresh}`}</Bidi></span>
        </button>
      )}
      {alerts.map((a) => {
        const Icon = ICON[a.id];
        return (
          <button
            key={a.id}
            type="button"
            data-alert={a.id}
            title={a.text}
            aria-label={a.text}
            onClick={() => act(a.id)}
            className={`flex h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-bold transition duration-150 ${TONE[a.tone]}`}
          >
            <Icon size={13} />
            {a.count !== undefined && a.count > 0 && <span className="font-mono tabular-nums"><Bidi>{a.count}</Bidi></span>}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title={T.title}
        className={`mr-1 flex h-7 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold ${
          alerts.length > 0 ? TONE[worst] : 'border-border bg-surface text-slate-400'
        }`}
      >
        <Bell size={13} />
        <span className="font-mono tabular-nums">{alerts.length}</span>
      </button>
      {open && (
        <div
          role="region"
          aria-label={T.title}
          className="absolute top-9 left-0 w-[320px] space-y-1 rounded-xl border border-gold/50 bg-surface/98 p-2 text-[11px] shadow-2xl"
        >
          <div className="px-1 text-xs font-bold text-amber-100">{T.title}</div>
          {alerts.length === 0 && <p className="px-1 text-slate-400">{T.none}</p>}
          {alerts.map((a) => {
            const Icon = ICON[a.id];
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => act(a.id)}
                className={`flex w-full items-center gap-2 rounded-lg border px-2 py-1.5 text-right font-bold ${TONE[a.tone]}`}
              >
                <Icon size={14} className="shrink-0" />
                <span className="flex-1 leading-snug text-slate-100"><Bidi>{a.text}</Bidi></span>
                <span className="shrink-0">{T.open}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
