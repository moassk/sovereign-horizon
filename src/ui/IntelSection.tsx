import { Eye } from 'lucide-react';
import { INTEL_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import type { IntelEstimate } from '../sim-core/diff';

const SHOWN_STOCK = ['infantryGear', 'armor', 'artillery', 'fighters', 'warships'] as const;

/** "900–1,100": a figure known only as a range. */
export function formatRange([low, , high]: readonly number[]): string {
  const n = (v: number) => Math.round(v).toLocaleString('en-US');
  return n(low) === n(high) ? n(low) : `\u2066${n(low)}–${n(high)}\u2069`;
}

/** What intelligence knows of a foreign country's forces. */
export function IntelSection({ intel }: { intel: IntelEstimate }) {
  const rows: [string, readonly number[]][] = [
    [INTEL_AR.militaryPower, intel.militaryPower],
    [INTEL_AR.divisions, intel.divisions],
    [INTEL_AR.strength, intel.strength],
    [INTEL_AR.organization, intel.organization],
    ...SHOWN_STOCK.map((type): [string, readonly number[]] => [INTEL_AR.stock[type], intel.stockpile[type]]),
  ];
  return (
    <section className="space-y-2 border-t border-slate-800 pt-3" dir="rtl">
      <div className="flex items-center justify-between text-xs font-bold text-sky-300">
        <span className="flex items-center gap-1.5">
          <Eye size={14} />
          {INTEL_AR.title}
        </span>
        <span className="text-[11px] font-semibold text-slate-400">{INTEL_AR.levels[intel.level]}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-slate-800 bg-slate-900/75 p-2.5 text-[11px]">
        {rows.map(([label, range]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-slate-400">{label}</dt>
            <dd className="font-bold tabular-nums text-slate-100">
              <Bidi>{formatRange(range)}</Bidi>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
