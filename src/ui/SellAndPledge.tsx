import { useState } from 'react';
import { EQUIPMENT_DEFS } from '../sim-core/equipment';
import { LEASE_FEE_B, LICENSE_COST_B, TRANSFER_COST_B } from '../sim-core/leases';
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
const selectClass = 'rounded border border-slate-700 bg-slate-950 px-1 py-0.5 text-[11px] text-slate-200';
const buttonClass = 'rounded border border-slate-700 px-2 py-0.5 text-[11px] font-bold text-sky-200 hover:border-sky-400';

/** Selling a resource, or paying for one with a factory or company instead of cash. */
export function SellAndPledge() {
  const country = useSimStore((s) => s.playerCountry);
  const detail = useSimStore((s) => s.playerDetail);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const [partnerId, setPartnerId] = useState('USA');
  const [resource, setResource] = useState<StrategicResourceId>('oil');
  const [asset, setAsset] = useState<PledgeAsset>('civilianFactory');
  const partner = COUNTRY_INDEX_BY_ID[partnerId]!;

  return (
    <section data-panel="pledge" className="space-y-2 rounded-lg border border-border bg-panel/60 p-2.5">
      <h3 className="text-xs font-extrabold text-slate-100">{PLEDGE_AR.title}</h3>
      <div className="flex flex-wrap items-center gap-1.5">
        <select aria-label={PLEDGE_AR.partner} className={selectClass} value={partnerId} onChange={(e) => setPartnerId(e.target.value)}>
          {PARTNERS.filter((id) => COUNTRY_INDEX_BY_ID[id] !== country).map((id) => (
            <option key={id} value={id}>
              {COUNTRIES[COUNTRY_INDEX_BY_ID[id]!]!.nameAr}
            </option>
          ))}
        </select>
        <select aria-label={PLEDGE_AR.resource} className={selectClass} value={resource} onChange={(e) => setResource(e.target.value as StrategicResourceId)}>
          {STRATEGIC_RESOURCES.map((r) => (
            <option key={r} value={r}>
              {STRATEGIC_RESOURCE_META[r].nameAr}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={buttonClass}
          onClick={() => sendCommand({ type: 'sellResource', country, importer: partner, resource, amount: SALE_AMOUNT })}
        >
          <Bidi>{PLEDGE_AR.sell(SALE_AMOUNT, (detail?.resourcePrices?.[resource] ?? 0) * SALE_AMOUNT)}</Bidi>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <select aria-label={PLEDGE_AR.asset} className={selectClass} value={asset} onChange={(e) => setAsset(e.target.value as PledgeAsset)}>
          {(['civilianFactory', 'militaryFactory', 'company'] as const).map((a) => (
            <option key={a} value={a}>
              {PLEDGE_AR.assets[a]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={buttonClass}
          onClick={() => sendCommand({ type: 'pledgeForResource', country, partner, resource, asset })}
        >
          <Bidi>{PLEDGE_AR.pledge(PLEDGE_AMOUNT, PLEDGE_MONTHS)}</Bidi>
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-2">
        <button type="button" className={buttonClass} onClick={() => sendCommand({ type: 'rentCapacity', country, lessor: partner, asset })}>
          <Bidi>{PLEDGE_AR.rent(LEASE_FEE_B)}</Bidi>
        </button>
        <button type="button" className={buttonClass} onClick={() => sendCommand({ type: 'buyTechTransfer', country, seller: partner })}>
          <Bidi>{PLEDGE_AR.transfer(TRANSFER_COST_B)}</Bidi>
        </button>
        {(detail?.importOnly?.length ?? 0) > 0 && (
          <select
            aria-label={PLEDGE_AR.license(LICENSE_COST_B)}
            value=""
            className={selectClass}
            onChange={(e) => sendCommand({ type: 'buyLicense', country, seller: partner, item: e.target.value as EquipmentType })}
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
        )}
      </div>
      {(detail?.leases ?? []).map((l, i) => (
        <div key={`lease-${i}`} className="text-[11px] text-slate-300">
          <Bidi>{PLEDGE_AR.rented(PLEDGE_AR.assets[l.asset], countryNameAr(l.lessor), l.monthsLeft)}</Bidi>
        </div>
      ))}
      {(detail?.pledges ?? []).map((p, i) => (
        <div key={i} className="text-[11px] text-slate-300">
          <Bidi>
            {PLEDGE_AR.running(PLEDGE_AR.assets[p.asset], countryNameAr(p.owner === country ? p.partner : p.owner), p.monthsLeft)}
          </Bidi>
        </div>
      ))}
    </section>
  );
}
