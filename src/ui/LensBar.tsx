import { useEffect } from 'react';
import { Anchor, Flame, Globe2, Package, Plane, Shield, Swords, TrendingUp } from 'lucide-react';
import { create } from 'zustand';
import { LENS_LABEL_AR, LENS_STRIP_AR, UI_AR, UNIT_LENS_AR, type MapLens, type UnitLens } from '../i18n/ar';
import { registerKey } from './keyboard';
import { useSimStore } from './store';

/** Which of the player's forces the bottom strip shows (F1–F4). */
export const useUnitLens = create<{ lens: UnitLens; setLens: (lens: UnitLens) => void }>((set) => ({
  lens: 'army',
  setLens: (lens) => set({ lens }),
}));

export const UNIT_LENSES: ReadonlyArray<{ id: UnitLens; key: string; icon: typeof Globe2 }> = [
  { id: 'army', key: 'F1', icon: Shield },
  { id: 'navy', key: 'F2', icon: Anchor },
  { id: 'air', key: 'F3', icon: Plane },
  { id: 'supply', key: 'F4', icon: Package },
];

/** Registers F1–F4; returns the cleanup. */
export function registerUnitLensKeys(): () => void {
  const unregister = UNIT_LENSES.map(({ id, key }) =>
    registerKey(key, () => {
      useUnitLens.getState().setLens(id);
      return true;
    }),
  );
  return () => unregister.forEach((off) => off());
}

const MAP_LENSES: Array<{ id: MapLens; icon: typeof Globe2 }> = [
  { id: 'political', icon: Globe2 },
  { id: 'economy', icon: TrendingUp },
  { id: 'conflict', icon: Flame },
];

const buttonClass = (active: boolean) =>
  `flex h-9 w-8 flex-col items-center justify-center rounded-md border transition duration-150 ${
    active
      ? 'border-gold bg-gold/20 text-amber-100 shadow-[inset_0_-3px_0_#D4A13E]'
      : 'border-transparent text-slate-300 hover:bg-panel hover:text-slate-100'
  }`;

export function LensBar() {
  const lens = useSimStore((s) => s.lens);
  const warsCount = useSimStore((s) => s.wars.length);
  const warsOpen = useSimStore((s) => s.warsOpen);
  const setLens = useSimStore((s) => s.setLens);
  const setWarsOpen = useSimStore((s) => s.setWarsOpen);
  const unitLens = useUnitLens((s) => s.lens);
  const setUnitLens = useUnitLens((s) => s.setLens);

  useEffect(() => registerUnitLensKeys(), []);

  return (
    <nav
      aria-label={LENS_STRIP_AR.barLabel}
      className="fixed bottom-[52px] left-4 z-25 flex items-center gap-0.5 rounded-lg border border-border bg-surface/94 p-1 shadow-2xl backdrop-blur-md"
    >
      {UNIT_LENSES.map(({ id, key, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setUnitLens(id)}
          aria-pressed={unitLens === id}
          aria-label={UNIT_LENS_AR[id]}
          title={`${UNIT_LENS_AR[id]} (${key})`}
          className={buttonClass(unitLens === id)}
        >
          <Icon size={14} />
          <span className="font-mono text-[11px] leading-none text-slate-400" dir="ltr">
            {key}
          </span>
        </button>
      ))}

      <div className="mx-0.5 h-6 w-px bg-border" />

      {MAP_LENSES.map(({ id, icon: Icon }) => (
        <button
          key={id}
          type="button"
          onClick={() => setLens(id)}
          aria-pressed={lens === id}
          aria-label={LENS_LABEL_AR[id]}
          title={LENS_LABEL_AR[id]}
          className={buttonClass(lens === id)}
        >
          <Icon size={14} />
        </button>
      ))}

      <div className="mx-0.5 h-6 w-px bg-border" />

      <button
        type="button"
        onClick={() => setWarsOpen(!warsOpen)}
        aria-pressed={warsOpen}
        aria-label={UI_AR.activeWars}
        title={`${UI_AR.activeWars} (${warsCount})`}
        className={`${buttonClass(warsOpen)} ${warsCount > 0 ? 'text-rose-300' : ''}`}
      >
        <Swords size={14} />
        <span className="font-mono text-[11px] leading-none tabular-nums">{warsCount}</span>
      </button>
    </nav>
  );
}
