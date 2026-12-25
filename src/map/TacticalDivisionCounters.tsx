import type { Map as MapLibreMap } from 'maplibre-gl';
import { AlertTriangle, Layers } from 'lucide-react';
import { COUNTRIES } from '../data';
import { divisionCounterTitleAr, formatSoldiersApproxAr, formatSoldiersAr } from '../i18n/ar';
import { isolateNumbers } from '../i18n/numberFormat';
import { getStrategicZoneById, type CountryDetailView } from '../sim-core';
import type { SceneMarker } from './markerScene';
import { project, stackSoldiers } from './tacticalOverlayHelpers';
import {
  CountryMiniFlag,
  DIVISION_ICON_TONE,
  DivisionIconSvg,
  getDivisionIconKind,
  getGroundUnitSpriteSrc,
  UnitSprite,
} from './unitSprites';

export interface TacticalDivisionCountersProps {
  map: MapLibreMap;
  markers: readonly SceneMarker[];
  nearZoom: boolean;
  playerCountry: number;
  playerDetail: CountryDetailView | null;
  selectedDetail: CountryDetailView | null;
  allySet: ReadonlySet<number>;
  enemySet: ReadonlySet<number>;
  selectedDivSet: ReadonlySet<number>;
  selectedDivisionIds: readonly number[];
  selectCountry: (countryIndex: number) => void;
  selectDivisions: (ids: number[], generalId?: number | null) => void;
  clearDivisionSelection: () => void;
  handleIssueMove: (zoneId: string) => void;
}

