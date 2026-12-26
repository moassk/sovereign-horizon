import { ChevronDown, Factory, Pause, Play } from 'lucide-react';
import { PRODUCTION_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { PANELS_AR } from '../i18n/panelsAr';
import { UnitSprite } from '../map/unitSprites';
import { EQUIPMENT_DEFS } from '../sim-core/equipment';
import { NAVAL_ITEMS } from '../sim-core/production';
import { EQUIPMENT_TYPES, type EquipmentType } from '../sim-core/types';
import { ANTI_SHIP_COST_B } from '../sim-core/weapons';
import { fmtNum } from './designer/tooltips';
import { stockLine } from './stockNeeds';
import { useSimStore } from './store';

const T = PANELS_AR.production;

/** Our own drawings of what each line makes. */
const IMAGE: Record<EquipmentType, string> = {
  infantryGear: 'infantry',
  armor: 'tank_western',
  artillery: 'artillery',
  supportGear: 'engineer_vehicle',
  antiTank: 'at_vehicle',
  antiAir: 'sam_launcher',
  warships: 'warship',
  transportShips: 'transport_ship',
  fighters: 'fighter',
  casBombers: 'cas_bomber',
  transportPlanes: 'transport_plane',
  multirole: 'fighter_multirole',
  attackHeli: 'heli_attack',
  transportHeli: 'heli_transport',
};

/** One row for each working line: what it makes, how well, how much a month, and whether it is enough. */
export function ProductionLines() {
  const detail = useSimStore((s) => s.playerDetail);
  const country = useSimStore((s) => s.playerCountry);
  const sendCommand = useSimStore((s) => s.sendCommand);
  if (!detail?.factoryLines) return null;
  const importOnly = new Set(detail.importOnly);
  const lines = detail.factoryLines.map((line, index) => ({ line, index }));
  const local = lines.filter(({ line }) => line.allowed);
  const abroad = lines.filter(({ line }) => !line.allowed);
  // Several lines may make the same item: each shows its share of the month's output.
  const sharesOf = (item: EquipmentType) => Math.max(1, local.filter(({ line }) => line.active && line.item === item).length);

  const itemSelect = (index: number, item: EquipmentType) => (
    <select
      aria-label={PRODUCTION_AR.change}
      title={PRODUCTION_AR.change}
      value={item}
      onChange={(e) => sendCommand({ type: 'setLineItem', country, line: index, item: e.target.value as EquipmentType })}
      className="min-w-0 flex-1 truncate rounded border border-border bg-surface px-1 py-0.5 text-[11px] font-bold text-slate-100"
    >
      {EQUIPMENT_TYPES.filter((t) => NAVAL_ITEMS.has(t) === NAVAL_ITEMS.has(item)).map((t) => (
        <option key={t} value={t} disabled={importOnly.has(t) && t !== item}>
          {EQUIPMENT_DEFS[t].nameAr}
        </option>
      ))}
    </select>
  );

  return (
    <section data-panel="production" className="space-y-1.5 text-[11px]">
      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-100">
        <Factory size={14} />
        <span className="flex-1">{T.title}</span>
        <span className="text-[11px] font-normal text-slate-300">
          <Bidi>{T.making(local.filter(({ line }) => line.active).length)}</Bidi>
        </span>
      </div>
      <p className="text-slate-400">{T.efficiencyHint}</p>
      {local.map(({ line, index }) => {
        const stock = stockLine(detail, line.item);
        const monthly = line.active ? stock.perMonth / sharesOf(line.item) : 0;
        return (
          <div key={index} data-line={line.item} className="flex items-center gap-2 rounded-lg border border-border bg-panel/85 p-1.5">
            <UnitSprite
              src={`/assets/units/${IMAGE[line.item]}.webp`}
              alt=""
              className={`h-11 w-14 shrink-0 rounded bg-surface object-contain ${line.active ? '' : 'opacity-40 grayscale'}`}
              fallback={<span className="flex h-11 w-14 shrink-0 items-center justify-center rounded bg-surface"><Factory size={14} /></span>}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                {itemSelect(index, line.item)}
                <span className={`shrink-0 font-mono text-xs font-bold tabular-nums ${line.active ? 'text-emerald-300' : 'text-slate-400'}`}>
                  <Bidi>{line.active ? T.perMonth(`+${monthly < 10 ? monthly.toFixed(1) : fmtNum(monthly)}`) : T.stopped}</Bidi>
                </span>
              </div>
              <div className="mt-1 flex items-center gap-1.5" title={`${T.efficiency}: ${line.efficiency}%`}>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <span className="block h-full bg-gold" style={{ width: `${Math.min(100, line.efficiency)}%` }} />
                </span>
                <span className="font-mono tabular-nums text-slate-300"><Bidi>{line.efficiency}%</Bidi></span>
              </div>
              <div className={stock.missing > 0 ? 'text-rose-300' : 'text-slate-400'}>
                <Bidi>{stock.missing > 0 ? T.missing(fmtNum(stock.missing)) : T.enough}</Bidi>
              </div>
            </div>
            <button
              type="button"
              title={line.active ? PRODUCTION_AR.stop : PRODUCTION_AR.start}
              aria-label={line.active ? PRODUCTION_AR.stop : PRODUCTION_AR.start}
              onClick={() => sendCommand({ type: 'setLineActive', country, line: index, active: !line.active })}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-border bg-surface text-slate-200 hover:border-gold/70"
            >
              {line.active ? <Pause size={12} /> : <Play size={12} />}
            </button>
          </div>
        );
      })}

      {abroad.length > 0 && (
        <details className="group rounded-lg border border-border bg-panel/60">
          <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-1.5 font-bold text-slate-300">
            <Bidi>{T.importOnly(abroad.length)}</Bidi>
            <ChevronDown size={14} className="transition group-open:rotate-180" />
          </summary>
          <div className="space-y-1 p-2 pt-0">
            <p className="text-slate-400">{T.importOnlyHint}</p>
            {abroad.map(({ line, index }) => (
              <div key={index} className="flex items-center gap-2">
                {itemSelect(index, line.item)}
                <span className="text-slate-400">{PRODUCTION_AR.importOnly}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      <button
        type="button"
        onClick={() => sendCommand({ type: 'upgradeAntiShip', country })}
        title={PRODUCTION_AR.antiShipHint}
        className="w-full rounded-lg border border-border bg-panel px-2 py-1.5 font-bold text-sky-200 hover:border-sky-400"
      >
        <Bidi>{PRODUCTION_AR.antiShip(ANTI_SHIP_COST_B)}</Bidi>
      </button>
      {(detail.importContracts?.length ?? 0) > 0 && (
        <div className="space-y-0.5 rounded-lg border border-border bg-panel/80 p-2">
          <div className="font-bold text-sky-200">{PRODUCTION_AR.imports}</div>
          {detail.importContracts!.map((k, i) => (
            <div key={i} className="flex justify-between gap-2 text-slate-300">
              <span className="truncate">{EQUIPMENT_DEFS[k.item].nameAr}</span>
              <span className="shrink-0">
                <Bidi>{PRODUCTION_AR.arriving(k.amount, k.daysLeft)}</Bidi>
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
