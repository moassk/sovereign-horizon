import { useEffect } from 'react';
import { WorldMap } from './map/WorldMap';
import { BlocsModal } from './ui/BlocsModal';
import { CausalityPanel } from './ui/CausalityPanel';
import { CountrySelectOverlay } from './ui/CountrySelectOverlay';
import { FocusTreeModal } from './ui/FocusTreeModal';
import { InfluenceMarketModal } from './ui/InfluenceMarketModal';
import { InspectorDrawer } from './ui/InspectorDrawer';
import { LensBar } from './ui/LensBar';
import { NewspaperModal } from './ui/NewspaperModal';
import { QuickGuideCard } from './ui/QuickGuideCard';
import { SettingsModal } from './ui/SettingsModal';
import { useSimStore } from './ui/store';
import { TankCustomizerModal } from './ui/TankCustomizerModal';
import { TopBar } from './ui/TopBar';
import { UnscPanel } from './ui/UnscPanel';
import { VictoryModal } from './ui/VictoryModal';
import { WarsDrawer } from './ui/WarsDrawer';
import { WorldLedgerModal } from './ui/WorldLedgerModal';

export function App() {
  const boot = useSimStore((s) => s.boot);
  const phase = useSimStore((s) => s.phase);
  const error = useSimStore((s) => s.error);
  const toast = useSimStore((s) => s.toast);
  const reducedEffects = useSimStore((s) => s.reducedEffects);
  const togglePause = useSimStore((s) => s.togglePause);

  useEffect(() => {
    boot(20000101);
  }, [boot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      if (
        e.code === 'Space' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLButtonElement ||
          e.target instanceof HTMLTextAreaElement
        )
      ) {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, togglePause]);

  return (
    <div
      className={`relative h-screen w-screen overflow-hidden bg-[#0b1d32] text-slate-100${reducedEffects ? ' reduced-effects' : ''}`}
      dir="rtl"
    >
      <WorldMap />

      {phase === 'select' ? (
        <CountrySelectOverlay />
      ) : (
        <>
          <TopBar />
          <QuickGuideCard />
          <InspectorDrawer />
          <CausalityPanel />
          <WarsDrawer />
          <LensBar />
          <FocusTreeModal />
          <TankCustomizerModal />
          <InfluenceMarketModal />
          <BlocsModal />
          <UnscPanel />
          <WorldLedgerModal />
          <NewspaperModal />
          <VictoryModal />
        </>
      )}

      <SettingsModal />

      {toast && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-sky-400/50 bg-[#0b1120]/95 px-4 py-2 text-xs font-bold text-sky-200 shadow-2xl backdrop-blur-md">
          {toast}
        </div>
      )}

      {error && (
        <div className="fixed top-20 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-rose-500/50 bg-[#0b1120]/95 px-4 py-2 text-xs font-semibold text-rose-300 shadow-xl">
          {error}
        </div>
      )}
    </div>
  );
}
