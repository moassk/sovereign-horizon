import { AlertTriangle, Plane, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { AIRDROP_UI_AR, PLAIN_LABEL_AR } from '../i18n/ar';
import { Bidi } from '../i18n/numberFormat';
import type {
  ActiveBattle,
  AirMissionType,
  DivisionUnit,
  NavalFleet,
  NavalMissionType,
  PlayerCommand,
  StrategicZoneDef,
} from '../sim-core';
import type { evaluateAirdropConditions } from '../sim-core';
type AirdropEvaluation = ReturnType<typeof evaluateAirdropConditions>;
import { BattleWindow } from '../ui/BattleWindow';
import { NAVAL_MISSION_AR, resolveZoneCoords } from './tacticalOverlayHelpers';
import { AirRoleIconSvg, NavalRoleIconSvg, UnitSprite } from './unitSprites';

export interface TacticalPopoversProps {
  playerCountry: number;
  selectedDivisionCount: number;
  activeFleet: NavalFleet | null;
  onCloseFleet: () => void;
  airPopoverZoneId: string | null;
  onCloseAir: () => void;
  onQuickAirAssign: (zoneId: string, mission: AirMissionType) => void;
  selectedParatroopers: readonly DivisionUnit[];
  onClearSelection: () => void;
  airdropCandidates: ReadonlyArray<{ zone: StrategicZoneDef; labelAr: string; distanceKm: number }>;
  airdropTargetZoneId: string;
  onChangeAirdropTarget: (zoneId: string) => void;
  airdropEvaluation: AirdropEvaluation | null;
  onLaunchAirdrop: () => void;
  activeBattle: ActiveBattle | null;
  selectedBattleId: number | null;
  onCloseBattle: () => void;
  sendCommand: (command: PlayerCommand, successToast?: string) => void;
}

export function TacticalPopovers({
  playerCountry,
  selectedDivisionCount,
  activeFleet,
  onCloseFleet,
  airPopoverZoneId,
  onCloseAir,
  onQuickAirAssign,
  selectedParatroopers,
  onClearSelection,
  airdropCandidates,
  airdropTargetZoneId,
  onChangeAirdropTarget,
  airdropEvaluation,
  onLaunchAirdrop,
  activeBattle,
  selectedBattleId,
  onCloseBattle,
  sendCommand,
}: TacticalPopoversProps) {
  return createPortal(
    <>
      {/* Fleet Mission Quick Popover */}
      {activeFleet && (
        <div
          className={`pointer-events-auto fixed bottom-28 z-30 w-56 rounded-xl border border-border bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${selectedDivisionCount > 0 ? 'left-[262px]' : 'left-4'}`}
          dir="rtl"
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
              <NavalRoleIconSvg
                kind={activeFleet.transportShips > activeFleet.warships ? 'transport' : 'warship'}
                className="h-4 w-5 shrink-0 text-cyan-300"
              />
              <span className="truncate">{activeFleet.nameAr}</span>
            </div>
            <button type="button" onClick={onCloseFleet} className="text-slate-400 hover:text-slate-100">
              <X size={13} />
            </button>
          </div>
          <div className="mb-2 text-[11px] text-slate-400">
            حربيات: {activeFleet.warships} · نقل: {activeFleet.transportShips}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(['supremacy', 'escortConvoys', 'raidConvoys', 'amphibiousSupport'] as NavalMissionType[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  sendCommand({
                    type: 'setFleetMission',
                    country: playerCountry,
                    fleetId: activeFleet.id,
                    mission: m,
                  });
                  onCloseFleet();
                }}
                className={`rounded border px-2 py-1 text-[11px] font-bold transition ${
                  activeFleet.mission === m
                    ? 'border-sky-400 bg-sky-500/25 text-sky-100'
                    : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-sky-400/60'
                }`}
              >
                {NAVAL_MISSION_AR[m]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Air / CAS Quick-Assign Popover */}
      {airPopoverZoneId && (
        <div
          className={`pointer-events-auto fixed bottom-28 z-30 w-56 rounded-xl border border-gold/55 bg-surface/96 p-3 shadow-2xl backdrop-blur-md ${selectedDivisionCount > 0 ? 'left-[262px]' : 'left-4'}`}
          dir="rtl"
        >
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
              <AirRoleIconSvg kind="fighter" className="h-3.5 w-3.5 shrink-0 text-gold" />
              <span>مهمة جوية سريعة</span>
            </div>
            <button type="button" onClick={onCloseAir} className="text-slate-400 hover:text-slate-100">
              <X size={13} />
            </button>
          </div>
          <div className="mb-2 truncate text-[11px] text-slate-300">
            {resolveZoneCoords(airPopoverZoneId)?.nameAr ?? PLAIN_LABEL_AR.unknownZone}
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => onQuickAirAssign(airPopoverZoneId, 'airSuperiority')}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-air-green/60 bg-air-green/20 px-2 py-1 text-[11px] font-bold text-emerald-200 transition duration-150 hover:bg-air-green/35"
            >
              <AirRoleIconSvg kind="fighter" className="h-3 w-3 shrink-0" />
              <span>مقاتلات</span>
            </button>
            <button
              type="button"
              onClick={() => onQuickAirAssign(airPopoverZoneId, 'cas')}
              className="flex flex-1 items-center justify-center gap-1 rounded border border-tension-amber/60 bg-tension-amber/20 px-2 py-1 text-[11px] font-bold text-amber-200 transition duration-150 hover:bg-tension-amber/35"
            >
              <AirRoleIconSvg kind="cas" className="h-3 w-3 shrink-0" />
              <span>{PLAIN_LABEL_AR.cas}</span>
            </button>
          </div>
        </div>
      )}

      {/* Paratrooper Airdrop Control Panel (P3.3) */}
      {selectedParatroopers.length > 0 && (
        <div
          className="pointer-events-auto fixed bottom-32 left-[262px] z-30 w-72 rounded-xl border border-violet-400/55 bg-surface/96 p-3 shadow-2xl backdrop-blur-md"
          dir="rtl"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-200">
              <UnitSprite
                src="/assets/units/transport_plane.webp"
                alt=""
                className="h-6 w-6 object-contain"
                fallback={<Plane size={14} className="text-violet-400" />}
              />
              <span>{AIRDROP_UI_AR.panelTitle}</span>
            </div>
            <button type="button" onClick={onClearSelection} className="text-slate-400 hover:text-slate-100">
              <X size={13} />
            </button>
          </div>

          <div className="mb-2 truncate text-[11px] font-bold text-slate-300">
            {selectedParatroopers[0].nameAr}
            {selectedParatroopers.length > 1 ? ` (+${selectedParatroopers.length - 1})` : ''}
          </div>

          {airdropCandidates.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-2 text-[11px] text-slate-400">
              {AIRDROP_UI_AR.noTargets}
            </div>
          ) : (
            <div className="space-y-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">{AIRDROP_UI_AR.targetLabel}</label>
                <select
                  value={airdropTargetZoneId}
                  onChange={(e) => onChangeAirdropTarget(e.target.value)}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-100 outline-none focus:border-violet-400"
                >
                  {airdropCandidates.map((c) => (
                    <option key={c.zone.id} value={c.zone.id}>
                      {c.labelAr} ({c.distanceKm} كم)
                    </option>
                  ))}
                </select>
              </div>

              {airdropEvaluation && (
                <>
                  <div className="space-y-1 rounded-lg border border-slate-800 bg-slate-950/75 p-2 text-[11px]">
                    {(
                      [
                        [
                          AIRDROP_UI_AR.conditionAirSuperiority,
                          AIRDROP_UI_AR.airSupValue(
                            Math.round(airdropEvaluation.airSuperiority * 100),
                            Math.round(airdropEvaluation.requiredAirSuperiority * 100),
                          ),
                          airdropEvaluation.airSuperiorityMet,
                        ],
                        [
                          AIRDROP_UI_AR.conditionRange,
                          AIRDROP_UI_AR.rangeValue(airdropEvaluation.distanceKm, airdropEvaluation.maxRangeKm),
                          airdropEvaluation.rangeMet,
                        ],
                        [
                          AIRDROP_UI_AR.conditionOrganization,
                          AIRDROP_UI_AR.orgValue(
                            Math.round(airdropEvaluation.orgRatio * 100),
                            Math.round(airdropEvaluation.requiredOrgRatio * 100),
                          ),
                          airdropEvaluation.organizationMet,
                        ],
                        [
                          AIRDROP_UI_AR.conditionTransportPlanes,
                          AIRDROP_UI_AR.planesValue(
                            airdropEvaluation.transportPlanes,
                            airdropEvaluation.requiredTransportPlanes,
                          ),
                          airdropEvaluation.transportPlanesMet,
                        ],
                      ] as const
                    ).map(([label, val, met]) => (
                      <div key={label} className="flex items-center justify-between gap-2">
                        <span className="text-slate-300">
                          <Bidi>{label}</Bidi>
                        </span>
                        <span className={`font-mono text-[11px] font-bold ${met ? 'text-emerald-300' : 'text-rose-300'}`}>
                          {val} · {met ? AIRDROP_UI_AR.statusMet : AIRDROP_UI_AR.statusUnmet}
                        </span>
                      </div>
                    ))}
                  </div>

                  {!airdropEvaluation.ok && airdropEvaluation.reasonAr && (
                    <div className="flex items-start gap-1.5 rounded-lg border border-rose-500/45 bg-rose-500/12 px-2 py-1.5 text-[11px] font-bold text-rose-200">
                      <AlertTriangle size={12} className="mt-0.5 shrink-0 text-rose-400" />
                      <span>
                        <Bidi>{airdropEvaluation.reasonAr}</Bidi>
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!airdropEvaluation.ok}
                    onClick={onLaunchAirdrop}
                    title={airdropEvaluation.ok ? AIRDROP_UI_AR.launchButton : airdropEvaluation.reasonAr}
                    className="w-full rounded-md border border-violet-400/60 bg-violet-500/20 py-1.5 text-[11px] font-bold text-violet-100 transition hover:bg-violet-500/35 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {AIRDROP_UI_AR.launchButton}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {activeBattle && (
        <BattleWindow
          battle={activeBattle}
          detailed={selectedBattleId === activeBattle.id}
          onClose={onCloseBattle}
        />
      )}
    </>,
    document.body,
  );
}
