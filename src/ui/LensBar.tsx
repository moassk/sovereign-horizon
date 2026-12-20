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
      className="fixed bottom-4 left-1/2 z-25 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-slate-700/75 bg-[#0b1120]/90 p-1.5 shadow-2xl backdrop-blur-md"
    >
      {LENSES.map(({ id, icon: Icon }) => {
        const active = lens === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setLens(id)}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              active
                ? 'border border-sky-400/50 bg-sky-500/20 text-sky-200 shadow-inner'
                : 'border border-transparent text-slate-300 hover:bg-slate-800/80 hover:text-slate-100'
            }`}
          >
            <Icon size={14} className={active ? 'text-sky-300' : 'text-slate-400'} />
            <span>{LENS_LABEL_AR[id]}</span>
          </button>
        );
      })}

      <div className="mx-1 h-5 w-px bg-slate-700/80" />

      <button
        type="button"
        onClick={() => setWarsOpen(!warsOpen)}
        className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
          warsOpen
            ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
            : warsCount > 0
              ? 'border-rose-500/35 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
              : 'border-transparent text-slate-300 hover:bg-slate-800/80'
        }`}
      >
        <Swords size={14} className={warsCount > 0 ? 'text-rose-400' : 'text-slate-400'} />
        <span>
          {UI_AR.activeWars} ({warsCount})
        </span>
      </button>
    </nav>
  );
}
