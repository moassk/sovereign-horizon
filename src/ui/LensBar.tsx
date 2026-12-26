import { useEffect } from 'react';
import { Anchor, Flame, Globe2, Package, Plane, Shield, Swords, TrendingUp } from 'lucide-react';
import { create } from 'zustand';
import { CONFLICT_HEAT, ECON_HEAT } from '../map/lensColors';
import { usePoliticalColorsStore } from '../map/worldMapLayers';
import {
  LENS_LABEL_AR,
  LENS_LEGEND_AR,
  LENS_STRIP_AR,
  UI_AR,
  UNIT_LENS_AR,
  type MapLens,
  type UnitLens,
} from '../i18n/ar';
import { registerKey } from './keyboard';
import { useSimStore } from './store';

/** Which of the player's forces the bottom strip shows (F1–F4). */
export const useUnitLens = create<{
  lens: UnitLens;
  setLens: (lens: UnitLens) => void;
}>((set) => ({
  lens: 'army',
  setLens: (lens) => set({ lens }),
}));

export const UNIT_LENSES: ReadonlyArray<{
  id: UnitLens;
  key: string;
  icon: typeof Globe2;
}> = [
  { id: 'army', key: 'F1', icon: Shield },
  { id: 'navy', key: 'F2', icon: Anchor },
  { id: 'air', key: 'F3', icon: Plane },
  { id: 'supply', key: 'F4', icon: Package },
];

/** Applies a unit lens; F1 ('army') also resets the map lens to normal and clears any political coloring. */
export function selectUnitLens(id: UnitLens): void {
  useUnitLens.getState().setLens(id);
  if (id === 'army') {
    useSimStore.getState().setLens('political');
    usePoliticalColorsStore.getState().setOn(false);
  }
}

/** Registers F1–F4; returns the cleanup. */
export function registerUnitLensKeys(): () => void {
  const unregister = UNIT_LENSES.map(({ id, key }) =>
    registerKey(key, () => {
      selectUnitLens(id);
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

/** What the colours of the economy and relations lenses mean. */
function LensLegend() {
  const lens = useSimStore((s) => s.lens);
  if (lens === 'political') return null;
  const legend = LENS_LEGEND_AR[lens];
  const colors: Record<string, string> = lens === 'economy' ? ECON_HEAT : CONFLICT_HEAT;
  return (
    <div
      dir="rtl"
      className="pointer-events-none fixed top-[104px] left-[172px] z-20 flex max-w-[420px] flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-border bg-surface/94 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-2xl"
    >
      <span className="font-bold">{legend.title}</span>
      {Object.entries(legend.items).map(([id, label]) => (
        <span key={id} className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-sm border border-white/30" style={{ background: colors[id] }} />
          {label}
        </span>
      ))}
    </div>
  );
}

export function LensBar() {
  const lens = useSimStore((s) => s.lens);
  const warsCount = useSimStore((s) => s.wars.length);
  const warsOpen = useSimStore((s) => s.warsOpen);
  const setLens = useSimStore((s) => s.setLens);
  const setWarsOpen = useSimStore((s) => s.setWarsOpen);
  const unitLens = useUnitLens((s) => s.lens);

  useEffect(() => registerUnitLensKeys(), []);

  return (
    <>
      <LensLegend />
      <nav
        aria-label={LENS_STRIP_AR.barLabel}
        className="fixed bottom-[52px] left-4 z-25 flex items-center gap-0.5 rounded-lg border border-border bg-surface/94 p-1 shadow-2xl backdrop-blur-md"
      >
        {UNIT_LENSES.map(({ id, key, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => selectUnitLens(id)}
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
    </>
  );
}
