import { Anchor, Plane } from 'lucide-react';
import { AIR_WINGS_AR, FLEETS_AR } from '../../i18n/ar';
import { Bidi } from '../../i18n/numberFormat';
import {
  NAVAL_MISSIONS,
  SEA_ZONES,
  SEA_ZONE_DEFS,
  type AirMissionType,
  type AirZoneAssignment,
  type NavalFleet,
  type NavalMissionType,
  type SeaZoneId,
} from '../../sim-core';

interface ZoneOption {
  id: string;
  nameAr: string;
}

interface AirAndNavalSectionProps {
  isPlayer: boolean;
  isCoastal: boolean;
  airMission: AirMissionType;
  setAirMission: (m: AirMissionType) => void;
  airTargetZoneId: string;
  setAirTargetZoneId: (id: string) => void;
  airCount: number;
  setAirCount: (n: number) => void;
  ownZones: ZoneOption[];
  warEnemyZones: ZoneOption[];
  assignedAirTotal: number;
  airbaseCapacity: number;
  availAircraftForMission: number;
  availAirCapForMission: number;
  maxAssignableAir: number;
  countryAirAssignments: AirZoneAssignment[];
  resolveAirZoneName: (zoneId: string) => string;
  handleAssignAirWing: () => void;
  handleRecallAirWing: (id: number, zoneId: string) => void;
  countryFleets: NavalFleet[];
  availFleetWarships: number;
  availFleetTransports: number;
  fleetSeaZoneId: SeaZoneId;
  setFleetSeaZoneId: (id: SeaZoneId) => void;
  fleetMission: NavalMissionType;
  setFleetMission: (m: NavalMissionType) => void;
  fleetWarshipsReq: number;
  setFleetWarshipsReq: (n: number) => void;
  fleetTransportsReq: number;
  setFleetTransportsReq: (n: number) => void;
  canDeployFleet: boolean;
  handleDeployFleet: () => void;
  handleUpdateFleet: (
    id: number,
    nameAr: string,
    mission: NavalMissionType,
    seaZoneId: SeaZoneId,
    moved: boolean,
  ) => void;
}

