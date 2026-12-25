import type { Map as MapLibreMap } from 'maplibre-gl';
import { getSeaBorders, getSeaTile, getTile } from '../data/tiles';
import { FRONT_PLAN_AR, type UnitLens } from '../i18n/ar';
import type { ConvoyRoute, CountryDetailView, NavalFleet, StrategicZoneDef } from '../sim-core';
import { fleetTileId } from '../sim-core/naval';
import type { FrontDrawMode } from '../ui/store';
import { buildToothedFrontPath, frontPlanStyle, type LngLatPoint } from './frontPlanDraw';
import type { SceneMarker } from './markerScene';
import { markerKey, project, type MovementArrowItem } from './tacticalOverlayHelpers';

export interface TacticalSvgLayerProps {
  map: MapLibreMap;
  playerDetail: CountryDetailView | null;
  nearZoom: boolean;
  railMode: boolean;
  box: { left: number; top: number; width: number; height: number } | null;
  frontlineSegments: Array<{ a: StrategicZoneDef; b: StrategicZoneDef }>;
  lens: UnitLens;
  convoyRoutes: readonly ConvoyRoute[];
  fleets: readonly NavalFleet[];
  drawnPoints: readonly LngLatPoint[];
  frontDrawMode: FrontDrawMode;
  showUnits: boolean;
  movementArrows: readonly MovementArrowItem[];
  markers: readonly SceneMarker[];
}

