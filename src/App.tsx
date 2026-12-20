import { useEffect } from 'react';
import { WorldMap } from './map/WorldMap';
import { ArmyBar } from './ui/ArmyBar';
import { BlocsModal } from './ui/BlocsModal';
import { CausalityPanel } from './ui/CausalityPanel';
import { CountrySelectOverlay } from './ui/CountrySelectOverlay';
import { FocusTreeModal } from './ui/FocusTreeModal';
import { InfluenceMarketModal } from './ui/InfluenceMarketModal';
import { InspectorDrawer } from './ui/InspectorDrawer';
import { LensBar } from './ui/LensBar';
import { NewspaperModal } from './ui/NewspaperModal';
import { PeaceConferenceModal } from './ui/PeaceConferenceModal';
import { QuickGuideCard } from './ui/QuickGuideCard';
import { SettingsModal } from './ui/SettingsModal';
import { useSimStore } from './ui/store';
import { TankCustomizerModal } from './ui/TankCustomizerModal';
import { TopBar } from './ui/TopBar';
import { UnscPanel } from './ui/UnscPanel';
import { VictoryModal } from './ui/VictoryModal';
import { WarsDrawer } from './ui/WarsDrawer';
import { WorldLedgerModal } from './ui/WorldLedgerModal';
import { WorldTensionGlobe } from './ui/WorldTensionGlobe';

export function App() {
  const boot = useSimStore((s) => s.boot);
  const phase = useSimStore((s) => s.phase);
  const error = useSimStore((s) => s.error);
  const toast = useSimStore((s) => s.toast);
  const reducedEffects = useSimStore((s) => s.reducedEffects);
  const togglePause = useSimStore((s) => s.togglePause);
  const speed = useSimStore((s) => s.speed);
  const setSpeed = useSimStore((s) => s.setSpeed);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const setInspectorTab = useSimStore((s) => s.setInspectorTab);
  const focusTreeOpen = useSimStore((s) => s.focusTreeOpen);
  const setFocusTreeOpen = useSimStore((s) => s.setFocusTreeOpen);
  const ledgerOpen = useSimStore((s) => s.ledgerOpen);
  const setLedgerOpen = useSimStore((s) => s.setLedgerOpen);
  const causalityOpen = useSimStore((s) => s.causalityOpen);
  const setCausalityOpen = useSimStore((s) => s.setCausalityOpen);

  useEffect(() => {
    boot(20000101);
  }, [boot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      const target = e.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.code === 'Space') {
        if (target instanceof HTMLButtonElement) return;
        e.preventDefault();
        togglePause();
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        const next = Math.min(5, (speed || 1) + 1) as 1 | 2 | 3 | 4 | 5;
        setSpeed(next);
        return;
      }

      if (e.key === '-') {
        e.preventDefault();
        const next = Math.max(1, (speed || 1) - 1) as 1 | 2 | 3 | 4 | 5;
        setSpeed(next);
        return;
      }

      if (e.key === 'Escape') {
        const st = useSimStore.getState();
        if (
          st.focusTreeOpen ||
          st.ledgerOpen ||
          st.influenceMarketOpen ||
          st.blocsOpen ||
          st.unscOpen ||
          st.causalityOpen ||
          st.tankCustomizerOpen ||
          st.warsOpen ||
          st.saveMenuOpen ||
          st.settingsOpen
        ) {
          st.setFocusTreeOpen(false);
          st.setLedgerOpen(false);
          st.setInfluenceMarketOpen(false);
          st.setBlocsOpen(false);
          st.setUnscOpen(false);
          st.setCausalityOpen(false);
          st.setTankCustomizerOpen(false);
          st.setWarsOpen(false);
          st.setSaveMenuOpen(false);
          st.setSettingsOpen(false);
        } else if (st.selectedCountry !== null) {
          st.selectCountry(null);
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      switch (e.key) {
        case '1':
          e.preventDefault();
          setFocusTreeOpen(!focusTreeOpen);
          break;
        case '2':
          e.preventDefault();
          if (selectedCountry === null) selectCountry(playerCountry);
          setInspectorTab('economy');
          break;
        case '3':
          e.preventDefault();
          if (selectedCountry === null) selectCountry(playerCountry);
          setInspectorTab('military');
          break;
        case '4':
          e.preventDefault();
          if (selectedCountry === null) selectCountry(playerCountry);
          setInspectorTab('diplomacy');
          break;
        case '5':
          e.preventDefault();
          setLedgerOpen(!ledgerOpen);
          break;
        case '6':
          e.preventDefault();
          setCausalityOpen(!causalityOpen);
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    togglePause,
    speed,
    setSpeed,
    playerCountry,
    selectedCountry,
    selectCountry,
    setInspectorTab,
    focusTreeOpen,
    setFocusTreeOpen,
    ledgerOpen,
    setLedgerOpen,
    causalityOpen,
    setCausalityOpen,
  ]);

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
          <WorldTensionGlobe />
          <QuickGuideCard />
          <InspectorDrawer />
          <CausalityPanel />
          <WarsDrawer />
          <ArmyBar />
          <LensBar />
          <FocusTreeModal />
          <TankCustomizerModal />
          <InfluenceMarketModal />
          <BlocsModal />
          <UnscPanel />
          <WorldLedgerModal />
          <NewspaperModal />
          <PeaceConferenceModal />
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
