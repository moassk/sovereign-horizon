import { getTile } from '../data/tiles';
import { useUnitLens } from '../ui/LensBar';
import { divisionTileId } from '../sim-core/theater';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { Crosshair, Ship, Swords } from 'lucide-react';
import {
  AIRDROP_UI_AR,
  countryNameAr,
  MAP_UI_AR,
} from '../i18n/ar';
import {
  computeZoneDistanceKm,
  evaluateAirdropConditions,
  getCountryStrategicZones,
  getStrategicZoneById,
  isParatrooperDivision,
  SEA_ZONE_DEFS,
  type ActiveBattle,
  type AirMissionType,
  type DivisionUnit,
  type NavalFleet,
  type StrategicZoneDef,
} from '../sim-core';
import { useSimStore } from '../ui/store';
import { isTypingTarget, registerKey } from '../ui/keyboard';
import { SelectionPanel } from '../ui/SelectionPanel';
import { findTileAt } from './tileGeoJson';
import {
  boxBetween,
  buildRightClickZoneCommands,
  classifyPointerGesture,
  divisionsInBox,
  isDragGesture,
  type SelectionBox,
} from './boxSelect';
import { lineToTileIds, type LngLatPoint } from './frontPlanDraw';
import { zoomBand } from './MapLabelsCanvas';
import { cameraKey, passGesturesToMap, publishMarkerBoxes, viewSize } from './markerLayout';
import { buildScene, type AirGroup, type DivisionStack, type MoveTarget, type SceneMarker } from './markerScene';
import { Bidi } from '../i18n/numberFormat';
import {
  fleetBadgeShape,
  markerKey,
  nearestSeaTile,
  project,
  resolveZoneCoords,
  stackSoldiers,
  visibleDivisionList,
} from './tacticalOverlayHelpers';
import { TacticalSvgLayer } from './TacticalSvgLayer';
import { TacticalDivisionCounters } from './TacticalDivisionCounters';
import { TacticalMapBadges } from './TacticalMapBadges';
import { TacticalPopovers } from './TacticalPopovers';

export { fleetBadgeShape, nearestSeaTile, stackSoldiers, visibleDivisionList };

export type PanDir = 'up' | 'down' | 'left' | 'right';

/** Maps Arrow keys and WASD (physical code so Arabic layout works too) to a pan direction. */
export function panDirectionFromKey(key: string, code?: string): PanDir | null {
  if (key === 'ArrowUp' || code === 'KeyW' || key === 'w' || key === 'W') return 'up';
  if (key === 'ArrowDown' || code === 'KeyS' || key === 's' || key === 'S') return 'down';
  if (key === 'ArrowLeft' || code === 'KeyA' || key === 'a' || key === 'A') return 'left';
  if (key === 'ArrowRight' || code === 'KeyD' || key === 'd' || key === 'D') return 'right';
  return null;
}

/** Scales raw right/middle-drag mouse deltas by the configured map drag speed. */
export function computeDragPanDelta(dx: number, dy: number, speed: number): [number, number] {
  const clamped = Math.max(0.2, Math.min(1.5, speed));
  return [-dx * clamped, -dy * clamped];
}

/** Screen-edge panning stays disabled in legacy mode or while any drag / mouse button is active. */
export function shouldEdgePan(opts: {
  legacyMapControls: boolean;
  pointerActive: boolean;
  isDragging: boolean;
  buttons: number;
}): boolean {
  return !opts.legacyMapControls && opts.pointerActive && !opts.isDragging && opts.buttons === 0;
}

interface TacticalMapOverlayProps {
  map: MapLibreMap | null;
  /** The player's country name, placed clear of the markers. */
  playerName?: { lon: number; lat: number; nameAr: string } | null;
}

