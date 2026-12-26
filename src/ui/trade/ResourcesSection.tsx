import { AlertTriangle, ArrowDownLeft, ArrowUpRight, ChevronDown, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { COUNTRIES, COUNTRY_INDEX_BY_ID, RESOURCES } from '../../data';
import { countryNameAr, moneyAr, TRADE_UI_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import { CountryMiniFlag } from '../../map/unitSprites';
import { listQuickImportOffers, QUICK_IMPORT_AMOUNT, STRATEGIC_RESOURCE_META, type StrategicResourceId } from '../../sim-core';
import { SellAndPledge } from '../SellAndPledge';
import { useSimStore } from '../store';
import { ResourceIcon } from './ResourceIcon';

const T = PANELS_AR.trade;
const signed = (v: number, digits = 1) => `${v > 0 ? '+' : ''}${v.toFixed(digits)}`;

/** Every nation that offers this resource to the buyer, the friendliest first. */
export function sellersOf(buyerId: string, resource: StrategicResourceId, relations: readonly number[]): number[] {
  return listQuickImportOffers(buyerId)
    .filter((o) => o.resource === resource)
    .map((o) => COUNTRY_INDEX_BY_ID[o.exporterId])
    .filter((i): i is number => i !== undefined)
    .sort((a, b) => (relations[b] ?? 0) - (relations[a] ?? 0));
}

/** The resources in a row; the chosen one shows its balance, its contracts and who sells it. */
export function ResourcesSection() {
  const playerCountry = useSimStore((s) => s.playerCountry);
  const detail = useSimStore((s) => s.playerDetail);
  const relations = useSimStore((s) => s.playerRelations);
  const treasury = useSimStore((s) => s.fields.treasury[s.playerCountry] ?? 0);
  const wars = useSimStore((s) => s.wars);
  const trades = useSimStore((s) => s.resourceTrades);
  const marketPrices = useSimStore((s) => s.marketPrices);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const [picked, setPicked] = useState<StrategicResourceId | null>(null);

  const resources = detail?.strategicResources ?? [];
  // Open on what the nation lacks most.
  const chosen =
    resources.find((r) => r.resource === picked) ?? resources.reduce((a, b) => (b.net < a.net ? b : a), resources[0]);
  if (!detail || !chosen) return null;

  const own = trades.filter((t) => t.active && (t.importerIndex === playerCountry || t.exporterIndex === playerCountry));
  const imports = own.filter((t) => t.importerIndex === playerCountry);
  const freeFactories = Math.max(
    1,
    detail.buildings.civilianFactory - imports.reduce((sum, t) => sum + t.civFactoriesAllocated, 0),
  );
  const blocked = (seller: number) =>
    detail.underSanctions ||
    detail.sanctionsImposedOn.includes(seller) ||
    detail.sanctionedBy.includes(seller) ||
    wars.some(
      (w) =>
        (w.attacker === playerCountry && w.defender === seller) || (w.defender === playerCountry && w.attacker === seller),
    );
  const name = STRATEGIC_RESOURCE_META[chosen.resource].nameAr;
  const price = detail.resourcePrices?.[chosen.resource] ?? 0;
  const cost = Math.round(QUICK_IMPORT_AMOUNT * price * 100) / 100;
  const sellers = sellersOf(COUNTRIES[playerCountry].countryId, chosen.resource, relations);
  const contracts = own.filter((t) => t.resource === chosen.resource);

  return (
    <div className="space-y-3">
      {detail.underSanctions && (
        <p className="flex items-center gap-2 rounded-lg border border-contested-red/60 bg-contested-red/12 px-2.5 py-2 text-[11px] font-bold text-rose-200">
          <AlertTriangle size={14} className="shrink-0" />
          {TRADE_UI_AR.sanctioned}
        </p>
      )}

      <div className="grid grid-cols-5 gap-1" role="tablist" aria-label={T.pick}>
        {resources.map((r) => {
          const on = r.resource === chosen.resource;
          return (
            <button
              key={r.resource}
              type="button"
              role="tab"
              aria-selected={on}
              data-resource={r.resource}
              onClick={() => setPicked(r.resource)}
              className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-1.5 text-[11px] transition duration-150 ${
                on ? 'border-gold bg-gold/18' : 'border-border bg-panel hover:border-gold/50'
              }`}
            >
              <ResourceIcon resource={r.resource} />
              <span className="font-bold leading-tight text-slate-100">{STRATEGIC_RESOURCE_META[r.resource].nameAr}</span>
              <span className={`font-mono font-bold tabular-nums ${r.net < 0 ? 'text-rose-300' : 'text-emerald-300'}`}>
                <Bidi>{signed(r.net)}</Bidi>
              </span>
              <span className="text-slate-400">{r.net < 0 ? T.deficit : r.net > 0 ? T.surplus : T.even}</span>
            </button>
          );
        })}
      </div>

      <section className="rounded-lg border border-border bg-panel/80 p-2.5 text-[11px]">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-amber-100">{name}</h3>
          <span className="text-slate-300"><Bidi>{T.price(moneyAr(price, 2))}</Bidi></span>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1 text-center">
          {(
            [
              [TRADE_UI_AR.production, chosen.prod.toFixed(1), 'text-emerald-300'],
              [TRADE_UI_AR.consumption, chosen.cons.toFixed(1), 'text-rose-300'],
              [TRADE_UI_AR.stockpile, `${chosen.stockpile.toFixed(0)}/${chosen.stockpileCap}`, 'text-slate-50'],
            ] as const
          ).map(([label, value, tone]) => (
            <div key={label} className="rounded-md bg-surface/80 py-1">
              <div className="text-slate-400">{label}</div>
              <div className={`font-mono text-xs font-bold tabular-nums ${tone}`}><Bidi>{value}</Bidi></div>
            </div>
          ))}
        </div>
      </section>

      {contracts.length > 0 && (
        <section className="space-y-1 text-[11px]">
          <h3 className="font-bold text-slate-200">{T.contracts}</h3>
          {contracts.map((t) => {
            const buying = t.importerIndex === playerCountry;
            return (
              <div key={t.id} className="flex items-center gap-2 rounded-md border border-border bg-panel px-2 py-1.5">
                {buying ? <ArrowDownLeft size={13} className="text-sky-300" /> : <ArrowUpRight size={13} className="text-emerald-300" />}
                <span className="flex-1 text-slate-100">
                  <Bidi>{`${buying ? T.incoming : T.outgoing} ${t.amount} · ${countryNameAr(buying ? t.exporterIndex : t.importerIndex)}`}</Bidi>
                </span>
                <span className={buying ? 'text-amber-300' : 'text-emerald-300'}>
                  <Bidi>{TRADE_UI_AR.perMonth(t.monthlyCostBillions)}</Bidi>
                </span>
                {buying && (
                  <button
                    type="button"
                    title={TRADE_UI_AR.cancel}
                    aria-label={TRADE_UI_AR.cancel}
                    onClick={() => sendCommand({ type: 'cancelResourceTrade', country: playerCountry, contractId: t.id })}
                    className="text-rose-300 hover:text-rose-200"
                  >
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </section>
      )}

      <section className="space-y-1 text-[11px]">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-200">{T.sellers(name)}</h3>
          <span className="text-slate-400">
            {TRADE_UI_AR.freeFactories} <strong className="text-emerald-300">{freeFactories}</strong>
          </span>
        </div>
        {sellers.length === 0 && <p className="text-slate-400">{T.noSellers}</p>}
        {sellers.map((seller) => {
          const problem = blocked(seller) ? TRADE_UI_AR.blocked : treasury < cost ? TRADE_UI_AR.noMoney : null;
          const rel = Math.round(relations[seller] ?? 0);
          return (
            <div key={seller} data-offer className="flex items-center gap-2 rounded-md border border-border bg-panel px-2 py-1.5">
              <CountryMiniFlag countryId={COUNTRIES[seller].countryId} fallbackColor={COUNTRIES[seller].mapColor} className="h-4 w-6 shrink-0 rounded-[2px]" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-slate-100">{countryNameAr(seller)}</span>
                <span className={problem ? 'text-rose-300' : rel < 0 ? 'text-rose-300' : 'text-slate-400'}>
                  <Bidi>{problem ?? T.relation(signed(rel, 0))}</Bidi>
                </span>
              </span>
              <button
                type="button"
                disabled={problem !== null}
                title={problem ?? undefined}
                onClick={() =>
                  sendCommand(
                    {
                      type: 'createResourceTrade',
                      country: playerCountry,
                      exporter: seller,
                      resource: chosen.resource,
                      amount: QUICK_IMPORT_AMOUNT,
                    },
                    TRADE_UI_AR.requested(QUICK_IMPORT_AMOUNT, name, countryNameAr(seller)),
                  )
                }
                className="rounded-md border border-gold/60 bg-gold/15 px-2 py-1 font-bold text-amber-100 hover:bg-gold/30 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Bidi>{`+${QUICK_IMPORT_AMOUNT} · ${TRADE_UI_AR.perMonth(cost)}`}</Bidi>
              </button>
            </div>
          );
        })}
      </section>

      <details className="group rounded-lg border border-border bg-panel/60">
        <summary className="flex cursor-pointer list-none items-center justify-between px-2.5 py-2 text-xs font-bold text-slate-200">
          {T.moreDeals}
          <ChevronDown size={14} className="transition group-open:rotate-180" />
        </summary>
        <div className="p-2 pt-0">
          <SellAndPledge />
        </div>
      </details>

      <section>
        <h3 className="mb-1 text-[11px] font-bold text-slate-200">{TRADE_UI_AR.prices}</h3>
        <div className="grid grid-cols-2 gap-1 text-[11px]">
          {RESOURCES.map((r, i) => (
            <div key={r.id} className="flex justify-between rounded-md border border-border bg-panel px-2 py-1">
              <span className="text-slate-400">{r.nameAr}</span>
              <strong className="text-slate-100"><Bidi>{`${(marketPrices[i] ?? r.basePrice).toFixed(1)} ${r.unitAr}`}</Bidi></strong>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
