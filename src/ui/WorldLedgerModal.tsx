import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BarChart3,
  Minus,
  Search,
  X,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { formatGdpAr, GEO_REGION_AR, UI_AR, PLAIN_LABEL_AR } from '../i18n/ar';
import { useSimStore } from './store';
import { Bidi } from '../i18n/numberFormat';

type SortKey = 'gdp' | 'military' | 'stability' | 'industry' | 'debt';

interface LedgerRow {
  countryIndex: number;
  nameAr: string;
  regionAr: string;
  aiTier: number;
  gdp: number;
  gdpRank: number;
  rankDelta: number; // positive = moved UP in rank
  military: number;
  stability: number;
  industry: number;
  debt: number;
}

export function WorldLedgerModal() {
  const open = useSimStore((s) => s.ledgerOpen);
  const setOpen = useSimStore((s) => s.setLedgerOpen);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const fields = useSimStore((s) => s.fields);
  const ledgerMilPower = useSimStore((s) => s.ledgerMilPower);
  const ledgerIndustryLevel = useSimStore((s) => s.ledgerIndustryLevel);
  const ledgerPrevGdpRank = useSimStore((s) => s.ledgerPrevGdpRank);
  const dataVersion = useSimStore((s) => s.dataVersion);
  const selectCountry = useSimStore((s) => s.selectCountry);

  const [sortKey, setSortKey] = useState<SortKey>('gdp');
  const [sortAsc, setSortAsc] = useState(false);
  const [query, setQuery] = useState('');

  const { rows, playerRow } = useMemo(() => {
    void dataVersion;
    const n = COUNTRIES.length;
    // Compute current 1-based GDP rank for all nations
    const gdpOrder = Array.from({ length: n }, (_, i) => i).sort(
      (a, b) => fields.gdpBillions[b] - fields.gdpBillions[a] || a - b,
    );
    const curGdpRank = new Int16Array(n);
    for (let r = 0; r < n; r++) curGdpRank[gdpOrder[r]] = r + 1;

    const all: LedgerRow[] = COUNTRIES.map((c, idx) => {
      const prevRank = ledgerPrevGdpRank[idx] > 0 ? ledgerPrevGdpRank[idx] : curGdpRank[idx];
      return {
        countryIndex: idx,
        nameAr: c.nameAr,
        regionAr: GEO_REGION_AR[c.geoRegion],
        aiTier: c.aiTier,
        gdp: fields.gdpBillions[idx],
        gdpRank: curGdpRank[idx],
        rankDelta: prevRank - curGdpRank[idx],
        military: ledgerMilPower[idx] ?? 0,
        stability: fields.stability[idx],
        industry: ledgerIndustryLevel[idx] ?? 0,
        debt: fields.debtToGdp[idx],
      };
    });

    all.sort((a, b) => {
      const mul = sortAsc ? 1 : -1;
      switch (sortKey) {
        case 'gdp':
          return (a.gdp - b.gdp) * mul;
        case 'military':
          return (a.military - b.military) * mul;
        case 'stability':
          return (a.stability - b.stability) * mul;
        case 'industry':
          return (a.industry - b.industry || a.gdp - b.gdp) * mul;
        case 'debt':
          return (a.debt - b.debt) * mul;
      }
    });

    const trimmed = query.trim();
    const filtered = trimmed
      ? all.filter((r) => r.nameAr.includes(trimmed) || r.regionAr.includes(trimmed))
      : all.slice(0, 30);

    const pIdx = all.findIndex((r) => r.countryIndex === playerCountry);
    const pRow = pIdx >= 0 ? { row: all[pIdx], tableRank: pIdx + 1 } : null;

    return { rows: filtered, playerRow: pRow };
  }, [dataVersion, fields, ledgerMilPower, ledgerIndustryLevel, ledgerPrevGdpRank, sortKey, sortAsc, query, playerCountry]);

  if (!open) return null;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(key === 'debt');
    }
  };

  const renderSortBtn = (key: SortKey, label: string) => {
    const active = sortKey === key;
    return (
      <button
        type="button"
        onClick={() => toggleSort(key)}
        className={`inline-flex items-center gap-1 whitespace-nowrap font-bold transition ${
          active ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
        }`}
      >
        <span><Bidi>{label}</Bidi></span>
        <ArrowUpDown size={11} className={active ? 'text-sky-400' : 'opacity-50'} />
      </button>
    );
  };

  const renderDelta = (delta: number) => {
    if (delta > 0) {
      return (
        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
          <ArrowUp size={10} />
          {delta}
        </span>
      );
    }
    if (delta < 0) {
      return (
        <span className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
          <ArrowDown size={10} />
          {Math.abs(delta)}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center text-[11px] text-slate-500">
        <Minus size={10} />
      </span>
    );
  };

  const playerVisibleInList = rows.some((r) => r.countryIndex === playerCountry);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={UI_AR.worldLedger}
    >
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0b1120] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-400/40 bg-sky-500/15 text-sky-300">
              <BarChart3 size={18} />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-100">{UI_AR.worldLedger}</h2>
              <p className="text-[11px] text-slate-400">
                ترتيب القوى العالمية · انقر على أي عمود للفرز أو على أي دولة لمعاينتها على الخريطة
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search size={13} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="بحث عن دولة..."
                className="w-44 rounded-lg border border-slate-700 bg-slate-900/90 py-1.5 pr-8 pl-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-sky-400/60 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={UI_AR.close}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-400 hover:border-sky-400/50 hover:text-slate-100"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Player Quick Rank Strip */}
        {playerRow && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 bg-amber-500/10 px-5 py-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="rounded bg-amber-500/25 px-2 py-0.5 text-[11px] font-extrabold text-amber-200">
                مركزك الحالي
              </span>
              <strong className="text-amber-100">{playerRow.row.nameAr}</strong>
              <span className="text-slate-300">
                · #{playerRow.tableRank} حسب الفرز الحالي (عالمياً بالناتج: #{playerRow.row.gdpRank})
              </span>
              {renderDelta(playerRow.row.rankDelta)}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-300">
              <span>الناتج: <strong className="text-sky-300"><Bidi>{formatGdpAr(playerRow.row.gdp)}</Bidi></strong></span>
              <span>العسكرية: <strong className="text-rose-300">{playerRow.row.military.toFixed(0)}</strong></span>
              <span>الصناعة: <strong className="text-emerald-300">{PLAIN_LABEL_AR.level(playerRow.row.industry)}</strong></span>
            </div>
          </div>
        )}

        {/* Sortable Table */}
        <div className="flex-1 overflow-auto">
          <table className="w-full border-collapse text-right text-xs">
            <thead className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/95 text-[11px]">
              <tr>
                <th className="px-3 py-2.5 text-slate-400">#</th>
                <th className="px-3 py-2.5 text-slate-400">التغيّر</th>
                <th className="px-3 py-2.5 text-slate-400">الدولة</th>
                <th className="px-3 py-2.5">{renderSortBtn('gdp', 'الناتج المحلي')}</th>
                <th className="px-3 py-2.5">{renderSortBtn('military', 'القوة العسكرية')}</th>
                <th className="px-3 py-2.5">{renderSortBtn('stability', 'الاستقرار')}</th>
                <th className="px-3 py-2.5">{renderSortBtn('industry', 'الصناعة')}</th>
                <th className="px-3 py-2.5">{renderSortBtn('debt', 'الدين العام')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r, idx) => {
                const isPlayer = r.countryIndex === playerCountry;
                return (
                  <tr
                    key={r.countryIndex}
                    onClick={() => {
                      selectCountry(r.countryIndex);
                      setOpen(false);
                    }}
                    className={`cursor-pointer transition ${
                      isPlayer
                        ? 'bg-amber-500/12 hover:bg-amber-500/20'
                        : 'hover:bg-slate-800/60'
                    }`}
                  >
                    <td className="px-3 py-2 font-mono text-[11px] font-bold text-slate-400">
                      {idx + 1}
                    </td>
                    <td className="px-3 py-2">{renderDelta(r.rankDelta)}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <span className={`font-bold ${isPlayer ? 'text-amber-200' : 'text-slate-100'}`}>
                          {r.nameAr}
                        </span>
                        {isPlayer && (
                          <span className="rounded bg-amber-500/25 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
                            أنت
                          </span>
                        )}
                        <span className="text-[11px] text-slate-500">{PLAIN_LABEL_AR.tierShort(r.aiTier)}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2 font-semibold text-sky-300"><Bidi>{formatGdpAr(r.gdp)}</Bidi></td>
                    <td className="px-3 py-2 font-semibold text-rose-300">{r.military.toFixed(0)}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`font-bold ${
                          r.stability >= 70
                            ? 'text-emerald-300'
                            : r.stability >= 40
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        <Bidi>{Math.round(r.stability)}%</Bidi>
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
                        {PLAIN_LABEL_AR.level(r.industry)}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`font-semibold ${
                          r.debt <= 60 ? 'text-emerald-300' : r.debt >= 115 ? 'text-rose-400' : 'text-slate-200'
                        }`}
                      ><Bidi>
                        {Math.round(r.debt)}%
                      </Bidi></span>
                    </td>
                  </tr>
                );
              })}
              {!playerVisibleInList && playerRow && (
                <tr
                  onClick={() => {
                    selectCountry(playerRow.row.countryIndex);
                    setOpen(false);
                  }}
                  className="cursor-pointer border-t-2 border-amber-400/40 bg-amber-500/15 hover:bg-amber-500/22"
                >
                  <td className="px-3 py-2 font-mono text-[11px] font-bold text-amber-300">
                    {playerRow.tableRank}
                  </td>
                  <td className="px-3 py-2">{renderDelta(playerRow.row.rankDelta)}</td>
                  <td className="px-3 py-2 font-bold text-amber-200">{playerRow.row.nameAr} (أنت)</td>
                  <td className="px-3 py-2 font-semibold text-sky-300"><Bidi>{formatGdpAr(playerRow.row.gdp)}</Bidi></td>
                  <td className="px-3 py-2 font-semibold text-rose-300">{playerRow.row.military.toFixed(0)}</td>
                  <td className="px-3 py-2 font-bold text-emerald-300"><Bidi>{Math.round(playerRow.row.stability)}%</Bidi></td>
                  <td className="px-3 py-2">
                    <span className="rounded border border-emerald-500/30 bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-bold text-emerald-300">
                      {PLAIN_LABEL_AR.level(playerRow.row.industry)}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-semibold text-slate-200"><Bidi>{Math.round(playerRow.row.debt)}%</Bidi></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