export function TacticalMapOverlay({ map, playerName = null }: TacticalMapOverlayProps) {
  const [, setTick] = useState(0);
  const lastCamSigRef = useRef<string>('');
  const [hoveredBattleId, setHoveredBattleId] = useState<number | null>(null);
  const [activeFleetPopoverId, setActiveFleetPopoverId] = useState<number | null>(null);
  const [airPopoverZoneId, setAirPopoverZoneId] = useState<string | null>(null);
  const [airdropTargetZoneId, setAirdropTargetZoneId] = useState<string>('');

  const phase = useSimStore((s) => s.phase);
  const playerCountry = useSimStore((s) => s.playerCountry);
  const selectedCountry = useSimStore((s) => s.selectedCountry);
  const playerDetail = useSimStore((s) => s.playerDetail);
  const selectedDetail = useSimStore((s) => s.selectedDetail);
  const activeBattles = useSimStore((s) => s.activeBattles);
  const fleets = useSimStore((s) => s.fleets);
  const convoyRoutes = useSimStore((s) => s.convoyRoutes);
  const day = useSimStore((s) => s.day);
  const airAssignments = useSimStore((s) => s.airAssignments);
  const wars = useSimStore((s) => s.wars);
  const zoneControl = useSimStore((s) => s.zoneControl);
  const selectedDivisionIds = useSimStore((s) => s.selectedDivisionIds);
  const selectedBattleId = useSimStore((s) => s.selectedBattleId);
  const selectDivisions = useSimStore((s) => s.selectDivisions);
  const clearDivisionSelection = useSimStore((s) => s.clearDivisionSelection);
  const selectBattle = useSimStore((s) => s.selectBattle);
  const sendCommand = useSimStore((s) => s.sendCommand);
  const selectCountry = useSimStore((s) => s.selectCountry);
  const legacyMapControls = useSimStore((s) => s.legacyMapControls);
  const frontDrawMode = useSimStore((s) => s.frontDrawMode);
  const setFrontDrawMode = useSimStore((s) => s.setFrontDrawMode);
  const selectedGeneralId = useSimStore((s) => s.selectedGeneralId);
  const [drawnPoints, setDrawnPoints] = useState<LngLatPoint[]>([]);

  // Interactive front-line / attack-arrow drawing on the map when frontDrawMode is active.
  useEffect(() => {
    if (!map || !frontDrawMode) return;
    const canvas = map.getCanvas();
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      const bounds = canvas.getBoundingClientRect();
      const toLngLat = (m: MouseEvent): LngLatPoint => {
        const ll = map.unproject([m.clientX - bounds.left, m.clientY - bounds.top]);
        return { lng: ll.lng, lat: ll.lat };
      };
      const pts: LngLatPoint[] = [toLngLat(e)];
      setDrawnPoints(pts);
      const onMove = (m: MouseEvent) => {
        pts.push(toLngLat(m));
        setDrawnPoints([...pts]);
      };
      const onUp = () => {
        window.removeEventListener('mousemove', onMove);
        setDrawnPoints([]);
        const tiles = lineToTileIds(pts);
        const ownerOfTile = (tid: string): number | undefined => {
          const t = getTile(tid);
          return t ? getStrategicZoneById(t.zoneId)?.countryIndex : undefined;
        };
        // Find target country: first foreign tile along the drawn line, else first foreign neighbor of a drawn tile.
        let targetCountry: number | undefined;
        for (let i = tiles.length - 1; i >= 0; i--) {
          const c = ownerOfTile(tiles[i]!);
          if (c !== undefined && c !== playerCountry) {
            targetCountry = c;
            break;
          }
        }
        if (targetCountry === undefined) {
          for (const tid of tiles) {
            const t = getTile(tid);
            if (!t) continue;
            for (const nid of t.neighbors) {
              const c = ownerOfTile(nid);
              if (c !== undefined && c !== playerCountry) {
                targetCountry = c;
                break;
              }
            }
            if (targetCountry !== undefined) break;
          }
        }
        if (targetCountry === undefined) {
          const activeWar = wars.find((w) => w.attacker === playerCountry || w.defender === playerCountry);
          if (activeWar) {
            targetCountry = activeWar.attacker === playerCountry ? activeWar.defender : activeWar.attacker;
          }
        }
        if (targetCountry === undefined) {
          setFrontDrawMode(null);
          return;
        }
        const genIds = selectedGeneralId !== null ? [selectedGeneralId] : (playerDetail?.generals.map((g) => g.id) ?? []);
        const existingPlan = (playerDetail?.frontPlans ?? []).find(
          (p) => p.targetIndex === targetCountry && p.generalIds.some((id) => genIds.includes(id)),
        );
        const ownTiles = tiles.filter((tid) => ownerOfTile(tid) === playerCountry);
        const enemyTiles = tiles.filter((tid) => ownerOfTile(tid) === targetCountry);
        sendCommand(
          {
            type: 'setFrontPlan',
            country: playerCountry,
            targetCountry,
            generalIds: genIds,
            ...(existingPlan ? { planId: existingPlan.id } : {}),
            ...(frontDrawMode === 'front'
              ? ownTiles.length > 0
                ? { frontTiles: ownTiles }
                : {}
              : {
                  ...(existingPlan && existingPlan.frontTiles.length > 0
                    ? { frontTiles: existingPlan.frontTiles }
                    : ownTiles.length > 0
                      ? { frontTiles: ownTiles }
                      : {}),
                  ...(enemyTiles.length > 0 ? { goalTiles: enemyTiles } : {}),
                }),
          },
          frontDrawMode === 'front' ? 'تم رسم خط الجبهة' : 'تم رسم سهم الهجوم',
        );
        setFrontDrawMode(null);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp, { once: true });
    };
    canvas.addEventListener('mousedown', onDown, { capture: true });
    return () => {
      canvas.removeEventListener('mousedown', onDown, { capture: true });
      setDrawnPoints([]);
    };
  }, [map, frontDrawMode, playerCountry, selectedGeneralId, playerDetail, wars, sendCommand, setFrontDrawMode]);

  // Sync overlay coordinates synchronously with MapLibre camera movement (pan, wheel zoom, inertia, resize)
  useEffect(() => {
    if (!map) return;

    const syncCamera = (force = false) => {
      const sig = cameraKey(map);
      if (!force && sig === lastCamSigRef.current) return;
      lastCamSigRef.current = sig;
      setTick((t) => t + 1);
    };

    const onCameraEvent = () => syncCamera(false);
    const onResizeEvent = () => syncCamera(true);

    syncCamera(true);
    map.on('move', onCameraEvent);
    map.on('render', onCameraEvent);
    map.on('resize', onResizeEvent);
    map.on('load', onResizeEvent);
    window.addEventListener('resize', onResizeEvent);

    return () => {
      map.off('move', onCameraEvent);
      map.off('render', onCameraEvent);
      map.off('resize', onResizeEvent);
      map.off('load', onResizeEvent);
      window.removeEventListener('resize', onResizeEvent);
    };
  }, [map]);

  // Navy lens: a click on open water sends the selected fleet to that tile.
  const lens = useUnitLens((s) => s.lens);
  useEffect(() => {
    if (!map || activeFleetPopoverId === null) return;
    const onClick = (e: { point: { x: number; y: number }; lngLat: { lng: number; lat: number } }) => {
      const fleet = useSimStore.getState().fleets.find((f) => f.id === activeFleetPopoverId);
      if (!fleet || map.queryRenderedFeatures([e.point.x, e.point.y], { layers: ['country-fill'] }).length > 0) return;
      const tile = nearestSeaTile(e.lngLat.lng, e.lngLat.lat);
      if (!tile) return;
      sendCommand(
        {
          type: 'setFleetMission',
          country: playerCountry,
          fleetId: fleet.id,
          mission: fleet.mission,
          seaZoneId: tile.zoneId,
          seaTileId: tile.id,
        },
        MAP_UI_AR.marchOrdered(SEA_ZONE_DEFS[tile.zoneId].nameAr),
      );
    };
    map.on('click', onClick);
    return () => {
      map.off('click', onClick);
    };
  }, [map, activeFleetPopoverId, playerCountry, sendCommand]);

  // Divisions shown on map: player, every nation at war with the player, and the inspected country.
  const visibleDivisions = useMemo(
    () => visibleDivisionList(playerDetail, selectedDetail, selectedCountry, playerCountry),
    [playerDetail, selectedDetail, selectedCountry, playerCountry],
  );

  // Group divisions by current zoneId to prevent visual stacking overlap
  const divisionStacks = useMemo(() => {
    const map = new Map<string, DivisionStack>();
    for (const d of visibleDivisions) {
      const z = getStrategicZoneById(d.zoneId);
      if (!z) continue;
      const key = `${d.countryIndex}:${d.zoneId}`;
      const existing = map.get(key);
      if (existing) {
        existing.divs.push(d);
      } else {
        map.set(key, { zone: z, divs: [d], ownerIndex: d.countryIndex });
      }
    }
    return Array.from(map.values());
  }, [visibleDivisions]);

  // Active movement arrows for visible divisions
  const movementArrows = useMemo(() => {
    const arrows: Array<{
      id: number;
      way: Array<[number, number]>;
      etaDays?: number;
      isSea: boolean;
      isAttack: boolean;
      progress: number;
      isPlayer: boolean;
    }> = [];
    for (const d of visibleDivisions) {
      if (!d.targetZoneId) continue;
      // The way still to walk: the tile it stands on, then every tile of the path.
      const way = [divisionTileId(d), ...(d.path ?? [d.targetZoneId])]
        .map((id) => getTile(id)?.center)
        .filter((c): c is [number, number] => c !== undefined);
      if (way.length < 2) continue;
      arrows.push({
        id: d.id,
        way,
        etaDays: playerDetail?.marchEta?.[d.id],
        isSea: d.moveSeaZoneId !== null,
        isAttack: Boolean(d.targetZoneId && playerDetail?.hostileZones?.includes(d.targetZoneId)),
        progress: d.moveProgress,
        isPlayer: d.countryIndex === playerCountry,
      });
    }
    return arrows;
  }, [visibleDivisions, playerCountry, playerDetail]);

  // Valid destination zones when player selects one or more divisions
  const moveTargets = useMemo(() => {
    if (selectedDivisionIds.length === 0 || !playerDetail) return [];
    const selDivs = playerDetail.divisions.filter((d) => selectedDivisionIds.includes(d.id));
    if (selDivs.length === 0) return [];
    const fromIds = new Set(selDivs.map((d) => d.zoneId));
    const targetMap = new Map<string, MoveTarget>();

    for (const d of selDivs) {
      const from = getStrategicZoneById(d.zoneId);
      if (!from) continue;
      for (const nid of from.landNeighbors) {
        if (fromIds.has(nid)) continue;
        const z = getStrategicZoneById(nid);
        if (z && !targetMap.has(nid)) {
          targetMap.set(nid, { zone: z, isSea: false });
        }
      }
      for (const sl of from.seaLinks) {
        if (fromIds.has(sl.targetZoneId)) continue;
        const z = getStrategicZoneById(sl.targetZoneId);
        if (z && !targetMap.has(sl.targetZoneId)) {
          targetMap.set(sl.targetZoneId, { zone: z, isSea: true, seaZoneId: sl.seaZoneId });
        }
      }
    }
    // The engine refuses neutral ground, so only our own, friendly and enemy zones are offered.
    const open = new Set([playerCountry, ...(playerDetail.allies ?? []), ...(playerDetail.accessTo ?? [])]);
    return Array.from(targetMap.values()).filter(
      ({ zone }) =>
        open.has(zoneControl[zone.id] ?? zone.countryIndex) || (playerDetail.hostileZones?.includes(zone.id) ?? false),
    );
  }, [selectedDivisionIds, playerDetail, playerCountry, zoneControl]);

  // Rail mode (B): destinations are any of our own zones joined to us by rail.
  const [railMode, setRailMode] = useState(false);
  useEffect(
    () =>
      registerKey('b', () => {
        if (useSimStore.getState().selectedDivisionIds.length === 0) return false;
        setRailMode((on) => !on);
        return true;
      }),
    [],
  );
  useEffect(() => {
    if (selectedDivisionIds.length === 0) setRailMode(false);
  }, [selectedDivisionIds]);

  // Box select & map pan controls:
  // New mode (default): left-drag box-selects own divisions; right-drag / middle-drag / arrow keys / screen edge pan; short right-click marches.
  // Legacy mode: MapLibre default left-drag pans; Shift+left-drag box-selects; right-click marches.
  const [box, setBox] = useState<SelectionBox | null>(null);
  const ownDivisionsRef = useRef<DivisionUnit[]>([]);
  ownDivisionsRef.current = playerDetail?.divisions ?? [];

  useEffect(() => {
    if (!map) return;
    map.boxZoom?.disable();
    const canvas = map.getCanvas();

    if (legacyMapControls) {
      map.dragPan?.enable();
    } else {
      map.dragPan?.disable();
    }

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    let isDragging = false;

    const onMouseDown = (e: MouseEvent) => {
      const bounds = canvas.getBoundingClientRect();
      const at = (m: MouseEvent) => ({ x: m.clientX - bounds.left, y: m.clientY - bounds.top });
      const start = at(e);

      // Left-button box selection (always in new mode, or with Shift in legacy mode)
      if (e.button === 0 && (!legacyMapControls || e.shiftKey)) {
        if (legacyMapControls) e.preventDefault();
        let dragging = false;
        const onMove = (m: MouseEvent) => {
          const cur = at(m);
          if (!dragging && isDragGesture(start, cur)) {
            dragging = true;
            isDragging = true;
          }
          if (dragging) setBox(boxBetween(start, cur));
        };
        const onUp = (u: MouseEvent) => {
          window.removeEventListener('mousemove', onMove);
          isDragging = false;
          setBox(null);
          if (!dragging) return;
          const ids = divisionsInBox(
            ownDivisionsRef.current,
            boxBetween(start, at(u)),
            (lng, lat) => project(map, lng, lat),
          );
          if (ids.length > 0) selectDivisions(ids);
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp, { once: true });
        return;
      }

      // Right-button or middle-button: gentle pan on drag (using configured drag speed); short right-click marches
      if (e.button === 2 || e.button === 1) {
        e.preventDefault();
        isDragging = true;
        let prev = { x: e.clientX, y: e.clientY };
        const onMove = (m: MouseEvent) => {
          const dx = m.clientX - prev.x;
          const dy = m.clientY - prev.y;
          prev = { x: m.clientX, y: m.clientY };
          if (dx !== 0 || dy !== 0) {
            const speed = useSimStore.getState().mapDragSpeed;
            map.panBy(computeDragPanDelta(dx, dy, speed), { animate: false });
          }
        };
        const onUp = (u: MouseEvent) => {
          window.removeEventListener('mousemove', onMove);
          isDragging = false;
          if (e.button === 2 && classifyPointerGesture(start, at(u)) === 'click') {
            const st = useSimStore.getState();
            const ids = st.selectedDivisionIds;
            if (ids.length === 0) return;
            const lngLat = map.unproject([at(u).x, at(u).y]);
            const tile = findTileAt(lngLat.lng, lngLat.lat);
            if (!tile) return;
            const tz = getStrategicZoneById(tile.zoneId);
            const zoneOwner = st.annexedZones[tile.zoneId]?.owner ?? tz?.countryIndex;
            const cmds = buildRightClickZoneCommands({
              playerCountry,
              divisionIds: ids,
              targetZoneId: tile.zoneId,
              targetTileId: tile.id,
              zoneOwner,
              wars: st.wars,
            });
            for (const cmd of cmds) {
              sendCommand(cmd, MAP_UI_AR.marchOrdered(tz?.nameAr ?? ''));
            }
          }
        };
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp, { once: true });
      }
    };

    // Smooth continuous WASD + Arrow-key panning (blocked while typing in an input or using modifiers)
    const heldPanKeys = new Set<PanDir>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) {
        heldPanKeys.clear();
        return;
      }
      const dir = panDirectionFromKey(e.key, e.code);
      if (!dir) return;
      if (e.key.startsWith('Arrow')) e.preventDefault();
      heldPanKeys.add(dir);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const dir = panDirectionFromKey(e.key, e.code);
      if (dir) heldPanKeys.delete(dir);
    };
    const onWinBlur = () => {
      heldPanKeys.clear();
      isDragging = false;
      pointer.active = false;
    };

    // Unified rAF loop for smooth keyboard panning + gentle screen-edge panning (disabled while dragging)
    let panRaf = 0;
    let lastFrameTime = performance.now();
    const KEY_PAN_PX_PER_SEC = 620;
    const pointer = { x: -1, y: -1, active: false, buttons: 0 };
    const onWinMove = (e: MouseEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.buttons = e.buttons;
      pointer.active = e.target === canvas;
    };
    const onWinLeave = () => {
      pointer.active = false;
    };
    const tickPan = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;

      let dx = 0;
      let dy = 0;

      if (heldPanKeys.size > 0) {
        let kx = (heldPanKeys.has('right') ? 1 : 0) - (heldPanKeys.has('left') ? 1 : 0);
        let ky = (heldPanKeys.has('down') ? 1 : 0) - (heldPanKeys.has('up') ? 1 : 0);
        if (kx !== 0 && ky !== 0) {
          kx *= Math.SQRT1_2;
          ky *= Math.SQRT1_2;
        }
        dx += kx * KEY_PAN_PX_PER_SEC * dt;
        dy += ky * KEY_PAN_PX_PER_SEC * dt;
      }

      if (
        shouldEdgePan({
          legacyMapControls,
          pointerActive: pointer.active,
          isDragging,
          buttons: pointer.buttons,
        })
      ) {
        const margin = 16;
        const edgeSpeed = 560 * dt;
        if (pointer.x >= 0 && pointer.x < margin) dx -= edgeSpeed;
        else if (pointer.x > window.innerWidth - margin) dx += edgeSpeed;
        if (pointer.y > 96 && pointer.y < 96 + margin) dy -= edgeSpeed;
        else if (pointer.y > window.innerHeight - margin) dy += edgeSpeed;
      }

      if (dx !== 0 || dy !== 0) map.panBy([dx, dy], { animate: false });
      panRaf = requestAnimationFrame(tickPan);
    };
    panRaf = requestAnimationFrame(tickPan);

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWinBlur);
    window.addEventListener('mousemove', onWinMove, { passive: true });
    window.addEventListener('mouseleave', onWinLeave);

    return () => {
      cancelAnimationFrame(panRaf);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWinBlur);
      window.removeEventListener('mousemove', onWinMove);
      window.removeEventListener('mouseleave', onWinLeave);
      map.dragPan?.enable();
    };
  }, [map, legacyMapControls, playerCountry, selectDivisions, sendCommand]);

  const railTargets = useMemo(
    () => getCountryStrategicZones(playerCountry).map((zone) => ({ zone, isSea: false })),
    [playerCountry],
  );

  // Frontline highlight segments for active wars involving the player
  const frontlineSegments = useMemo(() => {
    const segs: Array<{ a: StrategicZoneDef; b: StrategicZoneDef }> = [];
    if (wars.length === 0) return segs;
    const seen = new Set<string>();
    for (const w of wars) {
      if (w.attacker !== playerCountry && w.defender !== playerCountry) continue;
      const enemy = w.attacker === playerCountry ? w.defender : w.attacker;
      const myDivZones = new Set(
        (playerDetail?.divisions ?? []).map((d) => d.zoneId),
      );
      for (const zId of myDivZones) {
        const z = getStrategicZoneById(zId);
        if (!z) continue;
        for (const nid of z.landNeighbors) {
          const nz = getStrategicZoneById(nid);
          if (nz && nz.countryIndex === enemy) {
            const key = [z.id, nz.id].sort().join('|');
            if (!seen.has(key)) {
              seen.add(key);
              segs.push({ a: z, b: nz });
            }
          }
        }
      }
    }
    return segs;
  }, [wars, playerCountry, playerDetail]);

  // Group air assignments per zoneId
  const airByZone = useMemo(() => {
    const map = new Map<string, AirGroup>();
    for (const a of airAssignments) {
      const coords = resolveZoneCoords(a.targetZoneId);
      if (!coords) continue;
      const cur = map.get(a.targetZoneId) ?? {
        zoneId: a.targetZoneId,
        coords,
        fighters: 0,
        cas: 0,
        playerHas: false,
      };
      cur.fighters += a.fighters;
      cur.cas += a.casBombers;
      if (a.countryIndex === playerCountry) cur.playerHas = true;
      map.set(a.targetZoneId, cur);
    }
    return Array.from(map.values());
  }, [airAssignments, playerCountry]);

  const activeBattle: ActiveBattle | null = useMemo(() => {
    const id = selectedBattleId ?? hoveredBattleId;
    if (id === null) return null;
    return activeBattles.find((b) => b.id === id) ?? null;
  }, [activeBattles, selectedBattleId, hoveredBattleId]);

  const activeFleet: NavalFleet | null = useMemo(() => {
    if (activeFleetPopoverId === null) return null;
    return fleets.find((f) => f.id === activeFleetPopoverId) ?? null;
  }, [fleets, activeFleetPopoverId]);

  // Selected paratrooper divisions & airdrop condition evaluation (P3.3)
  const selectedParatroopers = useMemo(() => {
    if (selectedDivisionIds.length === 0 || !playerDetail) return [];
    return playerDetail.divisions.filter(
      (d) =>
        selectedDivisionIds.includes(d.id) &&
        isParatrooperDivision(d, playerDetail.divisionTemplates),
    );
  }, [selectedDivisionIds, playerDetail]);

  const airdropCandidates = useMemo(() => {
    if (selectedParatroopers.length === 0) return [];
    const originZone = getStrategicZoneById(selectedParatroopers[0].zoneId);
    if (!originZone) return [];

    const enemySet = new Set<number>();
    for (const w of wars) {
      if (w.attacker === playerCountry) enemySet.add(w.defender);
      else if (w.defender === playerCountry) enemySet.add(w.attacker);
    }

    const list: Array<{ zone: StrategicZoneDef; labelAr: string; distanceKm: number; isEnemy: boolean }> = [];
    for (const enemyIdx of enemySet) {
      const cName = countryNameAr(enemyIdx);
      for (const z of getCountryStrategicZones(enemyIdx)) {
        if (z.id === originZone.id) continue;
        list.push({
          zone: z,
          labelAr: `${z.nameAr} (${cName})`,
          distanceKm: computeZoneDistanceKm(originZone, z),
          isEnemy: true,
        });
      }
    }
    for (const z of getCountryStrategicZones(playerCountry)) {
      if (z.id === originZone.id) continue;
      list.push({
        zone: z,
        labelAr: z.nameAr,
        distanceKm: computeZoneDistanceKm(originZone, z),
        isEnemy: false,
      });
    }
    list.sort((a, b) => {
      if (a.isEnemy !== b.isEnemy) return a.isEnemy ? -1 : 1;
      return a.distanceKm - b.distanceKm;
    });
    return list;
  }, [selectedParatroopers, wars, playerCountry]);

  useEffect(() => {
    if (airdropCandidates.length === 0) {
      if (airdropTargetZoneId !== '') setAirdropTargetZoneId('');
      return;
    }
    if (!airdropCandidates.some((c) => c.zone.id === airdropTargetZoneId)) {
      setAirdropTargetZoneId(airdropCandidates[0].zone.id);
    }
  }, [airdropCandidates, airdropTargetZoneId]);

  const airdropEvaluation = useMemo(() => {
    if (selectedParatroopers.length === 0 || !playerDetail || !airdropTargetZoneId) return null;
    const primaryPara = selectedParatroopers[0];
    const fromZone = getStrategicZoneById(primaryPara.zoneId);
    const toZone = getStrategicZoneById(airdropTargetZoneId);
    if (!fromZone || !toZone) return null;

    const enemySet = new Set<number>();
    for (const w of wars) {
      if (w.attacker === playerCountry) enemySet.add(w.defender);
      else if (w.defender === playerCountry) enemySet.add(w.attacker);
    }
    let friendlyFighters = 0;
    let hostileFighters = 0;
    for (const a of airAssignments) {
      if (a.targetZoneId !== airdropTargetZoneId || a.fighters <= 0) continue;
      if (a.countryIndex === playerCountry) friendlyFighters += a.fighters;
      else if (enemySet.has(a.countryIndex)) hostileFighters += a.fighters;
    }
    const airSuperiority =
      friendlyFighters <= 0
        ? 0
        : hostileFighters <= 0
          ? 1
          : Math.round((friendlyFighters / (friendlyFighters + hostileFighters)) * 100) / 100;

    const hasAirRefuel = Boolean(
      playerDetail.research?.items.some((i) => i.id === 'lift_refuel' && i.state === 'done'),
    );
    return evaluateAirdropConditions({
      hasParatroopers: true,
      transportPlanes: playerDetail.equipmentStockpile.transportPlanes ?? 0,
      airSuperiority,
      fromZone,
      toZone,
      organization: primaryPara.organization,
      maxOrganization: primaryPara.stats.organization,
      ...(hasAirRefuel ? { maxRangeKm: 1800 } : {}),
    });
  }, [selectedParatroopers, playerDetail, airdropTargetZoneId, wars, playerCountry, airAssignments]);

  const handleLaunchAirdrop = () => {
    if (!airdropEvaluation?.ok || !airdropTargetZoneId || selectedParatroopers.length === 0) return;
    const tz = getStrategicZoneById(airdropTargetZoneId);
    const toast = tz ? AIRDROP_UI_AR.launchedToast(tz.nameAr) : undefined;
    for (const div of selectedParatroopers) {
      sendCommand(
        {
          type: 'moveDivision',
          country: playerCountry,
          divisionId: div.id,
          targetZoneId: airdropTargetZoneId,
          airdrop: true,
        },
        toast,
      );
    }
  };

  // Every marker on the map, placed so that none covers another. Computed once per camera position.
  const scene = useMemo(() => {
    // Marches to one place share a label: «يصل خلال 5–17 يومًا».
    const etas = new Map<string, { id: string; lng: number; lat: number; first: number; last: number }>();
    for (const a of movementArrows) {
      if (a.etaDays === undefined) continue;
      const [lng, lat] = a.way[a.way.length - 1]!;
      const id = `${lng}|${lat}`;
      const seen = etas.get(id);
      etas.set(id, {
        id,
        lng,
        lat,
        first: Math.min(a.etaDays, seen?.first ?? a.etaDays),
        last: Math.max(a.etaDays, seen?.last ?? a.etaDays),
      });
    }
    const input = {
      playerCountry,
      battles: activeBattles,
      stacks: divisionStacks,
      selectedDivisionIds,
      playerName,
      targets: selectedDivisionIds.length === 0 ? [] : railMode ? railTargets : moveTargets,
      etas: [...etas.values()].map((e) => ({ ...e, text: MAP_UI_AR.arrivesBetween(e.first, e.last) })),
      air: airByZone,
      fleets,
      convoys: convoyRoutes,
      day,
      navyLens: lens === 'navy',
      unitLens: lens,
    };
    let cached: { sig: string; markers: SceneMarker[] } | null = null;
    return (): SceneMarker[] => {
      if (!map) return [];
      const sig = cameraKey(map);
      if (cached?.sig !== sig) {
        cached = { sig, markers: buildScene(input, map.getZoom(), (lng, lat) => project(map, lng, lat)) };
      }
      return cached.markers;
    };
  }, [
    map, playerCountry, activeBattles, divisionStacks, selectedDivisionIds, playerName, railMode, railTargets,
    moveTargets, movementArrows, airByZone, fleets, convoyRoutes, day, lens,
  ]);

  // Country names on the canvas keep clear of these markers.
  const playing = phase === 'playing';
  useEffect(() => {
    if (!playing) return;
    publishMarkerBoxes(() => scene().map((m) => m.box));
    return () => publishMarkerBoxes(null);
  }, [scene, playing]);

  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!map || !root) return;
    return passGesturesToMap(root, map.getCanvas());
  }, [map, root]);

  if (phase !== 'playing') return null;

  if (!map) return null;

  const handleIssueMove = (targetZoneId: string) => {
    const tz = getStrategicZoneById(targetZoneId);
    if (railMode) {
      for (const divId of selectedDivisionIds) {
        sendCommand(
          { type: 'railRedeploy', country: playerCountry, divisionId: divId, targetZoneId },
          tz ? MAP_UI_AR.railOrdered(tz.nameAr) : undefined,
        );
      }
      setRailMode(false);
      return;
    }
    const st = useSimStore.getState();
    const zoneOwner = st.annexedZones[targetZoneId]?.owner ?? tz?.countryIndex;
    const toast = tz ? `تم إصدار أمر تحريك إلى ${tz.nameAr}` : undefined;
    const cmds = buildRightClickZoneCommands({
      playerCountry,
      divisionIds: selectedDivisionIds,
      targetZoneId,
      zoneOwner,
      wars: st.wars,
    });
    for (const cmd of cmds) {
      sendCommand(cmd, toast);
    }
  };

  const handleQuickAirAssign = (zoneId: string, mission: AirMissionType) => {
    const fighters = mission === 'airSuperiority' ? 20 : 0;
    const casBombers = mission === 'cas' ? 15 : 0;
    sendCommand(
      {
        type: 'assignAirMission',
        country: playerCountry,
        targetZoneId: zoneId,
        mission,
        fighters,
        casBombers,
      },
      mission === 'cas' ? 'تم إرسال سرب دعم جوي قريب' : 'تم إرسال سرب سيادة جوية',
    );
    setAirPopoverZoneId(null);
  };

  const selectedDivSet = new Set(selectedDivisionIds);
  const band = zoomBand(map.getZoom());
  const showUnits = band !== 'far';
  const nearZoom = band === 'near';
  const { width: viewWidth, height: viewHeight } = viewSize(map);
  const markers = scene().filter(
    ({ box: b }) => b[2] > -40 && b[0] < viewWidth + 40 && b[3] > -40 && b[1] < viewHeight + 40,
  );
  const allySet = new Set(playerDetail?.allies ?? []);
  const enemySet = new Set<number>();
  for (const w of wars) {
    if (w.attacker === playerCountry) enemySet.add(w.defender);
    else if (w.defender === playerCountry) enemySet.add(w.attacker);
  }

  return (
    <div ref={setRoot} className="pointer-events-none absolute inset-0 z-15 overflow-hidden">
      {/* SVG Layer: Frontlines & Dashed Movement Arrows */}
      <TacticalSvgLayer
        map={map}
        playerDetail={playerDetail}
        nearZoom={nearZoom}
        railMode={railMode}
        box={box}
        frontlineSegments={frontlineSegments}
        lens={lens}
        convoyRoutes={convoyRoutes}
        fleets={fleets}
        drawnPoints={drawnPoints}
        frontDrawMode={frontDrawMode}
        showUnits={showUnits}
        movementArrows={movementArrows}
        markers={markers}
      />

      {/* Valid Move Destination Rings (when player has divisions selected) */}
      {selectedDivisionIds.length > 0 && playerDetail && (
        <SelectionPanel
          divisions={playerDetail.divisions.filter((d) => selectedDivisionIds.includes(d.id))}
          railMode={railMode}
          seaTransport={playerDetail.seaTransport}
          onSelect={(ids) => selectDivisions(ids)}
          onToggleRail={() => setRailMode((on) => !on)}
          onTransport={(portZoneId) => {
            const tz = getStrategicZoneById(portZoneId);
            sendCommand(
              {
                type: 'transportDivisions',
                country: playerCountry,
                divisionIds: selectedDivisionIds,
                portZoneId,
              },
              `انطلقت الفرق بحرًا نحو ${tz?.nameAr ?? portZoneId}`,
            );
          }}
          onClear={clearDivisionSelection}
        />
      )}

      {markers.map(({ data, box: b }) => {
        if (data.kind === 'name') {
          return (
            <div
              key="name"
              aria-hidden="true"
              data-player-name=""
              style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
              className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded border border-gold/70 bg-[#0b1120]/80 px-1.5 text-[13px] font-bold leading-5 text-amber-100"
            >
              {data.nameAr}
            </div>
          );
        }
        if (data.kind === 'eta') {
          return (
            <span
              key={markerKey(data)}
              data-eta={data.id}
              style={{ left: (b[0] + b[2]) / 2, top: b[1] }}
              className="absolute -translate-x-1/2 whitespace-nowrap rounded-sm bg-[#0b1120]/80 px-1 text-[11px] font-bold leading-4 text-amber-100"
            >
              <Bidi>{data.text}</Bidi>
            </span>
          );
        }
        return null;
      })}

      {markers.map(({ data, box: b }) => {
        if (data.kind !== 'target') return null;
        const { zone, isSea } = data.target;
        // An attack looks different in shape and colour from an ordinary move.
        const isAttack = playerDetail?.hostileZones?.includes(zone.id) ?? false;
        return (
          <button
            key={`dst-${zone.id}`}
            type="button"
            onClick={() => handleIssueMove(zone.id)}
            data-target={isAttack ? 'attack' : 'move'}
            title={isAttack ? MAP_UI_AR.attackOn(zone.nameAr) : isSea ? `عبور بحري إلى ${zone.nameAr}` : `تحريك إلى ${zone.nameAr}`}
            data-march=""
            onContextMenu={() => handleIssueMove(zone.id)}
            style={{ left: (b[0] + b[2]) / 2, top: (b[1] + b[3]) / 2 }}
            className={`pointer-events-auto absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-1 px-2 py-0.5 text-[11px] font-bold shadow-lg backdrop-blur-sm transition hover:scale-105 ${isAttack ? 'rounded-none border-2' : 'rounded-full border'} ${
              isAttack
                ? 'border-red-500 bg-red-950/90 text-red-100 hover:bg-red-800/90'
                : isSea
                ? 'border-sky-400/90 bg-sky-950/90 text-sky-200 hover:bg-sky-800/90'
                : 'border-amber-400/90 bg-amber-950/90 text-amber-200 hover:bg-amber-800/90'
            }`}
          >
            {isAttack ? <Swords size={11} /> : isSea ? <Ship size={11} /> : <Crosshair size={11} />}
            <span className="max-w-[92px] truncate">{zone.nameAr.split('(')[0].trim()}</span>
          </button>
        );
      })}

      {/* 1. HOI4-Style Rectangular Division Counter Cards */}
      <TacticalDivisionCounters
        map={map}
        markers={markers}
        nearZoom={nearZoom}
        playerCountry={playerCountry}
        playerDetail={playerDetail}
        selectedDetail={selectedDetail}
        allySet={allySet}
        enemySet={enemySet}
        selectedDivSet={selectedDivSet}
        selectedDivisionIds={selectedDivisionIds}
        selectCountry={selectCountry}
        selectDivisions={selectDivisions}
        clearDivisionSelection={clearDivisionSelection}
        handleIssueMove={handleIssueMove}
      />

      <TacticalMapBadges
        markers={markers}
        playerCountry={playerCountry}
        allySet={allySet}
        enemySet={enemySet}
        activeFleetPopoverId={activeFleetPopoverId}
        setActiveFleetPopoverId={setActiveFleetPopoverId}
        airPopoverZoneId={airPopoverZoneId}
        setAirPopoverZoneId={setAirPopoverZoneId}
        selectedBattleId={selectedBattleId}
        selectBattle={selectBattle}
        setHoveredBattleId={setHoveredBattleId}
        selectCountry={selectCountry}
      />

      <TacticalPopovers
        playerCountry={playerCountry}
        selectedDivisionCount={selectedDivisionIds.length}
        activeFleet={activeFleet}
        onCloseFleet={() => setActiveFleetPopoverId(null)}
        airPopoverZoneId={airPopoverZoneId}
        onCloseAir={() => setAirPopoverZoneId(null)}
        onQuickAirAssign={handleQuickAirAssign}
        selectedParatroopers={selectedParatroopers}
        onClearSelection={clearDivisionSelection}
        airdropCandidates={airdropCandidates}
        airdropTargetZoneId={airdropTargetZoneId}
        onChangeAirdropTarget={setAirdropTargetZoneId}
        airdropEvaluation={airdropEvaluation}
        onLaunchAirdrop={handleLaunchAirdrop}
        activeBattle={activeBattle}
        selectedBattleId={selectedBattleId}
        onCloseBattle={() => selectBattle(null)}
        sendCommand={sendCommand}
      />
    </div>
  );
}
