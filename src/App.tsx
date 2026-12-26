import { useEffect, useRef } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { MAP_CONTROLS_AR, U9_AR, UI_AR } from './i18n/ar';
import { DEV_SCENARIO_IDS, type DevScenarioId } from './sim-core';
import { WorldMap } from './map/WorldMap';
import { ArmyBar } from './ui/ArmyBar';
import { BlocsModal } from './ui/BlocsModal';
import { CausalityPanel } from './ui/CausalityPanel';
import { CountrySelectOverlay } from './ui/CountrySelectOverlay';
import { FocusCompleteCard } from './ui/FocusCompleteCard';
import { FocusTreeModal } from './ui/FocusTreeModal';
import { InfluenceMarketModal } from './ui/InfluenceMarketModal';
import { InspectorDrawer } from './ui/InspectorDrawer';
import { LensBar } from './ui/LensBar';
import { MenuStrip } from './ui/MenuStrip';
import { NewspaperModal } from './ui/NewspaperModal';
import { PalestineIntro } from './ui/PalestineIntro';
import { PeaceConferenceModal } from './ui/PeaceConferenceModal';
import { QuickGuideCard } from './ui/QuickGuideCard';
import { CommandWindows } from './ui/CommandWindows';
import { saveAutosaveRotating, saveErrorReasonAr } from './ui/saveLoad';
import { SidePanelsHost } from './ui/SidePanelsHost';
import { SettingsModal } from './ui/SettingsModal';
import { StabilityWarningModal } from './ui/StabilityWarningModal';
import { useSimStore } from './ui/store';
import { TankCustomizerModal } from './ui/TankCustomizerModal';
import { TopBar } from './ui/TopBar';
import { UnscPanel } from './ui/UnscPanel';
import { VictoryModal } from './ui/VictoryModal';
import { WarSummaryWindow } from './ui/WarSummaryWindow';
import { WarWindow } from './ui/WarWindow';
import { WarsDrawer } from './ui/WarsDrawer';
import { WorldLedgerModal } from './ui/WorldLedgerModal';
import { WorldTensionGlobe } from './ui/WorldTensionGlobe';

