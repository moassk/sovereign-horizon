import { Fuel } from 'lucide-react';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import type { CountryDetailView } from '../../sim-core';

const T = PANELS_AR.fuel;

/** The army's fuel in one line: the oil in stock, what the forces burn, and how long it lasts. */
export function FuelLine({ fuel }: { fuel: NonNullable<CountryDetailView['fuel']> }) {
  const low = fuel.monthsLeft !== null && fuel.monthsLeft < 3;
  const tone = fuel.outOfFuel
    ? 'border-contested-red bg-contested-red/15 text-rose-200'
    : low
      ? 'border-tension-amber/70 bg-tension-amber/15 text-amber-200'
      : 'border-border bg-panel/80 text-slate-300';
  return (
    <div title={T.parts(fuel.divisions, fuel.aircraft, fuel.ships)} className={`rounded-lg border px-2.5 py-2 text-[11px] ${tone}`}>
      <div className="flex items-center gap-1.5">
        <Fuel size={13} />
        <span className="flex-1 font-bold">{T.title}</span>
        <span className="font-mono font-bold tabular-nums"><Bidi>{`${Math.round(fuel.stock)}/${Math.round(fuel.capacity)}`}</Bidi></span>
      </div>
      <div className="mt-0.5"><Bidi>{`${T.perMonth(fuel.armyPerMonth)} · ${fuel.textAr}`}</Bidi></div>
    </div>
  );
}
