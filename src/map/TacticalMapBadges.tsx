import { COUNTRIES } from '../data';
import { countryNameAr, MAP_CONTROLS_AR, MAP_UI_AR, PLAIN_LABEL_AR } from '../i18n/ar';
import { isolateNumbers } from '../i18n/numberFormat';
import { SEA_ZONE_DEFS } from '../sim-core';
import { fleetSeaNameAr, type SceneMarker } from './markerScene';
import { fleetBadgeShape, headingDeg, NAVAL_MISSION_AR } from './tacticalOverlayHelpers';
import {
  CasBomberSvg,
  ContainerShipSvg,
  CountryMiniFlag,
  FighterJetSvg,
  OilTankerSvg,
  TransportShipSvg,
  UnitSprite,
  WarshipSvg,
} from './unitSprites';

export interface TacticalMapBadgesProps {
  markers: readonly SceneMarker[];
  playerCountry: number;
  allySet: ReadonlySet<number>;
  enemySet: ReadonlySet<number>;
  activeFleetPopoverId: number | null;
  setActiveFleetPopoverId: (id: number | null) => void;
  airPopoverZoneId: string | null;
  setAirPopoverZoneId: (id: string | null) => void;
  selectedBattleId: number | null;
  selectBattle: (id: number | null) => void;
  setHoveredBattleId: React.Dispatch<React.SetStateAction<number | null>>;
  selectCountry: (countryIndex: number) => void;
}

