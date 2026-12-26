import {
  ArrowLeftRight,
  Award,
  Factory,
  Flag,
  FlaskConical,
  Hammer,
  Handshake,
  Package,
  Scale,
  Shield,
  Terminal,
} from 'lucide-react';
import { COUNTRIES } from '../data';
import { CONSTRUCTION_UI_AR, SIDE_PANEL_AR } from '../i18n/ar';
import { PANELS_AR } from '../i18n/panelsAr';
import { SidePanel } from './components/SidePanel';
import { ConstructionPanel } from './ConstructionModal';
import { DiplomacyTab } from './DiplomacyTab';
import { EconomyPolicyTab } from './EconomyPolicyTab';
import { ResourcesSection } from './trade/ResourcesSection';
import { MilitaryTab } from './MilitaryTab';
import { DevPanel } from './panels/DevPanel';
import { GeneralArmyListPanel } from './panels/GeneralArmyListPanel';
import { GovDecisionsAndLoansPanel } from './panels/GovDecisionsAndLoansPanel';
import { useBuildTab } from './buildTab';
import { PowerPanel } from './panels/PowerPanel';
import { PalestinePanel } from './panels/PalestinePanel';
import { ResearchWindow } from './panels/ResearchPanel';
import { useSimStore, type SidePanelId } from './store';

const PANEL_ICONS: Record<SidePanelId, React.ReactNode> = {
  policies: <Scale size={16} className="text-violet-300" />,
  trade: <ArrowLeftRight size={16} className="text-amber-300" />,
  construction: <Hammer size={16} className="text-orange-300" />,
  production: <Factory size={16} className="text-slate-200" />,
  recruitment: <Shield size={16} className="text-emerald-400" />,
  stockpile: <Package size={16} className="text-cyan-300" />,
  diplomacy: <Handshake size={16} className="text-emerald-300" />,
  commanders: <Award size={16} className="text-gold" />,
  armyList: <Shield size={16} className="text-sky-300" />,
  research: <FlaskConical size={16} className="text-cyan-300" />,
  palestine: <Flag size={16} className="text-emerald-300" />,
  dev: <Terminal size={16} className="text-amber-300" />,
};

/**
 * Hosts the single active right-docked side panel so the map stays visible and usable.
 */
export function SidePanelsHost() {
  const active = useSimStore((s) => s.activeSidePanel);
  const setActive = useSimStore((s) => s.setActiveSidePanel);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const phase = useSimStore((s) => s.phase);
  const { tab: constructionTab, setTab: setConstructionTab } = useBuildTab();
  const power = useSimStore((st) => st.playerDetail?.power);

  if (phase !== 'playing' || !active) return null;

  if (active === 'research') return <ResearchWindow />;

  const diploTarget = selectedCountry ?? playerCountry;
  const targetName =
    active === 'diplomacy'
      ? COUNTRIES[diploTarget]?.nameAr
      : COUNTRIES[playerCountry]?.nameAr;

  return (
    <SidePanel
      open
      title={SIDE_PANEL_AR.titles[active]}
      subtitle={targetName}
      icon={PANEL_ICONS[active]}
      onClose={() => setActive(null)}
    >
      {active === 'policies' && (
        <div className="space-y-3">
          <GovDecisionsAndLoansPanel />
          <EconomyPolicyTab countryIndex={playerCountry} isPlayer section="policies" />
        </div>
      )}

      {active === 'trade' && (
        <div className="space-y-3">
          <ResourcesSection />
          <EconomyPolicyTab countryIndex={playerCountry} isPlayer section="resources" />
        </div>
      )}

      {active === 'construction' && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-3 gap-1 rounded-lg border border-border bg-panel p-1">
            {(
              [
                ['construction', PANELS_AR.build.tab],
                ['power', PANELS_AR.power.tab],
                ['companies', CONSTRUCTION_UI_AR.companies],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={constructionTab === id}
                onClick={() => setConstructionTab(id)}
                className={`rounded-md py-1.5 text-[11px] font-bold transition duration-150 ${
                  constructionTab === id ? 'border border-gold/60 bg-gold/18 text-amber-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {constructionTab === 'power' && power && <PowerPanel power={power} />}
          {constructionTab !== 'power' && <ConstructionPanel countryIndex={playerCountry} isPlayer section={constructionTab} />}
        </div>
      )}

      {active === 'production' && (
        <MilitaryTab countryIndex={playerCountry} isPlayer view="production" />
      )}

      {active === 'recruitment' && (
        <MilitaryTab countryIndex={playerCountry} isPlayer view="recruitment" />
      )}

      {active === 'stockpile' && (
        <MilitaryTab countryIndex={playerCountry} isPlayer view="stockpile" />
      )}

      {active === 'diplomacy' && (
        <DiplomacyTab countryIndex={diploTarget} isPlayer={diploTarget === playerCountry} />
      )}

      {active === 'commanders' && (
        <MilitaryTab countryIndex={playerCountry} isPlayer view="commanders" />
      )}

      {active === 'armyList' && <GeneralArmyListPanel />}

      {active === 'palestine' && <PalestinePanel />}

      {active === 'dev' && <DevPanel />}
    </SidePanel>
  );
}
