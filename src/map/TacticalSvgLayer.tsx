import type { Map as MapLibreMap } from 'maplibre-gl';
import { getSeaBorders, getSeaTile, getTile } from '../data/tiles';
import { FRONT_PLAN_AR, type UnitLens } from '../i18n/ar';
import type { ConvoyRoute, CountryDetailView, NavalFleet, StrategicZoneDef } from '../sim-core';
import { fleetTileId } from '../sim-core/naval';
import type { FrontDrawMode } from '../ui/store';
import {
  buildToothedFrontPath,
  ensureMinArrowLength,
  ensureMinFrontSpan,
  frontPlanStyle,
  thinOut,
  type ScreenPoint,
  type LngLatPoint,
} from './frontPlanDraw';
import type { SceneMarker } from './markerScene';
import { playerEnemies } from './worldMapLayers';
import { frontPlanLines, holderLookup } from './frontierLines';
import { divisionTileId } from '../sim-core/theater';
import { useSimStore } from '../ui/store';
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

/** Where an army name fits near its front without lying over a marker; nowhere when all is taken. */
export function freeNamePlace(mid: ScreenPoint, name: string, markers: readonly SceneMarker[]): ScreenPoint | null {
  const half = name.length * 3.4 + 4;
  for (const dy of [-16, -40, -64, 28, 52]) {
    const y = mid.y + dy;
    const taken = markers.some(({ box: [x0, y0, x1, y1] }) => mid.x + half > x0 && mid.x - half < x1 && y + 4 > y0 && y - 12 < y1);
    if (!taken) return { x: mid.x, y };
  }
  return null;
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
  const zoneControl = useSimStore((s) => s.zoneControl);
  const tileControl = useSimStore((s) => s.tileControl);
  const wars = useSimStore((s) => s.wars);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const enemies = playerEnemies(wars, playerCountry);
  const holder = holderLookup(zoneControl, tileControl);
  // Where our divisions stand face to face with an enemy, along the real border.
  const standing = [...new Set((playerDetail?.divisions ?? []).map(divisionTileId))];
  const contacts = [...new Set(frontlineSegments.map((s) => s.b.countryIndex))].flatMap((enemy) =>
    frontPlanLines(standing, enemy, holder),
  );
  // Written last, so that no arrow crosses an army name.
  const planNames: Array<ScreenPoint & { id: number; name: string }> = [];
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
        <marker id="sh-arrow-land" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M1.5,1.5 L9.5,5.5 L1.5,9.5 Z" fill="#22c55e" stroke="#020617" strokeWidth="1.6" strokeLinejoin="round" paintOrder="stroke" />
        </marker>
        <marker id="sh-arrow-attack" markerWidth="13" markerHeight="13" refX="10" refY="6.5" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M1.5,1.5 L11.5,6.5 L1.5,11.5 Z" fill="#ef4444" stroke="#020617" strokeWidth="2" strokeLinejoin="round" paintOrder="stroke" />
        </marker>
        <marker id="sh-arrow-sea" markerWidth="11" markerHeight="11" refX="8" refY="5.5" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M1.5,1.5 L9.5,5.5 L1.5,9.5 Z" fill="#38bdf8" stroke="#020617" strokeWidth="1.6" strokeLinejoin="round" paintOrder="stroke" />
        </marker>
        <marker id="sh-arrow-plan-attacking" markerWidth="28" markerHeight="28" refX="21" refY="14" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M3,3 L25,14 L3,25 L8.5,14 Z" fill="#ef4444" stroke="#020617" strokeWidth="3.8" strokeLinejoin="round" paintOrder="stroke" />
        </marker>
        <marker id="sh-arrow-plan-preparing" markerWidth="28" markerHeight="28" refX="21" refY="14" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M3,3 L25,14 L3,25 L8.5,14 Z" fill="#f97316" stroke="#020617" strokeWidth="3.8" strokeLinejoin="round" paintOrder="stroke" />
        </marker>
        <marker id="sh-arrow-plan-paused" markerWidth="24" markerHeight="24" refX="18" refY="12" orient="auto" markerUnits="userSpaceOnUse">
          <path d="M3,3 L21,12 L3,21 L7.5,12 Z" fill="#fb7185" stroke="#020617" strokeWidth="3.4" strokeLinejoin="round" paintOrder="stroke" />
        </marker>
      </defs>

      {/* Active frontline border highlights (thick cyan line with dark outline for satellite readability) */}
      {contacts.map((line, i) => {
        const pts = line.map(([lng, lat]) => project(map, lng, lat)).filter((p): p is ScreenPoint => p !== null);
        const points = pts.map((p) => `${p.x},${p.y}`).join(' ');
        return (
          <g key={`contact-${i}`} data-frontline-border="" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polyline points={points} stroke="#020617" strokeWidth="8" strokeOpacity="0.85" />
            <polyline points={points} stroke="#38bdf8" strokeWidth="3.5" />
          </g>
        );
      })}
      {(contacts.length > 0 ? [] : frontlineSegments).map((seg) => {
        const p1 = project(map, seg.a.lng, seg.a.lat);
        const p2 = project(map, seg.b.lng, seg.b.lat);
        if (!p1 || !p2) return null;
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5;
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.max(1, Math.hypot(dx, dy));
        const halfSpan = Math.max(26, Math.min(44, len * 0.4));
        const nx = (-dy / len) * halfSpan;
        const ny = (dx / len) * halfSpan;
        return (
          <g key={`fl-${seg.a.id}-${seg.b.id}`} data-frontline-border="">
            <line
              x1={mx - nx}
              y1={my - ny}
              x2={mx + nx}
              y2={my + ny}
              stroke="#020617"
              strokeWidth="11"
              strokeLinecap="round"
              strokeOpacity="0.9"
            />
            <line
              x1={mx - nx}
              y1={my - ny}
              x2={mx + nx}
              y2={my + ny}
              stroke="#38bdf8"
              strokeWidth="5.5"
              strokeDasharray="10 5"
              strokeLinecap="round"
              strokeOpacity="0.98"
            />
          </g>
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

      {/* U5 Front Plans: thick dark-outlined toothed front line (cool color) + thick dark-outlined attack arrow (red/orange) */}
      {lens === 'army' &&
        (playerDetail?.frontPlans ?? []).map((plan, idx) => {
        const style = frontPlanStyle(plan.state);
        // In peace the plan only guards the border: a quiet thin line, no teeth, no arrow, no army name.
        const inWar = enemies.has(plan.targetIndex);
        const lineWidth = inWar ? style.width * (nearZoom ? 1 : 0.65) : 2;
        // After a peace the tiles of the line may belong to the other side again: they are no front of ours.
        const own = plan.frontTiles.filter((id) => holder(id) === plan.countryIndex);
        const fPts = own
          .map((tid) => getTile(tid)?.center)
          .map((c) => (c ? project(map, c[0], c[1]) : null))
          .filter((p): p is { x: number; y: number } => p !== null);
        // Along the real border where the tiles have a shape; from tile to tile where they have none.
        const border = frontPlanLines(own, plan.targetIndex, holder).map((line) =>
          thinOut(line.map(([lng, lat]) => project(map, lng, lat)).filter((p): p is ScreenPoint => p !== null), 18),
        );
        const shaped = own.some((id) => getTile(id)?.polygon);
        const toothed = (shaped ? border : [ensureMinFrontSpan(fPts, 52)])
          .map((pts) => buildToothedFrontPath(pts, inWar ? (nearZoom ? 7 : 5) : 0, 14))
          .join(' ')
          .trim();
        const startC = getTile(plan.arrowStart)?.center;
        const endC = getTile(plan.arrowEnd)?.center;
        const pStart = startC ? project(map, startC[0], startC[1]) : null;
        const pEndRaw = endC ? project(map, endC[0], endC[1]) : null;
        const pEnd = pStart && pEndRaw ? ensureMinArrowLength(pStart, pEndRaw, 46) : null;
        const mid = fPts[Math.floor(fPts.length / 2)];
        const divCount =
          playerDetail?.divisions.filter((d) => d.generalId !== null && plan.generalIds.includes(d.generalId)).length ?? 0;
        const name = FRONT_PLAN_AR.armyLabel(divCount, idx + 1);
        const nameAt = inWar && mid ? freeNamePlace(mid, name, markers) : null;
        if (nameAt) planNames.push({ id: plan.id, name, ...nameAt });
        const arrowMarkerId =
          plan.state === 'attacking'
            ? 'url(#sh-arrow-plan-attacking)'
            : plan.state === 'paused'
              ? 'url(#sh-arrow-plan-paused)'
              : 'url(#sh-arrow-plan-preparing)';
        return (
          <g key={`plan-${plan.id}`} data-front-plan={plan.state}>
            {toothed && (
              <>
                <path
                  d={toothed}
                  fill="none"
                  stroke={style.outlineStroke}
                  strokeWidth={lineWidth + (nearZoom && inWar ? 6 : 3)}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={0.94}
                />
                <path
                  d={toothed}
                  data-front-line=""
                  fill="none"
                  stroke={style.stroke}
                  strokeWidth={lineWidth}
                  strokeDasharray={style.dasharray === 'none' ? undefined : style.dasharray}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={1}
                />
              </>
            )}
            {pStart && pEnd && inWar && (
              <>
                <line
                  x1={pStart.x}
                  y1={pStart.y}
                  x2={pEnd.x}
                  y2={pEnd.y}
                  stroke={style.outlineStroke}
                  strokeWidth={style.arrowWidth + 7}
                  strokeLinecap="round"
                  strokeOpacity={0.94}
                />
                <line
                  x1={pStart.x}
                  y1={pStart.y}
                  x2={pEnd.x}
                  y2={pEnd.y}
                  data-attack-arrow=""
                  stroke={style.arrowStroke}
                  strokeWidth={style.arrowWidth}
                  strokeDasharray={plan.state === 'attacking' ? '14 5' : '10 6'}
                  strokeLinecap="butt"
                  strokeOpacity={0.98}
                  markerEnd={arrowMarkerId}
                />
              </>
            )}
          </g>
        );
      })}

      {/* Live drawn front/arrow preview (thick dark-outlined stroke) */}
      {drawnPoints.length >= 2 &&
        (() => {
          const screenPts = drawnPoints
            .map((p) => project(map, p.lng, p.lat))
            .filter((p): p is { x: number; y: number } => p !== null);
          if (screenPts.length < 2) return null;
          if (frontDrawMode === 'arrow') {
            const pts = screenPts.map((p) => `${p.x},${p.y}`).join(' ');
            return (
              <g>
                <polyline points={pts} fill="none" stroke="#020617" strokeWidth={16} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.92} />
                <polyline
                  points={pts}
                  fill="none"
                  stroke="#ef4444"
                  strokeWidth={10}
                  strokeDasharray="12 6"
                  strokeLinejoin="round"
                  markerEnd="url(#sh-arrow-plan-attacking)"
                />
              </g>
            );
          }
          const d = buildToothedFrontPath(screenPts, 8, 14);
          return (
            <g>
              <path d={d} fill="none" stroke="#020617" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.92} />
              <path d={d} fill="none" stroke="#38bdf8" strokeWidth={6} strokeDasharray="10 5" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          );
        })()}

      {/* Dashed Movement Arrows: green for move, red for attack, sky for sea (dark outlined for satellite contrast) */}
      {showUnits &&
        movementArrows.map((arr, idx) => {
          const points = arr.way.map(([lng, lat]) => project(map, lng, lat));
          if (points.some((p) => !p)) return null;
          const way = points as Array<{ x: number; y: number }>;
          const line = way.map((p) => `${p.x},${p.y}`).join(' ');
          const done = Math.min(1, arr.progress / 100);
          const strokeColor = arr.isSea ? '#38bdf8' : arr.isAttack ? '#ef4444' : arr.isPlayer ? '#22c55e' : '#94a3b8';
          const innerWidth = arr.isAttack ? 4.4 : 3.4;
          return (
            <g key={`mv-${arr.id}-${idx}`}>
              <polyline points={line} fill="none" stroke="#020617" strokeWidth={innerWidth + 4.4} strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.9" />
              <polyline
                points={line}
                fill="none"
                stroke={strokeColor}
                strokeWidth={innerWidth}
                strokeDasharray="8 5"
                strokeLinecap="round"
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
                r="5"
                fill={strokeColor}
                stroke="#020617"
                strokeWidth="2"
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
      {planNames.map((n) => (
        <text
          key={`plan-name-${n.id}`}
          x={n.x}
          y={n.y}
          textAnchor="middle"
          fill="#fde68a"
          stroke="#020617"
          strokeWidth="4.5"
          paintOrder="stroke"
          fontSize="12"
          fontWeight="800"
        >
          {n.name}
        </text>
      ))}
    </svg>
  );
}
