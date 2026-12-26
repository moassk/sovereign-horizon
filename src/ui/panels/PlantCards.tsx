import { Hammer, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { crewSpeed } from '../../data/buildRules';
import type { PlantKind } from '../../data/powerPlants';
import { daysAr, moneyAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import type { CountryDetailView, PlantView } from '../../sim-core';
import { crewOfNew } from '../buildDays';
import { buildProblem } from '../BuildSection';
import { useSimStore } from '../store';

const T = PANELS_AR.plants;
const n1 = (v: number) => `${Math.round(v * 10) / 10}`;

/** Our own two-colour drawings of the four plants. */
function PlantIcon({ kind }: { kind: PlantKind }) {
  return (
    <svg viewBox="0 0 40 28" className="h-9 w-12 shrink-0" aria-hidden="true">
      {kind === 'regular' && (
        <>
          <path d="M6 26l3-16h7l3 16ZM21 26l2-12h6l2 12Z" fill="#94a3b8" />
          <path d="M9 7c2-4 6-1 8-4M23 11c2-3 5-1 7-4" stroke="#cbd5e1" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {kind === 'gas' && (
        <>
          <rect x="5" y="14" width="22" height="12" rx="2" fill="#94a3b8" />
          <path d="M29 26V8h5v18Z" fill="#64748b" />
          <path d="M16 3c3 4 4 5 4 7a4 4 0 0 1-8 0c0-2 1-3 4-7Z" fill="#D4A13E" />
        </>
      )}
      {kind === 'solar' && (
        <>
          <circle cx="31" cy="7" r="4.5" fill="#D4A13E" />
          <path d="M5 24l5-13h16l3 13Z" fill="#38bdf8" />
          <path d="M8 17.5h20M15 11l-2 13M21 11l1.5 13" stroke="#0f172a" strokeWidth="1.2" />
        </>
      )}
      {kind === 'wind' && (
        <>
          <path d="M19 13l1 13h-3l1-13Z" fill="#94a3b8" />
          <path d="M18.5 11L17 1l4 9ZM18.5 11l9 5-10-2ZM18.5 11l-8 6 6-8Z" fill="#7dd3fc" />
          <circle cx="18.5" cy="11.5" r="1.8" fill="#D4A13E" />
        </>
      )}
    </svg>
  );
}

/** Kinds that win a row of the comparison. A tie has no winner. */
export function bestOf(plants: readonly PlantView[], value: (p: PlantView) => number, lowest: boolean): PlantKind | null {
  const values = plants.map(value);
  const best = lowest ? Math.min(...values) : Math.max(...values);
  const winners = plants.filter((p) => value(p) === best);
  return winners.length === 1 ? winners[0].kind : null;
}

/** The four plants side by side: what each gives here, what it costs, and which suits the nation. */
export function PlantCards({ detail, gasStopPct, plants }: { detail: CountryDetailView; gasStopPct: number; plants: PlantView[] }) {
  const country = useSimStore((s) => s.playerCountry);
  const treasury = useSimStore((s) => s.fields.treasury[s.playerCountry] ?? 0);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const [stop, setStop] = useState(gasStopPct);
  useEffect(() => setStop(gasStopPct), [gasStopPct]);

  const crew = detail.construction ? crewOfNew(detail.construction, null) : 0;
  const daysOf = (p: PlantView) => Math.max(1, Math.ceil(p.days / crewSpeed(Math.max(1, crew))));
  const suits = bestOf(plants.filter((p) => !p.reasonAr), (p) => p.costOfTenYearsB, true);
  const rows: { label: string; text: (p: PlantView) => string; best: PlantKind | null }[] = [
    { label: T.output, text: (p) => `+${n1(p.output)}`, best: bestOf(plants, (p) => p.output, false) },
    { label: T.price, text: (p) => moneyAr(p.priceB, 2), best: bestOf(plants, (p) => p.priceB, true) },
    { label: T.days, text: (p) => daysAr(daysOf(p)), best: bestOf(plants, daysOf, true) },
    { label: T.upkeep, text: (p) => moneyAr(p.upkeepPerYearB, 2), best: bestOf(plants, (p) => p.upkeepPerYearB, true) },
    { label: T.fuel, text: (p) => (p.fuelPerMonth > 0 ? n1(p.fuelPerMonth) : T.noFuel), best: null },
    { label: T.tenYears, text: (p) => moneyAr(p.costOfTenYearsB, 2), best: suits },
  ];
  const gas = plants.find((p) => p.kind === 'gas');

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold text-amber-100">{T.title}</h3>
      <div className="grid grid-cols-2 gap-1.5">
        {plants.map((p) => {
          const problem = p.reasonAr ?? buildProblem('powerPlant', detail, treasury, p.priceB);
          return (
            <article
              key={p.kind}
              data-plant={p.kind}
              className={`flex flex-col rounded-lg border p-2 ${suits === p.kind ? 'border-gold bg-gold/10' : 'border-border bg-panel/85'}`}
            >
              <div className="flex items-center gap-1.5">
                <PlantIcon kind={p.kind} />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold leading-tight text-slate-50">{p.nameAr}</div>
                  <div className="text-slate-400"><Bidi>{T.have(p.count, n1(p.made))}</Bidi></div>
                </div>
              </div>
              {suits === p.kind && (
                <div className="mt-1 flex items-center gap-1 font-bold text-amber-200">
                  <Star size={11} />
                  {T.suits}
                </div>
              )}
              <p className="mt-1 min-h-8 leading-snug text-slate-300">{p.descAr}</p>
              <dl className="mt-1 space-y-0.5">
                {rows.map((r) => (
                  <div key={r.label} className="flex justify-between gap-1">
                    <dt className="text-slate-400">{r.label}</dt>
                    <dd className={`font-bold ${r.best === p.kind ? 'text-emerald-300' : 'text-slate-100'}`}>
                      <Bidi>{r.text(p)}</Bidi>
                      {r.best === p.kind && <span className="sr-only"> ({T.best})</span>}
                      {r.best === p.kind && ' ✓'}
                    </dd>
                  </div>
                ))}
              </dl>
              {p.kind === 'gas' && p.count > 0 && !p.running && <p className="mt-1 font-bold text-rose-300">{T.stopped}</p>}
              <button
                type="button"
                disabled={problem !== null}
                title={problem ?? undefined}
                onClick={() =>
                  sendCommand({ type: 'queueBuilding', country, buildingType: 'powerPlant', plant: p.kind }, T.ordered(p.nameAr))
                }
                className="mt-auto flex items-center justify-center gap-1 rounded-md border border-gold/60 bg-gold/15 py-1.5 font-bold text-amber-100 transition duration-150 hover:bg-gold/30 disabled:cursor-not-allowed disabled:border-border disabled:bg-surface disabled:text-rose-300"
              >
                {problem === null && <Hammer size={12} />}
                <span className="px-1 leading-tight"><Bidi>{problem ?? T.build}</Bidi></span>
              </button>
            </article>
          );
        })}
      </div>

      {gas && (
        <div className="rounded-lg border border-border bg-panel/80 p-2.5">
          <label htmlFor="gas-stop" className="flex justify-between font-bold text-slate-100">
            {T.gasStop}
            <span className="font-mono tabular-nums text-amber-200"><Bidi>{stop}%</Bidi></span>
          </label>
          <input
            id="gas-stop"
            type="range"
            min={0}
            max={90}
            step={5}
            value={stop}
            onChange={(e) => setStop(Number(e.target.value))}
            onPointerUp={() => stop !== gasStopPct && sendCommand({ type: 'setGasStop', country, pct: stop }, T.gasStopSaved(stop))}
            onKeyUp={() => stop !== gasStopPct && sendCommand({ type: 'setGasStop', country, pct: stop }, T.gasStopSaved(stop))}
            className="mt-1.5 w-full cursor-pointer accent-gold"
          />
          <p className="text-slate-400">{T.gasStopHint}</p>
        </div>
      )}
    </section>
  );
}