/** Air Wings & Active Missions plus Naval Fleets Management. */
export function AirAndNavalSection({
  isPlayer,
  isCoastal,
  airMission,
  setAirMission,
  airTargetZoneId,
  setAirTargetZoneId,
  airCount,
  setAirCount,
  ownZones,
  warEnemyZones,
  assignedAirTotal,
  airbaseCapacity,
  availAircraftForMission,
  availAirCapForMission,
  maxAssignableAir,
  countryAirAssignments,
  resolveAirZoneName,
  handleAssignAirWing,
  handleRecallAirWing,
  countryFleets,
  availFleetWarships,
  availFleetTransports,
  fleetSeaZoneId,
  setFleetSeaZoneId,
  fleetMission,
  setFleetMission,
  fleetWarshipsReq,
  setFleetWarshipsReq,
  fleetTransportsReq,
  setFleetTransportsReq,
  canDeployFleet,
  handleDeployFleet,
  handleUpdateFleet,
}: AirAndNavalSectionProps) {
  return (
    <>
      {/* Air Wings & Active Missions */}
      <section className="space-y-2.5 rounded-xl border border-sky-500/35 bg-slate-900/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
            <Plane size={14} className="text-sky-400" />
            <span>{AIR_WINGS_AR.sectionTitle}</span>
          </div>
          <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-sky-300">
            <Bidi>{AIR_WINGS_AR.airbaseCapacity(assignedAirTotal, airbaseCapacity)}</Bidi>
          </span>
        </div>

        {isPlayer && (
          <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setAirMission('airSuperiority')}
                className={`rounded-md border px-2 py-1.5 text-[11px] font-bold transition ${
                  airMission === 'airSuperiority'
                    ? 'border-sky-400/70 bg-sky-500/20 text-sky-100'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                {AIR_WINGS_AR.missionAirSuperiority}
              </button>
              <button
                type="button"
                onClick={() => setAirMission('cas')}
                className={`rounded-md border px-2 py-1.5 text-[11px] font-bold transition ${
                  airMission === 'cas'
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                {AIR_WINGS_AR.missionCas}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="col-span-2">
                <label className="mb-1 block text-[11px] text-slate-400">
                  {AIR_WINGS_AR.targetZoneLabel}
                </label>
                <select
                  value={airTargetZoneId}
                  onChange={(e) => setAirTargetZoneId(e.target.value)}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-100 outline-none focus:border-sky-400"
                >
                  {ownZones.length > 0 && (
                    <optgroup label={AIR_WINGS_AR.groupOwnZones}>
                      {ownZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.nameAr}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {warEnemyZones.length > 0 && (
                    <optgroup label={AIR_WINGS_AR.groupWarZones}>
                      {warEnemyZones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.nameAr}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  <optgroup label={AIR_WINGS_AR.groupSeaZones}>
                    {SEA_ZONES.map((szId) => (
                      <option key={szId} value={szId}>
                        {SEA_ZONE_DEFS[szId].nameAr}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[11px] text-slate-400">
                  {AIR_WINGS_AR.aircraftCountLabel}
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(1, maxAssignableAir)}
                  value={airCount}
                  onChange={(e) => setAirCount(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] font-bold text-sky-200 outline-none focus:border-sky-400"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span>
                <Bidi>{AIR_WINGS_AR.availableHint(availAircraftForMission, availAirCapForMission)}</Bidi>
              </span>
            </div>

            <button
              type="button"
              disabled={!airTargetZoneId || maxAssignableAir <= 0}
              onClick={handleAssignAirWing}
              className="w-full rounded-md border border-sky-400/50 bg-sky-500/20 py-1.5 text-[11px] font-bold text-sky-100 transition hover:bg-sky-500/30 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {maxAssignableAir <= 0 ? AIR_WINGS_AR.noAircraftAvailable : AIR_WINGS_AR.assignButton}
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-slate-300">
            {AIR_WINGS_AR.activeMissionsTitle} ({countryAirAssignments.length})
          </div>
          {countryAirAssignments.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-center text-[11px] text-slate-500">
              {AIR_WINGS_AR.noActiveMissions}
            </div>
          ) : (
            <div className="space-y-1">
              {countryAirAssignments.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-100">{resolveAirZoneName(a.targetZoneId)}</div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span
                        className={`rounded px-1 py-0.5 font-bold ${
                          a.mission === 'airSuperiority'
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {a.mission === 'airSuperiority'
                          ? AIR_WINGS_AR.missionAirSuperiorityShort
                          : AIR_WINGS_AR.missionCasShort}
                      </span>
                      <span className="font-mono text-slate-300">
                        <Bidi>
                          {a.mission === 'airSuperiority'
                            ? AIR_WINGS_AR.fightersCount(a.fighters)
                            : AIR_WINGS_AR.casCount(a.casBombers)}
                        </Bidi>
                      </span>
                    </div>
                  </div>
                  {isPlayer && (
                    <button
                      type="button"
                      onClick={() => handleRecallAirWing(a.id, a.targetZoneId)}
                      className="shrink-0 rounded border border-rose-500/45 bg-rose-500/15 px-2 py-1 text-[11px] font-bold text-rose-200 transition hover:bg-rose-500/25"
                    >
                      {AIR_WINGS_AR.recallButton}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Naval Fleets Management */}
      <section className="space-y-2.5 rounded-xl border border-cyan-500/35 bg-slate-900/85 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-200">
            <Anchor size={14} className="text-cyan-400" />
            <span>{FLEETS_AR.sectionTitle}</span>
          </div>
          <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-cyan-300">
            <Bidi>{FLEETS_AR.fleetCountBadge(countryFleets.length)}</Bidi>
          </span>
        </div>

        {!isCoastal ? (
          <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-center text-[11px] text-slate-400">
            {FLEETS_AR.landlockedNotice}
          </div>
        ) : (
          <>
            {isPlayer && (
              <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-2.5">
                <div className="text-[11px] text-slate-400">
                  <Bidi>{FLEETS_AR.availableShipsHint(availFleetWarships, availFleetTransports)}</Bidi>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">{FLEETS_AR.seaZoneLabel}</label>
                    <select
                      value={fleetSeaZoneId}
                      onChange={(e) => setFleetSeaZoneId(e.target.value as SeaZoneId)}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-100 outline-none focus:border-cyan-400"
                    >
                      {SEA_ZONES.map((szId) => (
                        <option key={szId} value={szId}>
                          {SEA_ZONE_DEFS[szId].nameAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">{FLEETS_AR.missionLabel}</label>
                    <select
                      value={fleetMission}
                      onChange={(e) => setFleetMission(e.target.value as NavalMissionType)}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-bold text-slate-100 outline-none focus:border-cyan-400"
                    >
                      {NAVAL_MISSIONS.map((m) => (
                        <option key={m} value={m}>
                          {FLEETS_AR.missions[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">{FLEETS_AR.warshipsLabel}</label>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, availFleetWarships)}
                      value={fleetWarshipsReq}
                      onChange={(e) => setFleetWarshipsReq(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] font-bold text-cyan-200 outline-none focus:border-cyan-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-slate-400">{FLEETS_AR.transportsLabel}</label>
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, availFleetTransports)}
                      value={fleetTransportsReq}
                      onChange={(e) => setFleetTransportsReq(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[11px] font-bold text-sky-200 outline-none focus:border-cyan-400"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={
                    !canDeployFleet ||
                    (Math.min(availFleetWarships, Math.floor(fleetWarshipsReq) || 0) <= 0 &&
                      Math.min(availFleetTransports, Math.floor(fleetTransportsReq) || 0) <= 0)
                  }
                  onClick={handleDeployFleet}
                  className="w-full rounded-md border border-cyan-400/50 bg-cyan-500/20 py-1.5 text-[11px] font-bold text-cyan-100 transition hover:bg-cyan-500/30 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {availFleetWarships <= 0 && availFleetTransports <= 0
                    ? FLEETS_AR.noShipsAvailable
                    : FLEETS_AR.deployButton}
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-300">
                {FLEETS_AR.activeFleetsTitle} ({countryFleets.length})
              </div>
              {countryFleets.length === 0 ? (
                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2 text-center text-[11px] text-slate-500">
                  {FLEETS_AR.noActiveFleets}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {countryFleets.map((fl) => (
                    <div
                      key={fl.id}
                      className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/75 p-2 text-[11px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-bold text-slate-100">{fl.nameAr}</span>
                        <span className="shrink-0 font-mono text-[11px] text-cyan-300">
                          <Bidi>{FLEETS_AR.shipSummary(fl.warships, fl.transportShips)}</Bidi>
                        </span>
                      </div>
                      {isPlayer ? (
                        <div className="grid grid-cols-2 gap-1.5">
                          <select
                            aria-label={FLEETS_AR.moveSeaZoneLabel}
                            value={fl.seaZoneId}
                            onChange={(e) =>
                              handleUpdateFleet(fl.id, fl.nameAr, fl.mission, e.target.value as SeaZoneId, true)
                            }
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] font-bold text-cyan-100 outline-none focus:border-cyan-400"
                          >
                            {SEA_ZONES.map((szId) => (
                              <option key={szId} value={szId}>
                                {SEA_ZONE_DEFS[szId].nameAr}
                              </option>
                            ))}
                          </select>
                          <select
                            aria-label={FLEETS_AR.missionLabel}
                            value={fl.mission}
                            onChange={(e) =>
                              handleUpdateFleet(fl.id, fl.nameAr, e.target.value as NavalMissionType, fl.seaZoneId, false)
                            }
                            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] font-bold text-slate-200 outline-none focus:border-cyan-400"
                          >
                            {NAVAL_MISSIONS.map((m) => (
                              <option key={m} value={m}>
                                {FLEETS_AR.missions[m]}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{SEA_ZONE_DEFS[fl.seaZoneId].nameAr}</span>
                          <span>{FLEETS_AR.missions[fl.mission]}</span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}