export function TacticalDivisionCounters({
  map,
  markers,
  nearZoom,
  playerCountry,
  playerDetail,
  selectedDetail,
  allySet,
  enemySet,
  selectedDivSet,
  selectedDivisionIds,
  selectCountry,
  selectDivisions,
  clearDivisionSelection,
  handleIssueMove,
}: TacticalDivisionCountersProps) {
  return (
    <>
      {markers.map(({ data, box: b, x: homeX }) => {
        if (data.kind !== 'counter') return null;
        const { stack, zones, width } = data;
        const zoneNames = zones.map((z) => z.nameAr).join('، ');
        const primary = stack.divs[0];
        const isPlayer = stack.ownerIndex === playerCountry;
        const isAlly = !isPlayer && allySet.has(stack.ownerIndex);
        const isEnemy = !isPlayer && !isAlly && enemySet.has(stack.ownerIndex);
        const anySelected = stack.divs.some((d) => selectedDivSet.has(d.id));
        const avgOrg =
          stack.divs.reduce((s, d) => s + d.organization / Math.max(1, d.stats.organization), 0) /
          stack.divs.length;
        const avgStr = stack.divs.reduce((s, d) => s + d.strength / 100, 0) / stack.divs.length;
        const lowSupply = stack.divs.some((d) => d.supplyStatus < 50);
        const nationMeta = COUNTRIES[stack.ownerIndex];
        const owner = isPlayer
          ? playerDetail
          : (playerDetail?.enemyForces?.find((f) => f.countryIndex === stack.ownerIndex) ?? selectedDetail);
        const tpl = owner?.divisionTemplates.find((t) => t.id === primary.templateId);
        const iconKind = getDivisionIconKind(tpl);
        const spriteSrc = getGroundUnitSpriteSrc(iconKind, nationMeta?.countryId);
        const targetZone = primary.targetZoneId ? getStrategicZoneById(primary.targetZoneId) : undefined;
        const targetPt = targetZone ? project(map, targetZone.lng, targetZone.lat) : null;
        const movingLeft = targetPt !== null && targetPt.x < homeX - 1;
        const strengthPct = Math.round(Math.max(0, Math.min(100, avgStr * 100)));
        const orgPct = Math.round(Math.max(5, Math.min(100, avgOrg * 100)));
        const strBarPct = Math.round(Math.max(5, Math.min(100, avgStr * 100)));
        const soldiers = stackSoldiers(stack.divs);

        const cardClass = anySelected
          ? 'z-30 border-[#D4A13E] bg-[#161B22]/96 ring-2 ring-[#D4A13E]/65'
          : isPlayer
            ? 'z-20 border-[#D4A13E]/85 bg-[#11161B]/95 hover:border-[#fde047]'
            : isAlly
              ? 'z-20 border-emerald-400/85 bg-[#0f1c18]/95 border-dashed'
              : isEnemy
                ? 'z-20 border-[#DC2626] bg-[#211114]/95'
                : 'z-20 border-slate-500/80 bg-[#11161B]/92';

        const accentBarColor = isPlayer
          ? '#D4A13E'
          : isAlly
            ? '#10b981'
            : isEnemy
              ? '#DC2626'
              : (nationMeta?.mapColor ?? '#64748b');

        const iconToneClass = isPlayer
          ? DIVISION_ICON_TONE[iconKind]
          : isAlly
            ? 'text-emerald-300'
            : isEnemy
              ? 'text-rose-300'
              : 'text-slate-300';

        const strengthTextClass = isPlayer
          ? 'text-amber-100'
          : isAlly
            ? 'text-emerald-200'
            : isEnemy
              ? 'text-rose-200'
              : 'text-slate-200';

        return (
          <button
            key={`div-${stack.ownerIndex}-${stack.zone.id}`}
            type="button"
            dir="ltr"
            onClick={() => {
              if (!isPlayer) {
                selectCountry(stack.ownerIndex);
                return;
              }
              const ids = stack.divs.map((d) => d.id);
              if (anySelected && ids.every((id) => selectedDivSet.has(id))) {
                clearDivisionSelection();
              } else {
                selectDivisions(ids, primary.generalId);
              }
            }}
            title={isolateNumbers(
              divisionCounterTitleAr({
                name: primary.nameAr,
                zones: zoneNames,
                strengthPct,
                divisions: stack.divs.length,
                soldiers,
                own: isPlayer,
              }),
            )}
            data-march=""
            onContextMenu={() => {
              if (selectedDivisionIds.length > 0) handleIssueMove(stack.zone.id);
            }}
            style={{ left: b[0], top: b[1], width, height: b[3] - b[1] }}
            className={`group pointer-events-auto absolute flex flex-col items-center justify-end transition duration-150 hover:scale-105 ${
              anySelected ? 'z-30' : 'z-20'
            }`}
          >
            {nearZoom && (
              <>
                <div
                  className="pointer-events-none -mb-1 h-10 w-10 shrink-0 drop-shadow-[0_3px_5px_rgba(0,0,0,0.85)]"
                  style={movingLeft ? { transform: 'scaleX(-1)' } : undefined}
                >
                  <UnitSprite
                    src={spriteSrc}
                    alt={primary.nameAr}
                    className="h-full w-full object-contain"
                    fallback={<DivisionIconSvg kind={iconKind} className="h-6 w-8" />}
                  />
                </div>
                {(iconKind === 'mountaineer' || iconKind === 'marine' || iconKind === 'paratrooper') && (
                  <span className={`-mt-2 mb-0.5 rounded-[2px] bg-[#11161B] ${iconToneClass}`}>
                    <DivisionIconSvg kind={iconKind} className="h-[14px] w-[21px]" />
                  </span>
                )}
              </>
            )}

            <div
              data-counter-card=""
              className={`flex w-full flex-col rounded-[4px] border shadow-[0_2px_6px_rgba(0,0,0,0.6)] ${
                nearZoom ? 'px-1 py-0.5' : 'px-0.5 py-px'
              } ${cardClass}`}
            >
              <div className="flex w-full items-center gap-0.5">
                <div className="flex items-center gap-0.5">
                  <span className="h-3 w-[2px] shrink-0 rounded-[1px]" style={{ backgroundColor: accentBarColor }} />
                  <CountryMiniFlag countryId={nationMeta?.countryId} fallbackColor={nationMeta?.mapColor} />
                  <span className={iconToneClass}>
                    <DivisionIconSvg kind={iconKind} className="h-[13px] w-[19px]" />
                  </span>
                </div>

                <div className="ml-auto flex items-center gap-0.5 leading-none">
                  <span
                    data-counter="divisions"
                    className="flex items-center gap-0.5 rounded-[2px] border border-slate-400 bg-slate-800 px-0.5 font-mono text-[11px] font-extrabold tabular-nums text-slate-100"
                  >
                    <Layers size={10} aria-hidden="true" />
                    {stack.divs.length}
                  </span>
                  {lowSupply && (
                    <AlertTriangle size={10} className="shrink-0 text-amber-400" aria-label="نقص إمداد" />
                  )}
                </div>
              </div>

              {soldiers > 0 && (
                <span
                  data-counter="soldiers"
                  dir="rtl"
                  className={`block whitespace-nowrap text-center text-[11px] font-extrabold leading-[13px] tabular-nums ${strengthTextClass}`}
                >
                  {isPlayer ? formatSoldiersAr(soldiers) : formatSoldiersApproxAr(soldiers)}
                </span>
              )}

              <div className="mt-0.5 flex w-full flex-col gap-px">
                <div className="h-[2px] w-full overflow-hidden rounded-[1px] bg-black/70">
                  <div className="h-full bg-amber-400" style={{ width: `${orgPct}%` }} />
                </div>
                <div className="h-[2px] w-full overflow-hidden rounded-[1px] bg-black/70">
                  <div className="h-full bg-[#22c55e]" style={{ width: `${strBarPct}%` }} />
                </div>
              </div>
            </div>
          </button>
        );
      })}
    </>
  );
}
