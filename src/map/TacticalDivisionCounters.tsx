import type { Map as MapLibreMap } from 'maplibre-gl';
import { AlertTriangle, Layers } from 'lucide-react';
import { COUNTRIES } from '../data';
import { divisionCounterTitleAr, formatSoldiersApproxAr, formatSoldiersAr } from '../i18n/ar';
import { isolateNumbers } from '../i18n/numberFormat';
import type { BattalionType, CountryDetailView, DivisionTemplate } from '../sim-core';
import type { SceneMarker } from './markerScene';
import { stackSoldiers } from './tacticalOverlayHelpers';
import {
  CountryMiniFlag,
  DIVISION_ICON_TONE,
  DivisionIconSvg,
  getDivisionIconKind,
} from './unitSprites';

const EQUIPMENT_ORDER: readonly BattalionType[] = [
  'armor',
  'artillery',
  'infantry',
  'mountaineer',
  'marine',
  'paratrooper',
];

/** Summarizes a division template's battalions into compact equipment icon entries. */
export function summarizeDivisionEquipment(
  tpl: DivisionTemplate | undefined,
  fallbackKind: BattalionType,
): Array<{ kind: BattalionType; count: number }> {
  if (!tpl || tpl.battalions.length === 0) {
    return [{ kind: fallbackKind, count: 1 }];
  }
  const counts = new Map<BattalionType, number>();
  for (const b of tpl.battalions) {
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  const out: Array<{ kind: BattalionType; count: number }> = [];
  for (const kind of EQUIPMENT_ORDER) {
    const c = counts.get(kind);
    if (c && c > 0) out.push({ kind, count: c });
  }
  return out.length > 0 ? out : [{ kind: fallbackKind, count: 1 }];
}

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
      {markers.map(({ data, box: b }) => {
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
        const strengthPct = Math.round(Math.max(0, Math.min(100, avgStr * 100)));
        const orgPct = Math.round(Math.max(5, Math.min(100, avgOrg * 100)));
        const strBarPct = Math.round(Math.max(5, Math.min(100, avgStr * 100)));
        const soldiers = stackSoldiers(stack.divs);
        const equipment = nearZoom ? summarizeDivisionEquipment(tpl, iconKind) : [];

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
              : 'text-sky-300';

        const strengthTextClass = isPlayer
          ? 'text-amber-100'
          : isAlly
            ? 'text-emerald-200'
            : isEnemy
              ? 'text-rose-200'
              : 'text-slate-200';

        // Unique key: at near zoom every division is separated by id; at middle zoom by owner + zone.
        const counterKey = nearZoom
          ? `div-${stack.ownerIndex}-${primary.id}`
          : `div-${stack.ownerIndex}-${stack.zone.id}`;

        return (
          <button
            key={counterKey}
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
            className={`group pointer-events-auto absolute flex flex-col items-center justify-center transition duration-150 hover:scale-105 ${
              anySelected ? 'z-30' : 'z-20'
            }`}
          >
            <div
              data-counter-card=""
              data-zoom-tier={nearZoom ? 'near' : 'middle'}
              className={`flex w-full flex-col rounded-[4px] border shadow-[0_2px_6px_rgba(0,0,0,0.6)] ${
                nearZoom ? 'px-1 py-0.5' : 'px-0.5 py-px'
              } ${cardClass}`}
            >
              <div className="flex w-full items-center gap-0.5">
                <div className="flex items-center gap-0.5">
                  <span className="h-3 w-[2px] shrink-0 rounded-[1px]" style={{ backgroundColor: accentBarColor }} />
                  <CountryMiniFlag countryId={nationMeta?.countryId} fallbackColor={nationMeta?.mapColor} />
                  {/* Middle zoom: simple blue soldier icon; near zoom: primary unit-type blue icon */}
                  <span className={iconToneClass}>
                    <DivisionIconSvg kind={nearZoom ? iconKind : 'infantry'} className="h-[13px] w-[19px]" />
                  </span>
                </div>

                <div className="ml-auto flex items-center gap-0.5 leading-none">
                  {(!nearZoom || stack.divs.length > 1) && (
                    <span
                      data-counter="divisions"
                      className="flex items-center gap-0.5 rounded-[2px] border border-slate-400 bg-slate-800 px-0.5 font-mono text-[11px] font-extrabold tabular-nums text-slate-100"
                    >
                      <Layers size={10} aria-hidden="true" />
                      {stack.divs.length}
                    </span>
                  )}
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

              {/* Near zoom: show the individual division's equipment icons inside the card */}
              {nearZoom && equipment.length > 0 && (
                <div
                  data-counter="equipment"
                  className="mt-0.5 flex flex-wrap items-center justify-center gap-1 rounded-[2px] bg-slate-900/80 px-1 py-px"
                >
                  {equipment.slice(0, 3).map(({ kind, count }) => (
                    <span key={kind} className={`inline-flex items-center gap-0.5 ${iconToneClass}`}>
                      <DivisionIconSvg kind={kind} className="h-[11px] w-[15px]" />
                      <span className="font-mono text-[11px] font-bold leading-none tabular-nums text-sky-200">
                        {count}
                      </span>
                    </span>
                  ))}
                </div>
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