export function TacticalSvgLayer({
  map,
  playerDetail,
  nearZoom,
  railMode,
  box,
  frontlineSegments,
  lens,
  convoyRoutes,
  fleets,
  drawnPoints,
  frontDrawMode,
  showUnits,
  movementArrows,
  markers,
}: TacticalSvgLayerProps) {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full">
      {/* Fog of war over enemy ground that nothing of ours is watching */}
      {(playerDetail?.foggedTiles ?? []).map((id) => {
        const tile = getTile(id);
        if (!tile) return null;
        const rings = (tile.polygon ?? []).map((poly) => poly[0]);
        if (rings.length === 0) {
          const pt = project(map, tile.center[0], tile.center[1]);
          return pt ? (
            <circle key={`fog-${id}`} data-fog="tile" cx={pt.x} cy={pt.y} r={16} fill="#0b1120" fillOpacity={0.4} />
          ) : null;
        }
        return rings.map((ring, i) => {
          const points = ring.map(([lng, lat]) => project(map, lng, lat));
          if (points.some((p) => !p)) return null;
          return (
            <polygon
              key={`fog-${id}-${i}`}
              data-fog="tile"
              points={points.map((p) => `${p!.x},${p!.y}`).join(' ')}
              fill="#0b1120"
              fillOpacity={0.4}
            />
          );
        });
      })}
      {nearZoom &&
        (playerDetail?.railLinks ?? []).map(([a, b]) => {
          const from = getTile(a);
          const to = getTile(b);
          const p1 = from && project(map, from.center[0], from.center[1]);
          const p2 = to && project(map, to.center[0], to.center[1]);
          if (!p1 || !p2) return null;
          return (
            <line
              key={`rail-${a}-${b}`}
              data-rail="link"
              x1={p1.x}
              y1={p1.y}
              x2={p2.x}
              y2={p2.y}
              stroke="#cbd5e1"
              strokeOpacity={railMode ? 0.85 : 0.4}
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          );
        })}
      {nearZoom &&
        (playerDetail?.hubTiles ?? []).map((id) => {
          const tile = getTile(id);
          const pt = tile && project(map, tile.center[0], tile.center[1]);
          if (!pt) return null;
          return (
            <rect
              key={`hub-${id}`}
              data-rail="hub"
              x={pt.x - 5}
              y={pt.y + 10}
              width={10}
              height={10}
              rx={2}
              fill="#38bdf8"
              stroke="#0b1120"
            />
          );
        })}
      {box && (
        <rect
          x={box.left}
          y={box.top}
          width={box.width}
          height={box.height}
          fill="#D4A13E"
          fillOpacity={0.12}
          stroke="#D4A13E"
          strokeDasharray="4 3"
        />
      )}
      <defs>
        <marker id="sh-arrow-land" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill="#22c55e" />
        </marker>
        <marker id="sh-arrow-attack" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill="#ef4444" />
        </marker>
        <marker id="sh-arrow-sea" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
          <path d="M0,1 L7,4 L0,7 Z" fill="#38bdf8" />
        </marker>
        <marker id="sh-arrow-plan" markerWidth="18" markerHeight="18" refX="14" refY="9" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M2,2 L16,9 L2,16 Z" fill="#ef4444" />
        </marker>
      </defs>

      {/* Active frontline border highlights */}
      {frontlineSegments.map((seg) => {
        const p1 = project(map, seg.a.lng, seg.a.lat);
        const p2 = project(map, seg.b.lng, seg.b.lat);
        if (!p1 || !p2) return null;
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = (-dy / len) * 26;
        const ny = (dx / len) * 26;
        return (
          <line
            key={`fl-${seg.a.id}-${seg.b.id}`}
            x1={mx - nx}
            y1={my - ny}
            x2={mx + nx}
            y2={my + ny}
            stroke="#ef4444"
            strokeWidth="3.5"
            strokeDasharray="6 4"
            strokeOpacity="0.85"
          />
        );
      })}

      {/* Navy lens: sea tile borders, convoy routes and fleets under way */}
      {lens === 'navy' &&
        getSeaBorders().map(([a, b], i) => {
          const p1 = project(map, a[0], a[1]);
          const p2 = project(map, b[0], b[1]);
          if (!p1 || !p2) return null;
          return <line key={`sb-${i}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#7dd3fc" strokeWidth="1" strokeOpacity="0.55" />;
        })}
      {lens === 'navy' &&
        [
          ...convoyRoutes.map((r) => ({ key: `cr-${r.id}`, ids: r.path ?? [], color: '#2dd4bf', dash: '2 5' })),
          ...fleets
            .filter((f) => f.path?.length)
            .map((f) => ({ key: `fp-${f.id}`, ids: [fleetTileId(f), ...f.path!], color: '#fbbf24', dash: '6 4' })),
        ].map(({ key, ids, color, dash }) => {
          const points = ids.map((id) => getSeaTile(id)?.center).map((c) => (c ? project(map, c[0], c[1]) : null));
          if (points.length < 2 || points.some((p) => !p)) return null;
          return (
            <polyline
              key={key}
              points={points.map((p) => `${p!.x},${p!.y}`).join(' ')}
              fill="none"
              stroke={color}
              strokeWidth="2"
              strokeDasharray={dash}
            />
          );
        })}

      {/* U5 Front Plans: toothed front line + wide striped attack arrow (army lens only) */}
      {lens === 'army' &&
        (playerDetail?.frontPlans ?? []).map((plan, idx) => {
        const style = frontPlanStyle(plan.state);
        const fPts = plan.frontTiles
          .map((tid) => getTile(tid)?.center)
          .map((c) => (c ? project(map, c[0], c[1]) : null))
          .filter((p): p is { x: number; y: number } => p !== null);
        const drawPts =
          fPts.length === 1
            ? [
                { x: fPts[0]!.x - 22, y: fPts[0]!.y },
                { x: fPts[0]!.x + 22, y: fPts[0]!.y },
              ]
            : fPts;
        const toothed = buildToothedFrontPath(drawPts);
        const startC = getTile(plan.arrowStart)?.center;
        const endC = getTile(plan.arrowEnd)?.center;
        const pStart = startC ? project(map, startC[0], startC[1]) : null;
        const pEnd = endC ? project(map, endC[0], endC[1]) : null;
        const mid = fPts[Math.floor(fPts.length / 2)];
        const divCount =
          playerDetail?.divisions.filter((d) => d.generalId !== null && plan.generalIds.includes(d.generalId)).length ?? 0;
        return (
          <g key={`plan-${plan.id}`}>
            {toothed && (
              <path
                d={toothed}
                fill="none"
                stroke={style.stroke}
                strokeWidth={style.width}
                strokeDasharray={style.dasharray === 'none' ? undefined : style.dasharray}
                strokeOpacity={0.9}
              />
            )}
            {pStart && pEnd && (
              <line
                x1={pStart.x}
                y1={pStart.y}
                x2={pEnd.x}
                y2={pEnd.y}
                stroke={style.stroke}
                strokeWidth={9}
                strokeDasharray={plan.state === 'attacking' ? '10 4' : '6 6'}
                strokeOpacity={0.75}
                markerEnd="url(#sh-arrow-plan)"
              />
            )}
            {mid && (
              <text
                x={mid.x}
                y={mid.y - 10}
                textAnchor="middle"
                fill="#fde68a"
                stroke="#0b1120"
                strokeWidth="3"
                paintOrder="stroke"
                fontSize="11"
                fontWeight="700"
              >
                {FRONT_PLAN_AR.armyLabel(divCount, idx + 1)}
              </text>
            )}
          </g>
        );
      })}

      {/* Live drawn front/arrow preview */}
      {drawnPoints.length >= 2 &&
        (() => {
          const screenPts = drawnPoints
            .map((p) => project(map, p.lng, p.lat))
            .filter((p): p is { x: number; y: number } => p !== null);
          if (screenPts.length < 2) return null;
          return (
            <path
              d={buildToothedFrontPath(screenPts)}
              fill="none"
              stroke={frontDrawMode === 'arrow' ? '#ef4444' : '#D4A13E'}
              strokeWidth={4}
              strokeDasharray="6 4"
            />
          );
        })()}

      {/* Dashed Movement Arrows: green for move, red for attack, sky for sea */}
      {showUnits &&
        movementArrows.map((arr, idx) => {
          const points = arr.way.map(([lng, lat]) => project(map, lng, lat));
          if (points.some((p) => !p)) return null;
          const way = points as Array<{ x: number; y: number }>;
          const line = way.map((p) => `${p.x},${p.y}`).join(' ');
          const done = Math.min(1, arr.progress / 100);
          const strokeColor = arr.isSea ? '#38bdf8' : arr.isAttack ? '#ef4444' : arr.isPlayer ? '#22c55e' : '#94a3b8';
          return (
            <g key={`mv-${arr.id}-${idx}`}>
              <polyline points={line} fill="none" stroke="#0f172a" strokeWidth="4.2" strokeOpacity="0.65" />
              <polyline
                points={line}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.4"
                strokeDasharray="6 4"
                markerEnd={
                  arr.isSea
                    ? 'url(#sh-arrow-sea)'
                    : arr.isAttack
                      ? 'url(#sh-arrow-attack)'
                      : 'url(#sh-arrow-land)'
                }
              />
              <circle
                cx={way[0].x + (way[1].x - way[0].x) * done}
                cy={way[0].y + (way[1].y - way[0].y) * done}
                r="4"
                fill={strokeColor}
                stroke="#0f172a"
                strokeWidth="1.5"
              />
            </g>
          );
        })}

      {/* A marker that had to move aside points back to its true place */}
      {markers.map(({ data, x, y, box: b, dx, dy }) => {
        if (data.kind === 'name' || data.kind === 'eta' || Math.hypot(dx, dy) < 14) return null;
        const ex = Math.max(b[0], Math.min(b[2], x));
        const ey = Math.max(b[1], Math.min(b[3], y));
        return (
          <g key={`ln-${markerKey(data)}`} data-leader="">
            <line x1={x} y1={y} x2={ex} y2={ey} stroke="#0f172a" strokeWidth="3.5" strokeOpacity="0.7" />
            <line x1={x} y1={y} x2={ex} y2={ey} stroke="#cbd5e1" strokeWidth="1.4" />
            <circle cx={x} cy={y} r="2.6" fill="#cbd5e1" stroke="#0f172a" />
          </g>
        );
      })}
    </svg>
  );
}
