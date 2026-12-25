import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { EQUIPMENT_DEFS } from '../sim-core/equipment';
import { LEASE_FEE_B, LEASE_MONTHS, LICENSE_COST_B, LICENSE_MIN_RELATIONS, TRANSFER_COST_B, TRANSFER_MIN_RELATIONS } from '../sim-core/leases';
import type { EquipmentType } from '../sim-core/types';
import { PLEDGE_AR, countryNameAr } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import { COUNTRIES, COUNTRY_INDEX_BY_ID } from '../data';
import { PLEDGE_AMOUNT, PLEDGE_MONTHS, type PledgeAsset } from '../sim-core/pledges';
import { STRATEGIC_RESOURCE_META } from '../sim-core/strategicResources';
import { STRATEGIC_RESOURCES, type StrategicResourceId } from '../sim-core/types';
import { useSimStore } from './store';

const PARTNERS = ['USA', 'RUS', 'CHN', 'GBR', 'FRA', 'DEU', 'JPN', 'IND', 'SAU', 'BRA', 'AUS', 'CAN'];
const SALE_AMOUNT = 8;
const selectClass = 'w-full rounded border border-slate-700 bg-slate-950 px-1 py-1 text-[11px] text-slate-200';

/** Selling a resource, or paying for one with a factory or company instead of cash. */
export function SellAndPledge() {
  const country = useSimStore((s) => s.playerCountry);
  const detail = useSimStore((s) => s.playerDetail);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const trades = useSimStore((s) => s.resourceTrades);
  const [partnerId, setPartnerId] = useState('USA');
  const [resource, setResource] = useState<StrategicResourceId>('oil');
  const [asset, setAsset] = useState<PledgeAsset>('civilianFactory');
  const partner = COUNTRY_INDEX_BY_ID[partnerId]!;

  const assetName = PLEDGE_AR.assets[asset];
  const partnerName = countryNameAr(partner);
  const resourceName = STRATEGIC_RESOURCE_META[resource].nameAr;
  const sales = trades.filter((t) => t.active && t.exporterIndex === country);
  const leases = detail?.leases ?? [];
  const pledges = detail?.pledges ?? [];
  const relations = useSimStore((s) => s.playerRelations[partner]);

  return (
    <section data-panel="pledge" className="space-y-2.5 rounded-lg border border-border bg-panel/60 p-2.5 text-[11px]">
      <h3 className="text-xs font-extrabold text-slate-100">{PLEDGE_AR.title}</h3>
      <div className="grid grid-cols-3 gap-1.5">
        <label className="space-y-0.5 text-slate-400">
          <span className="block">{PLEDGE_AR.partner}</span>
          <select className={selectClass} value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
            {PARTNERS.filter((id) => COUNTRY_INDEX_BY_ID[id] !== country).map((id) => (
              <option key={id} value={id}>
                {COUNTRIES[COUNTRY_INDEX_BY_ID[id]!]!.nameAr}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-0.5 text-slate-400">
          <span className="block">{PLEDGE_AR.resource}</span>
          <select className={selectClass} value={resource} onChange={(e) => setResource(e.target.value as StrategicResourceId)}>
            {STRATEGIC_RESOURCES.map((r) => (
              <option key={r} value={r}>
                {STRATEGIC_RESOURCE_META[r].nameAr}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-0.5 text-slate-400">
          <span className="block">{PLEDGE_AR.asset}</span>
          <select className={selectClass} value={asset} onChange={(e) => setAsset(e.target.value as PledgeAsset)}>
            {(['civilianFactory', 'militaryFactory', 'company'] as const).map((a) => (
              <option key={a} value={a}>
                {PLEDGE_AR.assets[a]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {relations !== undefined && (
        <div className={relations < 0 ? 'text-rose-300' : 'text-slate-300'}>
          <Bidi>{PLEDGE_AR.relations(relations)}</Bidi>
        </div>
      )}
      <Deal
        hint={PLEDGE_AR.sellHint}
        onClick={() =>
          sendCommand(
            { type: 'sellResource', country, importer: partner, resource, amount: SALE_AMOUNT },
            PLEDGE_AR.sold(resourceName, partnerName),
          )
        }
      >
        {PLEDGE_AR.sell(SALE_AMOUNT, (detail?.resourcePrices?.[resource] ?? 0) * SALE_AMOUNT)}
      </Deal>
      <Deal
        hint={PLEDGE_AR.pledgeHint}
        onClick={() =>
          sendCommand({ type: 'pledgeForResource', country, partner, resource, asset }, PLEDGE_AR.pledged(assetName, partnerName))
        }
      >
        {PLEDGE_AR.pledge(PLEDGE_AMOUNT, PLEDGE_MONTHS)}
      </Deal>
      <Deal
        hint={PLEDGE_AR.rentHint(LEASE_MONTHS)}
        onClick={() => sendCommand({ type: 'rentCapacity', country, lessor: partner, asset }, PLEDGE_AR.rentOrdered(assetName, partnerName))}
      >
        {PLEDGE_AR.rent(LEASE_FEE_B)}
      </Deal>
      <Deal
        hint={PLEDGE_AR.transferHint(TRANSFER_MIN_RELATIONS)}
        onClick={() => sendCommand({ type: 'buyTechTransfer', country, seller: partner }, PLEDGE_AR.transferred)}
      >
        {PLEDGE_AR.transfer(TRANSFER_COST_B)}
      </Deal>
      {(detail?.importOnly?.length ?? 0) > 0 && (
        <div>
          <select
            aria-label={PLEDGE_AR.license(LICENSE_COST_B)}
            value=""
            className={selectClass}
            onChange={(e) => {
              const item = e.target.value as EquipmentType;
              sendCommand({ type: 'buyLicense', country, seller: partner, item }, PLEDGE_AR.licensed(EQUIPMENT_DEFS[item].nameAr));
            }}
          >
            <option value="" disabled>
              {PLEDGE_AR.license(LICENSE_COST_B)}
            </option>
            {detail!.importOnly!.map((item) => (
              <option key={item} value={item}>
                {EQUIPMENT_DEFS[item].nameAr}
              </option>
            ))}
          </select>
          <p className="mt-0.5 leading-snug text-slate-400">{PLEDGE_AR.licenseHint(LICENSE_MIN_RELATIONS)}</p>
        </div>
      )}

      <div className="space-y-1 border-t border-slate-800 pt-2 text-slate-300">
        <div className="font-bold text-slate-200">{PLEDGE_AR.runningTitle}</div>
        {sales.length + leases.length + pledges.length === 0 && <div className="text-slate-500">{PLEDGE_AR.none}</div>}
        {sales.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-2">
            <span>
              <Bidi>
                {PLEDGE_AR.sale(t.amount, STRATEGIC_RESOURCE_META[t.resource].nameAr, countryNameAr(t.importerIndex), t.monthlyCostBillions)}
              </Bidi>
            </span>
            <button
              type="button"
              title={PLEDGE_AR.cancel}
              onClick={() => sendCommand({ type: 'cancelResourceTrade', country, contractId: t.id })}
              className="shrink-0 text-rose-400 hover:text-rose-300"
            >
              <Trash2 size={11} />
            </button>
          </div>
        ))}
        {leases.map((l, i) => (
          <div key={`lease-${i}`}>
            <Bidi>{PLEDGE_AR.rented(PLEDGE_AR.assets[l.asset], countryNameAr(l.lessor), l.monthsLeft)}</Bidi>
          </div>
        ))}
        {pledges.map((p, i) => (
          <div key={i}>
            <Bidi>
              {PLEDGE_AR.running(
                PLEDGE_AR.assets[p.asset],
                countryNameAr(p.owner === country ? p.partner : p.owner),
                STRATEGIC_RESOURCE_META[p.resource].nameAr,
                p.amount,
                p.monthsLeft,
                p.owner === country,
              )}
            </Bidi>
          </div>
        ))}
      </div>
    </section>
  );
}

/** One deal: its button, and in plain words what it does and needs. */
function Deal({ hint, onClick, children }: { hint: string; onClick: () => void; children: string }) {
  return (
    <div>
      <button
        type="button"
        onClick={onClick}
        className="w-full rounded border border-slate-700 bg-slate-950/60 px-2 py-1 text-right font-bold text-sky-200 transition duration-150 hover:border-sky-400"
      >
        <Bidi>{children}</Bidi>
      </button>
      <p className="mt-0.5 leading-snug text-slate-400">
        <Bidi>{hint}</Bidi>
      </p>
    </div>
  );
}
