import { Globe2, Swords, TrendingUp } from 'lucide-react';
import { LENS_LABEL_AR, UI_AR, type MapLens } from '../i18n/ar';
import { useSimStore } from './store';

const LENSES: Array<{ id: MapLens; icon: typeof Globe2 }> = [
  { id: 'political', icon: Globe2 },
  { id: 'economy', icon: TrendingUp },
  { id: 'conflict', icon: Swords },
];

export function LensBar() {
  const lens = useSimStore((s) => s.lens);
  const warsCount = useSimStore((s) => s.wars.length);
  const warsOpen = useSimStore((s) => s.warsOpen);
  const setLens = useSimStore((s) => s.setLens);
  const setWarsOpen = useSimStore((s) => s.setWarsOpen);

  return (
    <nav
      aria-label="عدسات الخريطة"
      className="fixed bottom-4 left-1/2 z-25 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-border bg-surface/94 p-1.5 shadow-2xl backdrop-blur-md"
    >
      {LENSES.map(({ id, icon: Icon }) => {
        const active = lens === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setLens(id)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition duration-150 ${
              active
                ? 'border border-gold/55 bg-gold/18 text-amber-100 shadow-inner'
                : 'border border-transparent text-slate-300 hover:bg-panel hover:text-slate-100'
            }`}
          >
            <Icon size={14} className={active ? 'text-gold' : 'text-slate-400'} />
            <span>{LENS_LABEL_AR[id]}</span>
          </button>
        );
      })}

      <div className="mx-1 h-5 w-px bg-border" />

      <button
        type="button"
        onClick={() => setWarsOpen(!warsOpen)}
        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition duration-150 ${
          warsOpen
            ? 'border-contested-red/70 bg-contested-red/20 text-rose-200'
            : warsCount > 0
              ? 'border-contested-red/45 bg-contested-red/12 text-rose-300 hover:bg-contested-red/20'
              : 'border-transparent text-slate-300 hover:bg-panel'
        }`}
      >
        <Swords size={14} className={warsCount > 0 ? 'text-contested-red' : 'text-slate-400'} />
        <span>
          {UI_AR.activeWars} (<span className="font-mono tabular-nums">{warsCount}</span>)
        </span>
      </button>
    </nav>
  );
}