export function TacticalMapBadges({
  markers,
  playerCountry,
  allySet,
  enemySet,
  activeFleetPopoverId,
  setActiveFleetPopoverId,
  airPopoverZoneId,
  setAirPopoverZoneId,
  selectedBattleId,
  selectBattle,
  setHoveredBattleId,
  selectCountry,
}: TacticalMapBadgesProps) {
  return (
    <>
      {/* 2A. Top-Down Military Fleets (Warships & Transport Ships) */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'fleet') return null;
        const { fleet, mergedCount, compact } = data;
        const isPlayer = fleet.countryIndex === playerCountry;
        const isAllied = !isPlayer && allySet.has(fleet.countryIndex);
        const isHostile = !isPlayer && !isAllied && enemySet.has(fleet.countryIndex);
        const isTransportHeavy = fleet.transportShips > fleet.warships;
        const sz = SEA_ZONE_DEFS[fleet.seaZoneId];
        const nextSea = sz?.adjacentSeaZones[0] ? SEA_ZONE_DEFS[sz.adjacentSeaZones[0]] : null;
        const rot = nextSea ? headingDeg(fleet.lng, fleet.lat, nextSea.lng, nextSea.lat) : 0;
        const nationMeta = COUNTRIES[fleet.countryIndex];

        return (
          <div
            key={`flt-${fleet.id}`}
            style={{ left: b[0], top: b[1], width: b[2] - b[0], height: b[3] - b[1] }}
            className="pointer-events-auto absolute z-10"
          >
            <button
              type="button"
              onClick={() => {
                if (!isPlayer) {
                  selectCountry(fleet.countryIndex);
                  return;
                }
                setActiveFleetPopoverId(activeFleetPopoverId === fleet.id ? null : fleet.id);
              }}
              title={isolateNumbers(
                `${isPlayer ? '' : `${countryNameAr(fleet.countryIndex)} — `}${fleet.nameAr}${mergedCount > 1 ? ` (${MAP_CONTROLS_AR.mergedFleets(mergedCount)})` : ''} · حربيات ${fleet.warships} · نقل ${fleet.transportShips} · المهمة: ${NAVAL_MISSION_AR[fleet.mission]} · ${fleetSeaNameAr(fleet)}`,
              )}
              className={`flex h-full w-full items-center justify-center gap-1 whitespace-nowrap border-2 bg-surface/92 py-0.5 shadow-lg backdrop-blur-sm transition duration-150 hover:scale-105 ${fleetBadgeShape(isPlayer, isAllied, isHostile)}`}
            >
              {isHostile && (
                <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rotate-45 bg-contested-red" />
              )}
              <CountryMiniFlag countryId={nationMeta?.countryId} fallbackColor={nationMeta?.mapColor} />
              <div style={{ transform: `rotate(${rot}deg)` }} className="shrink-0">
                <UnitSprite
                  src={isTransportHeavy ? '/assets/units/transport_ship.webp' : '/assets/units/warship.webp'}
                  alt={fleet.nameAr}
                  className={compact ? 'h-4 w-5 object-contain' : 'h-5 w-7 object-contain'}
                  fallback={
                    isTransportHeavy ? (
                      <TransportShipSvg
                        className={compact ? 'h-4 w-5' : 'h-5 w-7'}
                        color={nationMeta?.mapColor ?? (isPlayer ? '#38bdf8' : isHostile ? '#f87171' : '#94a3b8')}
                      />
                    ) : (
                      <WarshipSvg
                        className={compact ? 'h-4 w-5' : 'h-5 w-7'}
                        color={nationMeta?.mapColor ?? (isPlayer ? '#38bdf8' : isHostile ? '#f87171' : '#94a3b8')}
                      />
                    )
                  }
                />
              </div>
              {!compact && (
                <div className="flex flex-col items-start leading-none">
                  <span className="text-[11px] font-bold leading-[14px] text-slate-100">{MAP_UI_AR.warships(fleet.warships)}</span>
                  <span className="text-[11px] font-semibold leading-[14px] text-sky-300">{MAP_UI_AR.transports(fleet.transportShips)}</span>
                </div>
              )}
            </button>
          </div>
        );
      })}

      {/* 2B. Top-Down Commercial Ships (One merged icon per sea area) */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'convoy') return null;
        const { route, totalCount } = data;
        const isTrade = route.kind === 'trade';
        const statusClass =
          route.status === 'raided'
            ? 'border-rose-500/80 animate-pulse'
            : route.status === 'disrupted'
              ? 'border-amber-400/80'
              : 'border-teal-400/60';

        return (
          <div
            key={`cnv-${route.id}`}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            title={isolateNumbers(`قافلة تجارية (${isTrade ? 'نفط/تجارة' : 'إمداد'}) · ${totalCount} سفينة · كفاءة ${Math.round(route.efficiency * 100)}%`)}
            className={`pointer-events-auto absolute z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded border bg-[#0f172a]/88 px-1 py-0.5 shadow-md ${statusClass}`}
          >
            <UnitSprite
              src={isTrade ? '/assets/units/oil_tanker.webp' : '/assets/units/container_ship.webp'}
              alt="قافلة تجارية"
              className="h-4 w-6 object-contain"
              fallback={isTrade ? <OilTankerSvg className="h-4 w-6" /> : <ContainerShipSvg className="h-4 w-6" />}
            />
            <span className="text-[11px] font-bold text-amber-200">{totalCount}</span>
          </div>
        );
      })}

      {/* 3. Air / CAS Presence Indicators */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'air') return null;
        const { entry } = data;
        const hasCas = entry.cas > 0;
        return (
          <button
            key={`air-${entry.zoneId}`}
            type="button"
            onClick={() => setAirPopoverZoneId(airPopoverZoneId === entry.zoneId ? null : entry.zoneId)}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            title={`قوة جوية فوق ${entry.coords.nameAr}: مقاتلات ${entry.fighters} · ${PLAIN_LABEL_AR.cas} ${entry.cas}`}
            className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-full border bg-surface/92 px-1.5 py-0.5 shadow-md backdrop-blur-sm transition duration-150 hover:scale-105 ${
              entry.playerHas ? 'border-air-green/70' : 'border-contested-red/65'
            }`}
          >
            <UnitSprite
              src={hasCas ? '/assets/units/cas_bomber.webp' : '/assets/units/fighter.webp'}
              alt="طيران"
              className="h-4 w-4 object-contain"
              fallback={hasCas ? <CasBomberSvg className="h-4 w-4" /> : <FighterJetSvg className="h-4 w-4" />}
            />
            <span className={`font-mono text-[11px] font-bold tabular-nums ${entry.playerHas ? 'text-emerald-300' : 'text-rose-200'}`}>
              {entry.fighters + entry.cas}
            </span>
          </button>
        );
      })}

      {/* 4. HOI4-Style Battle Bubbles */}
      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'battle') return null;
        const { battle } = data;
        const playerIsAttacker = battle.attackerIndex === playerCountry;
        const playerIsDefender = battle.defenderIndex === playerCountry;
        const playerAdvantage = playerIsDefender ? 100 - battle.progress : battle.progress;
        const involved = playerIsAttacker || playerIsDefender;
        const rounded = Math.round(involved ? playerAdvantage : battle.progress);

        const colorClass =
          playerIsAttacker || playerIsDefender
            ? playerAdvantage >= 55
              ? 'border-emerald-400 bg-emerald-950/90 text-emerald-200 shadow-emerald-500/30'
              : playerAdvantage <= 45
                ? 'border-rose-400 bg-rose-950/90 text-rose-200 shadow-rose-500/30'
                : 'border-amber-400 bg-amber-950/90 text-amber-200 shadow-amber-500/30'
            : 'border-slate-300 bg-slate-900/90 text-slate-100';

        return (
          <button
            key={`btl-${battle.id}`}
            type="button"
            onMouseEnter={() => setHoveredBattleId(battle.id)}
            onMouseLeave={() => setHoveredBattleId((prev) => (prev === battle.id ? null : prev))}
            onClick={() => selectBattle(selectedBattleId === battle.id ? null : battle.id)}
            title={isolateNumbers(
              MAP_UI_AR.battleTitle(countryNameAr(battle.attackerIndex), countryNameAr(battle.defenderIndex), rounded, involved),
            )}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            className={`pointer-events-auto absolute z-25 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-[11px] font-extrabold shadow-xl transition hover:scale-110 ${colorClass}`}
          >
            {rounded}%
          </button>
        );
      })}
    </>
  );
}
