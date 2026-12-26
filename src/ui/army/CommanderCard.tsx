import { Pause, Play, Shield, X } from 'lucide-react';
import type { DragEvent } from 'react';
import { COMMANDER_AR, divisionsAr, PLAIN_LABEL_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { getGeneralPortraitSrc, OfficerPortraitSvg, UnitSprite } from '../../map/unitSprites';
import type { MilitaryOfficer } from '../../sim-core';
import { officerName, splitRank, type CommanderStatus } from '../commanderCard';

const T = PANELS_AR.army;

export interface CommanderOrders {
  /** Why the attack cannot start now, or null. */
  attackProblem: string | null;
  attacking: boolean;
  hasPlan: boolean;
  onFront: () => void;
  onAttack: () => void;
  onPause: () => void;
  onDelete: () => void;
}

function OrderButton({
  label,
  title,
  tone,
  disabled,
  compact,
  onClick,
  children,
}: {
  label: string;
  title: string;
  tone: string;
  disabled?: boolean;
  compact?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={`flex h-6 items-center justify-center gap-1 rounded border px-1.5 text-[11px] font-bold transition duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${tone}`}
    >
      {children}
      {!compact && <span>{label}</span>}
    </button>
  );
}

/**
 * A commander with the orders for the troops under this officer: front, attack or stop, and cancel.
 * The marshal's card is larger and its orders go to the whole army.
 */
export function CommanderCard({
  officer,
  marshal,
  countryId,
  status,
  capacity,
  planText,
  selected,
  dropping,
  orders,
  onSelect,
  drag,
}: {
  officer: MilitaryOfficer;
  marshal?: boolean;
  countryId: string | undefined;
  status: CommanderStatus;
  capacity: string;
  planText?: string;
  selected: boolean;
  dropping?: boolean;
  orders: CommanderOrders;
  onSelect: () => void;
  drag?: {
    onDragOver: (e: DragEvent) => void;
    onDragLeave: () => void;
    onDrop: (e: DragEvent) => void;
  };
}) {
  const { rank, name } = splitRank(officer.nameAr);
  const tip = [
    `${rank || (marshal ? COMMANDER_AR.marshal : COMMANDER_AR.general)} ${name} · ${PLAIN_LABEL_AR.level(officer.level)}`,
    `${divisionsAr(status.divisions)} · ${status.order}`,
    `${COMMANDER_AR.readiness} ${status.readiness}% · ${COMMANDER_AR.supply} ${status.supply}%`,
    `${COMMANDER_AR.front}: ${status.front}`,
    ...(planText ? [planText] : []),
  ].join('\n');
  const frame = dropping
    ? 'border-emerald-400 bg-emerald-500/20'
    : marshal
      ? selected
        ? 'border-gold bg-gold/25'
        : 'border-gold/65 bg-surface/96'
      : selected
        ? 'border-sky-400 bg-sky-900/80'
        : 'border-border bg-surface/96 hover:border-slate-500';
  return (
    <div
      data-commander={marshal ? 'marshal' : 'general'}
      title={tip}
      {...drag}
      className={`flex shrink-0 items-center gap-2 rounded-lg p-1.5 shadow-xl transition duration-150 ${marshal ? 'border-2' : 'border'} ${frame}`}
    >
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        aria-label={`${officerName(officer.nameAr)}: ${marshal ? COMMANDER_AR.selectAll : COMMANDER_AR.selectOwn}`}
        className={`relative shrink-0 overflow-hidden rounded-md border bg-slate-900 ${
          marshal ? 'h-[72px] w-[60px] border-gold' : 'h-12 w-11 border-slate-500/80'
        }`}
      >
        <UnitSprite
          src={getGeneralPortraitSrc(Boolean(marshal), officer.id, officer.traits, countryId)}
          alt=""
          className="h-full w-full object-cover"
          fallback={<OfficerPortraitSvg isMarshal={marshal} />}
        />
        <span
          className={`absolute right-0 bottom-0 rounded-tl px-1 font-mono text-[11px] font-black tabular-nums text-slate-950 ${marshal ? 'bg-gold' : 'bg-sky-400'}`}
        >
          <Bidi>{capacity}</Bidi>
        </span>
      </button>
      <div className={`min-w-0 text-[11px] leading-4 ${marshal ? 'w-[176px]' : 'w-[104px]'}`}>
        <div className={`truncate font-bold ${marshal ? 'text-xs text-amber-100' : 'text-slate-100'}`}>
          {marshal && <span className="ml-1 text-gold">{COMMANDER_AR.marshal}</span>}
          {name}
        </div>
        <div className="truncate text-slate-300">
          <Bidi>{marshal ? `${status.order} · ${COMMANDER_AR.readiness} ${status.readiness}%` : status.order}</Bidi>
        </div>
        <div className="mt-0.5 flex gap-1">
          <OrderButton
            label={T.front}
            title={marshal ? T.frontAllTitle : COMMANDER_AR.frontTitle}
            tone="border-border bg-panel text-slate-200 hover:border-gold/70"
            onClick={orders.onFront}
            compact={!marshal}
          >
            <Shield size={12} className="text-sky-300" />
          </OrderButton>
          {orders.attacking ? (
            <OrderButton
              label={T.pause}
              title={marshal ? T.pauseAll : T.pauseTitle}
              tone="border-tension-amber/70 bg-tension-amber/20 text-amber-200 hover:bg-tension-amber/35"
              onClick={orders.onPause}
              compact={!marshal}
            >
              <Pause size={12} />
            </OrderButton>
          ) : (
            <OrderButton
              label={T.attack}
              title={orders.attackProblem ?? (marshal ? T.attackAll : T.attackTitle)}
              tone="border-emerald-500/60 bg-emerald-500/18 text-emerald-200 hover:bg-emerald-500/35"
              disabled={orders.attackProblem !== null}
              onClick={orders.onAttack}
              compact={!marshal}
            >
              <Play size={12} />
            </OrderButton>
          )}
          <OrderButton
            label={T.cancel}
            title={orders.hasPlan ? (marshal ? T.cancelAll : T.cancelTitle) : T.noPlan}
            tone="border-border bg-panel text-rose-300 hover:border-contested-red"
            disabled={!orders.hasPlan}
            onClick={orders.onDelete}
            compact={!marshal}
          >
            <X size={12} />
          </OrderButton>
        </div>
      </div>
    </div>
  );
}