export function App() {
  const boot = useSimStore((s) => s.boot);
  const ready = useSimStore((s) => s.ready);
  const phase = useSimStore((s) => s.phase);
  const error = useSimStore((s) => s.error);
  const simError = useSimStore((s) => s.simError);
  const dismissSimError = useSimStore((s) => s.dismissSimError);
  const toast = useSimStore((s) => s.toast);
  const reducedEffects = useSimStore((s) => s.reducedEffects);
  const legacyMapControls = useSimStore((s) => s.legacyMapControls);
  const mapControlsHintSeen = useSimStore((s) => s.mapControlsHintSeen);
  const dismissMapControlsHint = useSimStore((s) => s.dismissMapControlsHint);
  const day = useSimStore((s) => s.day);
  const lastAutosaveMonthRef = useRef(0);
  const devUrlAppliedRef = useRef(false);

  useEffect(() => {
    boot(20000101);
  }, [boot]);

  // Dev server only: /?dev=1&scenario=<id> enables dev mode and loads the scenario
  useEffect(() => {
    if (!import.meta.env.DEV || !ready || devUrlAppliedRef.current) return;
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('dev') !== '1') return;
    const scenario = params.get('scenario');
    if (!scenario || !(DEV_SCENARIO_IDS as readonly string[]).includes(scenario)) return;
    devUrlAppliedRef.current = true;
    const st = useSimStore.getState();
    if (st.phase !== 'playing') st.startCampaign(st.playerCountry);
    const p = useSimStore.getState().playerCountry;
    st.sendCommand({ type: 'setDevMode', country: p, on: true });
    st.sendCommand({ type: 'devLoadScenario', country: p, scenarioId: scenario as DevScenarioId });
  }, [ready]);

  // Monthly rotating autosave (3 dedicated slots, never touching manual slots)
  useEffect(() => {
    if (phase !== 'playing') {
      lastAutosaveMonthRef.current = 0;
      return;
    }
    const month = Math.floor(day / 30);
    if (month <= 0 || month === lastAutosaveMonthRef.current) return;
    lastAutosaveMonthRef.current = month;
    const st = useSimStore.getState();
    void st
      .exportSave()
      .then((save) =>
        saveAutosaveRotating(save, {
          quickGuideDismissed: st.quickGuideDismissed,
          guideProgress: st.guideProgress,
          speed: st.speed,
        }),
      )
      .catch((err) => {
        useSimStore.getState().showToast(U9_AR.autosaveFailedWithReason(saveErrorReasonAr(err)));
      });
  }, [phase, day]);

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
          <MenuStrip />
          <WorldTensionGlobe />
          <QuickGuideCard />
          <InspectorDrawer />
          <SidePanelsHost />
          <CausalityPanel />
          <WarsDrawer />
          <ArmyBar />
          <LensBar />
          <FocusTreeModal />
          <FocusCompleteCard />
          <TankCustomizerModal />
          <InfluenceMarketModal />
          <BlocsModal />
          <UnscPanel />
          <WorldLedgerModal />
          <NewspaperModal />
          <StabilityWarningModal />
          <PalestineIntro />
          <WarWindow />
          <WarSummaryWindow />
          <PeaceConferenceModal />
          <VictoryModal />
          {!legacyMapControls && !mapControlsHintSeen && (
            <div
              dir="rtl"
              data-testid="map-controls-hint"
              // Between the news corner on the left and the side panel (420 px) on the right.
              className="pointer-events-auto fixed top-[104px] right-[432px] left-[276px] z-20 mx-auto flex max-w-[38rem] items-center gap-2 rounded-xl border border-gold/65 bg-surface/98 px-3.5 py-2 text-[11px] font-bold text-slate-100 shadow-2xl backdrop-blur-md"
            >
              <span>{MAP_CONTROLS_AR.hintText}</span>
              <button
                type="button"
                onClick={dismissMapControlsHint}
                className="shrink-0 rounded-lg border border-gold/60 bg-gold/20 px-2.5 py-1 text-[11px] font-bold text-amber-100 hover:bg-gold/35"
              >
                {MAP_CONTROLS_AR.hintDismiss}
              </button>
            </div>
          )}
        </>
      )}

      <SettingsModal />
      <CommandWindows />

      {toast && (
        <div className="pointer-events-none fixed top-[164px] right-[432px] left-[276px] z-50 flex justify-center [body:has([role$=dialog])_&]:top-2">
          <div className="rounded-lg border border-sky-400/50 bg-[#0b1120]/95 px-4 py-2 text-xs font-bold text-sky-200 shadow-2xl backdrop-blur-md">
            {toast}
          </div>
        </div>
      )}

      {(simError || error) && (
        <div
          role="alert"
          className="fixed top-[104px] left-1/2 z-50 w-[min(92vw,34rem)] -translate-x-1/2 rounded-xl border border-rose-500/60 bg-[#0b1120]/96 px-4 py-3 text-xs text-rose-100 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <AlertTriangle size={16} className="mt-0.5 shrink-0 text-rose-400" />
              <div className="min-w-0">
                <div className="font-extrabold text-rose-200">{UI_AR.simErrorTitle}</div>
                <div className="mt-1 break-words font-mono text-[11px] text-rose-300/95">
                  {simError?.message ?? error}
                </div>
                {simError?.stack && (
                  <details className="mt-1.5">
                    <summary className="cursor-pointer text-[11px] font-semibold text-rose-300/80 hover:text-rose-200">
                      {UI_AR.simErrorDetails}
                    </summary>
                    <pre className="mt-1 max-h-32 overflow-auto rounded bg-slate-950/80 p-2 text-left text-[11px] text-slate-300" dir="ltr">
                      {simError.stack}
                    </pre>
                  </details>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={dismissSimError}
              aria-label={UI_AR.simErrorDismiss}
              title={UI_AR.simErrorDismiss}
              className="shrink-0 rounded-lg border border-rose-500/40 bg-rose-500/15 p-1 text-rose-200 transition hover:bg-rose-500/25"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
