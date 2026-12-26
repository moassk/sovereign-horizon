import {
  AlertTriangle,
  ArrowLeftRight,
  Award,
  Factory,
  Flag,
  FlaskConical,
  Hammer,
  Handshake,
  Landmark,
  Lightbulb,
  Lock,
  Newspaper,
  Package,
  Scale,
  Shield,
  Swords,
  Truck,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { MENU_STRIP_AR } from '../i18n/ar';
import { PANELS_AR } from '../i18n/panelsAr';
import { Bidi } from '../i18n/numberFormat';
import { INTERNAL_COLLAPSE_DAYS, type CountryDetailView, type NewspaperEvent } from '../sim-core';
import { useUnitLens } from './LensBar';
import { useSimStore, type SidePanelId } from './store';

export interface MenuStripAlertState {
  noFocus: boolean;
  idleFactories: boolean;
  idleDivisionIds: number[];
  lowSupplyCount: number;
  lowSupply: boolean;
  unreadNewsCount: number;
}

/** Computes the 5 non-pausing alerts displayed beside the menu strip. */
export function menuStripAlerts(
  detail: CountryDetailView | null,
  newsInbox: NewspaperEvent[],
): MenuStripAlertState {
  if (!detail) {
    return {
      noFocus: false,
      idleFactories: false,
      idleDivisionIds: [],
      lowSupplyCount: 0,
      lowSupply: false,
      unreadNewsCount: newsInbox.length,
    };
  }
  const idleDivisionIds = detail.divisions
    .filter((d) => d.generalId === null && !d.targetZoneId)
    .map((d) => d.id);
  const lowSupplyCount = detail.divisions.filter((d) => d.supplyStatus < 60).length;
  const supplyPct = detail.supplyThroughput <= 1.5 ? detail.supplyThroughput * 100 : detail.supplyThroughput;
  return {
    noFocus: !detail.activeFocus,
    idleFactories:
      detail.buildQueue.length === 0 && detail.buildingSlotsUsed < detail.buildingSlotsMax,
    idleDivisionIds,
    lowSupplyCount,
    lowSupply: lowSupplyCount > 0 || supplyPct < 60,
    unreadNewsCount: newsInbox.length,
  };
}

interface MenuItemProps {
  icon: ReactNode;
  label: string;
  tip: string;
  active?: boolean;
  locked?: boolean;
  badge?: string | number | null;
  onClick: () => void;
}

function MenuButton({ icon, label, tip, active, locked, badge, onClick }: MenuItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={tip}
      aria-label={locked ? `${label} (${MENU_STRIP_AR.soon})` : label}
      aria-pressed={active || undefined}
      className={`group relative flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2 text-[11px] font-bold transition duration-150 ${
        locked
          ? 'cursor-not-allowed border-border/70 bg-surface/60 text-slate-500 hover:border-slate-600'
          : active
            ? 'border-gold/75 bg-gold/20 text-amber-100'
            : 'border-border/80 bg-surface/85 text-slate-200 hover:border-gold/60 hover:bg-surface'
      }`}
    >
      <span className="relative flex shrink-0 items-center justify-center">
        {icon}
        {locked && (
          <Lock
            size={9}
            className="absolute -bottom-1 -left-1 rounded-full bg-surface text-amber-400"
          />
        )}
      </span>
      <span className="hidden whitespace-nowrap min-[1800px]:inline">{label}</span>
      {badge !== undefined && badge !== null && (
        <span className="rounded bg-panel px-1 font-mono text-[11px] tabular-nums text-sky-200">
          <Bidi>{badge}</Bidi>
        </span>
      )}
    </button>
  );
}

interface AlertButtonProps {
  icon: ReactNode;
  label: string;
  count?: number;
  tone: 'amber' | 'rose' | 'gold' | 'sky';
  onClick: () => void;
}

const ALERT_TONE: Record<AlertButtonProps['tone'], string> = {
  amber: 'border-tension-amber/70 bg-tension-amber/15 text-amber-300 hover:bg-tension-amber/30',
  rose: 'border-contested-red/70 bg-contested-red/15 text-rose-300 hover:bg-contested-red/30',
  gold: 'border-gold/75 bg-gold/18 text-amber-200 hover:bg-gold/30',
  sky: 'border-sky-400/60 bg-sky-500/15 text-sky-200 hover:bg-sky-500/30',
};

