import { Factory, Pause, Play } from 'lucide-react';
import { ANTI_SHIP_COST_B } from '../sim-core/weapons';
import { PRODUCTION_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { EQUIPMENT_DEFS } from '../sim-core/equipment';
import { NAVAL_ITEMS } from '../sim-core/production';
import { EQUIPMENT_TYPES, type EquipmentType } from '../sim-core/types';
import { useSimStore } from './store';

/** Factory lines, their efficiency, and the imports still on the way. */
export function ProductionLines() {
  const detail = useSimStore((s) => s.playerDetail);
  const country = useSimStore((s) => s.playerCountry);
  const sendCommand = useSimStore((s) => s.sendCommand);
  if (!detail?.factoryLines) return null;
  const importOnly = new Set(detail.importOnly);

  return (
    <section data-panel="production" className="space-y-2 rounded-xl border border-slate-700/80 bg-slate-900/85 p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-orange-200">
        <Factory size={14} />
        {PRODUCTION_AR.title}
      </div>
      <p className="text-[11px] text-slate-400">{PRODUCTION_AR.hint}</p>
      <ul className="space-y-1">
        {detail.factoryLines.map((line, index) => (
          <li key={index} className="flex items-center gap-2 text-[11px]">
            <button
              type="button"
              title={line.active ? PRODUCTION_AR.stop : PRODUCTION_AR.start}
              onClick={() => sendCommand({ type: 'setLineActive', country, line: index, active: !line.active })}
              className="shrink-0 text-slate-400 hover:text-amber-200"
            >
              {line.active ? <Pause size={12} /> : <Play size={12} />}
            </button>
            <select
              aria-label={PRODUCTION_AR.change}
              title={PRODUCTION_AR.change}
              value={line.item}
              onChange={(e) =>
                sendCommand({ type: 'setLineItem', country, line: index, item: e.target.value as EquipmentType })
              }
              className="min-w-0 flex-1 rounded border border-slate-700 bg-slate-950 px-1 py-0.5 text-slate-200"
            >
              {EQUIPMENT_TYPES.filter((t) => NAVAL_ITEMS.has(t) === NAVAL_ITEMS.has(line.item)).map((t) => (
                <option key={t} value={t} disabled={importOnly.has(t) && t !== line.item}>
                  {EQUIPMENT_DEFS[t].nameAr}
                </option>
              ))}
            </select>
            <span className={`w-20 shrink-0 text-end ${line.allowed && line.active ? 'text-emerald-300' : 'text-slate-500'}`}>
              <Bidi>
                {!line.allowed ? PRODUCTION_AR.importOnly : line.active ? `${line.efficiency}%` : PRODUCTION_AR.idle}
              </Bidi>
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => sendCommand({ type: 'upgradeAntiShip', country })}
        title={PRODUCTION_AR.antiShipHint}
        className="rounded border border-slate-700 px-2 py-0.5 text-[11px] font-bold text-sky-200 hover:border-sky-400"
      >
        <Bidi>{PRODUCTION_AR.antiShip(ANTI_SHIP_COST_B)}</Bidi>
      </button>
      {(detail.importContracts?.length ?? 0) > 0 && (
        <div className="space-y-0.5 border-t border-slate-800 pt-1.5 text-[11px] text-slate-300">
          <div className="font-bold text-sky-200">{PRODUCTION_AR.imports}</div>
          {detail.importContracts!.map((k, i) => (
            <div key={i} className="flex justify-between gap-2">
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
