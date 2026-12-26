import { Check, Package, ShoppingCart } from 'lucide-react';
import type { ReactNode } from 'react';
import { PURCHASE_UI_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { UnitSprite } from '../../map/unitSprites';
import { EQUIPMENT_DEFS, getPurchaseCostB, type CountryDetailView, type EquipmentType } from '../../sim-core';
import { deliveryDays, IMPORT_PREMIUM } from '../../sim-core/imports';
import { fmtNum } from '../designer/tooltips';
import { stockLine } from '../stockNeeds';

const T = PANELS_AR.stock;

export interface StockGroup {
  id: string;
  titleAr: string;
  icon: ReactNode;
  image: string;
  items: { type: EquipmentType; shortAr: string; buyBatch: number }[];
}

/** The army's stock: what is there, what the divisions lack, what is made each month, what is short. */
export function StockpileSection({
  detail,
  groups,
  isPlayer,
  procurementMul,
  renderIcon,
  onBuy,
  extra,
}: {
  detail: CountryDetailView;
  groups: StockGroup[];
  isPlayer: boolean;
  procurementMul: number;
  renderIcon: (type: EquipmentType) => ReactNode;
  onBuy: (type: EquipmentType, amount: number) => void;
  /** Rows added under a group, by group id. */
  extra?: Record<string, ReactNode>;
}) {
  const short = groups.flatMap((g) => g.items).filter((i) => stockLine(detail, i.type).missing > 0);
  return (
    <section className="space-y-2.5">
      <div
        className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-[11px] font-bold ${
          short.length > 0 ? 'border-tension-amber/70 bg-tension-amber/15 text-amber-200' : 'border-air-green/60 bg-air-green/12 text-emerald-200'
        }`}
      >
        {short.length > 0 ? <Package size={14} /> : <Check size={14} />}
        <Bidi>{short.length > 0 ? T.shortOf(short.map((i) => i.shortAr).join('، ')) : T.allGood}</Bidi>
      </div>
      <p className="text-[11px] leading-snug text-slate-400"><Bidi>{T.explain}</Bidi></p>

      {groups.map((group) => (
        <div key={group.id} className="overflow-hidden rounded-xl border border-border bg-panel/80">
          <div className="flex items-center gap-2 border-b border-border bg-surface/70 px-2.5 py-1 text-xs font-bold text-amber-100">
            {group.icon}
            <span className="flex-1">{group.titleAr}</span>
            <UnitSprite src={group.image} alt="" className="h-8 w-16 rounded object-cover" fallback={<span />} />
          </div>
          <table className="w-full table-fixed text-[11px]">
            <thead className="text-slate-400">
              <tr>
                <th className="w-[112px]" />
                <th className="py-1 font-normal">{T.stock}</th>
                <th className="font-normal">{T.need}</th>
                <th className="font-normal">{T.perMonth}</th>
                <th className="font-normal">{T.missing}</th>
              </tr>
            </thead>
            {group.items.map(({ type, shortAr, buyBatch }) => {
              const line = stockLine(detail, type);
              const landlocked = Boolean(EQUIPMENT_DEFS[type].isNaval && !detail.isCoastal);
              return (
                <tbody key={type} data-stock={type} className="border-t border-border/70">
                  <tr className="font-mono tabular-nums">
                    <td className="px-2 pt-1.5 font-sans font-bold text-slate-100">
                      <span className="flex items-center gap-1.5">
                        {renderIcon(type)}
                        <span className="truncate" title={EQUIPMENT_DEFS[type].nameAr}>{shortAr}</span>
                      </span>
                    </td>
                    <td className="pt-1.5 text-center text-xs font-bold text-slate-50"><Bidi>{fmtNum(line.stock)}</Bidi></td>
                    <td className="pt-1.5 text-center text-slate-300"><Bidi>{line.need > 0 ? fmtNum(line.need) : '—'}</Bidi></td>
                    <td className={`pt-1.5 text-center ${line.perMonth > 0 ? 'text-emerald-300' : 'text-slate-500'}`}>
                      <Bidi>{line.perMonth > 0 ? `+${line.perMonth.toFixed(line.perMonth < 10 ? 1 : 0)}` : '0'}</Bidi>
                    </td>
                    <td className={`pt-1.5 text-center font-bold ${line.missing > 0 ? 'text-rose-300' : 'text-slate-500'}`}>
                      <Bidi>{line.missing > 0 ? fmtNum(line.missing) : '—'}</Bidi>
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="px-2 pb-1.5">
                      <span className="flex items-center justify-between gap-2 text-slate-400">
                        <span className={line.monthsToFill === null ? 'text-rose-300' : ''}>
                          <Bidi>
                            {[
                              line.onTheWay > 0 ? T.onTheWay(line.onTheWay) : '',
                              line.missing > 0 ? (line.monthsToFill === null ? T.never : T.fillsIn(line.monthsToFill)) : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Bidi>
                        </span>
                        {isPlayer && (
                          <button
                            type="button"
                            disabled={landlocked}
                            title={landlocked ? T.landlocked : PURCHASE_UI_AR.title(deliveryDays(type))}
                            onClick={() => onBuy(type, buyBatch)}
                            className="flex shrink-0 items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 font-bold text-amber-200 hover:border-gold/70 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ShoppingCart size={11} />
                            <Bidi>
                              {landlocked ? T.landlocked : PURCHASE_UI_AR.buy(buyBatch, getPurchaseCostB(type, buyBatch, procurementMul * IMPORT_PREMIUM))}
                            </Bidi>
                          </button>
                        )}
                      </span>
                    </td>
                  </tr>
                </tbody>
              );
            })}
          </table>
          {extra?.[group.id]}
        </div>
      ))}
    </section>
  );
}