function AlertButton({ icon, label, count, tone, onClick }: AlertButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`flex h-7 shrink-0 items-center gap-1 rounded-full border px-2 text-[11px] font-bold transition duration-150 ${ALERT_TONE[tone]}`}
    >
      {icon}
      {count !== undefined && count > 0 && (
        <span className="font-mono text-[11px] tabular-nums">
          <Bidi>{count}</Bidi>
        </span>
      )}
    </button>
  );
}

/**
 * 40 px secondary menu strip sitting directly under the 56 px top bar.
 * Houses the 10 primary nation-management entries on the right and 5 non-pausing
 * alert icons on the left.
 */
export function MenuStrip() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const fields = useSimStore((s) => s.fields);
  const victory = useSimStore((s) => s.victory);
  const newsInbox = useSimStore((s) => s.newsInbox);
  const focusTreeOpen = useSimStore((s) => s.focusTreeOpen);
  const influenceMarketOpen = useSimStore((s) => s.influenceMarketOpen);
  const activeSidePanel = useSimStore((s) => s.activeSidePanel);
  const selectedCountry = useSimStore((s) => s.selectedCountry);

  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const setInfluenceMarketOpen = useSimStore((s) => s.setInfluenceMarketOpen);
  const setActiveSidePanel = useSimStore((s) => s.setActiveSidePanel);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const setUnitLens = useUnitLens((s) => s.setLens);
  const setNewsInboxOpen = useSimStore((s) => s.setNewsInboxOpen);

  const activeFocus = playerDetail?.activeFocus;
  const focusPct = activeFocus
    ? Math.round((activeFocus.daysDone / Math.max(1, activeFocus.durationDays)) * 100)
    : null;
  const alerts = menuStripAlerts(playerDetail, newsInbox);
  const stability = Math.round(fields.stability[playerCountry] ?? 100);
  const stabilityWarn = stability <= 20;
  const collapseDaysLeft =
    stability < 10
      ? Math.max(0, INTERNAL_COLLAPSE_DAYS - (victory.lowStabilityDays ?? 0))
      : null;
  const M = MENU_STRIP_AR.items;
  const A = MENU_STRIP_AR.alerts;

  const toggleSidePanel = (panel: SidePanelId) => {
    if (panel === 'diplomacy' && selectedCountry === null) {
      selectCountry(playerCountry);
    }
    setActiveSidePanel(activeSidePanel === panel ? null : panel);
  };

  return (
    <nav
      aria-label={MENU_STRIP_AR.navLabel}
      className="fixed top-14 right-0 left-0 z-[29] flex h-10 items-center justify-between gap-2 border-b border-border bg-panel/95 px-2.5 shadow-md backdrop-blur-md"
    >
      {/* Right (RTL start): 10 primary menu buttons */}
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        {playerDetail?.palestine && (
          <MenuButton
            icon={<Flag size={14} className="text-emerald-300" />}
            label={PANELS_AR.palestine.menu}
            tip={PANELS_AR.palestine.menuTip}
            active={activeSidePanel === 'palestine'}
            onClick={() => toggleSidePanel('palestine')}
          />
        )}
        <MenuButton
          icon={<Scale size={14} className="text-violet-300" />}
          label={M.policies.label}
          tip={M.policies.tip}
          active={activeSidePanel === 'policies'}
          onClick={() => toggleSidePanel('policies')}
        />
        <MenuButton
          icon={<Landmark size={14} className="text-sky-400" />}
          label={M.tree.label}
          tip={M.tree.tip}
          active={focusTreeOpen}
          badge={focusPct !== null ? `${focusPct}%` : null}
          onClick={() => setFocusTreeOpen(!focusTreeOpen)}
        />
        <MenuButton
          icon={<FlaskConical size={14} className="text-cyan-300" />}
          label={M.research.label}
          tip={M.research.tip}
          active={activeSidePanel === 'research'}
          badge={
            playerDetail?.research && playerDetail.research.slotsUsed > 0
              ? `${playerDetail.research.slotsUsed}/${playerDetail.research.slots}`
              : null
          }
          onClick={() => toggleSidePanel('research')}
        />
        <MenuButton
          icon={<Handshake size={14} className="text-emerald-300" />}
          label={M.diplomacy.label}
          tip={M.diplomacy.tip}
          active={activeSidePanel === 'diplomacy'}
          onClick={() => toggleSidePanel('diplomacy')}
        />
        <MenuButton
          icon={<ArrowLeftRight size={14} className="text-amber-300" />}
          label={M.trade.label}
          tip={M.trade.tip}
          active={influenceMarketOpen || activeSidePanel === 'trade'}
          onClick={() => setInfluenceMarketOpen(!influenceMarketOpen)}
        />
        <MenuButton
          icon={<Hammer size={14} className="text-orange-300" />}
          label={M.construction.label}
          tip={M.construction.tip}
          active={activeSidePanel === 'construction'}
          onClick={() => toggleSidePanel('construction')}
        />
        <MenuButton
          icon={<Factory size={14} className="text-slate-200" />}
          label={M.production.label}
          tip={M.production.tip}
          active={activeSidePanel === 'production'}
          onClick={() => toggleSidePanel('production')}
        />
        <MenuButton
          icon={<Shield size={14} className="text-emerald-400" />}
          label={M.recruitment.label}
          tip={M.recruitment.tip}
          active={activeSidePanel === 'recruitment'}
          onClick={() => toggleSidePanel('recruitment')}
        />
        <MenuButton
          icon={<Package size={14} className="text-cyan-300" />}
          label={M.stockpile.label}
          tip={M.stockpile.tip}
          active={activeSidePanel === 'stockpile'}
          onClick={() => toggleSidePanel('stockpile')}
        />
        <MenuButton
          icon={<Award size={14} className="text-gold" />}
          label={M.commanders.label}
          tip={M.commanders.tip}
          active={activeSidePanel === 'commanders'}
          onClick={() => toggleSidePanel('commanders')}
        />
      </div>

      {/* Left (RTL end): 5 non-pausing alert icons */}
      <div
        aria-label={MENU_STRIP_AR.alertsLabel}
        className="flex shrink-0 items-center gap-1.5"
      >
        {stabilityWarn && (
          <AlertButton
            icon={<AlertTriangle size={13} />}
            label={A.lowStability(stability, collapseDaysLeft)}
            count={collapseDaysLeft !== null ? collapseDaysLeft : undefined}
            tone="rose"
            onClick={() => setActiveSidePanel('policies')}
          />
        )}
        {alerts.noFocus && (
          <AlertButton
            icon={<Lightbulb size={13} />}
            label={A.noFocus}
            tone="amber"
            onClick={() => setFocusTreeOpen(true)}
          />
        )}
        {alerts.idleFactories && (
          <AlertButton
            icon={<Hammer size={13} />}
            label={A.idleFactories}
            tone="amber"
            onClick={() => setActiveSidePanel('construction')}
          />
        )}
        {alerts.idleDivisionIds.length > 0 && (
          <AlertButton
            icon={<Swords size={13} />}
            label={A.idleDivisions(alerts.idleDivisionIds.length)}
            count={alerts.idleDivisionIds.length}
            tone="sky"
            onClick={() => selectDivisions(alerts.idleDivisionIds, null)}
          />
        )}
        {alerts.lowSupply && (
          <AlertButton
            icon={<Truck size={13} />}
            label={A.lowSupply(alerts.lowSupplyCount)}
            count={alerts.lowSupplyCount > 0 ? alerts.lowSupplyCount : undefined}
            tone="rose"
            onClick={() => setUnitLens('supply')}
          />
        )}
        {alerts.unreadNewsCount > 0 && (
          <AlertButton
            icon={<Newspaper size={13} />}
            label={A.unreadNews(alerts.unreadNewsCount)}
            count={alerts.unreadNewsCount}
            tone="gold"
            onClick={() => setNewsInboxOpen(true)}
          />
        )}
      </div>
    </nav>
  );
}
