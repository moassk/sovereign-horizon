import { AlertTriangle, ArrowDown, ArrowUp, BookOpen, Check, Landmark, Minus, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { countryIdNameAr, daysAr } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import { PANELS_AR } from '../../i18n/panelsAr';
import type { CountryDetailView } from '../../sim-core';
import { GAUGE_AR } from '../../sim-core/palestineRules';
import { usePalestineIntro } from '../PalestineIntro';
import { useSimStore } from '../store';

type Palestine = NonNullable<CountryDetailView['palestine']>;
const T = PANELS_AR.palestine;

/** A gauge going up is good, except the Israeli pressure. */
export const isGoodChange = (gauge: string, delta: number) => (gauge === 'pressure' ? delta < 0 : delta > 0);

const toneOf = (gauge: string, delta: number) =>
  delta === 0 ? 'text-slate-400' : isGoodChange(gauge, delta) ? 'text-emerald-300' : 'text-rose-300';
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-panel/80 p-2.5">
      <h3 className="text-xs font-bold text-amber-100">{title}</h3>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
      <div className="mt-1.5 space-y-1.5">{children}</div>
    </section>
  );
}

function Gauge({ gauge, open, onToggle }: { gauge: Palestine['gauges'][number]; open: boolean; onToggle: () => void }) {
  const good = gauge.id === 'pressure' ? gauge.value <= 40 : gauge.value >= 60;
  const bad = gauge.id === 'pressure' ? gauge.value >= 60 : gauge.value < 35;
  const Trend = gauge.trend > 0 ? ArrowUp : gauge.trend < 0 ? ArrowDown : Minus;
  return (
    <div className="rounded-md border border-border bg-surface/80">
      <button type="button" onClick={onToggle} aria-expanded={open} className="w-full px-2 py-1.5 text-right">
        <span className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-100">
            {gauge.nameAr}
            {gauge.id === 'pressure' && <span className="mr-1 font-normal text-slate-400">({T.pressureHint})</span>}
          </span>
          <span className="flex items-center gap-1.5 font-mono tabular-nums">
            <span className={`flex items-center ${toneOf(gauge.id, gauge.trend)}`}>
              <Trend size={11} />
              {gauge.trend !== 0 && <Bidi>{signed(gauge.trend)}</Bidi>}
            </span>
            <strong className="text-sm text-slate-50"><Bidi>{gauge.value}</Bidi></strong>
          </span>
        </span>
        <span className="relative mt-1 block h-1.5 rounded-full bg-slate-800">
          <span
            className={`absolute inset-y-0 right-0 rounded-full ${good ? 'bg-air-green' : bad ? 'bg-contested-red' : 'bg-gold'}`}
            style={{ width: `${gauge.value}%` }}
          />
          <span className="absolute -top-0.5 h-2.5 w-0.5 bg-slate-100" style={{ right: `${gauge.target}%` }} />
        </span>
      </button>
      {open && (
        <div className="space-y-0.5 border-t border-border px-2 py-1.5 text-[11px]">
          <div className="text-slate-300"><Bidi>{T.heading(gauge.target)}</Bidi></div>
          {gauge.factors.length === 0 && <div className="text-slate-400">{T.noFactors}</div>}
          {gauge.factors.map((f) => (
            <div key={f.labelAr} className="flex justify-between gap-2">
              <span className="text-slate-300">{f.labelAr}</span>
              <span className={`font-mono tabular-nums ${toneOf(gauge.id, f.value)}`}>
                <Bidi>{signed(Math.round(f.value * 10) / 10)}</Bidi>
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Way({ way, best }: { way: Palestine['ways'][number]; best: boolean }) {
  return (
    <div className={`rounded-md border p-2 ${best ? 'border-gold/60 bg-gold/8' : 'border-border bg-surface/80'}`}>
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-slate-100">
          {way.nameAr}
          {best && <span className="mr-1.5 rounded bg-gold/20 px-1.5 text-amber-200">{T.closest}</span>}
        </span>
        <strong className={`font-mono tabular-nums ${way.ready ? 'text-emerald-300' : 'text-amber-200'}`}>
          <Bidi>{way.ready ? T.ready : `${way.pct}%`}</Bidi>
        </strong>
      </div>
      <ul className="mt-1 space-y-0.5 text-[11px]">
        {way.conditions.map((c) => (
          <li key={c.labelAr} className="flex items-center gap-1.5">
            {c.met ? <Check size={11} className="shrink-0 text-emerald-400" /> : <X size={11} className="shrink-0 text-rose-400" />}
            <span className="flex-1 text-slate-300">{c.labelAr}</span>
            {c.need !== 1 && (
              <span className="font-mono tabular-nums text-slate-200">
                <Bidi>{`${Math.floor(c.have)} من ${c.need}`}</Bidi>
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex justify-between border-t border-border pt-1 text-[11px] text-slate-400">
        <span>{way.stage.labelAr}</span>
        {way.id !== 'military' && <span className="font-mono tabular-nums"><Bidi>{way.stage.pct}%</Bidi></span>}
      </div>
    </div>
  );
}

/** «What if»: how the gauges move once a decision is taken. Shown in the tree's dialog. */
export function PalestineWhatIf({ changes }: { changes: Palestine['whatIf'][string] | undefined }) {
  if (!changes || changes.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-panel p-2 text-[11px]">
      <div className="font-bold text-slate-200">{T.whatIf}</div>
      {changes.map((x) => (
        <div key={`${x.gauge}-${x.lasting}`} className="mt-0.5 flex items-center justify-between">
          <span className="text-slate-300">
            {GAUGE_AR[x.gauge]} <span className="text-slate-400">({x.lasting ? T.lasting : T.passing})</span>
          </span>
          <span className={`font-mono tabular-nums ${toneOf(x.gauge, x.delta)}`}>
            <Bidi>{`${signed(Math.round(x.delta * 10) / 10)} ← ${x.after}`}</Bidi>
          </span>
        </div>
      ))}
    </div>
  );
}

const STATUS_TONE: Record<Palestine['comparison'][number]['status'], string> = {
  same: 'text-slate-300',
  earlier: 'text-emerald-300',
  later: 'text-amber-300',
  changed: 'text-sky-300',
  pending: 'text-slate-400',
};

export function PalestinePanel() {
  const view = useSimStore((s) => s.playerDetail?.palestine);
  const setTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const showIntro = usePalestineIntro((s) => s.show);
  const [openGauge, setOpenGauge] = useState<string | null>(null);
  if (!view) return null;

  const facts: [string, string][] = [
    [T.control, `${view.controlPct}%`],
    [T.closure, `${view.closurePct}%`],
    [T.clearance, view.clearanceHeldDays > 0 ? T.clearanceHeld(view.clearanceHeldDays) : T.clearanceOk],
    [T.divisions, T.divisionsOf(view.divisions.have, view.divisions.limit)],
  ];

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between rounded-lg border border-gold/45 bg-gold/10 px-2.5 py-2">
        <span className="font-editorial text-base font-bold text-amber-100">
          <Bidi>{view.freedDate ? T.freed(view.freedDate) : view.statusAr}</Bidi>
        </span>
        <button
          type="button"
          onClick={showIntro}
          className="flex items-center gap-1 rounded-md border border-border bg-surface px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-gold/60"
        >
          <BookOpen size={12} />
          {T.background}
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-md border border-border bg-panel/80 px-2 py-1.5 text-[11px]">
            <div className="text-slate-400">{label}</div>
            <div className="font-bold text-slate-100"><Bidi>{value}</Bidi></div>
          </div>
        ))}
      </div>

      {view.divided && (
        <p className="flex items-start gap-1.5 rounded-lg border border-contested-red/60 bg-contested-red/12 p-2 text-[11px] font-bold text-rose-200">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          {T.divided}
        </p>
      )}

      {view.status === 'occupied' && (
        <>
          <Section title={T.blockers}>
            {view.blockersAr.length === 0 && <p className="text-[11px] text-emerald-300">{T.noBlockers}</p>}
            {view.blockersAr.map((b) => (
              <p key={b} className="flex items-center gap-1.5 text-[11px] text-slate-200">
                <X size={11} className="shrink-0 text-rose-400" />
                <Bidi>{b}</Bidi>
              </p>
            ))}
          </Section>

          <Section title={T.steps}>
            {view.steps.length === 0 && <p className="text-[11px] text-slate-400">{T.noSteps}</p>}
            {view.steps.map((s) => (
              <div key={s.decisionId} className="rounded-md border border-border bg-surface/80 p-2 text-[11px]">
                <div className="flex justify-between font-bold text-slate-100">
                  <span>{s.nameAr}</span>
                  <span className="text-slate-400"><Bidi>{daysAr(s.days)}</Bidi></span>
                </div>
                <div className="text-emerald-300"><Bidi>{s.gainAr}</Bidi></div>
                <div className="text-amber-300"><Bidi>{s.lossAr}</Bidi></div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setTreeOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-gold/60 bg-gold/15 py-1.5 text-[11px] font-bold text-amber-100 hover:bg-gold/30"
            >
              <Landmark size={12} />
              {T.openTree}
            </button>
          </Section>
        </>
      )}

      <Section title={T.gauges} hint={T.gaugeHint}>
        {view.gauges.map((g) => (
          <Gauge
            key={g.id}
            gauge={g}
            open={openGauge === g.id}
            onToggle={() => setOpenGauge(openGauge === g.id ? null : g.id)}
          />
        ))}
      </Section>

      {view.status === 'occupied' && (
        <Section title={T.ways}>
          {view.ways.map((w) => (
            <Way key={w.id} way={w} best={w.id === view.bestWay} />
          ))}
        </Section>
      )}

      {view.allies.length > 0 && (
        <Section title={T.allies}>
          <p className="text-[11px] text-slate-200">{view.allies.map(countryIdNameAr).join('، ')}</p>
        </Section>
      )}

      <Section title={T.history}>
        <table className="w-full text-[11px]">
          <thead className="text-slate-400">
            <tr>
              <th className="text-right font-normal" />
              <th className="font-normal">{T.real}</th>
              <th className="font-normal">{T.yours}</th>
            </tr>
          </thead>
          <tbody>
            {view.comparison.map((row) => (
              <tr key={row.id} className="border-t border-border/70">
                <td className="py-1 text-slate-200">{row.nameAr}</td>
                <td dir="ltr" className="px-1 text-center font-mono tabular-nums text-slate-400">{row.realDate}</td>
                <td className={`text-center ${STATUS_TONE[row.status]}`}>
                  {row.yourDate && <div dir="ltr" className="font-mono tabular-nums">{row.yourDate}</div>}
                  <div>{T.status[row.status]}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  );
}
